import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const PORT = 4188;
const BASE_URL = `http://127.0.0.1:${PORT}`;
let server;
let browser;

async function waitForServer(processHandle) {
  let output = "";
  processHandle.stdout.on("data", (chunk) => (output += chunk));
  processHandle.stderr.on("data", (chunk) => (output += chunk));

  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (processHandle.exitCode !== null) throw new Error(`Server exited early:\n${output}`);
    try {
      const response = await fetch(BASE_URL);
      if (response.ok) return;
    } catch {
      // The process can take a moment to bind on slower Windows hosts.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Server did not become ready:\n${output}`);
}

before(async () => {
  server = spawn(process.execPath, ["scripts/server.mjs", "--port", String(PORT), "--strictPort"], {
    cwd: new URL("..", import.meta.url),
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  await waitForServer(server);
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }
});

after(async () => {
  await browser?.close();
  if (server && server.exitCode === null) {
    server.kill();
    await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
  }
});

async function withPage(run, viewport = { width: 1920, height: 1080 }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await page.locator("#map").waitFor({ state: "visible" });
    await run(page);
    assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("\n")}`);
  } finally {
    await page.close();
  }
}

test("region selection and reset stay synchronized", async () => {
  await withPage(async (page) => {
    const overview = page.locator('[data-topic-id="overview"]');
    assert.match(await overview.getAttribute("class"), /active/);
    const xueliang = page.locator('a[href="https://sk.hubeishui.cn/#/login"]');
    assert.equal(await xueliang.count(), 1);
    assert.equal(await xueliang.getAttribute("target"), "_blank");
    assert.match(await xueliang.getAttribute("rel"), /noopener/);
    assert.equal(await page.locator(".meeting-button").innerText(), "视频会议");
    assert.equal(await page.locator(".basemap-blue-tint").count(), 0);
    assert.equal(await page.locator(".county-name-label").count(), 0);
    assert.equal(await page.locator("#map").getAttribute("data-selected-region"), "");
    const region = page.locator('[data-region-id="linshanhe"]').last();
    await region.waitFor({ state: "visible" });
    await region.click();
    assert.equal(await page.locator("#map").getAttribute("data-selected-region"), "linshanhe");
    assert.equal(await page.locator("#detail-drawer").getAttribute("data-open"), "true");
    assert.match(await page.locator("#detail-title").innerText(), /淋山河/);
    await page.locator("#reset-view").click();
    assert.equal(await page.locator("#map").getAttribute("data-selected-region"), "");
    assert.notEqual(await page.locator("#detail-drawer").getAttribute("data-open"), "true");
  });
});

test("layer filtering and point detail work", async () => {
  await withPage(async (page) => {
    assert.equal(await page.locator(".leaflet-control-zoom").count(), 0);
    assert.equal(await page.locator(".legend").count(), 0);
    const control = page.locator('[data-layer-id="reservoir"]').first();
    await control.waitFor({ state: "visible" });
    const before = await page.locator('.facility-marker[data-point-type="reservoir"]').count();
    assert.ok(before > 0, "reservoir markers should render initially");
    await control.click();
    assert.equal(await page.locator('.facility-marker[data-point-type="reservoir"]').count(), 0);
  });
});

test("monitor group and expanded camera are interactive", async () => {
  await withPage(async (page) => {
    assert.equal(await page.locator("#mute-all").count(), 0);
    assert.equal(await page.locator(".statusbar").count(), 0);
    assert.equal(await page.locator("#system-summary").count(), 0);
    assert.equal(await page.locator("#basemap-status").count(), 0);
    assert.equal(await page.locator('[data-camera-group="all"] b').innerText(), "6");
    const group = page.locator('[data-camera-group="jushui"]').first();
    await group.waitFor({ state: "visible" });
    assert.equal(await group.locator("b").innerText(), "1");
    await group.click();
    const cards = page.locator(".monitor-card");
    assert.ok((await cards.count()) >= 1, "selected group should show cameras");
    await cards.first().click();
    assert.equal(await page.locator("#camera-modal").getAttribute("data-open"), "true");
    await page.locator("#camera-modal-close").click();
    assert.notEqual(await page.locator("#camera-modal").getAttribute("data-open"), "true");
  });
});

for (const viewport of [
  { width: 1920, height: 1080 },
  { width: 1536, height: 864 },
  { width: 1620, height: 1337 },
]) {
  test(`dashboard fits ${viewport.width}x${viewport.height}`, async () => {
    await withPage(async (page) => {
      const overflow = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - innerWidth,
        y: document.documentElement.scrollHeight - innerHeight,
      }));
      assert.ok(overflow.x <= 1 && overflow.y <= 1, `viewport overflow: ${JSON.stringify(overflow)}`);
      const stage = await page.locator("#dashboard-stage").boundingBox();
      assert.ok(stage, "dashboard stage should be visible");
      const centerDelta = Math.abs(stage.x + stage.width / 2 - viewport.width / 2);
      assert.ok(centerDelta <= 1, `dashboard is not horizontally centered: ${centerDelta}px`);
    }, viewport);
  });
}
