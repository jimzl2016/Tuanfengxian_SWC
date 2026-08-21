import { cameras, countyBoundary, createInitialState, layers, points, regions, topics } from "./data.js";
import { createDashboardMap } from "./map.js";
import { createMonitoringController } from "./monitoring.js";

const $ = (selector) => document.querySelector(selector);
const state = createInitialState();
let mapController;
let monitoringController;

const statusText = { normal: "运行正常", warning: "存在预警", alarm: "紧急告警", offline: "设备离线" };
const typeName = Object.fromEntries(layers.map((item) => [item.id, item.name]));
const typeIcon = Object.fromEntries(layers.map((item) => [item.id, item.icon]));

function setState(patch, render = true) {
  Object.assign(state, patch);
  if (render) renderDashboard();
}

function renderDashboard() {
  renderTopics();
  renderLayers();
  renderRegions();
  renderSummary();
  renderDetail();
}

function renderTopics() {
  $("#topic-nav").innerHTML = topics.map((topic) => `
    <button data-topic-id="${topic.id}" class="${state.activeTopic === topic.id ? "active" : ""}" aria-pressed="${state.activeTopic === topic.id}">${topic.name}</button>
  `).join("");
}

function renderLayers() {
  $("#layer-list").innerHTML = layers.map((layer) => {
    const enabled = state.visibleLayerIds.includes(layer.id);
    const count = points.filter((point) => point.type === layer.id).length;
    return `<button class="layer-toggle" data-layer-id="${layer.id}" aria-pressed="${enabled}" style="--layer-color:${layer.color}">
      <i class="layer-symbol">${layer.icon}</i><span>${layer.name}</span><b class="layer-count">${count}</b>
    </button>`;
  }).join("");
}

function renderRegions() {
  $("#region-strip").innerHTML = `<button data-region-id="all" class="${state.selectedRegionId ? "" : "active"}">团风全县<small>${points.length}</small></button>${regions.map((region) => `
    <button data-region-id="${region.id}" class="${state.selectedRegionId === region.id ? "active" : ""}">${region.name}<small>${points.filter((point) => point.regionId === region.id).length}</small></button>
  `).join("")}`;
}

function renderSummary() {
  const visible = points.filter((point) => state.visibleLayerIds.includes(point.type));
  const alarms = visible.filter((point) => ["warning", "alarm", "offline"].includes(point.status)).length;
  $("#system-summary").innerHTML = `
    <div class="summary-cell"><b>${visible.length}</b><small>可见设备</small></div>
    <div class="summary-cell"><b>${alarms}</b><small>异常事件</small></div>`;
  $("#online-count").textContent = points.filter((point) => point.status !== "offline").length;
}

function renderDetail() {
  const drawer = $("#detail-drawer");
  const point = points.find((item) => item.id === state.selectedPointId);
  const region = regions.find((item) => item.id === state.selectedRegionId);
  drawer.dataset.open = String(Boolean(point || region));
  if (!point && !region) return;
  if (point) {
    const owner = regions.find((item) => item.id === point.regionId);
    $("#detail-eyebrow").textContent = `${typeName[point.type]}设备 · FACILITY`;
    $("#detail-title").textContent = point.name;
    $("#detail-content").innerHTML = `<div class="detail-grid">
      <div class="detail-metric"><b>${point.metric.split(" ").at(-1)}</b><small>${point.metric.split(" ")[0]}</small></div>
      <div class="detail-metric"><b>${owner?.name || "团风县"}</b><small>所属区域</small></div>
    </div><div class="detail-status"><span>当前状态</span><b>${statusText[point.status]}</b></div>
    <div class="detail-status"><span>数据更新时间</span><b>${point.updatedAt}</b></div>
    <button class="watch-camera" data-camera-id="${point.cameraId}">查看关联监控</button>`;
    return;
  }
  $("#detail-eyebrow").textContent = "乡镇态势 · REGION";
  $("#detail-title").textContent = region.name;
  $("#detail-content").innerHTML = `<div class="detail-grid">
    <div class="detail-metric"><b>${region.stats.facilities}</b><small>设施总数</small></div>
    <div class="detail-metric"><b>${region.stats.onlineRate}%</b><small>在线率</small></div>
    <div class="detail-metric"><b>${region.stats.warnings}</b><small>预警事件</small></div>
    <div class="detail-metric"><b>${points.filter((item) => item.regionId === region.id).length}</b><small>地图点位</small></div>
  </div><div class="detail-status"><span>区域运行态势</span><b>${statusText[region.status]}</b></div>`;
}

function selectRegion(id) {
  if (!id || id === "all" || id === state.selectedRegionId) return resetView();
  setState({ selectedRegionId: id, selectedPointId: null });
  mapController.focusRegion(id);
}

function selectPoint(id) {
  const point = points.find((item) => item.id === id);
  if (!point) return;
  setState({ selectedPointId: id, selectedRegionId: point.regionId });
  mapController.focusPoint(id);
}

function resetView() {
  setState({ selectedRegionId: null, selectedPointId: null });
  mapController?.resetView();
}

function updateBasemapStatus(status) {
  const normalized = status === "offline" ? "fallback" : status;
  state.basemapStatus = normalized;
  const node = $("#basemap-status");
  node.dataset.status = normalized;
  node.querySelector("b").textContent = normalized === "online" ? "OpenStreetMap 在线底图" : normalized === "fallback" ? "离线示意底图" : "在线地图接入中";
}

function bindEvents() {
  $("#topic-nav").addEventListener("click", (event) => {
    const button = event.target.closest("[data-topic-id]");
    if (!button) return;
    const topic = topics.find((item) => item.id === button.dataset.topicId);
    setState({ activeTopic: topic.id, visibleLayerIds: [...topic.layerIds] });
    mapController.setVisibleLayers(state.visibleLayerIds);
  });
  $("#layer-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-layer-id]");
    if (!button) return;
    const visible = new Set(state.visibleLayerIds);
    visible.has(button.dataset.layerId) ? visible.delete(button.dataset.layerId) : visible.add(button.dataset.layerId);
    setState({ visibleLayerIds: [...visible], activeTopic: null });
    mapController.setVisibleLayers(state.visibleLayerIds);
  });
  $("#region-strip").addEventListener("click", (event) => {
    const button = event.target.closest("[data-region-id]");
    if (button) selectRegion(button.dataset.regionId);
  });
  $("#detail-close").addEventListener("click", resetView);
  $("#reset-view").addEventListener("click", resetView);
  $("#zoom-in").addEventListener("click", () => mapController.zoomIn?.());
  $("#zoom-out").addEventListener("click", () => mapController.zoomOut?.());
  $("#detail-content").addEventListener("click", (event) => {
    const button = event.target.closest("[data-camera-id]");
    if (button) monitoringController.openCamera(button.dataset.cameraId);
  });
  $("#mute-all").addEventListener("click", (event) => {
    const next = event.currentTarget.getAttribute("aria-pressed") !== "true";
    monitoringController.setMuted(next);
    event.currentTarget.setAttribute("aria-pressed", String(next));
    event.currentTarget.textContent = next ? "静音播放" : "声音开启";
  });
  $("#fullscreen-button").addEventListener("click", async () => {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    else await document.exitFullscreen?.();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("#camera-modal").dataset.open !== "true") resetView();
  });
}

function fitStage() {
  const scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  $("#dashboard-stage").style.setProperty("--scale", scale.toFixed(4));
  mapController?.invalidateSize();
}

function tick() {
  const now = new Date();
  const time = now.toLocaleTimeString("zh-CN", { hour12: false });
  $("#clock-time").textContent = time;
  $("#clock-date").textContent = now.toLocaleDateString("zh-CN").replaceAll("/", "/");
  $("#update-time").textContent = time;
  $("#camera-modal-time").textContent = time;
}

function start() {
  renderDashboard();
  mapController = createDashboardMap({
    element: $("#map"), countyBoundary, regions, points,
    onRegionSelect: selectRegion,
    onPointSelect: selectPoint,
    onBasemapStatus: updateBasemapStatus,
  });
  monitoringController = createMonitoringController({
    cameras, grid: $("#monitor-grid"), tabs: $("#camera-groups"), modal: $("#camera-modal"),
    modalBody: $("#camera-modal-content"), modalTitle: $("#camera-modal-title"), modalClose: $("#camera-modal-close"),
    onCameraChange: ({ group, cameraId }) => { state.cameraGroup = group; state.expandedCameraId = cameraId; },
  });
  bindEvents(); fitStage(); tick();
  addEventListener("resize", fitStage);
  setInterval(tick, 1000);
}

start();
