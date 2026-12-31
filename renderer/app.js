'use strict';

const api = window.nezha;
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const keyed = window.NezhaKeyed;
const pillCarouselCore = window.NezhaPillCarousel;
const brandIcons = window.NezhaBrandIcons;
const flagIcons = window.NezhaFlagIcons;

let view = null;
let activeTab = 'servers';
let activeGroup = 'all';
let searchQuery = '';
let searchComposing = false;
const expandedCards = new Set();
let loginMode = 'password';
let drawerWasOpen = false;
let loggingIn = false;
let refreshing = false;
let cardSequence = 0;
const groupViews = new Map();
const cardViews = new Map();
let pillHovered = false;
let pillDragging = false;
let windowHidden = false;
let clockTimer = 0;
let morphTimer = 0;
let pendingRender = false;
let lastDockVisual = null;
let updateView = null;
let updateBannerDismissed = '';
let updateSourceDirty = false;
const MAX_TOASTS = 3;
const toastTimers = new Map();
const MORPH_GATE_MS = 280;
const SCROLL_SETTLE_MS = 140;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 17.4;
const pillCarousel = {
  frames: [],
  index: 0,
  key: '',
  timer: null,
  running: false,
  showProgress: false
};

const el = {
  body: document.body,
  siteChip: $('#siteChip'),
  siteOrb: $('#siteOrb'),
  siteName: $('#siteName'),
  btnRefresh: $('#btnRefresh'),
  btnTheme: $('#btnTheme'),
  themeIcon: $('#themeIcon'),
  btnSettings: $('#btnSettings'),
  btnHide: $('#btnHide'),
  heroEyebrow: $('#heroEyebrow'),
  heroNumber: $('#heroNumber'),
  heroOnline: $('#heroOnline'),
  heroDenom: $('#heroDenom'),
  heroCaption: $('#heroCaption'),
  clock: $('#clock'),
  wsBadge: $('#wsBadge'),
  wsLabel: $('#wsLabel'),
  updatedAt: $('#updatedAt'),
  inSpeed: $('#inSpeed'),
  outSpeed: $('#outSpeed'),
  inTotal: $('#inTotal'),
  outTotal: $('#outTotal'),
  statusBanner: $('#statusBanner'),
  bannerIconUse: $('#bannerIcon use'),
  bannerTitle: $('#bannerTitle'),
  bannerDetail: $('#bannerDetail'),
  tabServers: $('#tabServers'),
  tabServices: $('#tabServices'),
  serverCount: $('#serverCount'),
  serviceCount: $('#serviceCount'),
  searchInput: $('#searchInput'),
  searchClear: $('#searchClear'),
  groupRow: $('#groupRow'),
  scrollShell: $('#scrollShell'),
  scroller: $('#scroller'),
  list: $('#list'),
  cards: $('#cards'),
  listState: $('#listState'),
  scrollHint: $('.scroll-hint'),
  dockPinBtn: $('#dockPinBtn'),
  pill: $('#pill'),
  pillGrip: $('#pillGrip'),
  pillBadge: $('#pillBadge'),
  pillView: $('#pillView'),
  pillSite: $('#pillSite'),
  pillFlag: $('#pillFlag'),
  pillName: $('#pillName'),
  pillSub: $('#pillSub'),
  pillLiveText: $('#pillLiveText'),
  pillSpeed: $('#pillSpeed'),
  pillGauge: $('#pillGauge'),
  pillGaugeArc: $('#pillGaugeArc'),
  pillGaugeLabel: $('#pillGaugeLabel'),
  pillGaugeValue: $('#pillGaugeValue'),
  pillProgress: $('#pillProgress'),
  drawerScrim: $('#drawerScrim'),
  drawer: $('#drawer'),
  drawerBack: $('#drawerBack'),
  drawerScroll: $('#drawerScroll'),
  loginForm: $('#loginForm'),
  authState: $('#authState'),
  baseUrlInput: $('#baseUrlInput'),
  modePassword: $('#modePassword'),
  modeToken: $('#modeToken'),
  usernameField: $('#usernameField'),
  usernameInput: $('#usernameInput'),
  passwordField: $('#passwordField'),
  passwordInput: $('#passwordInput'),
  tokenField: $('#tokenField'),
  tokenInput: $('#tokenInput'),
  loginError: $('#loginError'),
  loginSubmit: $('#loginSubmit'),
  formNote: $('#formNote'),
  themeOptions: $$('.theme-option'),
  pillMetricOptions: $$('.metric-choice'),
  edgeDockToggle: $('#edgeDockToggle'),
  topmostToggle: $('#topmostToggle'),
  dockPinToggle: $('#dockPinToggle'),
  autoLaunchToggle: $('#autoLaunchToggle'),
  notifyToggle: $('#notifyToggle'),
  accountLabel: $('#accountLabel'),
  accountDetail: $('#accountDetail'),
  logoutBtn: $('#logoutBtn'),
  quitBtn: $('#quitBtn'),
  updateBanner: $('#updateBanner'),
  updateBannerTitle: $('#updateBannerTitle'),
  updateBannerDetail: $('#updateBannerDetail'),
  updateBannerAction: $('#updateBannerAction'),
  updateBannerDismiss: $('#updateBannerDismiss'),
  updateVersion: $('#updateVersion'),
  updateStatusDot: $('#updateStatusDot'),
  updateStatusText: $('#updateStatusText'),
  updateStatusDetail: $('#updateStatusDetail'),
  updateProgressWrap: $('#updateProgressWrap'),
  updateProgressBar: $('#updateProgressBar'),
  updateNotes: $('#updateNotes'),
  updateActionBtn: $('#updateActionBtn'),
  updateSourceBox: $('#updateSourceBox'),
  updateSourceInput: $('#updateSourceInput'),
  updateSourceSave: $('#updateSourceSave'),
  updateSourceReset: $('#updateSourceReset'),
  toastHost: $('#toastHost')
};

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function setText(node, value) {
  const next = String(value == null ? '' : value);
  if (node && node.textContent !== next) node.textContent = next;
}

function setAttr(node, name, value) {
  const next = String(value);
  if (node && node.getAttribute(name) !== next) node.setAttribute(name, next);
}

function setClass(node, name, enabled) {
  if (node && node.classList.contains(name) !== !!enabled) node.classList.toggle(name, !!enabled);
}

function setChecked(node, checked) {
  if (node && node.checked !== !!checked) node.checked = !!checked;
}

function fmtBytes(value, suffix = '') {
  let n = Math.max(0, safeNumber(value));
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  const digits = i === 0 ? 0 : (n >= 100 ? 0 : (n >= 10 ? 1 : 2));
  return `${n.toFixed(digits)} ${units[i]}${suffix}`;
}

function fmtSpeed(value) {
  return `${fmtBytes(value)}/s`;
}

function fmtCompactSpeed(value) {
  let n = Math.max(0, safeNumber(value));
  const units = ['B', 'K', 'M', 'G', 'T'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  const digits = i === 0 ? 0 : (n >= 100 ? 0 : 1);
  return `${n.toFixed(digits)}${units[i]}`;
}

function fmtDuration(seconds) {
  let s = Math.max(0, Math.floor(safeNumber(seconds)));
  if (!s) return '刚刚';
  const days = Math.floor(s / 86400);
  s %= 86400;
  const hours = Math.floor(s / 3600);
  s %= 3600;
  const minutes = Math.floor(s / 60);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  if (hours > 0) return `${hours} 小时 ${minutes} 分`;
  return `${minutes} 分钟`;
}

function fmtTime(timestamp) {
  const time = safeNumber(timestamp);
  if (!time) return '尚未同步';
  const d = new Date(time);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} 更新`;
}

function formatClock() {
  if (isDomGated()) return;
  const d = new Date();
  el.clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function serversOnline(list) {
  return (list || []).filter(server => server && server.online).length;
}

function averageCpu(list) {
  const online = (list || []).filter(server => server && server.online);
  if (!online.length) return 0;
  return online.reduce((sum, server) => sum + safeNumber(server.cpu), 0) / online.length;
}

function totalSpeed(list) {
  return (list || []).reduce((sum, server) => sum + safeNumber(server.netInSpeed) + safeNumber(server.netOutSpeed), 0);
}

function syncClockTimer() {
  const shouldRun = !windowHidden && !!view && (!view.dock.docked || !!view.dock.expanded);
  if (shouldRun) {
    formatClock();
    if (!clockTimer) clockTimer = setInterval(formatClock, 1000);
  } else if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = 0;
  }
}

function clearMorphTimer() {
  if (morphTimer) clearTimeout(morphTimer);
  morphTimer = 0;
}

function morphGateActive() {
  return morphTimer !== 0;
}

function isScrolling() {
  return el.body.classList.contains('is-scrolling');
}

function isDomGated() {
  return morphGateActive() || isScrolling();
}

function flushDeferredRender() {
  if (isDomGated() || !view) return;
  const dirty = pendingRender;
  pendingRender = false;
  formatClock();
  if (dirty) renderAll();
}

function syncMorphState(docked, expanded) {
  const previous = lastDockVisual;
  lastDockVisual = { docked: !!docked, expanded: !!expanded };
  if (!previous) {
    clearMorphTimer();
    setClass(el.body, 'morph-expanding', false);
    setClass(el.body, 'morph-collapsing', false);
    return;
  }
  const was = previous.docked ? (previous.expanded ? 'expanded' : 'collapsed') : 'free';
  const now = docked ? (expanded ? 'expanded' : 'collapsed') : 'free';
  if (was === 'expanded' && now === 'collapsed') {
    clearMorphTimer();
    setClass(el.body, 'morph-expanding', false);
    setClass(el.body, 'morph-collapsing', true);
    morphTimer = setTimeout(() => {
      morphTimer = 0;
      setClass(el.body, 'morph-collapsing', false);
      flushDeferredRender();
    }, MORPH_GATE_MS);
    return;
  }
  if (was === 'collapsed' && now === 'expanded') {
    clearMorphTimer();
    setClass(el.body, 'morph-collapsing', false);
    setClass(el.body, 'morph-expanding', true);
    morphTimer = setTimeout(() => {
      morphTimer = 0;
      setClass(el.body, 'morph-expanding', false);
      flushDeferredRender();
    }, MORPH_GATE_MS);
    return;
  }
  if (was !== now) {
    clearMorphTimer();
    setClass(el.body, 'morph-collapsing', false);
    setClass(el.body, 'morph-expanding', false);
  }
}

function setWindowHidden(hidden) {
  const next = !!hidden;
  if (windowHidden === next) return;
  windowHidden = next;
  setClass(el.body, 'window-hidden', next);
  if (next) {
    cancelInertia();
    if (scrollRaf) cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
    scrollLastTime = 0;
    cancelDrawerScroll();
    if (wheelSettleTimer) clearTimeout(wheelSettleTimer);
    wheelSettleTimer = 0;
    if (hintHideTimer) clearTimeout(hintHideTimer);
    hintHideTimer = 0;
    el.scrollHint.classList.remove('visible');
  }
  syncClockTimer();
  syncPillCarouselTimer();
}

function applyShellState() {
  if (!view) return;
  const theme = view.settings.theme === 'dark' ? 'dark' : 'light';
  if (el.body.dataset.theme !== theme) el.body.dataset.theme = theme;
  setClass(el.body, 'docked', !!view.dock.docked);
  setClass(el.body, 'expanded', !!view.dock.expanded);
  setClass(el.body, 'drawer-open', !!view.dock.drawerOpen);
  setAttr(el.drawer, 'aria-hidden', view.dock.drawerOpen ? 'false' : 'true');
  setAttr(el.themeIcon, 'href', theme === 'dark' ? '#i-sun' : '#i-moon');
  const themeTitle = theme === 'dark' ? '切换日间天光' : '切换夜色星空';
  if (el.btnTheme.title !== themeTitle) el.btnTheme.title = themeTitle;
  setChecked(el.edgeDockToggle, !!view.settings.edgeDock);
  setChecked(el.topmostToggle, !!view.settings.alwaysOnTop);
  setChecked(el.dockPinToggle, !!view.dock.pinned);
  setChecked(el.autoLaunchToggle, !!view.settings.autoLaunch);
  setChecked(el.notifyToggle, !!view.settings.notify);
  const canPin = !!(view.dock.docked && view.dock.expanded);
  if (el.dockPinToggle.disabled !== !canPin) el.dockPinToggle.disabled = !canPin;
  setClass(el.dockPinToggle.closest('.switch-row'), 'disabled', !canPin);
  setClass(el.dockPinBtn, 'active', !!view.dock.pinned);
  setText(el.dockPinBtn.querySelector('span'), view.dock.pinned ? '已固定展开' : '固定展开');
  const pinTitle = view.dock.pinned ? '取消固定，移出后自动收回' : '固定展开的大窗';
  if (el.dockPinBtn.title !== pinTitle) el.dockPinBtn.title = pinTitle;
  el.dockPinBtn.setAttribute('aria-pressed', view.dock.pinned ? 'true' : 'false');
  el.themeOptions.forEach(btn => setClass(btn, 'active', btn.dataset.themeChoice === theme));
  const pillMetric = pillCarouselCore.normalizePillMetric(view.settings.pillMetric);
  el.pillMetricOptions.forEach(btn => {
    const active = btn.dataset.metricChoice === pillMetric;
    setClass(btn, 'active', active);
    setAttr(btn, 'aria-checked', active ? 'true' : 'false');
  });
  syncMorphState(!!view.dock.docked, !!view.dock.expanded);
  syncClockTimer();
  syncPillCarouselTimer();

  if (view.dock.drawerOpen && !drawerWasOpen) {
    fillDrawerFromState();
    el.drawerScroll.scrollTop = 0;
    drawerScrollTarget = 0;
    clearLoginError();
  } else if (!view.dock.drawerOpen && drawerWasOpen) {
    cancelDrawerScroll();
  }
  drawerWasOpen = !!view.dock.drawerOpen;
}

function renderChrome() {
  const v = view;
  const authenticated = !!v.auth.authenticated;
  const servers = authenticated ? (v.servers || []) : [];
  const services = authenticated ? (v.services || []) : [];
  const total = servers.length;
  const online = serversOnline(servers);
  const offline = Math.max(0, total - online);
  const highNodes = servers.filter(s => s.online && (s.cpu >= 90 || s.mem >= 90 || s.disk >= 90)).length;
  const warmNodes = servers.filter(s => s.online && (s.cpu >= 75 || s.mem >= 75 || s.disk >= 75)).length;
  const serviceDown = services.filter(s => s.status === 'down').length;
  const serviceUp = services.filter(s => s.status === 'up').length;
  const siteName = v.auth.siteName || 'NezhaSky';

  setText(el.siteName, siteName);
  const orbClass = `site-orb${!authenticated ? ' idle' : (offline || highNodes || serviceDown ? ' warn' : '')}`;
  if (el.siteOrb.className !== orbClass) el.siteOrb.className = orbClass;
  setText(el.heroEyebrow, authenticated ? '云上节点实时概览' : '云上监控');
  const siteTitle = authenticated
    ? `打开 ${siteName} Web 监控面板`
    : '登录监控面板';
  if (el.siteChip.title !== siteTitle) el.siteChip.title = siteTitle;

  if (authenticated && total) {
    setText(el.heroOnline, online);
    setText(el.heroDenom, `/${total}`);
    const heroClass = `hero-number${online === 0 ? ' down' : (offline ? ' warn' : '')}`;
    if (el.heroNumber.className !== heroClass) el.heroNumber.className = heroClass;
    if (offline) {
      setText(el.heroCaption, `${offline} 个节点离线 · ${serviceUp} 项服务正常`);
    } else if (serviceDown) {
      setText(el.heroCaption, `节点全部在线 · ${serviceDown} 项服务异常`);
    } else {
      setText(el.heroCaption, `全部在线 · ${serviceUp} 项服务正常`);
    }
  } else if (authenticated) {
    setText(el.heroOnline, '--');
    setText(el.heroDenom, '/--');
    if (el.heroNumber.className !== 'hero-number') el.heroNumber.className = 'hero-number';
    setText(el.heroCaption, v.connection.ws === 'connected' ? '已连接，等待节点上报心跳' : '正在连接实时数据');
  } else {
    setText(el.heroOnline, '--');
    setText(el.heroDenom, '/--');
    if (el.heroNumber.className !== 'hero-number') el.heroNumber.className = 'hero-number';
    setText(el.heroCaption, v.auth.loading ? '正在验证已保存的安全凭据…' : '等待连接监控面板');
  }

  let wsClass = '';
  let wsText = 'OFFLINE';
  if (v.connection.ws === 'connected') {
    wsClass = ' on';
    wsText = 'LIVE';
  } else if (v.connection.ws === 'connecting') {
    wsClass = ' reconnecting';
    wsText = 'SYNC';
  } else if (v.connection.ws === 'reconnecting') {
    wsClass = ' reconnecting';
    wsText = 'RETRY';
  }
  const wsClassName = `live-pill${wsClass}`;
  if (el.wsBadge.className !== wsClassName) el.wsBadge.className = wsClassName;
  setText(el.wsLabel, wsText);
  setText(el.updatedAt, authenticated ? fmtTime(v.connection.lastUpdate || 0) : '尚未登录');

  const sumInSpeed = servers.reduce((n, s) => n + safeNumber(s.netInSpeed), 0);
  const sumOutSpeed = servers.reduce((n, s) => n + safeNumber(s.netOutSpeed), 0);
  const sumInTotal = servers.reduce((n, s) => n + safeNumber(s.netInTransfer), 0);
  const sumOutTotal = servers.reduce((n, s) => n + safeNumber(s.netOutTransfer), 0);
  setText(el.inSpeed, authenticated && total ? fmtSpeed(sumInSpeed) : '--');
  setText(el.outSpeed, authenticated && total ? fmtSpeed(sumOutSpeed) : '--');
  setText(el.inTotal, authenticated && total ? fmtBytes(sumInTotal) : '--');
  setText(el.outTotal, authenticated && total ? fmtBytes(sumOutTotal) : '--');

  renderBanner({ authenticated, total, online, offline, highNodes, warmNodes, serviceDown, serviceUp });
  renderPill({ authenticated, total, online, offline, highNodes, serviceDown, servers, siteName });

  setText(el.serverCount, servers.length);
  setText(el.serviceCount, services.length);
  setClass(el.tabServers, 'active', activeTab === 'servers');
  setClass(el.tabServices, 'active', activeTab === 'services');
  setAttr(el.tabServers, 'aria-selected', activeTab === 'servers' ? 'true' : 'false');
  setAttr(el.tabServices, 'aria-selected', activeTab === 'services' ? 'true' : 'false');
}

function renderBanner({ authenticated, total, online, offline, highNodes, warmNodes, serviceDown, serviceUp }) {
  let tone = '';
  let title = '';
  let detail = '';
  if (!authenticated) {
    const hasError = !!view.auth.error;
    tone = hasError ? 'danger' : 'warn';
    title = view.auth.loading ? '正在验证安全连接…' : (hasError ? '连接失败，请检查登录信息' : '尚未登录监控面板');
    detail = hasError
      ? view.auth.error
      : (view.auth.loading ? '正在校验受保护接口与本地加密凭据' : '点击滑出内嵌登录面板，连接你的哪吒监控');
  } else if (!total) {
    tone = view.connection.ws === 'connected' ? '' : 'warn';
    title = view.connection.ws === 'connected' ? '实时通道已连接' : '实时连接正在建立';
    detail = view.connection.ws === 'connected' ? '等待节点首次上报数据' : '已启用自动重连，请稍候';
  } else if (offline || highNodes || serviceDown) {
    tone = (offline || highNodes || serviceDown >= 2) ? 'danger' : 'warn';
    const parts = [];
    if (offline) parts.push(`${offline} 个节点离线`);
    if (highNodes) parts.push(`${highNodes} 个节点负载 ≥ 90%`);
    if (serviceDown) parts.push(`${serviceDown} 项服务异常`);
    title = parts.join(' · ');
    detail = offline
      ? '离线节点超过 30 秒未上报心跳，点击查看节点'
      : (serviceDown ? '异常服务已自动置顶，点击查看服务' : '建议检查高负载节点');
  } else if (warmNodes) {
    tone = 'warn';
    title = `${warmNodes} 个节点负载偏高`;
    detail = `全部节点在线 · ${serviceUp} 项服务正常 · 峰值已达 75%`;
  } else {
    title = '全部系统运行正常';
    detail = `${online}/${total} 节点在线 · ${serviceUp} 项服务正常 · 实时同步`;
  }
  const bannerClass = `status-banner${tone ? ` ${tone}` : ''}`;
  if (el.statusBanner.className !== bannerClass) el.statusBanner.className = bannerClass;
  setText(el.bannerTitle, title);
  setText(el.bannerDetail, detail);
}

function pillCarouselShouldRun() {
  if (!view || windowHidden) return false;
  const serverCount = Array.isArray(view.servers) ? view.servers.length : 0;
  return pillCarouselCore.isPillCarouselActive({
    docked: !!view.dock.docked,
    expanded: !!view.dock.expanded,
    authenticated: !!view.auth.authenticated,
    serverCount,
    hovered: pillHovered,
    dragging: pillDragging
  }) && pillCarousel.frames.length > 1;
}

function clearPillCarouselTimer() {
  if (pillCarousel.timer !== null) {
    clearTimeout(pillCarousel.timer);
    pillCarousel.timer = null;
  }
}

function schedulePillCarousel() {
  clearPillCarouselTimer();
  if (!pillCarousel.running) return;
  pillCarousel.timer = setTimeout(() => {
    pillCarousel.timer = null;
    if (!pillCarousel.running) return;
    if (!pillCarouselShouldRun()) {
      pillCarousel.running = false;
      return;
    }
    const index = pillCarouselCore.nextCarouselIndex(pillCarousel.index + 1, pillCarousel.frames.length);
    pillCarousel.index = index;
    pillCarousel.key = pillCarouselCore.frameKey(pillCarousel.frames[index]);
    updatePillProgress();
    paintPillFrame(pillCarousel.frames[index], true);
    schedulePillCarousel();
  }, pillCarouselCore.PILL_CAROUSEL_INTERVAL);
}

function syncPillCarouselTimer() {
  const active = pillCarouselShouldRun();
  if (active === pillCarousel.running) return;
  pillCarousel.running = active;
  if (active) schedulePillCarousel();
  else clearPillCarouselTimer();
}

function replayPillSwitch() {
  const node = el.pillView;
  if (!node) return;
  node.classList.remove('is-switching');
  void node.offsetWidth;
  node.classList.add('is-switching');
}

function updatePillProgress() {
  const show = !!pillCarousel.showProgress && pillCarousel.frames.length > 1;
  if (el.pillProgress.hidden === show) el.pillProgress.hidden = !show;
  setText(el.pillProgress, show ? pillCarouselCore.progressLabel(pillCarousel.index, pillCarousel.frames.length) : '');
}

function pillStatusTone(frame) {
  if (!frame || frame.kind !== 'node') return 'idle';
  const level = String((frame.gauge && frame.gauge.level) || '');
  if (!frame.online || level === 'offline' || frame.subTone === 'offline') return 'offline';
  if (level === 'danger') return 'danger';
  if (level === 'warn' || frame.highLoad || frame.badge === 'warn') return 'warn';
  return 'ok';
}

function paintPillFrame(frame, animate = false) {
  if (!frame) return;
  const isNode = frame.kind === 'node';
  const frameKind = String(frame.kind || 'overview');
  if (el.pill.dataset.kind !== frameKind) el.pill.dataset.kind = frameKind;
  const iconKey = isNode ? `brand:${frame.brand || 'server'}` : 'lotus';
  if (el.pillBadge.dataset.icon !== iconKey) {
    el.pillBadge.dataset.icon = iconKey;
    el.pillBadge.innerHTML = isNode && brandIcons
      ? `${brandIcons.brandIconSvg(frame.brand || 'server')}<i class="pill-status-dot" aria-hidden="true"></i>`
      : '<svg aria-hidden="true" focusable="false"><use href="#i-lotus"/></svg><i class="pill-status-dot" aria-hidden="true"></i>';
  }
  const badgeClass = `pill-badge ${pillStatusTone(frame)}`;
  if (el.pillBadge.className !== badgeClass) el.pillBadge.className = badgeClass;
  if (el.pillBadge.dataset.brand !== (isNode ? (frame.brand || 'server') : '')) {
    el.pillBadge.dataset.brand = isNode ? (frame.brand || 'server') : '';
  }
  const countryCode = isNode && frame.countryCode ? frame.countryCode : '';
  if (el.pillFlag.dataset.code !== countryCode) {
    el.pillFlag.dataset.code = countryCode;
    if (countryCode && flagIcons) {
      el.pillFlag.innerHTML = flagIcons.flagSvg(countryCode);
      el.pillFlag.title = flagIcons.countryLabel(countryCode);
      el.pillFlag.setAttribute('aria-label', flagIcons.countryLabel(countryCode));
    } else {
      el.pillFlag.innerHTML = '';
      el.pillFlag.removeAttribute('title');
      el.pillFlag.removeAttribute('aria-label');
    }
  }
  if (el.pillFlag.hidden === !!countryCode) el.pillFlag.hidden = !countryCode;
  setText(el.pillName, frame.title);
  setText(el.pillLiveText, frame.sub);
  const offline = frame.subTone === 'offline';
  setClass(el.pillSub, 'offline', offline);
  paintPillGauge(frame.gauge);
  const hasDetail = !!frame.detail;
  if (el.pillSpeed.hidden === hasDetail) el.pillSpeed.hidden = !hasDetail;
  setText(el.pillSpeed, frame.detail || '');
  if (el.pill.title !== frame.aria) el.pill.title = frame.aria;
  if (animate) replayPillSwitch();
}

function paintPillGauge(gauge) {
  if (!el.pillGauge || !gauge) return;
  const metricKey = pillCarouselCore.normalizePillMetric(gauge.metricKey);
  const level = gauge.offline ? 'offline' : String(gauge.level || 'normal');
  if (el.pillGauge.dataset.metric !== metricKey) el.pillGauge.dataset.metric = metricKey;
  if (el.pillGauge.dataset.level !== level) el.pillGauge.dataset.level = level;
  setText(el.pillGaugeLabel, gauge.label || '');
  setText(el.pillGaugeValue, gauge.displayValue == null ? '--' : gauge.displayValue);
  const percent = clamp(safeNumber(gauge.percent), 0, 100);
  const offset = gauge.offline ? 0 : GAUGE_CIRCUMFERENCE * (1 - percent / 100);
  const offsetText = offset.toFixed(2);
  if (el.pillGauge.dataset.arcOffset !== offsetText) {
    el.pillGauge.dataset.arcOffset = offsetText;
    el.pillGaugeArc.style.strokeDashoffset = offsetText;
  }
  const aria = `胶囊主指标 ${gauge.label || metricKey}：${gauge.offline ? '离线' : (gauge.displayValue == null ? '--' : gauge.displayValue)}`;
  if (el.pillGauge.getAttribute('aria-label') !== aria) el.pillGauge.setAttribute('aria-label', aria);
}

function renderPill({ authenticated, serviceDown, servers, siteName }) {
  const frames = pillCarouselCore.buildPillFrames({
    authenticated,
    servers,
    siteName,
    serviceDown,
    pillMetric: (view && view.settings && view.settings.pillMetric) || 'cpu',
    wsConnected: view.connection.ws === 'connected'
  });
  const next = pillCarouselCore.reconcileCarousel(
    { index: pillCarousel.index, key: pillCarousel.key },
    frames
  );
  pillCarousel.frames = frames;
  pillCarousel.index = next.index;
  pillCarousel.key = next.key;
  paintPillFrame(frames[next.index] || null, false);

  pillCarousel.showProgress = !!(authenticated && Array.isArray(servers) && servers.length >= 2 && frames.length > 1);
  updatePillProgress();

  setClass(el.pill, 'online', authenticated && view.connection.ws === 'connected');
  syncPillCarouselTimer();
}

function renderPillCurrent() {
  if (!view) return;
  const authenticated = !!view.auth.authenticated;
  const servers = authenticated ? (view.servers || []) : [];
  renderPill({
    authenticated,
    serviceDown: (view.services || []).filter(service => service.status === 'down').length,
    servers,
    siteName: view.auth.siteName || 'NezhaSky'
  });
}

function currentGroups() {
  if (!view || !view.auth.authenticated) return [];
  return Array.isArray(view.groups) ? view.groups : [];
}

function renderGroups() {
  const visible = activeTab === 'servers' && !!view.auth.authenticated;
  if (el.groupRow.hidden === visible) el.groupRow.hidden = !visible;
  setAttr(el.groupRow, 'aria-hidden', visible ? 'false' : 'true');
  if (!visible) return;
  const servers = view.servers || [];
  const groups = currentGroups();
  if (activeGroup !== 'all' && !groups.some(g => String(g.id) === String(activeGroup))) activeGroup = 'all';
  const desired = [{ id: 'all', name: '全部', count: servers.length }];
  for (const group of groups) {
    const ids = new Set((group.serverIds || []).map(String));
    desired.push({
      id: String(group.id),
      name: String(group.name || `分组 ${group.id}`),
      count: servers.filter(s => ids.has(String(s.id))).length
    });
  }
  const keys = desired.map(item => `group:${item.id}`);
  keyed.reconcileKeyed(el.groupRow, keys, groupViews, key => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'group-chip';
    const label = document.createElement('span');
    const count = document.createElement('b');
    button.append(label, document.createTextNode(' '), count);
    return { node: button, label, count };
  });
  desired.forEach((item, index) => {
    const record = groupViews.get(keys[index]);
    const active = String(activeGroup) === item.id;
    if (record.node.dataset.group !== item.id) record.node.dataset.group = item.id;
    setText(record.label, item.name);
    setText(record.count, item.count);
    setClass(record.node, 'active', active);
    setAttr(record.node, 'aria-pressed', active ? 'true' : 'false');
  });
}

function progressMarkup(label, valueKey) {
  return `<div class="seg-item" data-metric="${esc(valueKey)}">
    <div class="seg-meta"><span>${esc(label)}</span><b></b></div>
    <div class="seg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100">${'<i class="seg"></i>'.repeat(18)}</div>
  </div>`;
}

function createNodeView(key) {
  const uid = ++cardSequence;
  const node = document.createElement('article');
  node.className = 'node-card';
  node.dataset.renderKey = key;
  node.innerHTML = `<button class="node-main" type="button" aria-expanded="false">
      <div class="node-head">
        <span class="node-mark" data-brand="server">${brandIcons.brandIconSvg('server')}</span>
        <span class="node-title"><span class="node-name-row"><span class="node-flag" hidden></span><b></b></span><small></small></span>
        <span class="node-status"><i></i><span></span></span>
      </div>
      <div class="seg-grid">
        ${progressMarkup('处理器', 'cpu')}
        ${progressMarkup('内存', 'mem')}
        ${progressMarkup('磁盘', 'disk')}
        ${progressMarkup('系统负载', 'load')}
      </div>
      <div class="node-foot">
        <span><i class="net-up">↑</i> 上行 <b data-field="up"></b></span>
        <span><i class="net-down">↓</i> 下行 <b data-field="down"></b></span>
        <span class="traffic">总流量 <b data-field="traffic"></b></span>
        <span>在线 <b data-field="uptime"></b></span>
        <span class="chevron"><svg><use href="#i-chevron"/></svg></span>
      </div>
    </button>
    <div class="detail-collapse" aria-hidden="true" inert>
      <div class="detail-clip">
        <div class="node-detail">
          <div class="chart-box">
            <div class="chart-title"><span>CPU 实时趋势 · 最近 30 个采样点</span><b data-field="chartCpu"></b></div>
            <svg class="cpu-chart" viewBox="0 0 100 58" preserveAspectRatio="none" aria-label="CPU 趋势">
              <defs><linearGradient id="cpuGrad${uid}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--blue)" stop-opacity=".25"/>
                <stop offset="100%" stop-color="var(--blue)" stop-opacity="0"/>
              </linearGradient></defs>
              <path class="grid-line" d="M0 10H100M0 32H100M0 54H100"/>
              <path class="area" fill="url(#cpuGrad${uid})"/>
              <polyline class="line" points=""/>
              <circle class="last-dot" r="2.4"/>
            </svg>
            <span class="chart-title chart-range" data-field="chartRange"></span>
          </div>
          <div class="hardware-grid">
            <div class="hardware-cell wide"><span>系统负载 1 / 5 / 15m</span><b data-field="loads"></b></div>
            <div class="hardware-cell wide"><span>CPU 核数 / 型号</span><b data-field="cpuInfo"></b></div>
            <div class="hardware-cell"><span>Swap 交换区</span><b data-field="swap"></b></div>
            <div class="hardware-cell"><span>TCP 连接</span><b data-field="tcp"></b></div>
            <div class="hardware-cell"><span>UDP 连接</span><b data-field="udp"></b></div>
            <div class="hardware-cell"><span>进程数量</span><b data-field="process"></b></div>
          </div>
          <div class="detail-actions">
            <span class="detail-note" data-field="note"></span>
            <button class="open-panel-btn" type="button" data-open-panel>打开 Web 面板 <svg><use href="#i-arrow"/></svg></button>
          </div>
        </div>
      </div>
    </div>`;
  const fields = {};
  node.querySelectorAll('[data-field]').forEach(field => { fields[field.dataset.field] = field; });
  return {
    key,
    node,
    main: node.querySelector('.node-main'),
    mark: node.querySelector('.node-mark'),
    flag: node.querySelector('.node-flag'),
    title: node.querySelector('.node-title b'),
    subtitle: node.querySelector('.node-title small'),
    statusText: node.querySelector('.node-status span'),
    metrics: Array.from(node.querySelectorAll('.seg-item')).map(item => ({
      item,
      value: item.querySelector('b'),
      bar: item.querySelector('.seg-bar'),
      cells: Array.from(item.querySelectorAll('.seg')),
      active: -1,
      level: ''
    })),
    fields,
    chartArea: node.querySelector('.cpu-chart .area'),
    chartLine: node.querySelector('.cpu-chart .line'),
    chartDot: node.querySelector('.cpu-chart .last-dot'),
    external: node.querySelector('[data-open-panel]'),
    detail: node.querySelector('.detail-collapse'),
    expanded: false,
    brand: '',
    countryCode: '',
    dispose() { disposeCardRecord(this); }
  };
}

function updateMetric(metric, label, valueText, percent) {
  const p = clamp(safeNumber(percent), 0, 100);
  const active = Math.round(p / 100 * 18);
  const level = p >= 90 ? ' danger' : (p >= 75 ? ' warn' : '');
  setText(metric.value, valueText);
  if (metric.level !== level) {
    setClass(metric.item, 'warn', level === ' warn');
    setClass(metric.item, 'danger', level === ' danger');
    metric.level = level;
  }
  if (metric.active !== active) {
    metric.cells.forEach((cell, index) => setClass(cell, 'on', index < active));
    metric.active = active;
  }
  setAttr(metric.bar, 'aria-label', `${label} ${p.toFixed(0)}%`);
  setAttr(metric.bar, 'aria-valuenow', p.toFixed(0));
}

function updateNodeView(record, server) {
  const brandKey = brandIcons.detectBrand(server);
  if (record.brand !== brandKey) {
    record.brand = brandKey;
    const meta = brandIcons.brandMeta(brandKey);
    record.mark.dataset.brand = brandKey;
    record.mark.style.setProperty('--brand', meta.color);
    record.mark.innerHTML = brandIcons.brandIconSvg(brandKey);
  }
  const countryCode = flagIcons.resolveServerCountry(server);
  if (record.countryCode !== countryCode) {
    record.countryCode = countryCode;
    if (countryCode) {
      const label = flagIcons.countryLabel(countryCode);
      record.flag.innerHTML = flagIcons.flagSvg(countryCode);
      record.flag.title = label;
      record.flag.setAttribute('aria-label', label);
    } else {
      record.flag.innerHTML = '';
      record.flag.removeAttribute('title');
      record.flag.removeAttribute('aria-label');
    }
  }
  if (record.flag.hidden === !!countryCode) record.flag.hidden = !countryCode;
  const subtitle = [server.platform, server.platformVersion, server.arch].filter(Boolean).join(' ')
    || `${server.cores || 1} 核${server.country ? ` · ${server.country}` : ''}`;
  const cpu = clamp(safeNumber(server.cpu), 0, 100);
  const mem = clamp(safeNumber(server.mem), 0, 100);
  const disk = clamp(safeNumber(server.disk), 0, 100);
  const cores = Math.max(1, Math.round(safeNumber(server.cores, 1)));
  const load1 = Math.max(0, safeNumber(server.load1));
  const load5 = Math.max(0, safeNumber(server.load5));
  const load15 = Math.max(0, safeNumber(server.load15));
  const loadPct = clamp(load1 / cores * 100, 0, 100);
  const swapText = server.swapTotal > 0
    ? `${fmtBytes(server.swapUsed)} / ${fmtBytes(server.swapTotal)}`
    : '未启用';
  setClass(record.node, 'offline', !server.online);
  setText(record.title, server.name);
  setText(record.subtitle, subtitle);
  setText(record.statusText, server.online ? '在线' : '离线');
  updateMetric(record.metrics[0], '处理器', `${cpu.toFixed(1)}%`, cpu);
  updateMetric(record.metrics[1], '内存', `${mem.toFixed(1)}%`, mem);
  updateMetric(record.metrics[2], '磁盘', `${disk.toFixed(1)}%`, disk);
  updateMetric(record.metrics[3], '系统负载', `${load1.toFixed(2)} · ${cores} 核`, loadPct);
  setText(record.fields.up, fmtSpeed(server.netOutSpeed));
  setText(record.fields.down, fmtSpeed(server.netInSpeed));
  setText(record.fields.traffic, fmtBytes(safeNumber(server.netInTransfer) + safeNumber(server.netOutTransfer)));
  setText(record.fields.uptime, fmtDuration(server.uptime));

  const points = Array.isArray(server.history) && server.history.length
    ? server.history.slice(-30)
    : [{ v: cpu, t: Date.now() }];
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? 100 : index / (points.length - 1) * 100;
    const y = 54 - clamp(safeNumber(point.v), 0, 100) / 100 * 46;
    return [x, y];
  });
  const polyline = coords.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const last = coords[coords.length - 1] || [100, 54];
  const first = coords[0] || last;
  const area = `M${first[0].toFixed(2)} 54 L${coords.map(p => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' L')} L${last[0].toFixed(2)} 54 Z`;
  const values = points.map(point => safeNumber(point.v));
  setAttr(record.chartLine, 'points', polyline);
  setAttr(record.chartArea, 'd', area);
  setAttr(record.chartDot, 'cx', last[0].toFixed(2));
  setAttr(record.chartDot, 'cy', last[1].toFixed(2));
  setText(record.fields.chartCpu, `${cpu.toFixed(1)}%`);
  setText(record.fields.chartRange, `${Math.min(...values).toFixed(0)}–${Math.max(...values).toFixed(0)}%`);
  setText(record.fields.loads, `${load1.toFixed(2)} / ${load5.toFixed(2)} / ${load15.toFixed(2)}`);
  const cpuModelText = server.cpuModel ? String(server.cpuModel) : '未知型号';
  const cpuInfoText = `${cores} 核 · ${cpuModelText}`;
  setText(record.fields.cpuInfo, cpuInfoText);
  if (record.fields.cpuInfo.title !== cpuInfoText) record.fields.cpuInfo.title = cpuInfoText;
  setText(record.fields.swap, swapText);
  if (record.fields.swap.title !== swapText) record.fields.swap.title = swapText;
  setText(record.fields.tcp, safeNumber(server.tcp).toLocaleString());
  setText(record.fields.udp, safeNumber(server.udp).toLocaleString());
  setText(record.fields.process, safeNumber(server.process).toLocaleString());
  const ip = server.country || (countryCode ? flagIcons.countryName(countryCode) : '') || '云上节点';
  setText(record.fields.note, [ip, server.note || `节点 #${server.id}`].filter(Boolean).join(' · '));
  if (record.external.dataset.openPanel !== view.auth.baseUrl) record.external.dataset.openPanel = view.auth.baseUrl;
}

function serviceBarTitle(bar, index, total) {
  const timeMatch = typeof bar.time === 'string' && bar.time.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  const when = timeMatch ? `${timeMatch[1]} ${timeMatch[2]}` : `近 ${total} 个采样时段 · 第 ${index + 1} 格`;
  if (bar.status === 'up') return `${when} · 可用率 100%${bar.delay ? ` · 延迟 ${Number(bar.delay).toFixed(1)} ms` : ''}`;
  if (bar.status === 'warn') return `${when} · 部分可用（可用率 90%–99%）${bar.delay ? ` · 延迟 ${Number(bar.delay).toFixed(1)} ms` : ''}`;
  if (bar.status === 'down') return `${when} · 不可用（可用率 0%）${bar.delay ? ` · 延迟 ${Number(bar.delay).toFixed(1)} ms` : ''}`;
  return `${when} · 暂无探测数据`;
}

function createServiceView(key) {
  const node = document.createElement('article');
  node.className = 'service-card unknown';
  node.dataset.renderKey = key;
  node.innerHTML = `<button class="service-main" type="button" aria-expanded="false">
      <div class="service-head">
        <span class="service-state-dot"></span>
        <span class="service-name"></span>
        <span class="service-target"></span>
        <span class="service-delay"><span></span><small>ms</small></span>
      </div>
      <div class="service-meta">
        <span class="service-badge"></span>
        <span class="service-summary"></span>
        <span class="chevron"><svg><use href="#i-chevron"/></svg></span>
      </div>
      <div class="availability-strip" role="img" aria-label="最近 30 次可用性色带">${'<i></i>'.repeat(30)}</div>
    </button>
    <div class="detail-collapse" aria-hidden="true" inert>
      <div class="detail-clip">
        <div class="service-detail">
          <div class="service-detail-grid">
            <div class="hardware-cell"><span>当前状态</span><b data-field="serviceStatus"></b></div>
            <div class="hardware-cell"><span>正常 / 异常</span><b data-field="serviceCounts"></b></div>
            <div class="hardware-cell"><span>检测类型</span><b data-field="serviceType"></b></div>
          </div>
          <button class="service-open-btn" type="button" data-open-panel hidden>访问监控目标 <svg><use href="#i-arrow"/></svg></button>
        </div>
      </div>
    </div>`;
  const fields = {};
  node.querySelectorAll('[data-field]').forEach(field => { fields[field.dataset.field] = field; });
  return {
    key,
    node,
    main: node.querySelector('.service-main'),
    name: node.querySelector('.service-name'),
    target: node.querySelector('.service-target'),
    delay: node.querySelector('.service-delay span'),
    badge: node.querySelector('.service-badge'),
    summary: node.querySelector('.service-summary'),
    bars: Array.from(node.querySelectorAll('.availability-strip i')),
    fields,
    external: node.querySelector('[data-open-panel]'),
    detail: node.querySelector('.detail-collapse'),
    expanded: false,
    status: 'unknown',
    dispose() { disposeCardRecord(this); }
  };
}

function updateServiceView(record, service) {
  const status = ['up', 'warn', 'down', 'unknown'].includes(service.status) ? service.status : 'unknown';
  if (record.status !== status) {
    record.node.classList.remove('up', 'warn', 'down', 'unknown');
    record.node.classList.add(status);
    record.status = status;
  }
  const statusText = status === 'up' ? '正常' : (status === 'warn' ? '降级' : (status === 'down' ? '异常' : '待采样'));
  const availability = service.availability == null ? '等待样本' : `可用率 ${Number(service.availability).toFixed(1)}%`;
  const target = String(service.target || '');
  setText(record.name, service.name);
  setText(record.target, target);
  if (record.target.title !== target) record.target.title = target;
  setText(record.delay, service.delay ? Number(service.delay).toFixed(1) : '--');
  setText(record.badge, availability);
  setText(record.summary, `最近 30 次探测 · ${statusText}`);
  const bars = Array.isArray(service.bars) && service.bars.length
    ? service.bars.slice(-30)
    : Array.from({ length: 30 }, () => ({ status: 'unknown' }));
  while (bars.length < 30) bars.unshift({ status: 'unknown' });
  record.bars.forEach((cell, index) => {
    const bar = bars[index] || { status: 'unknown' };
    const barStatus = ['up', 'warn', 'down'].includes(bar.status) ? bar.status : '';
    if (cell.className !== barStatus) cell.className = barStatus;
    const title = serviceBarTitle(bar, index, 30);
    if (cell.title !== title) cell.title = title;
  });
  setText(record.fields.serviceStatus, statusText);
  setText(record.fields.serviceCounts, `${safeNumber(service.up)} / ${safeNumber(service.down)}`);
  setText(record.fields.serviceType, service.type ? `类型 ${service.type}` : 'HTTP 监控');
  const openable = /^https?:\/\//i.test(target);
  if (record.external.hidden === openable) record.external.hidden = !openable;
  if (openable && record.external.dataset.openPanel !== target) record.external.dataset.openPanel = target;
}

function syncExpanded(record) {
  const expanded = expandedCards.has(record.key);
  if (record.expanded === expanded) return;
  record.expanded = expanded;
  setClass(record.node, 'expanded', expanded);
  setAttr(record.main, 'aria-expanded', expanded ? 'true' : 'false');
  setAttr(record.detail, 'aria-hidden', expanded ? 'false' : 'true');
  record.detail.inert = !expanded;
}

function disposeCardRecord(record) {
  if (!record) return;
  if (record.key) expandedCards.delete(record.key);
  if (record.node) {
    try { record.node.replaceChildren(); } catch (_) {}
  }
  // 断开对已移除 DOM / SVG 字段的引用，便于 V8 立即回收。
  for (const key of Object.keys(record)) {
    if (key === 'dispose') continue;
    try { record[key] = null; } catch (_) {}
  }
  record.dispose = null;
}

let emptyStateSignature = '';
function updateEmptyState(kind, empty) {
  const state = el.listState;
  if (!empty) {
    if (!state.hidden) state.hidden = true;
    emptyStateSignature = '';
    return;
  }
  if (state.hidden) state.hidden = false;
  const authenticated = !!view.auth.authenticated;
  const filtered = !!(searchQuery.trim() || (kind === 'nodes' && activeGroup !== 'all'));
  const loading = !!view.auth.loading;
  const error = view.auth.error || '';
  const ws = view.connection.ws;
  const signature = JSON.stringify({ kind, authenticated, filtered, loading, error, ws, query: searchQuery.trim() });
  if (signature === emptyStateSignature) return;
  emptyStateSignature = signature;
  let icon = 'i-server';
  let title = '正在等待节点数据';
  let copy = ws === 'connected'
    ? '实时通道已建立，节点首次上报后会立即出现在这里。'
    : 'WebSocket 正在自动重连；即使实时连接暂不可用，也可先手动刷新节点与服务数据。';
  let action = '';
  if (!authenticated) {
    icon = 'i-lotus';
    title = loading ? '正在验证安全连接' : '登录后查看实时监控';
    copy = loading ? '正在用受保护接口确认凭据，并准备加密保存。' : '支持账号密码或 API Token。所有面板请求由本地主进程代理，不暴露你的凭据。';
    if (!loading) action = '<button type="button" data-empty-login>立即登录</button>';
  } else if (filtered) {
    icon = 'i-search';
    title = '没有匹配结果';
    copy = `换个关键词，或清空当前${kind === 'nodes' ? '分组与搜索' : '搜索'}条件。`;
    action = '<button type="button" data-clear-filters>清空筛选</button>';
  } else if (kind === 'services') {
    icon = 'i-shield';
    title = '暂无服务监控项';
    copy = '面板返回的服务列表为空。添加 HTTP / TCP 服务监控后，这里会显示实时延迟与 30 格可用性色带。';
  }
  state.innerHTML = `<div class="empty-state">
    <span class="empty-orbit"><svg><use href="#i-${icon.replace(/^i-/, '')}"/></svg></span>
    <strong>${esc(title)}</strong>
    <p>${esc(copy)}</p>
    ${action}
  </div>`;
}

function renderList() {
  if (!view) return;
  const authenticated = !!view.auth.authenticated;
  const q = searchQuery.trim().toLowerCase();
  const desired = [];

  if (activeTab === 'servers') {
    let servers = authenticated ? (view.servers || []).slice() : [];
    if (activeGroup !== 'all') {
      const group = currentGroups().find(g => String(g.id) === String(activeGroup));
      const ids = new Set(((group && group.serverIds) || []).map(String));
      servers = servers.filter(server => ids.has(String(server.id)));
    }
    if (q) {
      servers = servers.filter(server => [server.name, server.platform, server.platformVersion, server.arch, server.country, server.note, server.id]
        .some(part => String(part || '').toLowerCase().includes(q)));
    }
    // 常规心跳只改变指标；在线状态不变时不移动卡片，避免每秒重排打断展开动画。
    servers.sort((a, b) => Number(!!b.online) - Number(!!a.online)
      || String(a.id).localeCompare(String(b.id)));
    servers.forEach(server => desired.push({ key: `node:${server.id}`, kind: 'node', item: server }));
  } else {
    let services = authenticated ? (view.services || []).slice() : [];
    if (q) {
      services = services.filter(service => [service.name, service.target, service.id, service.status]
        .some(part => String(part || '').toLowerCase().includes(q)));
    }
    const rank = service => service.status === 'down' ? 0 : (service.status === 'warn' ? 1 : (service.status === 'unknown' ? 2 : 3));
    services.sort((a, b) => rank(a) - rank(b)
      || String(a.name).localeCompare(String(b.name), 'zh-CN')
      || String(a.id).localeCompare(String(b.id)));
    services.forEach(service => desired.push({ key: `service:${service.id}`, kind: 'service', item: service }));
  }

  const keys = desired.map(item => item.key);
  keyed.reconcileKeyed(el.cards, keys, cardViews, key => (
    desired.find(item => item.key === key).kind === 'node' ? createNodeView(key) : createServiceView(key)
  ), record => disposeCardRecord(record));
  desired.forEach(item => {
    const record = cardViews.get(item.key);
    if (item.kind === 'node') updateNodeView(record, item.item);
    else updateServiceView(record, item.item);
    syncExpanded(record);
  });
  updateEmptyState(activeTab === 'servers' ? 'nodes' : 'services', desired.length === 0);
  updateScrollHint();
}

function renderContent() {
  if (!view) return;
  renderChrome();
  renderGroups();
  renderList();
  renderAccount();
  renderUpdate();
}

function renderAll() {
  if (!view) return;
  applyShellState();
  if (isDomGated()) {
    pendingRender = true;
    return;
  }
  renderContent();
}

function fillDrawerFromState() {
  if (!view) return;
  el.baseUrlInput.value = view.auth.baseUrl || 'https://nezha.kmnn123.top';
  el.usernameInput.value = view.auth.username || 'admin';
  el.passwordInput.value = '';
  el.tokenInput.value = '';
  el.passwordInput.placeholder = view.auth.hasSavedPassword ? '留空则复用已加密保存的密码' : '输入面板密码';
  el.tokenInput.placeholder = view.auth.hasSavedToken ? '留空则复用已加密保存的 Token' : '粘贴 Nezha API Token';
  setLoginMode(view.auth.mode === 'token' ? 'token' : 'password');
  clearLoginError();
  if (view.auth.error) showLoginError(view.auth.error);
  updateLoginButton();
  updateSourceDirty = false;
  if (el.updateSourceInput) el.updateSourceInput.value = (updateView && updateView.customSource) || '';
}

function updateStatusTitle(u) {
  if (!u) return '尚未检查更新';
  if (u.message) return u.message;
  switch (u.status) {
    case 'checking': return '正在连接更新服务器…';
    case 'available': return `发现新版本 v${u.version || ''}`;
    case 'not-available': return `已是最新版本 v${u.currentVersion || ''}`;
    case 'downloading': return `正在下载 v${u.version || ''} · ${u.percent || 0}%`;
    case 'downloaded': return `v${u.version || ''} 已下载，重启后完成安装`;
    case 'error': return '检查更新失败，请稍后重试';
    default: return '尚未检查更新';
  }
}

function renderUpdate() {
  const u = updateView || {
    status: 'idle',
    currentVersion: (view && view.version) || '1.0.1',
    version: '',
    releaseNotes: '',
    percent: 0,
    message: '',
    customSource: '',
    source: 'https://github.com/kmnn111/nezha-sky/releases/latest/download'
  };
  const status = u.status || 'idle';
  const currentVersion = u.currentVersion || (view && view.version) || '1.0.1';
  setText(el.updateVersion, `v${currentVersion}`);
  setText(el.updateStatusText, updateStatusTitle(u));
  const dotClass = `update-status-dot ${status}`;
  if (el.updateStatusDot.className !== dotClass) el.updateStatusDot.className = dotClass;
  const detail = status === 'not-available' && u.message && u.message.startsWith('开发模式')
    ? '开发模式'
    : (u.customSource ? '自定义更新源' : '自动更新源：GitHub Releases');
  setText(el.updateStatusDetail, detail);

  const showProgress = status === 'downloading' || status === 'downloaded';
  el.updateProgressWrap.hidden = !showProgress;
  if (showProgress) {
    const percent = status === 'downloaded' ? 100 : clamp(safeNumber(u.percent), 0, 100);
    el.updateProgressBar.style.width = `${percent}%`;
    el.updateProgressBar.parentElement.setAttribute('aria-valuenow', String(Math.round(percent)));
  }
  const notes = (status === 'available' || status === 'downloading' || status === 'downloaded')
    ? String(u.releaseNotes || '').trim()
    : '';
  el.updateNotes.hidden = !notes;
  if (notes) setText(el.updateNotes, notes);

  let actionLabel = '检查更新';
  let actionDisabled = false;
  let actionLoading = false;
  if (status === 'checking') { actionLabel = '正在检查更新…'; actionDisabled = true; actionLoading = true; }
  else if (status === 'available') actionLabel = '立即下载更新';
  else if (status === 'downloading') { actionLabel = `正在下载 ${Math.round(safeNumber(u.percent))}%`; actionDisabled = true; actionLoading = true; }
  else if (status === 'downloaded') actionLabel = '立即重启安装';
  setText(el.updateActionBtn.querySelector('.btn-label'), actionLabel);
  if (el.updateActionBtn.disabled !== actionDisabled) el.updateActionBtn.disabled = actionDisabled;
  setClass(el.updateActionBtn, 'loading', actionLoading);
  if (!updateSourceDirty && document.activeElement !== el.updateSourceInput) {
    const nextSource = u.customSource || '';
    if (el.updateSourceInput.value !== nextSource) el.updateSourceInput.value = nextSource;
  }

  const bannerVersion = u.version || '';
  const bannerVisible = !!bannerVersion
    && (status === 'available' || status === 'downloading' || status === 'downloaded')
    && updateBannerDismissed !== bannerVersion;
  el.updateBanner.hidden = !bannerVisible;
  if (bannerVisible) {
    if (status === 'available') {
      setText(el.updateBannerTitle, `发现新版本 v${bannerVersion}`);
      setText(el.updateBannerDetail, '后台下载安装包，完成后一键重启');
      setText(el.updateBannerAction, '立即更新');
    } else if (status === 'downloading') {
      setText(el.updateBannerTitle, `正在下载 v${bannerVersion} · ${Math.round(safeNumber(u.percent))}%`);
      setText(el.updateBannerDetail, '可在设置 → 软件更新查看进度');
      setText(el.updateBannerAction, '下载中');
    } else {
      setText(el.updateBannerTitle, `新版本 v${bannerVersion} 已就绪`);
      setText(el.updateBannerDetail, '立即重启并完成安装');
      setText(el.updateBannerAction, '立即重启');
    }
    const disableBanner = status === 'downloading';
    if (el.updateBannerAction.disabled !== disableBanner) el.updateBannerAction.disabled = disableBanner;
  }
}

async function handleUpdateAction() {
  if (!updateView) return;
  const status = updateView.status;
  if (status === 'checking' || status === 'downloading') return;
  try {
    if (status === 'available') {
      updateView = await api.downloadUpdate();
      renderUpdate();
      return;
    }
    if (status === 'downloaded') {
      await api.installUpdate();
      return;
    }
    updateSourceDirty = false;
    updateView = Object.assign({}, updateView, { status: 'checking', percent: 0, message: '正在连接更新服务器…' });
    renderUpdate();
    updateView = await api.checkUpdate();
    renderUpdate();
  } catch (err) {
    showToast((err && err.message) || '更新操作失败', 'error');
    try {
      updateView = await api.getUpdateState();
      renderUpdate();
    } catch (_) {}
  }
}

function setLoginMode(mode) {
  loginMode = mode === 'token' ? 'token' : 'password';
  const isPassword = loginMode === 'password';
  el.modePassword.classList.toggle('active', isPassword);
  el.modeToken.classList.toggle('active', !isPassword);
  el.modePassword.setAttribute('aria-selected', isPassword ? 'true' : 'false');
  el.modeToken.setAttribute('aria-selected', !isPassword ? 'true' : 'false');
  el.usernameField.hidden = !isPassword;
  el.passwordField.hidden = !isPassword;
  el.tokenField.hidden = isPassword;
  el.formNote.textContent = isPassword
    ? '登录后会用受保护接口确认凭据，再建立实时连接。密码与 Token 由 Windows 安全存储加密。'
    : 'API Token 同样会先通过受保护接口校验；失败时不会覆盖当前有效连接与已保存配置。';
  clearLoginError();
  [el.passwordInput, el.tokenInput].forEach(input => {
    if (input.type !== 'password') input.type = 'password';
    const toggle = document.querySelector(`[data-reveal="${input.id}"]`);
    if (toggle) {
      toggle.setAttribute('aria-pressed', 'false');
      toggle.title = input.id === 'passwordInput' ? '显示密码' : '显示 Token';
    }
  });
}

function clearLoginError() {
  el.loginError.hidden = true;
  el.loginError.textContent = '';
}

function showLoginError(message) {
  el.loginError.hidden = !message;
  el.loginError.textContent = message || '';
}

function updateLoginButton() {
  const loading = loggingIn || !!(view && view.auth.loading);
  if (el.loginSubmit.disabled !== loading) el.loginSubmit.disabled = loading;
  setClass(el.loginSubmit, 'loading', loading);
  setText(el.loginSubmit.querySelector('.btn-label'), loading ? '正在验证安全连接…' : '验证并登录');
  el.loginSubmit.setAttribute('aria-busy', loading ? 'true' : 'false');
  if (el.modePassword.disabled !== loading) el.modePassword.disabled = loading;
  if (el.modeToken.disabled !== loading) el.modeToken.disabled = loading;
}

function renderAccount() {
  if (!view) return;
  const auth = view.auth;
  setText(el.authState, auth.loading ? '验证中' : (auth.authenticated ? '已连接' : (auth.error ? '验证失败' : '未登录')));
  setClass(el.authState, 'ok', !!auth.authenticated);
  const logoutDisabled = !auth.authenticated && !auth.hasSavedPassword && !auth.hasSavedToken;
  if (el.logoutBtn.disabled !== logoutDisabled) el.logoutBtn.disabled = logoutDisabled;
  if (auth.authenticated) {
    const mode = auth.mode === 'token' ? 'API Token' : `账号 ${auth.username}`;
    setText(el.accountLabel, `${auth.siteName || '哪吒监控'} · 已安全连接`);
    setText(el.accountDetail, `${mode} · Token 已由 Windows 安全存储加密`);
  } else if (auth.hasSavedPassword || auth.hasSavedToken) {
    setText(el.accountLabel, '已保存安全凭据，但尚未通过验证');
    setText(el.accountDetail, '点击“验证并登录”重新连接，或查看上方真实错误');
  } else {
    setText(el.accountLabel, '当前未连接');
    setText(el.accountDetail, '凭据仅保存在此电脑，不会写入配置文件明文');
  }
  updateLoginButton();
}

async function openDrawer(open) {
  try {
    await api.openDrawer(!!open);
    if (open) {
      try {
        updateView = await api.getUpdateState();
        updateSourceDirty = false;
        renderUpdate();
      } catch (_) {}
    }
  } catch (err) {
    showToast(err.message || '无法打开设置面板', 'error');
  }
}

function clearToastTimers(node) {
  const timers = toastTimers.get(node);
  if (!timers) return;
  timers.forEach(timer => clearTimeout(timer));
  toastTimers.delete(node);
}

function removeToast(node) {
  if (!node) return;
  clearToastTimers(node);
  node.remove();
}

function showToast(message, kind = 'info') {
  if (!message) return null;
  while (el.toastHost.children.length >= MAX_TOASTS) {
    removeToast(el.toastHost.firstElementChild);
  }
  const node = document.createElement('div');
  node.className = `toast ${kind}`;
  node.textContent = String(message).slice(0, 260);
  el.toastHost.appendChild(node);
  const outTimer = setTimeout(() => {
    node.classList.add('out');
    const removeTimer = setTimeout(() => removeToast(node), 220);
    const timers = toastTimers.get(node);
    if (timers) timers.push(removeTimer);
  }, 2800);
  toastTimers.set(node, [outTimer]);
  return node;
}

async function submitLogin(event) {
  event.preventDefault();
  if (loggingIn) return;
  clearLoginError();
  const baseUrl = el.baseUrlInput.value.trim();
  const username = el.usernameInput.value.trim();
  const password = el.passwordInput.value;
  const token = el.tokenInput.value.trim();
  if (!baseUrl) {
    showLoginError('请填写面板地址');
    el.baseUrlInput.focus();
    return;
  }
  if (loginMode === 'password' && !username) {
    showLoginError('请输入用户名');
    el.usernameInput.focus();
    return;
  }
  if (loginMode === 'password' && !password && !(view && view.auth.hasSavedPassword)) {
    showLoginError('请输入密码');
    el.passwordInput.focus();
    return;
  }
  if (loginMode === 'token' && !token && !(view && view.auth.hasSavedToken)) {
    showLoginError('请输入 API Token');
    el.tokenInput.focus();
    return;
  }

  loggingIn = true;
  updateLoginButton();
  try {
    const result = await api.login({ baseUrl, username, mode: loginMode, password, token });
    if (result && result.ok) {
      await openDrawer(false);
      showToast('验证成功，实时监控已启动', 'success');
    } else {
      showLoginError((result && result.error) || '登录失败，请检查服务器返回信息');
    }
  } catch (err) {
    showLoginError(err.message || String(err));
  } finally {
    loggingIn = false;
    updateLoginButton();
  }
}

/* 滚轮平滑与按住拖拽惯性滚屏 */
let scrollTarget = 0;
let scrollRaf = 0;
let scrollLastTime = 0;
let wheelSettleTimer = 0;
let hintHideTimer = 0;
let dragState = null;
let inertiaRaf = 0;
let suppressClick = false;
let scrollingTimer = 0;
let drawerScrollTarget = 0;
let drawerScrollRaf = 0;
let drawerScrollLastTime = 0;

function markScrolling() {
  if (!isScrolling()) setClass(el.body, 'is-scrolling', true);
  clearTimeout(scrollingTimer);
  scrollingTimer = setTimeout(() => {
    scrollingTimer = 0;
    setClass(el.body, 'is-scrolling', false);
    flushDeferredRender();
  }, SCROLL_SETTLE_MS);
}

function maxScroll() {
  return Math.max(0, el.scroller.scrollHeight - el.scroller.clientHeight);
}

function updateScrollHint() {
  const max = maxScroll();
  el.scrollHint.classList.toggle('visible', max > 4);
  if (max <= 4) return;
  const track = Math.max(1, el.scrollShell.clientHeight - 20);
  const thumb = Math.max(20, Math.min(track, track * el.scroller.clientHeight / el.scroller.scrollHeight));
  const top = (el.scroller.scrollTop / max) * Math.max(0, track - thumb);
  el.scrollHint.style.setProperty('--scroll-thumb', `${top.toFixed(1)}px`);
  el.scrollHint.querySelector('i').style.height = `${thumb.toFixed(1)}px`;
  el.scrollHint.classList.add('visible');
  clearTimeout(hintHideTimer);
  hintHideTimer = setTimeout(() => el.scrollHint.classList.remove('visible'), 720);
}

function cancelInertia() {
  if (inertiaRaf) cancelAnimationFrame(inertiaRaf);
  inertiaRaf = 0;
}

function cancelDrawerScroll() {
  if (drawerScrollRaf) cancelAnimationFrame(drawerScrollRaf);
  drawerScrollRaf = 0;
  drawerScrollLastTime = 0;
  drawerScrollTarget = el.drawerScroll.scrollTop;
}

function drawerScrollLoop(now) {
  const dt = Math.min(34, Math.max(8, now - (drawerScrollLastTime || now)));
  drawerScrollLastTime = now;
  const diff = drawerScrollTarget - el.drawerScroll.scrollTop;
  if (Math.abs(diff) < 0.35) {
    el.drawerScroll.scrollTop = drawerScrollTarget;
    drawerScrollRaf = 0;
    drawerScrollLastTime = 0;
    return;
  }
  el.drawerScroll.scrollTop += diff * (1 - Math.pow(0.84, dt / 16));
  markScrolling();
  drawerScrollRaf = requestAnimationFrame(drawerScrollLoop);
}

function wheelDrawer(event) {
  if (!view || !view.dock.drawerOpen) return;
  const max = Math.max(0, el.drawerScroll.scrollHeight - el.drawerScroll.clientHeight);
  if (max <= 1) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 18 : (event.deltaMode === 2 ? el.drawerScroll.clientHeight : 1);
  if (!drawerScrollRaf) drawerScrollTarget = el.drawerScroll.scrollTop;
  drawerScrollTarget = clamp(drawerScrollTarget + event.deltaY * unit * 0.94, 0, max);
  markScrolling();
  if (!drawerScrollRaf) drawerScrollRaf = requestAnimationFrame(drawerScrollLoop);
}

function smoothScrollLoop(now) {
  const dt = Math.min(34, Math.max(8, now - (scrollLastTime || now)));
  scrollLastTime = now;
  const diff = scrollTarget - el.scroller.scrollTop;
  // 每帧只在差值 ≥ 0.5px 时写入 scrollTop，避免亚像素抖动引发无意义重绘。
  if (Math.abs(diff) < 0.5) {
    scrollRaf = 0;
    scrollLastTime = 0;
    return;
  }
  const factor = 1 - Math.pow(0.88, dt / 16);
  el.scroller.scrollTop += diff * factor;
  markScrolling();
  scrollRaf = requestAnimationFrame(smoothScrollLoop);
}

function wheelDeltaPx(event) {
  // 对齐云上晴雨：鼠标滚轮约 66px/格，触控板小增量保持线性跟手。
  if (event.deltaMode === 1) return event.deltaY * 22;
  if (event.deltaMode === 2) return event.deltaY * el.scroller.clientHeight;
  const abs = Math.abs(event.deltaY);
  return event.deltaY * (abs >= 80 ? 0.66 : 0.92);
}

function wheelScroll(event) {
  if (view && view.dock.drawerOpen) return;
  if (maxScroll() <= 1) return;
  const delta = wheelDeltaPx(event);
  const atEdge = (delta < 0 && scrollTarget <= 0) || (delta > 0 && scrollTarget >= maxScroll());
  if (!atEdge) event.preventDefault();
  cancelInertia();
  if (!scrollRaf) scrollTarget = el.scroller.scrollTop;
  scrollTarget = clamp(scrollTarget + delta, 0, maxScroll());
  markScrolling();
  if (!scrollRaf) scrollRaf = requestAnimationFrame(smoothScrollLoop);
  updateScrollHint();
}

function startInertia(velocity) {
  cancelInertia();
  let last = performance.now();
  const step = now => {
    const dt = Math.min(32, now - last);
    last = now;
    const max = maxScroll();
    if (max <= 1 || Math.abs(velocity) < 0.08) {
      inertiaRaf = 0;
      scrollTarget = el.scroller.scrollTop;
      return;
    }
    const next = clamp(el.scroller.scrollTop + velocity * dt / 16, 0, max);
    const hitEdge = next === 0 || next === max;
    const step = next - el.scroller.scrollTop;
    if (Math.abs(step) >= 0.5) el.scroller.scrollTop = next;
    scrollTarget = el.scroller.scrollTop;
    velocity *= Math.pow(0.94, dt / 16);
    markScrolling();
    updateScrollHint();
    inertiaRaf = hitEdge ? 0 : requestAnimationFrame(step);
  };
  inertiaRaf = requestAnimationFrame(step);
}

function onScrollerPointerDown(event) {
  if (event.button !== 0 || (view && view.dock.drawerOpen)) return;
  if (event.target.closest('input, a, .open-panel-btn')) return;
  cancelInertia();
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  scrollRaf = 0;
  dragState = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    lastY: event.clientY,
    lastAt: performance.now(),
    startTop: el.scroller.scrollTop,
    dragging: false,
    velocity: 0
  };
}

function onScrollerPointerMove(event) {
  if (!dragState || dragState.id !== event.pointerId) return;
  const dy = event.clientY - dragState.y;
  if (!dragState.dragging && Math.abs(dy) > 5) {
    dragState.dragging = true;
    el.scroller.classList.add('grabbing');
    markScrolling();
    try { el.scroller.setPointerCapture(event.pointerId); } catch (_) {}
  }
  if (!dragState.dragging) return;
  event.preventDefault();
  const now = performance.now();
  const dt = Math.max(1, now - dragState.lastAt);
  const deltaY = event.clientY - dragState.lastY;
  dragState.velocity = -deltaY / dt * 16;
  dragState.lastY = event.clientY;
  dragState.lastAt = now;
  const next = clamp(dragState.startTop - dy, 0, maxScroll());
  el.scroller.scrollTop = next;
  scrollTarget = next;
  markScrolling();
  updateScrollHint();
}

function onScrollerPointerUp(event) {
  if (!dragState || dragState.id !== event.pointerId) return;
  const state = dragState;
  dragState = null;
  el.scroller.classList.remove('grabbing');
  try { el.scroller.releasePointerCapture(event.pointerId); } catch (_) {}
  if (state.dragging) {
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 80);
    if (performance.now() - state.lastAt < 90) startInertia(clamp(state.velocity, -42, 42));
  }
}

/* 窗口/胶囊拖拽 */
function bindDragSurface(node) {
  node.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button, input, a, .no-drag')) return;
    try { node.setPointerCapture(event.pointerId); } catch (_) {}
    api.dragStart(event.screenX, event.screenY);
  });
  node.addEventListener('pointermove', event => {
    if (!node.hasPointerCapture || !node.hasPointerCapture(event.pointerId)) return;
    api.dragMove(event.screenX, event.screenY);
  });
  const end = event => {
    try { node.releasePointerCapture(event.pointerId); } catch (_) {}
    api.dragEnd();
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}

function bindPillDrag() {
  el.pillGrip.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    pillDragging = true;
    syncPillCarouselTimer();
    try { el.pillGrip.setPointerCapture(event.pointerId); } catch (_) {}
    api.dragStart(event.screenX, event.screenY);
  });
  el.pillGrip.addEventListener('pointermove', event => {
    if (!el.pillGrip.hasPointerCapture(event.pointerId)) return;
    api.dragMove(event.screenX, event.screenY);
  });
  const end = event => {
    try { el.pillGrip.releasePointerCapture(event.pointerId); } catch (_) {}
    pillDragging = false;
    syncPillCarouselTimer();
    api.dragEnd();
  };
  el.pillGrip.addEventListener('pointerup', end);
  el.pillGrip.addEventListener('pointercancel', end);
}

function bindEvents() {
  $$('[data-drag]').forEach(bindDragSurface);
  bindPillDrag();
  el.pill.addEventListener('mouseenter', () => {
    pillHovered = true;
    syncPillCarouselTimer();
    api.dockHover(true);
  });
  el.pill.addEventListener('mouseleave', () => {
    pillHovered = false;
    syncPillCarouselTimer();
    api.dockHover(false);
  });
  el.pillView.addEventListener('animationend', () => el.pillView.classList.remove('is-switching'));

  el.siteChip.addEventListener('click', async () => {
    if (!view || !view.auth.authenticated) {
      openDrawer(true);
      return;
    }
    const opened = await api.openExternal(view.auth.baseUrl);
    if (!opened) showToast('面板地址未通过安全校验，无法打开', 'error');
  });
  el.btnSettings.addEventListener('click', () => openDrawer(true));
  el.btnHide.addEventListener('click', () => api.hide());
  el.drawerBack.addEventListener('click', () => openDrawer(false));
  el.drawerScrim.addEventListener('click', () => openDrawer(false));
  el.btnRefresh.addEventListener('click', async () => {
    if (refreshing) return;
    refreshing = true;
    el.btnRefresh.disabled = true;
    el.btnRefresh.classList.add('spinning');
    el.btnRefresh.setAttribute('aria-busy', 'true');
    const startedAt = performance.now();
    try {
      await api.refresh();
    } catch (err) {
      showToast(err.message || '刷新失败', 'error');
    } finally {
      const remaining = Math.max(0, 480 - (performance.now() - startedAt));
      if (remaining) await new Promise(resolve => setTimeout(resolve, remaining));
      refreshing = false;
      el.btnRefresh.disabled = false;
      el.btnRefresh.classList.remove('spinning');
      el.btnRefresh.removeAttribute('aria-busy');
    }
  });
  el.btnTheme.addEventListener('click', () => {
    if (!view) return;
    updateSettings({ theme: view.settings.theme === 'dark' ? 'light' : 'dark' });
  });
  el.tabServers.addEventListener('click', () => {
    activeTab = 'servers';
    activeGroup = 'all';
    el.scroller.scrollTop = 0;
    renderChrome();
    renderGroups();
    renderList();
  });
  el.tabServices.addEventListener('click', () => {
    activeTab = 'services';
    el.scroller.scrollTop = 0;
    renderChrome();
    renderGroups();
    renderList();
  });
  const syncSearchClear = () => {
    const hasText = !!el.searchInput.value;
    if (el.searchClear.hidden === hasText) el.searchClear.hidden = !hasText;
  };
  const applySearch = resetScroll => {
    searchQuery = el.searchInput.value;
    syncSearchClear();
    if (resetScroll) el.scroller.scrollTop = 0;
    renderList();
  };
  const clearSearch = (focus = false) => {
    el.searchInput.value = '';
    applySearch(true);
    if (focus) el.searchInput.focus();
  };
  el.searchInput.addEventListener('compositionstart', () => {
    searchComposing = true;
  });
  el.searchInput.addEventListener('compositionend', () => {
    searchComposing = false;
    applySearch(true);
  });
  el.searchInput.addEventListener('input', event => {
    syncSearchClear();
    if (!searchComposing && !event.isComposing) applySearch(true);
  });
  el.searchClear.addEventListener('click', () => clearSearch(true));
  el.groupRow.addEventListener('click', event => {
    const chip = event.target.closest('[data-group]');
    if (!chip) return;
    activeGroup = chip.dataset.group;
    el.scroller.scrollTop = 0;
    renderGroups();
    renderList();
  });
  el.statusBanner.addEventListener('click', () => {
    if (!view.auth.authenticated) {
      openDrawer(true);
    } else if ((view.servers || []).some(s => !s.online)) {
      activeTab = 'servers';
      activeGroup = 'all';
      renderChrome();
      renderGroups();
      renderList();
    } else if ((view.services || []).some(s => s.status === 'down')) {
      activeTab = 'services';
      renderChrome();
      renderGroups();
      renderList();
    } else {
      openDrawer(true);
    }
  });
  el.list.addEventListener('click', async event => {
    if (suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const externalBtn = event.target.closest('[data-open-panel]');
    if (externalBtn) {
      event.preventDefault();
      event.stopPropagation();
      const opened = await api.openExternal(externalBtn.dataset.openPanel);
      if (!opened) showToast('链接仅允许打开有效的 HTTP / HTTPS 地址', 'error');
      return;
    }
    const emptyLogin = event.target.closest('[data-empty-login]');
    if (emptyLogin) {
      openDrawer(true);
      return;
    }
    const clearFilters = event.target.closest('[data-clear-filters]');
    if (clearFilters) {
      activeGroup = 'all';
      el.searchInput.value = '';
      searchQuery = '';
      syncSearchClear();
      el.scroller.scrollTop = 0;
      renderGroups();
      renderList();
      return;
    }
    const nodeMain = event.target.closest('.node-main');
    const serviceMain = event.target.closest('.service-main');
    const main = nodeMain || serviceMain;
    const host = main && main.closest('[data-render-key]');
    if (host) toggleCard(host.dataset.renderKey);
  });

  el.modePassword.addEventListener('click', () => setLoginMode('password'));
  el.modeToken.addEventListener('click', () => setLoginMode('token'));
  $$('.reveal-btn').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.reveal);
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.setAttribute('aria-pressed', reveal ? 'true' : 'false');
      button.title = `${reveal ? '隐藏' : '显示'}${input.id === 'passwordInput' ? '密码' : ' Token'}`;
      input.focus();
    });
  });
  el.loginForm.addEventListener('submit', submitLogin);
  el.loginForm.addEventListener('input', () => {
    if (!el.loginError.hidden) clearLoginError();
  });
  el.themeOptions.forEach(button => {
    button.addEventListener('click', () => updateSettings({ theme: button.dataset.themeChoice }));
  });
  el.pillMetricOptions.forEach(button => {
    button.addEventListener('click', () => updateSettings({ pillMetric: button.dataset.metricChoice }));
  });
  const bindToggle = (node, key) => node.addEventListener('change', () => updateSettings({ [key]: node.checked }));
  bindToggle(el.edgeDockToggle, 'edgeDock');
  bindToggle(el.topmostToggle, 'alwaysOnTop');
  bindToggle(el.autoLaunchToggle, 'autoLaunch');
  bindToggle(el.notifyToggle, 'notify');
  el.dockPinToggle.addEventListener('change', async () => {
    try { await api.setDockPinned(el.dockPinToggle.checked); } catch (err) {
      showToast(err.message || '固定状态更新失败', 'error');
    }
  });
  el.dockPinBtn.addEventListener('click', async () => {
    if (!view) return;
    try { await api.setDockPinned(!view.dock.pinned); } catch (err) {
      showToast(err.message || '固定状态更新失败', 'error');
    }
  });
  el.logoutBtn.addEventListener('click', async () => {
    try {
      await api.logout();
      applyState(await api.getState());
      fillDrawerFromState();
    } catch (err) {
      showToast(err.message || '退出登录失败', 'error');
    }
  });
  el.quitBtn.addEventListener('click', () => api.quit());
  el.updateActionBtn.addEventListener('click', handleUpdateAction);
  el.updateBannerAction.addEventListener('click', handleUpdateAction);
  el.updateBannerDismiss.addEventListener('click', () => {
    updateBannerDismissed = (updateView && updateView.version) || '';
    renderUpdate();
  });
  el.updateSourceInput.addEventListener('input', () => { updateSourceDirty = true; });
  el.updateSourceInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      el.updateSourceSave.click();
    }
  });
  el.updateSourceSave.addEventListener('click', async () => {
    try {
      updateView = await api.setUpdateSource(el.updateSourceInput.value.trim());
      updateSourceDirty = false;
      renderUpdate();
      showToast(updateView.isCustom ? '自定义更新源已保存' : '已恢复 GitHub 官方更新源', 'success');
    } catch (err) {
      showToast((err && err.message) || '更新源保存失败', 'error');
    }
  });
  el.updateSourceReset.addEventListener('click', async () => {
    try {
      updateView = await api.setUpdateSource('');
      updateSourceDirty = false;
      renderUpdate();
      showToast('已恢复 GitHub 官方更新源', 'success');
    } catch (err) {
      showToast((err && err.message) || '重置更新源失败', 'error');
    }
  });

  el.scroller.addEventListener('wheel', wheelScroll, { passive: false });
  el.scroller.addEventListener('scroll', () => {
    markScrolling();
    updateScrollHint();
  }, { passive: true });
  el.scroller.addEventListener('pointerdown', onScrollerPointerDown);
  el.scroller.addEventListener('pointermove', onScrollerPointerMove);
  el.scroller.addEventListener('pointerup', onScrollerPointerUp);
  el.scroller.addEventListener('pointercancel', onScrollerPointerUp);
  el.drawerScroll.addEventListener('wheel', wheelDrawer, { passive: false });
  window.addEventListener('resize', updateScrollHint);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || searchComposing) return;
    if (view && view.dock.drawerOpen) {
      event.preventDefault();
      openDrawer(false);
      return;
    }
    if (el.searchInput.value || searchQuery) {
      event.preventDefault();
      clearSearch(document.activeElement === el.searchInput);
    }
  });
}

function toggleCard(key) {
  const record = cardViews.get(key);
  if (!record) return;
  if (expandedCards.has(key)) expandedCards.delete(key);
  else expandedCards.add(key);
  syncExpanded(record);
  requestAnimationFrame(updateScrollHint);
}

async function updateSettings(patch) {
  if (!view) return;
  const previous = Object.assign({}, view.settings);
  Object.assign(view.settings, patch);
  applyShellState();
  renderPillCurrent();
  try {
    const synced = await api.updateSettings(patch);
    if (synced) view.settings = Object.assign({}, view.settings, synced);
    applyShellState();
    renderPillCurrent();
  } catch (err) {
    view.settings = previous;
    applyShellState();
    renderPillCurrent();
    showToast(err.message || '设置更新失败', 'error');
  }
}

function applyState(next) {
  if (!next) return;
  view = next;
  renderAll();
}

function applyPillState(next) {
  if (!next || !view) return;
  const wasAuthenticated = !!view.auth.authenticated;
  view.auth = Object.assign({}, view.auth, next.auth || {});
  view.settings = Object.assign({}, view.settings, next.settings || {});
  view.connection = next.connection || view.connection;
  view.servers = Array.isArray(next.servers) ? next.servers : view.servers;
  view.dock = next.dock || view.dock;
  applyShellState();
  renderPillCurrent();
  if (wasAuthenticated !== !!view.auth.authenticated) {
    // 登出/会话失效时即使处于收起态也只清一次列表，避免旧节点 DOM 与 Set 长期驻留。
    if (isDomGated()) pendingRender = true;
    else renderList();
  }
}

function trimRendererMemory() {
  for (const node of Array.from(el.toastHost.children)) removeToast(node);
  cancelInertia();
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  scrollRaf = 0;
  cancelDrawerScroll();
  if (wheelSettleTimer) clearTimeout(wheelSettleTimer);
  wheelSettleTimer = 0;
  if (hintHideTimer) clearTimeout(hintHideTimer);
  hintHideTimer = 0;
  updateView = null;
  // 清掉离屏断开节点可能留下的扩展状态键，避免 Set 长期持有已删除卡片。
  for (const key of Array.from(expandedCards)) {
    if (!cardViews.has(key)) expandedCards.delete(key);
  }
}
window.NezhaRendererTrim = trimRendererMemory;

async function bootstrap() {
  formatClock();
  bindEvents();
  api.onState(applyState);
  if (typeof api.onPillState === 'function') api.onPillState(applyPillState);
  if (typeof api.onVisibility === 'function') {
    api.onVisibility(payload => setWindowHidden(!(payload && payload.visible)));
  }
  if (typeof api.onTrim === 'function') api.onTrim(trimRendererMemory);
  document.addEventListener('visibilitychange', () => setWindowHidden(document.hidden));
  api.onToast(payload => {
    if (payload && payload.message) showToast(payload.message, payload.kind);
  });
  if (typeof api.onUpdateStatus === 'function') {
    api.onUpdateStatus(next => {
      updateView = next;
      if (windowHidden) return;
      renderUpdate();
    });
  }
  try {
    applyState(await api.getState());
    setWindowHidden(!!document.hidden);
    if (typeof api.getUpdateState === 'function') {
      updateView = await api.getUpdateState();
      renderUpdate();
    }
  } catch (err) {
    showToast(err.message || '无法读取应用状态', 'error');
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);


