import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readSource = (relativePath) =>
  readFile(new URL(`../${relativePath}`, import.meta.url), "utf8");

const html = await readSource("index.html");
for (const id of [
  "map",
  "layer-panel",
  "region-strip",
  "monitor-grid",
  "detail-drawer",
  "detail-title",
  "reset-view",
  "camera-modal",
  "camera-modal-close",
]) {
  assert.match(html, new RegExp(`id=["']${id}["']`), `index.html must include #${id}`);
}
assert.match(html, /vendor\/leaflet\/leaflet\.css/);
assert.match(html, /js\/dashboard\.js/);

const css = await readSource("css/dashboard.css");
assert.match(css, /--design-width\s*:\s*1920/);
assert.match(css, /--design-height\s*:\s*1080/);
assert.match(css, /prefers-reduced-motion\s*:\s*reduce/);

const data = await readSource("js/data.js");
for (const exportName of ["countyBoundary", "regions", "points", "layers", "cameras", "createInitialState"]) {
  assert.match(data, new RegExp(`export\\s+(?:const|function)\\s+${exportName}\\b`));
}
for (const pointType of ["reservoir", "embankment", "pump", "flood", "fire", "emergency"]) {
  assert.match(data, new RegExp(`['"]?${pointType}['"]?`));
}
assert.match(await readSource("js/feature-overrides.js"), /irrigation/);

const mapSource = await readSource("js/map.js");
assert.match(mapSource, /tianditu\.gov\.cn/);
assert.match(mapSource, /T=vec_w/);
assert.match(mapSource, /T=cva_w/);
assert.match(mapSource, /basemaperror/);
assert.match(mapSource, /tuanfeng-fallback\.svg/);
assert.match(mapSource, /L\.geoJSON/);
assert.match(mapSource, /county-boundary-glow/);

console.log("Source contracts passed.");
