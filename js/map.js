const FALLBACK_URL = "assets/map/tuanfeng-fallback.svg";
const COUNTY_VIEW = { center: [30.65, 114.98], zoom: 10 };

function dispatchBasemapError(element, detail) {
  element.dispatchEvent(new CustomEvent("basemaperror", { bubbles: true, detail }));
}

export function createDashboardMap({ element, countyBoundary, regions, points, onRegionSelect, onPointSelect, onBasemapStatus }) {
  if (!element) throw new Error("Map element is required");
  const fallback = document.createElement("div");
  fallback.className = "map-fallback offline-map";
  fallback.style.backgroundImage = `url('${FALLBACK_URL}')`;
  fallback.setAttribute("aria-label", "团风县离线示意底图");
  fallback.hidden = true;
  element.prepend(fallback);
  element.dataset.selectedRegion = "";

  let destroyed = false;
  let map = null;
  let tileLayer = null;
  let regionLayer = null;
  let pointLayer = null;
  let selectedRegionId = null;
  let visibleLayerIds = new Set(points.map(({ type }) => type));
  let tileErrors = 0;
  let loadedTiles = 0;
  let loadingTimer = null;
  const markerById = new Map();
  const polygonById = new Map();

  const setStatus = (status, reason = "") => {
    if (destroyed) return;
    element.dataset.basemapStatus = status;
    fallback.hidden = status !== "offline";
    fallback.classList.toggle("is-visible", status === "offline");
    onBasemapStatus?.(status, reason);
    if (status === "offline") dispatchBasemapError(element, { status, reason });
  };

  if (!window.L) {
    setStatus("offline", "leaflet-unavailable");
    return createUnavailableAdapter(element, setStatus);
  }

  map = window.L.map(element, { zoomControl: false, attributionControl: true, preferCanvas: true })
    .setView(COUNTY_VIEW.center, COUNTY_VIEW.zoom);
  const token = window.TIANDITU_CONFIG?.token;
  const subdomains = ["t0", "t1", "t2", "t3", "t4", "t5", "t6", "t7"];
  tileLayer = window.L.layerGroup();
  const vectorLayer = window.L.tileLayer(`https://{s}.tianditu.gov.cn/DataServer?T=vec_w&x={x}&y={y}&l={z}&tk=${encodeURIComponent(token || "")}`, {
    maxZoom: 18, subdomains, crossOrigin: true,
    attribution: '&copy; <a href="https://www.tianditu.gov.cn/">天地图</a>',
  });
  const labelLayer = window.L.tileLayer(`https://{s}.tianditu.gov.cn/DataServer?T=cva_w&x={x}&y={y}&l={z}&tk=${encodeURIComponent(token || "")}`, {
    maxZoom: 18, subdomains, crossOrigin: true,
  });
  loadingTimer = window.setTimeout(() => {
    if (!loadedTiles) setStatus("offline", "tile-timeout");
  }, 7000);
  vectorLayer.on("tileload", () => {
    loadedTiles += 1;
    if (loadedTiles === 1) { window.clearTimeout(loadingTimer); setStatus("online"); }
  });
  vectorLayer.on("tileerror", () => {
    tileErrors += 1;
    if (tileErrors >= 4 && !loadedTiles) setStatus("offline", "tile-errors");
  });
  labelLayer.on("tileerror", () => { tileErrors += 1; });
  vectorLayer.addTo(tileLayer);
  labelLayer.addTo(tileLayer);
  tileLayer.addTo(map);
  addBasemapTint(map);

  if (countyBoundary?.geometry?.coordinates?.[0]) addCountySpotlight(map, countyBoundary);

  const allFeatures = regions.map((region) => ({
    ...region.geojson, properties: { ...(region.geojson.properties || {}), id: region.id, name: region.name },
  }));
  regionLayer = window.L.geoJSON({ type: "FeatureCollection", features: allFeatures }, {
    style: (feature) => regionStyle(feature.properties.id, selectedRegionId),
    onEachFeature: (feature, layer) => {
      const region = regions.find(({ id }) => id === feature.properties.id);
      polygonById.set(region.id, layer);
      layer.bindTooltip(`<strong>${region.name}</strong><br>设施 ${region.stats.facilities} · 告警 ${region.stats.warnings}`, { sticky: true });
      layer.on({
        mouseover: () => {
          if (region.id === selectedRegionId) layer.setStyle({ weight: 4, fillOpacity: .38 });
        },
        mouseout: () => layer.setStyle(regionStyle(region.id, selectedRegionId)),
        click: () => onRegionSelect?.(region.id),
      });
    },
  }).addTo(map);

  pointLayer = window.L.layerGroup().addTo(map);
  renderPoints();
  addMotionOverlays(map);
  map.fitBounds(regionLayer.getBounds(), { padding: [30, 30] });

  function renderPoints() {
    pointLayer.clearLayers(); markerById.clear();
    points.filter(({ type }) => visibleLayerIds.has(type)).forEach((point) => {
      const marker = window.L.marker([point.lat, point.lng], {
        icon: window.L.divIcon({
          className: "facility-marker-shell", iconSize: [34, 42], iconAnchor: [17, 38],
          html: `<button class="facility-marker status-${point.status}" data-point-id="${point.id}" data-point-type="${point.type}" aria-label="${point.name}"><i class="facility-pin" style="--pin:${pointColor(point.type)}"><span>${pointGlyph(point.type)}</span></i></button>`,
        }),
        keyboard: true,
      });
      marker.bindTooltip(`<strong>${point.name}</strong><br>${point.metric} · ${statusLabel(point.status)}`, { direction: "top", offset: [0, -28] });
      marker.on("click", () => onPointSelect?.(point.id));
      marker.addTo(pointLayer); markerById.set(point.id, marker);
    });
  }

  return {
    setVisibleLayers(ids) { visibleLayerIds = new Set(ids); renderPoints(); },
    focusRegion(id) {
      selectedRegionId = id || null;
      element.dataset.selectedRegion = selectedRegionId || "";
      regionLayer.setStyle((feature) => regionStyle(feature.properties.id, selectedRegionId));
      if (!id) return this.resetView();
      const layer = polygonById.get(id); if (layer) map.flyToBounds(layer.getBounds(), { padding: [90, 90], maxZoom: 12, duration: .75 });
    },
    focusPoint(id) {
      const marker = markerById.get(id); if (!marker) return;
      const point = points.find((item) => item.id === id);
      selectedRegionId = point?.regionId || null;
      element.dataset.selectedRegion = selectedRegionId || "";
      regionLayer.setStyle((feature) => regionStyle(feature.properties.id, selectedRegionId));
      map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 13), { duration: .7 });
      marker.openTooltip();
    },
    zoomIn() { map.zoomIn(); },
    zoomOut() { map.zoomOut(); },
    resetView() {
      selectedRegionId = null;
      element.dataset.selectedRegion = "";
      regionLayer.setStyle((feature) => regionStyle(feature.properties.id, null));
      map.flyToBounds(regionLayer.getBounds(), { padding: [30, 30], duration: .75 });
    },
    zoomIn() { map.zoomIn(); },
    zoomOut() { map.zoomOut(); },
    invalidateSize() { map.invalidateSize(); },
    destroy() { destroyed = true; window.clearTimeout(loadingTimer); map.remove(); fallback.remove(); },
  };
}

function regionStyle(id, selectedId) {
  const selected = id === selectedId;
  return {
    color: selected ? "#35d8ff" : "transparent",
    weight: selected ? 4 : 0,
    opacity: selected ? 1 : 0,
    fillColor: "#0b9ed0",
    fillOpacity: selected ? .30 : 0,
  };
}

function addBasemapTint(map) {
  const pane = map.createPane("basemapTintPane");
  pane.style.zIndex = 250;
  pane.style.pointerEvents = "none";
  const tint = document.createElement("div");
  tint.className = "basemap-blue-tint";
  pane.append(tint);
}

function statusLabel(status) {
  return ({ normal: "正常", warning: "预警", alarm: "告警", offline: "离线" })[status] || status;
}

function addMotionOverlays(map) {
  const pane = map.createPane("motionPane"); pane.style.zIndex = 390; pane.style.pointerEvents = "none";
  window.L.polyline([[30.53, 114.78], [30.59, 114.88], [30.64, 114.98], [30.71, 115.16]], { pane: "motionPane", className: "water-flow water-flow-line", color: "#22b6de", weight: 4, opacity: .7 }).addTo(map);
  window.L.polyline([[30.56, 114.79], [30.62, 114.94], [30.69, 115.13]], { pane: "motionPane", className: "patrol-route", color: "#ffc14d", weight: 2, opacity: .8, dashArray: "3 12" }).addTo(map);
}

function addCountySpotlight(map, boundary) {
  const hole = boundary.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
  const world = [[-85, -180], [-85, 180], [85, 180], [85, -180]];
  const maskPane = map.createPane("countyMaskPane");
  maskPane.style.zIndex = 340;
  maskPane.style.pointerEvents = "none";
  const borderPane = map.createPane("countyBorderPane");
  borderPane.style.zIndex = 405;
  borderPane.style.pointerEvents = "none";
  window.L.polygon([world, hole], { pane: "countyMaskPane", stroke: false, fillColor: "#d9e3e8", fillOpacity: .58, fillRule: "evenodd", interactive: false }).addTo(map);
  window.L.polyline([...hole, hole[0]], { pane: "countyBorderPane", className: "county-boundary-glow", color: "#007da8", weight: 5, opacity: .98, interactive: false }).addTo(map);
  const bounds = window.L.latLngBounds(hole);
  const labelPosition = [bounds.getNorth() + .016, bounds.getCenter().lng];
  window.L.marker(labelPosition, { pane: "countyBorderPane", interactive: false, icon: window.L.divIcon({ className: "county-name-label", html: "<span>团风县</span><small>TUANFENG COUNTY</small>", iconSize: [150, 48], iconAnchor: [75, 24] }) }).addTo(map);
}

function pointColor(type) {
  return ({ reservoir: "#0789d1", embankment: "#8c63d7", pump: "#00a782", flood: "#ef9b26", fire: "#e65b43", emergency: "#d93b55" })[type] || "#087fa0";
}

function pointGlyph(type) {
  return ({ reservoir: "库", embankment: "堤", pump: "泵", flood: "洪", fire: "火", emergency: "应" })[type] || "点";
}

function createUnavailableAdapter(element) {
  return {
    setVisibleLayers() {}, focusRegion() {}, focusPoint() {}, resetView() {}, invalidateSize() {}, zoomIn() {}, zoomOut() {},
    destroy() { element.querySelector(".map-fallback")?.remove(); },
  };
}
