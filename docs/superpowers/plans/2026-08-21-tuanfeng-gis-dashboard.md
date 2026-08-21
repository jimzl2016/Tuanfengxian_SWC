# Tuanfeng GIS Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static, interactive Tuanfeng water-conservancy dashboard with an online Leaflet map, offline fallback, region and facility interactions, GIS motion, and simulated live monitoring.

**Architecture:** The page uses a fixed 1920x1080 design surface that scales to the browser viewport. Local configuration drives regions, points, layers, and cameras; `map.js` owns Leaflet and the offline map fallback while `dashboard.js` owns UI state and cross-feature coordination. Browser tests verify source contracts and user-visible workflows without any server-side application.

**Tech Stack:** HTML5, CSS, vanilla JavaScript ES modules, Leaflet 1.9.x, OpenStreetMap raster tiles, local MP4 assets, Node.js static server, Node test runner, Playwright.

---

## File Map

- `index.html`: semantic dashboard structure and accessible controls.
- `css/dashboard.css`: design tokens, 1920x1080 composition, responsive scaling, map overlays, monitoring layout, and motion.
- `js/data.js`: immutable regions, layers, points, cameras, and business-mode presets.
- `js/map.js`: Leaflet adapter, GeoJSON regions, markers, focus, tooltips, motion overlays, and offline fallback.
- `js/dashboard.js`: state store, UI rendering, clock, topic/layer/region/point coordination, details, video modal, and fullscreen.
- `vendor/leaflet/`: vendored Leaflet JS, CSS, and marker assets.
- `assets/map/`: local offline fallback map artwork.
- `assets/videos/`: local monitoring clips.
- `scripts/server.mjs`: strict-port static file server for local preview.
- `tests/source-check.mjs`: static contract tests.
- `tests/dashboard.spec.mjs`: Playwright interaction and viewport tests.
- `README.md`: run, interaction, attribution, and prototype-boundary documentation.

### Task 1: Static shell and verification harness

**Files:**
- Create: `index.html`
- Create: `css/dashboard.css`
- Create: `scripts/server.mjs`
- Create: `tests/source-check.mjs`

- [ ] **Step 1: Write the failing source contract test**

```js
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
assert.match(html, /id="map"/);
assert.match(html, /id="layer-panel"/);
assert.match(html, /id="region-strip"/);
assert.match(html, /id="monitor-grid"/);
assert.match(html, /id="detail-drawer"/);
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `node tests/source-check.mjs`

Expected: FAIL because `index.html` does not exist.

- [ ] **Step 3: Add the semantic 1920x1080 dashboard shell and static server**

Create the required IDs from Step 1, load local Leaflet CSS/JS, load `js/dashboard.js` as a module, and define `--design-width: 1920`, `--design-height: 1080`, and a scale variable on `.dashboard-stage`. Implement `scripts/server.mjs` with `--port` and `--strictPort`; serve files with correct HTML, CSS, JS, SVG, PNG, and MP4 MIME types and reject paths outside the repository.

- [ ] **Step 4: Run the source test and server smoke test**

Run: `node tests/source-check.mjs`

Expected: PASS.

Run: `node scripts/server.mjs --port 4188 --strictPort`

Expected: server reports `http://127.0.0.1:4188/`; `Invoke-WebRequest http://127.0.0.1:4188/` returns status 200.

- [ ] **Step 5: Commit the shell**

```powershell
git add index.html css/dashboard.css scripts/server.mjs tests/source-check.mjs
git commit -m "feat: add GIS dashboard shell"
```

### Task 2: Local data model and control rendering

**Files:**
- Create: `js/data.js`
- Create: `js/dashboard.js`
- Modify: `tests/source-check.mjs`

- [ ] **Step 1: Extend the source test for data contracts**

```js
const data = await readFile(new URL("../js/data.js", import.meta.url), "utf8");
assert.match(data, /export const regions/);
assert.match(data, /export const points/);
assert.match(data, /export const layers/);
assert.match(data, /export const cameras/);
assert.match(data, /reservoir/);
assert.match(data, /emergency/);
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `node tests/source-check.mjs`

Expected: FAIL because `js/data.js` is missing.

- [ ] **Step 3: Define demonstration records and initial UI state**

Define ten town regions with GeoJSON polygons around Tuanfeng County, six layer definitions, at least eighteen points across all six types, six or more cameras, and five topic presets. Export `createInitialState()` returning `activeTopic`, `selectedRegionId`, `selectedPointId`, `visibleLayerIds`, `cameraGroup`, `expandedCameraId`, and `basemapStatus`.

- [ ] **Step 4: Render topic, layer, region, summary, and clock controls**

Use event delegation and `data-*` identifiers. Keep `renderTopicButtons`, `renderLayerControls`, `renderRegionStrip`, and `renderSummary` independent, with `setState(patch)` as the single UI update entry point.

- [ ] **Step 5: Run the source test and commit**

Run: `node tests/source-check.mjs`

Expected: PASS.

```powershell
git add js/data.js js/dashboard.js tests/source-check.mjs
git commit -m "feat: add dashboard data and controls"
```

### Task 3: Leaflet map, business overlays, and offline fallback

**Files:**
- Create: `js/map.js`
- Create: `assets/map/tuanfeng-fallback.svg`
- Create: `vendor/leaflet/leaflet.css`
- Create: `vendor/leaflet/leaflet.js`
- Create: `vendor/leaflet/images/*`
- Modify: `js/dashboard.js`
- Modify: `css/dashboard.css`
- Modify: `tests/source-check.mjs`

- [ ] **Step 1: Add source assertions for online and fallback maps**

```js
const mapSource = await readFile(new URL("../js/map.js", import.meta.url), "utf8");
assert.match(mapSource, /tile\.openstreetmap\.org/);
assert.match(mapSource, /basemaperror/);
assert.match(mapSource, /tuanfeng-fallback\.svg/);
assert.match(mapSource, /L\.geoJSON/);
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `node tests/source-check.mjs`

Expected: FAIL because the map adapter is missing.

- [ ] **Step 3: Vendor Leaflet and create the local fallback artwork**

Use the official Leaflet 1.9.x distribution. Preserve its license. Create a light local SVG showing terrain tint, the county silhouette, water lines, roads, township labels, and a visible “离线示意底图” designation.

- [ ] **Step 4: Implement the map adapter**

Export `createDashboardMap({ element, regions, points, onRegionSelect, onPointSelect, onBasemapStatus })`. Add the OSM tile layer with attribution and timeout/error counting; dispatch `basemaperror` and reveal the fallback after repeated failures. Render GeoJSON with `L.geoJSON`, render typed markers with `L.divIcon`, and expose `setVisibleLayers(ids)`, `focusRegion(id)`, `focusPoint(id)`, `resetView()`, and `destroy()`.

- [ ] **Step 5: Add map motion and reduced-motion behavior**

Add CSS classes for marker breathing, alert rings, a water-flow overlay, and a road patrol dot. Disable nonessential animation under `@media (prefers-reduced-motion: reduce)`.

- [ ] **Step 6: Run tests and commit**

Run: `node tests/source-check.mjs`

Expected: PASS.

```powershell
git add js/map.js js/dashboard.js css/dashboard.css assets/map vendor/leaflet tests/source-check.mjs
git commit -m "feat: add interactive Leaflet map"
```

### Task 4: Region, point, and detail coordination

**Files:**
- Modify: `js/dashboard.js`
- Modify: `js/map.js`
- Modify: `css/dashboard.css`
- Create: `tests/dashboard.spec.mjs`

- [ ] **Step 1: Write failing browser workflows**

```js
test("region selection and reset stay synchronized", async ({ page }) => {
  await page.goto("http://127.0.0.1:4188/");
  await page.locator('[data-region-id="linshanhe"]').last().click();
  await expect(page.locator("#detail-drawer")).toHaveAttribute("data-open", "true");
  await expect(page.locator("#detail-title")).toContainText("淋山河镇");
  await page.locator("#reset-view").click();
  await expect(page.locator("#detail-drawer")).toHaveAttribute("data-open", "false");
});

test("layer filtering and point detail work", async ({ page }) => {
  await page.goto("http://127.0.0.1:4188/");
  await page.locator('[data-layer-id="reservoir"]').click();
  await expect(page.locator('.facility-marker[data-point-type="reservoir"]')).toHaveCount(0);
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `node --test tests/dashboard.spec.mjs`

Expected: FAIL because the complete event coordination is not implemented.

- [ ] **Step 3: Implement the interaction state machine**

Region selection updates map focus, region strip, summary, detail drawer, and visible emphasis. Point selection opens a facility detail with type, region, status, latest simulated metric, update time, and “查看监控”. Reset clears selections and returns the full-county bounds. Topic presets update visible layers without discarding the selected region.

- [ ] **Step 4: Implement accessible drawer behavior**

Use an accessible close button, `aria-live="polite"` on detail content, visible keyboard focus, and Escape to close the drawer or camera modal. Do not trap focus in the nonmodal detail drawer.

- [ ] **Step 5: Run browser tests and commit**

Run: `node --test tests/dashboard.spec.mjs`

Expected: PASS.

```powershell
git add js/dashboard.js js/map.js css/dashboard.css tests/dashboard.spec.mjs
git commit -m "feat: coordinate GIS region and point interactions"
```

### Task 5: Simulated live monitoring

**Files:**
- Create: `assets/videos/water-01.mp4`
- Create: `assets/videos/water-02.mp4`
- Create: `assets/videos/water-03.mp4`
- Modify: `js/dashboard.js`
- Modify: `css/dashboard.css`
- Modify: `tests/dashboard.spec.mjs`

- [ ] **Step 1: Add failing monitoring tests**

```js
test("monitor group and expanded camera are interactive", async ({ page }) => {
  await page.goto("http://127.0.0.1:4188/");
  await page.locator('[data-camera-group="reservoir"]').click();
  await expect(page.locator(".monitor-card")).toHaveCount(6);
  await page.locator(".monitor-card").first().click();
  await expect(page.locator("#camera-modal")).toHaveAttribute("data-open", "true");
  await page.locator("#camera-modal-close").click();
  await expect(page.locator("#camera-modal")).toHaveAttribute("data-open", "false");
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `node --test tests/dashboard.spec.mjs`

Expected: FAIL because monitoring controls are incomplete.

- [ ] **Step 3: Add licensed local video assets and attribution notes**

Store three short water-related MP4 clips locally and reuse them across six demonstration cameras. Record title, source, author, and license in `README.md`; do not request video media at runtime.

- [ ] **Step 4: Implement monitoring cards and modal**

Render six muted, looping, inline videos with current timestamps and REC indicators. Provide group switching, card-level play/pause, global mute state, modal expansion, Escape/close behavior, and point-to-camera linking. On `error`, replace video with a CSS simulated feed containing scan lines and signal text.

- [ ] **Step 5: Run browser tests and commit**

Run: `node --test tests/dashboard.spec.mjs`

Expected: PASS.

```powershell
git add assets/videos js/dashboard.js css/dashboard.css tests/dashboard.spec.mjs README.md
git commit -m "feat: add simulated live monitoring"
```

### Task 6: Responsive polish and final verification

**Files:**
- Modify: `css/dashboard.css`
- Modify: `js/dashboard.js`
- Modify: `tests/dashboard.spec.mjs`
- Modify: `README.md`

- [ ] **Step 1: Add viewport and console assertions**

```js
for (const viewport of [{ width: 1920, height: 1080 }, { width: 1536, height: 864 }]) {
  test(`dashboard fits ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("http://127.0.0.1:4188/");
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }));
    assert.ok(overflow.x <= 1 && overflow.y <= 1);
  });
}
```

- [ ] **Step 2: Run the tests and verify any layout failures**

Run: `node --test tests/dashboard.spec.mjs`

Expected: viewport tests identify any overflow until scaling is complete.

- [ ] **Step 3: Complete scaling, focus, loading, and fullscreen states**

Calculate `min(innerWidth / 1920, innerHeight / 1080)` and center the design surface without viewport overflow. Ensure every button has a stable size, text wraps safely, hover does not shift layout, keyboard focus is visible, and loading/offline badges do not cover controls. Implement fullscreen with a clear exit state.

- [ ] **Step 4: Document setup and prototype boundaries**

Document `node scripts/server.mjs --port 4188 --strictPort`, the exact URL, core interactions, OSM attribution and public-tile limitation, video attribution, online/offline behavior, and demonstration-data disclaimer.

- [ ] **Step 5: Run full automated and visual verification**

Run: `node tests/source-check.mjs`

Expected: PASS.

Run: `node --test tests/dashboard.spec.mjs`

Expected: PASS with no console errors.

Use Playwright at 1920x1080 and 1536x864 to capture screenshots, exercise region selection, layer filtering, point details, camera expansion, and offline fallback, and inspect for overlap or blank map/video surfaces.

- [ ] **Step 6: Commit the verified prototype**

```powershell
git add css/dashboard.css js/dashboard.js tests/dashboard.spec.mjs README.md
git commit -m "test: verify responsive GIS dashboard prototype"
```
