<#
.SYNOPSIS
    Applies a StartAB configuration to Windows via the per-user (HKCU) registry.

.DESCRIPTION
    Reads the JSON file exported from the StartAB web UI (About -> Export
    configuration) and applies the subset of settings that Windows officially
    supports without shell injection. Everything is written under
    HKEY_CURRENT_USER, so NO administrator rights are required.

    Before changing anything, the current value of every registry entry that
    would be touched is saved to a timestamped backup file next to the config
    (startab-backup-<timestamp>.json). Use -Revert with that file to restore.

    Settings that Windows does not support without injection (moving the
    taskbar, classic Start menu, classic ribbon, transparency, right-aligned
    icons) are reported as SKIPPED, never silently ignored.

.PARAMETER ConfigPath
    Path to the StartAB JSON export. Default: .\startab-config.json

.PARAMETER DryRun
    Show exactly what would change without writing anything.

.PARAMETER Revert
    Path to a backup file produced by a previous run; restores those values.

.PARAMETER NoRestart
    Skip the Explorer restart (changes appear after your next sign-in instead).

.EXAMPLE
    .\Apply-StartAB.ps1 -ConfigPath .\startab-config.json -DryRun

.EXAMPLE
    .\Apply-StartAB.ps1 -ConfigPath .\startab-config.json

.EXAMPLE
    .\Apply-StartAB.ps1 -Revert .\startab-backup-20260702-101500.json

.NOTES
    Requires Windows 10 or 11 and Windows PowerShell 5.1+ or PowerShell 7+.
    No admin. Fully reversible via -Revert.
#>
[CmdletBinding(DefaultParameterSetName = 'Apply')]
param(
    [Parameter(ParameterSetName = 'Apply', Position = 0)]
    [string]$ConfigPath = '.\startab-config.json',

    [Parameter(ParameterSetName = 'Apply')]
    [switch]$DryRun,

    [Parameter(ParameterSetName = 'Revert', Mandatory)]
    [string]$Revert,

    [switch]$NoRestart,

    # Test hook: pretend to be this Windows build (also enables mock-registry
    # dry runs on non-Windows machines). Not needed in normal use.
    [Parameter(DontShow)]
    [int]$ForceBuild = 0
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# --------------------------------------------------------------------------
# Environment
# --------------------------------------------------------------------------
$script:IsWindowsHost = ($env:OS -eq 'Windows_NT')

if (-not $script:IsWindowsHost -and -not $DryRun -and -not $ForceBuild) {
    throw 'This script changes the Windows registry and must run on Windows. (Use -DryRun to preview elsewhere.)'
}

function Get-WindowsBuild {
    if ($ForceBuild -gt 0) { return $ForceBuild }
    if (-not $script:IsWindowsHost) { return 0 }
    [int](Get-ItemPropertyValue 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' 'CurrentBuildNumber')
}

$ADVANCED = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
$CABINET  = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\CabinetState'
$TASKBAR_DEV = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\TaskbarDeveloperSettings'
$CLASSIC_MENU_KEY = 'HKCU:\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32'

# --------------------------------------------------------------------------
# Registry primitives (kept small so backups and reverts share one code path)
# --------------------------------------------------------------------------
function Read-RegEntry {
    param([string]$Path, [string]$Name)
    # Returns a snapshot object describing the entry's current state.
    $snap = [ordered]@{ path = $Path; name = $Name; existed = $false; value = $null; kind = $null }
    if ($script:IsWindowsHost -and (Test-Path $Path)) {
        $key = Get-Item -LiteralPath $Path
        $valueNames = $key.GetValueNames()
        $lookup = if ($Name -eq '(default)') { '' } else { $Name }
        if ($valueNames -contains $lookup) {
            $snap.existed = $true
            $snap.value = $key.GetValue($lookup)
            $snap.kind = $key.GetValueKind($lookup).ToString()
        }
    }
    [pscustomobject]$snap
}

function Write-RegEntry {
    param([string]$Path, [string]$Name, $Value, [string]$Kind = 'DWord')
    if (-not (Test-Path $Path)) {
        New-Item -Path $Path -Force | Out-Null
    }
    $target = if ($Name -eq '(default)') { '(default)' } else { $Name }
    Set-ItemProperty -LiteralPath $Path -Name $target -Value $Value -Type $Kind
}

function Remove-RegEntry {
    param([string]$Path, [string]$Name)
    if (-not (Test-Path $Path)) { return }
    if ($Name -eq '(default)') {
        # Deleting only the default value of our marker key is equivalent to
        # removing the key for the classic-menu tweak; remove the whole key.
        Remove-Item -LiteralPath $Path -Recurse -Force
    } else {
        Remove-ItemProperty -LiteralPath $Path -Name $Name -ErrorAction SilentlyContinue
    }
}

# --------------------------------------------------------------------------
# Operation model: each op is a desired end-state for one registry entry.
#   action = 'set'    -> write Value of Kind at Path\Name
#   action = 'remove' -> ensure Path\Name (or the marker key) is absent
# --------------------------------------------------------------------------
function New-Op {
    param(
        [string]$Setting,      # dotted path in the StartAB config, for reporting
        [string]$Label,        # human description of the effect
        [string]$Action,       # set | remove
        [string]$Path,
        [string]$Name,
        $Value = $null,
        [string]$Kind = 'DWord',
        [bool]$NeedsExplorerRestart = $true
    )
    [pscustomobject]@{
        Setting = $Setting; Label = $Label; Action = $Action
        Path = $Path; Name = $Name; Value = $Value; Kind = $Kind
        NeedsExplorerRestart = $NeedsExplorerRestart
    }
}

function New-Skip {
    param([string]$Setting, [string]$Reason)
    [pscustomobject]@{ Setting = $Setting; Reason = $Reason }
}

function Get-ConfigValue {
    # Safe navigation into the parsed JSON; returns $null when absent.
    param($Object, [string]$DottedPath)
    $node = $Object
    foreach ($part in $DottedPath.Split('.')) {
        if ($null -eq $node) { return $null }
        $prop = $node.PSObject.Properties[$part]
        if ($null -eq $prop) { return $null }
        $node = $prop.Value
    }
    $node
}

function Build-Plan {
    param($Config, [int]$Build)

    $ops = New-Object System.Collections.Generic.List[object]
    $skips = New-Object System.Collections.Generic.List[object]

    # ---- Taskbar ----------------------------------------------------------
    $align = Get-ConfigValue $Config 'taskbar.iconAlignment'
    if ($null -ne $align) {
        if ($Build -gt 0 -and $Build -lt 22000 -and $align -ne 'left') {
            $skips.Add((New-Skip "taskbar.iconAlignment=$align" 'Windows 10 taskbar icons are always left-aligned; TaskbarAl exists only on Windows 11.'))
        } else {
            switch ($align) {
                'left'   { $ops.Add((New-Op 'taskbar.iconAlignment' 'Align taskbar icons left' 'set' $ADVANCED 'TaskbarAl' 0)) }
                'center' { $ops.Add((New-Op 'taskbar.iconAlignment' 'Center taskbar icons' 'set' $ADVANCED 'TaskbarAl' 1)) }
                'right'  { $skips.Add((New-Skip 'taskbar.iconAlignment=right' 'Windows has no right alignment; applying is impossible even with injection.')) }
                default  { $skips.Add((New-Skip "taskbar.iconAlignment=$align" 'Unknown value.')) }
            }
        }
    }

    $seconds = Get-ConfigValue $Config 'taskbar.showClockSeconds'
    if ($null -ne $seconds) {
        if ($Build -ge 22621) {
            $ops.Add((New-Op 'taskbar.showClockSeconds' 'Show seconds in the system clock' 'set' $ADVANCED 'ShowSecondsInSystemClock' ([int][bool]$seconds)))
        } else {
            $skips.Add((New-Skip 'taskbar.showClockSeconds' "Requires Windows 11 22H2 (build 22621); this system is build $Build."))
        }
    }

    $combine = Get-ConfigValue $Config 'taskbar.combineButtons'
    if ($null -ne $combine) {
        # Native again on Win11 23H2+ (and on Win10). 22000-22630 has no support.
        if ($Build -ge 22631 -or ($Build -gt 0 -and $Build -lt 22000)) {
            $level = switch ($combine) { 'always' { 0 } 'whenFull' { 1 } 'never' { 2 } default { $null } }
            if ($null -ne $level) {
                $ops.Add((New-Op 'taskbar.combineButtons' "Combine taskbar buttons: $combine" 'set' $ADVANCED 'TaskbarGlomLevel' $level))
            } else {
                $skips.Add((New-Skip "taskbar.combineButtons=$combine" 'Unknown value.'))
            }
        } else {
            $skips.Add((New-Skip 'taskbar.combineButtons' "Not supported on Windows 11 before 23H2 (build 22631); this system is build $Build."))
        }
    }

    $allDisplays = Get-ConfigValue $Config 'taskbar.showOnAllDisplays'
    if ($null -ne $allDisplays) {
        $ops.Add((New-Op 'taskbar.showOnAllDisplays' 'Show taskbar on all displays' 'set' $ADVANCED 'MMTaskbarEnabled' ([int][bool]$allDisplays)))
    }

    $loc = Get-ConfigValue $Config 'taskbar.location'
    if ($null -ne $loc -and $loc -ne 'bottom') {
        if ($Build -gt 0 -and $Build -lt 22000) {
            $skips.Add((New-Skip "taskbar.location=$loc" 'On Windows 10 move the taskbar natively: Settings > Personalization > Taskbar > Taskbar location on screen.'))
        } else {
            $skips.Add((New-Skip "taskbar.location=$loc" 'Windows 11 removed taskbar repositioning; only shell injection (e.g. real StartAllBack) can do this.'))
        }
    }
    $transp = Get-ConfigValue $Config 'taskbar.transparency'
    if ($null -ne $transp -and [int]$transp -gt 0) {
        $skips.Add((New-Skip 'taskbar.transparency' 'Taskbar transparency requires shell injection; no supported registry setting exists.'))
    }
    $size = Get-ConfigValue $Config 'taskbar.size'
    if ($null -ne $size -and $size -ne 'medium') {
        $skips.Add((New-Skip "taskbar.size=$size" 'TaskbarSi was removed by Microsoft in 22H2; taskbar sizing needs injection on current builds.'))
    }

    # ---- Start menu -------------------------------------------------------
    $style = Get-ConfigValue $Config 'startMenu.style'
    if ($null -ne $style -and $style -ne 'proper11') {
        $skips.Add((New-Skip "startMenu.style=$style" 'Classic Start menu styles require shell injection.'))
    }
    $trackProgs = Get-ConfigValue $Config 'startMenu.showFrequentlyUsed'
    if ($null -ne $trackProgs) {
        $ops.Add((New-Op 'startMenu.showFrequentlyUsed' 'Track most-used apps for Start' 'set' $ADVANCED 'Start_TrackProgs' ([int][bool]$trackProgs)))
    }
    $trackDocs = Get-ConfigValue $Config 'startMenu.showRecentFiles'
    if ($null -ne $trackDocs) {
        $ops.Add((New-Op 'startMenu.showRecentFiles' 'Show recent files in Start and jump lists' 'set' $ADVANCED 'Start_TrackDocs' ([int][bool]$trackDocs)))
    }
    $recentAdded = Get-ConfigValue $Config 'startMenu.showRecentlyAdded'
    if ($null -ne $recentAdded -and $Build -ge 22621) {
        # Start_Layout: 0 default, 1 more pins, 2 more recommendations.
        $ops.Add((New-Op 'startMenu.showRecentlyAdded' 'Start layout (more recommendations when on, more pins when off)' 'set' $ADVANCED 'Start_Layout' $(if ([bool]$recentAdded) { 0 } else { 1 })))
    }

    # ---- File Explorer ----------------------------------------------------
    $classicMenu = Get-ConfigValue $Config 'explorer.classicContextMenu'
    if ($null -ne $classicMenu) {
        if ($Build -ge 22000 -or $Build -eq 0) {
            if ([bool]$classicMenu) {
                $ops.Add((New-Op 'explorer.classicContextMenu' 'Restore the classic (Windows 10) right-click menu' 'set' $CLASSIC_MENU_KEY '(default)' '' 'String'))
            } else {
                $ops.Add((New-Op 'explorer.classicContextMenu' 'Use the Windows 11 right-click menu' 'remove' $CLASSIC_MENU_KEY '(default)'))
            }
        } else {
            $skips.Add((New-Skip 'explorer.classicContextMenu' 'Windows 10 already uses the classic menu; nothing to change.'))
        }
    }
    $allFolders = Get-ConfigValue $Config 'explorer.showAllFolders'
    if ($null -ne $allFolders) {
        $ops.Add((New-Op 'explorer.showAllFolders' 'Navigation pane: show all folders' 'set' $ADVANCED 'NavPaneShowAllFolders' ([int][bool]$allFolders)))
    }
    $expand = Get-ConfigValue $Config 'explorer.expandToCurrentFolder'
    if ($null -ne $expand) {
        $ops.Add((New-Op 'explorer.expandToCurrentFolder' 'Navigation pane: expand to current folder' 'set' $ADVANCED 'NavPaneExpandToCurrentFolder' ([int][bool]$expand)))
    }
    $ribbon = Get-ConfigValue $Config 'explorer.classicRibbon'
    if ($null -ne $ribbon -and [bool]$ribbon -and ($Build -ge 22000 -or $Build -eq 0)) {
        $skips.Add((New-Skip 'explorer.classicRibbon' 'The classic ribbon requires shell injection on Windows 11.'))
    }
    $corners = Get-ConfigValue $Config 'explorer.disableRoundedCorners'
    if ($null -ne $corners -and [bool]$corners) {
        $skips.Add((New-Skip 'explorer.disableRoundedCorners' 'Square window corners require DWM hooking; no supported setting exists.'))
    }

    # ---- Windows tweaks (fully supported extras) --------------------------
    $fileExt = Get-ConfigValue $Config 'windowsTweaks.showFileExtensions'
    if ($null -ne $fileExt) {
        $ops.Add((New-Op 'windowsTweaks.showFileExtensions' 'Show file name extensions' 'set' $ADVANCED 'HideFileExt' $(if ([bool]$fileExt) { 0 } else { 1 })))
    }
    $hidden = Get-ConfigValue $Config 'windowsTweaks.showHiddenFiles'
    if ($null -ne $hidden) {
        $ops.Add((New-Op 'windowsTweaks.showHiddenFiles' 'Show hidden files and folders' 'set' $ADVANCED 'Hidden' $(if ([bool]$hidden) { 1 } else { 2 })))
    }
    $launchTo = Get-ConfigValue $Config 'windowsTweaks.launchToThisPC'
    if ($null -ne $launchTo) {
        $ops.Add((New-Op 'windowsTweaks.launchToThisPC' 'Open File Explorer to This PC' 'set' $ADVANCED 'LaunchTo' $(if ([bool]$launchTo) { 1 } else { 2 })))
    }
    $fullPath = Get-ConfigValue $Config 'windowsTweaks.fullPathInTitleBar'
    if ($null -ne $fullPath) {
        $ops.Add((New-Op 'windowsTweaks.fullPathInTitleBar' 'Show full path in Explorer title bar' 'set' $CABINET 'FullPath' ([int][bool]$fullPath)))
    }
    $endTask = Get-ConfigValue $Config 'windowsTweaks.endTaskOnTaskbar'
    if ($null -ne $endTask) {
        if ($Build -ge 22621 -or $Build -eq 0) {
            $ops.Add((New-Op 'windowsTweaks.endTaskOnTaskbar' 'Add "End task" to taskbar right-click' 'set' $TASKBAR_DEV 'TaskbarEndTask' ([int][bool]$endTask)))
        } else {
            $skips.Add((New-Skip 'windowsTweaks.endTaskOnTaskbar' "Requires Windows 11 22H2+ (build 22621); this system is build $Build."))
        }
    }

    [pscustomobject]@{ Ops = $ops; Skips = $skips }
}

# --------------------------------------------------------------------------
# Explorer restart
# --------------------------------------------------------------------------
function Restart-Explorer {
    Write-Host ''
    Write-Host 'Restarting Explorer so the changes take effect...' -ForegroundColor Yellow
    Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    if (-not (Get-Process -Name explorer -ErrorAction SilentlyContinue)) {
        Start-Process explorer.exe
    }
    Write-Host 'Explorer restarted.' -ForegroundColor Green
}

# --------------------------------------------------------------------------
# Revert mode
# --------------------------------------------------------------------------
if ($PSCmdlet.ParameterSetName -eq 'Revert') {
    if (-not (Test-Path $Revert)) { throw "Backup file not found: $Revert" }
    $backup = Get-Content -LiteralPath $Revert -Raw | ConvertFrom-Json
    Write-Host "Reverting $($backup.entries.Count) registry entr$(if ($backup.entries.Count -eq 1) {'y'} else {'ies'}) from $Revert" -ForegroundColor Cyan

    $restartNeeded = $false
    foreach ($entry in $backup.entries) {
        if ($entry.existed) {
            Write-Host ('  restore  {0}\{1} = {2}' -f $entry.path, $entry.name, $entry.value)
            Write-RegEntry -Path $entry.path -Name $entry.name -Value $entry.value -Kind $entry.kind
        } else {
            Write-Host ('  remove   {0}\{1} (did not exist before)' -f $entry.path, $entry.name)
            Remove-RegEntry -Path $entry.path -Name $entry.name
        }
        $restartNeeded = $true
    }

    if ($restartNeeded -and -not $NoRestart) { Restart-Explorer }
    Write-Host 'Revert complete.' -ForegroundColor Green
    return
}

# --------------------------------------------------------------------------
# Apply mode
# --------------------------------------------------------------------------
if (-not (Test-Path $ConfigPath)) {
    throw "Config file not found: $ConfigPath  (export it from StartAB: About -> Export configuration)"
}
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$build = Get-WindowsBuild

Write-Host "StartAB Windows applier" -ForegroundColor Cyan
Write-Host "  Config : $ConfigPath"
Write-Host "  Windows: build $(if ($build) { $build } else { 'unknown (non-Windows dry run)' })"
Write-Host "  Mode   : $(if ($DryRun) { 'DRY RUN - nothing will be written' } else { 'apply' })"
Write-Host ''

$plan = Build-Plan -Config $config -Build $build

if ($plan.Ops.Count -eq 0) {
    Write-Host 'Nothing to apply: no supported settings found in the config.' -ForegroundColor Yellow
} else {
    Write-Host "Planned changes ($($plan.Ops.Count)):" -ForegroundColor Green
    foreach ($op in $plan.Ops) {
        $detail = if ($op.Action -eq 'set') { "$($op.Path)\$($op.Name) = $($op.Value)" } else { "delete $($op.Path)\$($op.Name)" }
        Write-Host ('  [{0}] {1}' -f $op.Setting, $op.Label)
        Write-Host ('        {0}' -f $detail) -ForegroundColor DarkGray
    }
}

if ($plan.Skips.Count -gt 0) {
    Write-Host ''
    Write-Host "Skipped ($($plan.Skips.Count)) - not possible without shell injection or on this build:" -ForegroundColor Yellow
    foreach ($skip in $plan.Skips) {
        Write-Host ('  [{0}] {1}' -f $skip.Setting, $skip.Reason)
    }
}

if ($DryRun -or $plan.Ops.Count -eq 0) {
    Write-Host ''
    Write-Host $(if ($DryRun) { 'Dry run complete. Re-run without -DryRun to apply.' } else { 'Done.' })
    return
}

# Backup, then apply.
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupPath = Join-Path (Split-Path -Parent (Resolve-Path $ConfigPath)) "startab-backup-$timestamp.json"
$snapshots = foreach ($op in $plan.Ops) { Read-RegEntry -Path $op.Path -Name $op.Name }
[pscustomobject]@{
    createdUtc = [DateTime]::UtcNow.ToString('o')
    build      = $build
    entries    = @($snapshots)
} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $backupPath -Encoding UTF8
Write-Host ''
Write-Host "Backup written: $backupPath" -ForegroundColor Cyan
Write-Host "  (revert anytime with: .\Apply-StartAB.ps1 -Revert `"$backupPath`")"

Write-Host ''
Write-Host 'Applying...' -ForegroundColor Green
foreach ($op in $plan.Ops) {
    if ($op.Action -eq 'set') {
        Write-RegEntry -Path $op.Path -Name $op.Name -Value $op.Value -Kind $op.Kind
    } else {
        Remove-RegEntry -Path $op.Path -Name $op.Name
    }
    Write-Host ('  done  {0}' -f $op.Label)
}

if (-not $NoRestart) {
    Restart-Explorer
} else {
    Write-Host ''
    Write-Host 'Skipped Explorer restart (-NoRestart); changes appear after you sign out and back in.' -ForegroundColor Yellow
}

Write-Host ''
Write-Host 'All done.' -ForegroundColor Green
