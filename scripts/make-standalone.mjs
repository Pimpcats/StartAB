// Post-build: inline the Vite output into a single self-contained HTML file
// that runs by simply opening it in a browser (no server, no install).
//
// Usage: node scripts/make-standalone.mjs
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const assets = join(dist, "assets");

const files = readdirSync(assets);
const jsName = files.find((f) => f.endsWith(".js"));
const cssName = files.find((f) => f.endsWith(".css"));
if (!jsName || !cssName) {
  throw new Error("Build assets not found — run `npm run build` first.");
}

const js = readFileSync(join(assets, jsName), "utf8");
const css = readFileSync(join(assets, cssName), "utf8");

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>StartAB — Configuration</title>
    <style>
${css}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module">
${js}
    </script>
  </body>
</html>
`;

const out = join(dist, "StartAB.html");
writeFileSync(out, html);
console.log(`Wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
