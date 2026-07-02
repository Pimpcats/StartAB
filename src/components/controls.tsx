import type { ReactNode } from "react";

/** A titled group of settings rows. */
export function SettingsGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="group">
      <header className="group__header">
        <h2 className="group__title">{title}</h2>
        {description && <p className="group__desc">{description}</p>}
      </header>
      <div className="group__body">{children}</div>
    </section>
  );
}

/**
 * Whether a setting can genuinely be applied to a real Windows desktop by the
 * companion applier (tools/windows/Apply-StartAB.ps1), or only affects the
 * in-app preview.
 */
export type SettingScope = "windows" | "preview";

/** A single labelled row holding a control on the right. */
export function Row({
  label,
  hint,
  control,
  disabled,
  scope,
}: {
  label: string;
  hint?: string;
  control: ReactNode;
  disabled?: boolean;
  scope?: SettingScope;
}) {
  return (
    <div className={"row" + (disabled ? " row--disabled" : "")}>
      <div className="row__text">
        <span className="row__label">
          {label}
          {scope && (
            <span
              className={"scope scope--" + scope}
              title={
                scope === "windows"
                  ? "The Windows applier can apply this to your real desktop (no admin needed)."
                  : "Shown in the preview only — Windows offers no supported way to apply this without shell injection."
              }
            >
              {scope === "windows" ? "Windows" : "Preview only"}
            </span>
          )}
        </span>
        {hint && <span className="row__hint">{hint}</span>}
      </div>
      <div className="row__control">{control}</div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={"toggle" + (checked ? " toggle--on" : "")}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle__thumb" />
    </button>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
}

export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: Option<T>[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <select
      className="dropdown"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as T)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: Option<T>[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={disabled}
          className={"segmented__item" + (value === o.value ? " segmented__item--active" : "")}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  disabled,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="slider">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="slider__value">{value}%</span>
    </div>
  );
}

export function ColorInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="color">
      <input
        type="color"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="color__value">{value.toUpperCase()}</span>
    </label>
  );
}
