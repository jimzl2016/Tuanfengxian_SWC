const GROUP_LABELS = Object.freeze({
  jushui: "举水监控",
  xiangshuitan: "响水潭水库",
  longtanhe: "龙潭河水库",
  fengjiadun: "冯家墩泵站",
  bahe: "巴河监控",
  wuguihe: "五桂河监控",
  all: "全部监控",
  reservoir: "水库",
  river: "河道",
  town: "乡镇",
  pump: "泵站",
  embankment: "堤防",
  dike: "堤防",
  flood: "山洪",
  fire: "防火",
  emergency: "应急",
});

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "'": "&#39;",
  '"': "&quot;",
})[char]);

const cameraId = (camera) => String(camera.id ?? camera.cameraId ?? "");
const cameraGroup = (camera) => String(camera.group ?? camera.type ?? "all");
const cameraName = (camera) => camera.name ?? camera.title ?? "未命名监控";
const cameraSource = (camera) => camera.src ?? camera.video ?? camera.url ?? "";

function timestamp() {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

function simulatedFeed(camera, index, message = "模拟信号") {
  return `<div class="simulated-feed monitoring-fallback" role="img" aria-label="${escapeHtml(cameraName(camera))}模拟监控画面">
    <div class="monitoring-scene monitoring-scene-${index % 3}" aria-hidden="true"><i></i><i></i><i></i></div>
    <span class="monitoring-scanline" aria-hidden="true"></span>
    <span class="monitoring-signal">${escapeHtml(message)}</span>
    <time class="feed-time monitoring-time">${timestamp()}</time>
    <span class="feed-status monitoring-rec"><i></i> REC</span>
  </div>`;
}

function videoMarkup(camera) {
  const source = cameraSource(camera);
  if (!source) return "";
  return `<video src="${escapeHtml(source)}" muted loop playsinline autoplay preload="metadata" aria-label="${escapeHtml(cameraName(camera))}监控画面"></video>`;
}

/**
 * Render and coordinate the dashboard monitoring strip.
 * Required: cameras and grid. Tabs/modal elements are optional.
 */
export function createMonitoringController({
  cameras = [],
  grid,
  tabs = null,
  modal = null,
  modalBody = null,
  modalTitle = null,
  modalClose = null,
  initialGroup = "all",
  onCameraChange = () => {},
} = {}) {
  if (!(grid instanceof Element)) throw new TypeError("Monitoring grid element is required");

  const records = cameras.slice(0, 6);
  let group = initialGroup;
  let muted = true;
  let expandedCameraId = null;
  let clockTimer;

  const groups = ["all", ...new Set(records.map(cameraGroup).filter((value) => value !== "all"))];

  function visibleCameras() {
    return group === "all" ? records : records.filter((camera) => cameraGroup(camera) === group);
  }

  function renderTabs() {
    if (!tabs) return;
    tabs.innerHTML = groups.map((id) => {
      const count = id === "all" ? records.length : records.filter((camera) => cameraGroup(camera) === id).length;
      return `<button class="monitor-tab${group === id ? " is-active" : ""}" type="button" data-camera-group="${escapeHtml(id)}" aria-pressed="${group === id}"><span>${escapeHtml(GROUP_LABELS[id] ?? id)}</span><b>${count}</b></button>`;
    }).join("");
  }

  function renderCard(camera, index) {
    const id = cameraId(camera);
    const source = videoMarkup(camera);
    const media = source || simulatedFeed(camera, index, "演示信号");
    return `<article class="monitor-card" data-camera-id="${escapeHtml(id)}" data-camera-group="${escapeHtml(cameraGroup(camera))}">
      <div class="monitor-media">${media}</div>
      <div class="monitor-tools">
        <button class="video-tool video-play" type="button" data-monitor-action="toggle-play" aria-label="暂停${escapeHtml(cameraName(camera))}" title="播放或暂停">Ⅱ</button>
        <button class="video-tool video-expand" type="button" data-monitor-action="expand" aria-label="放大${escapeHtml(cameraName(camera))}" title="放大">⛶</button>
      </div>
      <div class="monitor-label"><strong>${String(index + 1).padStart(2, "0")} · ${escapeHtml(cameraName(camera))}</strong><span><i></i> LIVE</span></div>
      <time class="monitoring-card-time monitoring-time">${timestamp()}</time>
    </article>`;
  }

  function installVideo(video, camera, index) {
    video.muted = muted;
    video.defaultMuted = muted;
    video.loop = true;
    video.playsInline = true;
    video.addEventListener("error", () => {
      video.closest(".monitor-media")?.replaceChildren(document.createRange().createContextualFragment(simulatedFeed(camera, index, "信号中断 · 模拟画面")));
    }, { once: true });
    video.play().catch(() => {
      const card = video.closest(".monitor-card");
      card?.classList.add("is-paused");
      const button = card?.querySelector('[data-monitor-action="toggle-play"]');
      if (button) {
        button.textContent = "▶";
        button.setAttribute("aria-label", `播放${cameraName(camera)}`);
      }
    });
  }

  function render() {
    renderTabs();
    const visible = visibleCameras();
    grid.innerHTML = visible.length
      ? visible.map(renderCard).join("")
      : '<p class="monitor-empty">当前分组暂无监控信号</p>';
    grid.querySelectorAll("video").forEach((video, index) => installVideo(video, visible[index], index));
  }

  function findCamera(id) {
    return records.find((camera) => cameraId(camera) === String(id));
  }

  function closeModal({ notify = true } = {}) {
    if (!modal || !expandedCameraId) return;
    modalBody?.replaceChildren();
    modal.dataset.open = "false";
    modal.setAttribute("aria-hidden", "true");
    if (typeof modal.close === "function" && modal.open) modal.close();
    expandedCameraId = null;
    if (notify) onCameraChange({ cameraId: null, group, expanded: false });
  }

  function openCamera(id) {
    const camera = findCamera(id);
    if (!camera || !modal) return false;
    expandedCameraId = cameraId(camera);
    if (modalTitle) modalTitle.textContent = cameraName(camera);
    if (modalBody) {
      const index = records.indexOf(camera);
      modalBody.innerHTML = `<div class="monitor-modal-media">${videoMarkup(camera) || simulatedFeed(camera, index, "演示信号")}</div>`;
      const video = modalBody.querySelector("video");
      if (video) installVideo(video, camera, index);
    }
    modal.dataset.open = "true";
    modal.setAttribute("aria-hidden", "false");
    if (typeof modal.showModal === "function" && !modal.open) modal.showModal();
    onCameraChange({ cameraId: expandedCameraId, group, expanded: true });
    return true;
  }

  function setGroup(nextGroup) {
    group = groups.includes(nextGroup) ? nextGroup : "all";
    render();
    onCameraChange({ cameraId: expandedCameraId, group, expanded: Boolean(expandedCameraId) });
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    const videos = [
      ...grid.querySelectorAll(".monitor-card video"),
      ...(modalBody?.querySelectorAll(".monitor-modal-media video") ?? []),
    ];
    videos.forEach((video) => {
      video.muted = muted;
    });
    return muted;
  }

  function togglePlay(card) {
    const video = card.querySelector("video");
    if (!video) return;
    const button = card.querySelector('[data-monitor-action="toggle-play"]');
    if (video.paused) {
      video.play().catch(() => {});
      card.classList.remove("is-paused");
      button.textContent = "Ⅱ";
      button.setAttribute("aria-label", `暂停${video.getAttribute("aria-label") ?? "监控"}`);
    } else {
      video.pause();
      card.classList.add("is-paused");
      button.textContent = "▶";
      button.setAttribute("aria-label", `播放${video.getAttribute("aria-label") ?? "监控"}`);
    }
  }

  function handleGridClick(event) {
    const card = event.target.closest(".monitor-card");
    if (!card) return;
    const action = event.target.closest("[data-monitor-action]")?.dataset.monitorAction;
    if (action === "toggle-play") togglePlay(card);
    if (action === "expand" || !action) openCamera(card.dataset.cameraId);
  }

  function handleTabsClick(event) {
    const button = event.target.closest("[data-camera-group]");
    if (button) setGroup(button.dataset.cameraGroup);
  }

  function handleKeydown(event) {
    if (event.key === "Escape") closeModal();
  }

  function handleModalClick(event) {
    if (event.target === modal) closeModal();
  }

  grid.addEventListener("click", handleGridClick);
  tabs?.addEventListener("click", handleTabsClick);
  modalClose?.addEventListener("click", closeModal);
  modal?.addEventListener("click", handleModalClick);
  document.addEventListener("keydown", handleKeydown);

  render();
  clockTimer = window.setInterval(() => {
    const timeElements = [
      ...grid.querySelectorAll(".monitoring-time"),
      ...(modalBody?.querySelectorAll(".monitoring-time") ?? []),
    ];
    timeElements.forEach((element) => {
      element.textContent = timestamp();
    });
  }, 1000);

  return Object.freeze({
    setGroup,
    setMuted,
    openCamera,
    closeModal,
    refresh: render,
    getState: () => ({ group, muted, expandedCameraId }),
    destroy() {
      window.clearInterval(clockTimer);
      grid.removeEventListener("click", handleGridClick);
      tabs?.removeEventListener("click", handleTabsClick);
      modalClose?.removeEventListener("click", closeModal);
      modal?.removeEventListener("click", handleModalClick);
      document.removeEventListener("keydown", handleKeydown);
      closeModal({ notify: false });
      grid.replaceChildren();
    },
  });
}
