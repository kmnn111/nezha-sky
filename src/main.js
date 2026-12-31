'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  app, BrowserWindow, ipcMain, screen, safeStorage, Tray, Menu, nativeImage,
  Notification, globalShortcut, shell
} = require('electron');
const { PILL_W, PILL_H, BASE_W, dockTarget, computeDockRestore, pillShapeRect } = require('./lib/dock-geom');
const { createDockShapeController } = require('./lib/dock-morph');
const { cleanBaseUrl, mergeServers, parseServicesPayload } = require('./core/nezha');
const { ensureAuthenticated } = require('./core/auth-flow');
const { NezhaService } = require('./core/nezha-service');
const { safeExternalUrl } = require('./lib/url-policy');
const {
  DEFAULT_UPDATE_SOURCE, validateUpdateSource, normalizeUpdateSource
} = require('./lib/ota-guard');

const BASE_H = 640;
const SNAP_IN = 26;
const SNAP_OUT = 90;
const EXPAND_DELAY = 150;
const COLLAPSE_DELAY = 500;
const DOCK_POLL_MS = 40;
const PILL_METRIC_KEYS = ['cpu', 'memory', 'disk', 'load', 'network'];
const APP_NAME = 'NezhaSky';
const DEFAULT_BASE_URL = 'https://nezha.kmnn123.top';
const DEFAULT_USERNAME = 'admin';

if (process.env.NEZHA_SKY_DATA_DIR) {
  app.setPath('userData', path.resolve(process.env.NEZHA_SKY_DATA_DIR));
}
app.setName(APP_NAME);
app.setAppUserModelId('com.kmnn111.nezhasky');
// 隐藏到托盘后允许主动触发一次 GC，释放已经脱离视图的节点与状态对象。
app.commandLine.appendSwitch('js-flags', '--expose-gc');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let win = null;
let tray = null;
let quitting = false;
let hoverTimer = null;
let pollTimer = null;
let glueTimer = null;
let hoverInside = false;
let hoverSince = 0;
let leaveSince = 0;
let programmaticUntil = 0;
let dragBase = null;
let dragTimer = null;
let saveGeomTimer = null;
let servicesReady = false;
let settingTimer = null;
let saveGeometryDuringDock = false;
let refreshPromise = null;
let trayMenuSignature = '';
let authGeneration = 0;
let dockShape = null;
let hiddenTrimTimer = null;
let rendererVisibility = true;

const defaultSettings = () => ({
  theme: 'light',
  pillMetric: 'cpu',
  edgeDock: true,
  alwaysOnTop: false,
  autoLaunch: false,
  notify: true,
  dockPinned: false,
  updateSource: '',
  auth: {
    baseUrl: DEFAULT_BASE_URL,
    username: DEFAULT_USERNAME,
    mode: 'password',
    tokenEnc: '',
    passwordEnc: '',
    siteName: ''
  },
  winPos: null,
  docked: false,
  dockX: null,
  dockDisplayId: null,
  dockRelX: null
});

let settings = defaultSettings();
let settingsPath = '';

const runtime = {
  token: '',
  password: '',
  authenticated: false,
  loading: false,
  loginError: '',
  lastError: '',
  siteName: '',
  servers: [],
  groups: [],
  services: [],
  wsState: 'offline',
  wsAttempt: 0,
  wsNextRetryAt: 0,
  lastUpdate: 0,
  docked: false,
  expanded: false,
  pinned: false,
  drawerOpen: false,
  reauthPromise: null,
  baselineServers: false,
  acceptData: false
};

/* ---------------- OTA 更新状态（electron-updater 在 initUpdates 中延迟加载） ---------------- */
let autoUpdater = null;
let updateFirstTimer = null;
let updateIntervalTimer = null;
let updateCheckInFlight = false;
let updateDownloadInFlight = false;
const updateRuntime = {
  status: 'idle',
  currentVersion: app.getVersion(),
  version: '',
  releaseNotes: '',
  percent: 0,
  message: '尚未检查更新',
  lastCheckedAt: 0
};

function loadSettings() {
  settingsPath = path.join(app.getPath('userData'), 'settings.json');
  let disk = {};
  try {
    disk = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } catch (_) {}
  const base = defaultSettings();
  settings = Object.assign(base, disk && typeof disk === 'object' ? disk : {});
  settings.auth = Object.assign(base.auth, disk.auth && typeof disk.auth === 'object' ? disk.auth : {});
  settings.theme = settings.theme === 'dark' ? 'dark' : 'light';
  settings.pillMetric = PILL_METRIC_KEYS.includes(settings.pillMetric) ? settings.pillMetric : 'cpu';
  for (const k of ['edgeDock', 'alwaysOnTop', 'autoLaunch', 'notify', 'dockPinned', 'docked']) {
    settings[k] = !!settings[k];
  }
  try { settings.auth.baseUrl = cleanBaseUrl(settings.auth.baseUrl || DEFAULT_BASE_URL); }
  catch (_) { settings.auth.baseUrl = DEFAULT_BASE_URL; }
  settings.auth.username = String(settings.auth.username || DEFAULT_USERNAME).slice(0, 128);
  settings.auth.mode = settings.auth.mode === 'token' ? 'token' : 'password';
  const sourceCheck = validateUpdateSource(settings.updateSource);
  settings.updateSource = sourceCheck.ok && sourceCheck.custom ? sourceCheck.url : '';
  runtime.siteName = String(settings.auth.siteName || '').slice(0, 120);
}

function persist(patch = {}) {
  settings = Object.assign({}, settings, patch);
  try {
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    const tmp = `${settingsPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8');
    fs.renameSync(tmp, settingsPath);
  } catch (err) {
    console.error('[NezhaSky] 保存配置失败', err);
  }
}

function encryptSecret(value, label) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error(`${label}无法安全保存：系统安全存储不可用`);
  }
  return safeStorage.encryptString(String(value)).toString('base64');
}

function decryptSecret(encoded, label) {
  if (!encoded) return '';
  try {
    if (!safeStorage.isEncryptionAvailable()) return '';
    return safeStorage.decryptString(Buffer.from(String(encoded), 'base64'));
  } catch (err) {
    console.warn(`[NezhaSky] 无法解密${label}`, err.message);
    return '';
  }
}

function loadRuntimeSecrets() {
  runtime.password = decryptSecret(settings.auth.passwordEnc, '密码');
  runtime.token = decryptSecret(settings.auth.tokenEnc, 'Token');
  runtime.pinned = false;
}

function publicState() {
  return {
    auth: {
      authenticated: !!runtime.authenticated,
      baseUrl: settings.auth.baseUrl,
      username: settings.auth.username,
      mode: settings.auth.mode,
      siteName: runtime.siteName || settings.auth.siteName || '',
      loading: !!runtime.loading,
      error: runtime.loginError || '',
      lastError: runtime.lastError || '',
      hasSavedPassword: !!runtime.password,
      hasSavedToken: !!runtime.token
    },
    settings: {
      theme: settings.theme,
      pillMetric: settings.pillMetric,
      edgeDock: !!settings.edgeDock,
      alwaysOnTop: !!settings.alwaysOnTop,
      autoLaunch: !!settings.autoLaunch,
      notify: !!settings.notify,
      dockPinned: !!runtime.pinned
    },
    connection: {
      ws: runtime.wsState,
      attempt: runtime.wsAttempt,
      nextRetryAt: runtime.wsNextRetryAt,
      lastUpdate: runtime.lastUpdate
    },
    servers: runtime.servers,
    groups: runtime.groups,
    services: runtime.services,
    dock: {
      docked: !!runtime.docked,
      expanded: !!runtime.expanded,
      pinned: !!runtime.pinned,
      drawerOpen: !!runtime.drawerOpen
    },
    version: app.getVersion()
  };
}

function send(channel, payload) {
  if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
    win.webContents.send(channel, payload);
  }
}

function pillState() {
  const full = publicState();
  return {
    auth: {
      authenticated: full.auth.authenticated,
      loading: full.auth.loading,
      error: full.auth.error,
      siteName: full.auth.siteName
    },
    settings: { pillMetric: full.settings.pillMetric },
    connection: full.connection,
    servers: full.servers,
    dock: full.dock
  };
}

function rendererVisible() {
  return !!(win && !win.isDestroyed() && win.isVisible());
}

/**
 * 隐藏到托盘时不向渲染层推任何状态；吸顶收起时只推轻量胶囊状态。
 * 展开/显示窗口时传入 { full: true }，渲染层立即做一次全量对账。
 */
function pushState(options = {}) {
  refreshTrayMenu();
  if (!rendererVisible()) return;
  const full = !!options.full;
  if (!full && runtime.docked && !runtime.expanded) {
    send('state:pill', pillState());
    return;
  }
  send('state:changed', publicState());
}

function toast(message, kind = 'info') {
  if (!rendererVisible()) return;
  send('app:toast', { message: String(message || '').slice(0, 300), kind });
}

/* ---------------- OTA 自动更新（electron-updater 无签名模式） ---------------- */

function publicUpdateState() {
  const sourceCheck = validateUpdateSource(settings.updateSource);
  return {
    status: updateRuntime.status,
    currentVersion: updateRuntime.currentVersion || app.getVersion(),
    version: updateRuntime.version || '',
    releaseNotes: updateRuntime.releaseNotes || '',
    percent: Math.max(0, Math.min(100, Math.round(Number(updateRuntime.percent) || 0))),
    message: updateRuntime.message || '',
    lastCheckedAt: updateRuntime.lastCheckedAt || 0,
    source: sourceCheck.ok ? sourceCheck.url : DEFAULT_UPDATE_SOURCE,
    customSource: sourceCheck.ok && sourceCheck.custom ? sourceCheck.url : (settings.updateSource || ''),
    isCustom: !!(sourceCheck.ok && sourceCheck.custom),
    canCheck: !!app.isPackaged || !!(sourceCheck.ok && sourceCheck.custom),
    defaultSource: DEFAULT_UPDATE_SOURCE
  };
}

function setUpdateStatus(patch = {}) {
  updateRuntime.currentVersion = app.getVersion();
  Object.assign(updateRuntime, patch);
  send('update:status', publicUpdateState());
}

function formatReleaseNotes(value) {
  let text = '';
  if (typeof value === 'string') text = value;
  else if (Array.isArray(value)) {
    text = value.map(item => {
      if (!item) return '';
      if (typeof item === 'string') return item;
      const note = typeof item.note === 'string' ? item.note : '';
      return item.version ? `${item.version}\n${note}` : note;
    }).filter(Boolean).join('\n');
  }
  return String(text || '').replace(/\r/g, '').trim().slice(0, 800);
}

function friendlyUpdateError(err) {
  const raw = String((err && (err.message || err.code)) || err || '未知错误');
  const code = String((err && err.code) || '');
  if (/404|HttpError/i.test(raw) || /404/.test(code)) {
    return '更新服务器返回 404，请确认更新源地址与 latest.yml 是否存在';
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|net::ERR|socket hang up/i.test(raw + ' ' + code)) {
    return '无法连接更新服务器，请检查网络或自定义更新源地址';
  }
  if (/sha512|checksum|integrity/i.test(raw)) {
    return '更新包完整性校验失败，请稍后重试';
  }
  if (/ERR_UPDATER_INVALID_VERSION|valid semver/i.test(raw)) {
    return '更新元数据版本号无效，请检查 latest.yml';
  }
  if (/ERR_UPDATER_CHANNEL_FILE_NOT_FOUND|channel.*not found/i.test(raw)) {
    return '更新服务器缺少 latest.yml，请确认更新源为发布目录';
  }
  if (/ENOENT/i.test(raw + ' ' + code)) {
    return '缺少更新配置，请通过安装包运行或在设置中填写自定义更新源';
  }
  const firstLine = raw.split('\n')[0].replace(/\s+/g, ' ').trim();
  return `检查更新失败：${firstLine.slice(0, 120) || '未知错误'}`;
}

function initUpdates() {
  try {
    const updaterModule = require('electron-updater');
    autoUpdater = updaterModule.autoUpdater;
  } catch (err) {
    setUpdateStatus({
      status: 'error',
      message: '更新模块加载失败：' + friendlyUpdateError(err)
    });
    return;
  }
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  // 无签名模式：不做 Authenticode 验签；完整性由 HTTPS + latest.yml SHA-512 与 size 保证。
  autoUpdater.verifyUpdateCodeSignature = async () => null;
  autoUpdater.logger = {
    info: () => {},
    debug: () => {},
    warn: msg => console.warn('[NezhaSky][OTA]', msg),
    error: msg => console.warn('[NezhaSky][OTA]', msg)
  };

  autoUpdater.on('checking-for-update', () => {
    setUpdateStatus({ status: 'checking', percent: 0, message: '正在连接更新服务器…' });
  });
  autoUpdater.on('update-available', info => {
    const version = String((info && info.version) || '');
    setUpdateStatus({
      status: 'available',
      version,
      releaseNotes: formatReleaseNotes(info && info.releaseNotes),
      percent: 0,
      lastCheckedAt: Date.now(),
      message: `发现新版本 v${version}`
    });
  });
  autoUpdater.on('update-not-available', () => {
    setUpdateStatus({
      status: 'not-available',
      version: '',
      releaseNotes: '',
      percent: 0,
      lastCheckedAt: Date.now(),
      message: `已是最新版本 v${app.getVersion()}`
    });
  });
  autoUpdater.on('download-progress', progress => {
    const percent = Math.max(0, Math.min(100, Math.round(Number(progress && progress.percent) || 0)));
    setUpdateStatus({
      status: 'downloading',
      percent,
      message: `正在下载 v${updateRuntime.version} · ${percent}%`
    });
  });
  autoUpdater.on('update-downloaded', info => {
    const version = String((info && info.version) || updateRuntime.version || '');
    setUpdateStatus({
      status: 'downloaded',
      version,
      percent: 100,
      lastCheckedAt: Date.now(),
      message: `v${version} 已下载，重启后完成安装`
    });
  });
  autoUpdater.on('error', err => {
    console.warn('[NezhaSky][OTA] error:', err && err.message ? err.message : err);
    setUpdateStatus({
      status: 'error',
      percent: 0,
      message: friendlyUpdateError(err)
    });
  });

  const firstDelay = 30 * 1000;
  const interval = 4 * 60 * 60 * 1000;
  updateFirstTimer = setTimeout(() => {
    updateFirstTimer = null;
    checkForUpdates(undefined, { silent: true }).catch(() => {});
  }, firstDelay);
  updateIntervalTimer = setInterval(() => {
    checkForUpdates(undefined, { silent: true }).catch(() => {});
  }, interval);
}

async function checkForUpdates(rawUrl, options = {}) {
  const silent = !!options.silent;
  if (!autoUpdater) {
    if (silent) return publicUpdateState();
    throw new Error('更新模块尚未就绪');
  }
  if (updateDownloadInFlight || updateRuntime.status === 'downloading') return publicUpdateState();
  if (updateCheckInFlight) return publicUpdateState();

  let normalized;
  const hasExplicit = rawUrl !== undefined && rawUrl !== null && String(rawUrl).trim() !== '';
  try {
    if (hasExplicit) {
      normalized = normalizeUpdateSource(rawUrl);
      const stored = normalized === DEFAULT_UPDATE_SOURCE ? '' : normalized;
      if (settings.updateSource !== stored) persist({ updateSource: stored });
    } else {
      const sourceCheck = validateUpdateSource(settings.updateSource);
      if (!sourceCheck.ok) {
        persist({ updateSource: '' });
        normalized = DEFAULT_UPDATE_SOURCE;
      } else {
        normalized = sourceCheck.url;
      }
    }
  } catch (err) {
    if (silent) return publicUpdateState();
    setUpdateStatus({ status: 'error', percent: 0, message: String(err.message || err) });
    throw err;
  }

  const isCustom = !!settings.updateSource;
  if (!app.isPackaged && !isCustom) {
    if (!silent) {
      setUpdateStatus({
        status: 'not-available',
        version: '',
        releaseNotes: '',
        percent: 0,
        message: '开发模式不请求官方更新源；可在「自定义更新源」填写本地测试地址。',
        lastCheckedAt: 0
      });
    }
    return publicUpdateState();
  }

  updateCheckInFlight = true;
  try {
    // 本地调试自定义测试源时允许 electron-updater 在未打包状态运行。
    autoUpdater.forceDevUpdateConfig = !app.isPackaged;
    autoUpdater.setFeedURL({ provider: 'generic', url: normalized });
    setUpdateStatus({ status: 'checking', percent: 0, message: '正在连接更新服务器…' });
    await autoUpdater.checkForUpdates();
  } catch (err) {
    if (!silent || updateRuntime.status !== 'error') {
      setUpdateStatus({ status: 'error', percent: 0, message: friendlyUpdateError(err) });
    }
  } finally {
    updateCheckInFlight = false;
  }
  return publicUpdateState();
}

async function downloadUpdate() {
  if (!autoUpdater) throw new Error('更新模块尚未就绪');
  if (updateRuntime.status === 'downloaded') return publicUpdateState();
  if (updateDownloadInFlight || updateRuntime.status === 'downloading') return publicUpdateState();
  if (updateRuntime.status !== 'available') {
    throw new Error('当前没有可下载的新版本，请先检查更新');
  }
  updateDownloadInFlight = true;
  setUpdateStatus({
    status: 'downloading',
    percent: 0,
    message: `正在下载 v${updateRuntime.version} · 0%`
  });
  try {
    await autoUpdater.downloadUpdate();
  } catch (err) {
    setUpdateStatus({ status: 'error', percent: 0, message: friendlyUpdateError(err) });
  } finally {
    updateDownloadInFlight = false;
  }
  return publicUpdateState();
}

function installUpdate() {
  if (!autoUpdater) throw new Error('更新模块尚未就绪');
  if (updateRuntime.status !== 'downloaded') {
    throw new Error('更新尚未下载完成，请等待下载结束');
  }
  quitting = true;
  setImmediate(() => {
    try {
      // 按项目要求：非静默安装并强制安装后启动新版本。
      autoUpdater.quitAndInstall(false, true);
    } catch (err) {
      quitting = false;
      setUpdateStatus({ status: 'error', percent: 0, message: friendlyUpdateError(err) });
    }
  });
  return { ok: true };
}

function setUpdateSource(rawUrl) {
  if (updateDownloadInFlight || updateRuntime.status === 'downloading') {
    throw new Error('正在下载更新，暂时无法更改更新源');
  }
  const result = validateUpdateSource(rawUrl);
  if (!result.ok) throw new Error(result.error);
  const stored = result.custom ? result.url : '';
  persist({ updateSource: stored });
  setUpdateStatus({
    status: 'idle',
    version: '',
    releaseNotes: '',
    percent: 0,
    lastCheckedAt: 0,
    message: stored ? '已保存自定义更新源' : '已恢复 GitHub 官方更新源'
  });
  return publicUpdateState();
}

function isTrustedSender(event) {
  if (!win || win.isDestroyed() || event.sender !== win.webContents) return false;
  try {
    return event.senderFrame.url.startsWith('file:');
  } catch (_) {
    return false;
  }
}

/* ---------------- 吸附小窗与桌面部件 ---------------- */

function setShape(rects) {
  if (!win || win.isDestroyed()) return;
  try { win.setShape(rects); } catch (_) {}
}

function pillRect() {
  return pillShapeRect({ baseW: BASE_W, pillW: PILL_W, pillH: PILL_H, margin: 8 });
}

function setPillShape() {
  setShape([pillRect()]);
}

function setFullShape() {
  setShape([{ x: 0, y: 0, width: BASE_W, height: BASE_H }]);
}

function getDockShape() {
  if (!dockShape) {
    dockShape = createDockShapeController({ setFullShape, setPillShape, beforeCollapseShape: persistCollapsedDockTarget });
  }
  return dockShape;
}

function persistCollapsedDockTarget() {
  if (!win || win.isDestroyed() || !runtime.docked || runtime.expanded) return;
  const target = dockTarget({
    bounds: win.getBounds(),
    displays: screen.getAllDisplays(),
    primary: screen.getPrimaryDisplay(),
    baseW: BASE_W
  });
  const b = win.getBounds();
  if (target.x !== b.x || target.y !== b.y) {
    setBoundsSafe({ x: target.x, y: target.y, width: BASE_W, height: BASE_H });
  }
  persist({ dockX: target.pillX, dockDisplayId: target.displayId, dockRelX: target.relX });
}

function setBoundsSafe(rect) {
  if (!win || win.isDestroyed()) return;
  programmaticUntil = Date.now() + 600;
  win.setBounds(rect);
}

function currentDockState() {
  return { docked: !!runtime.docked, expanded: !!runtime.expanded, pinned: !!runtime.pinned, drawerOpen: !!runtime.drawerOpen };
}

function dockWindow() {
  if (!win || win.isDestroyed() || !settings.edgeDock) return;
  const target = dockTarget({
    bounds: win.getBounds(),
    displays: screen.getAllDisplays(),
    primary: screen.getPrimaryDisplay(),
    baseW: BASE_W
  });
  clearHoverTimers();
  runtime.docked = true;
  runtime.expanded = false;
  runtime.pinned = false;
  settings.docked = true;
  settings.dockPinned = false;
  persist({
    docked: true,
    dockPinned: false,
    dockX: target.pillX,
    dockDisplayId: target.displayId,
    dockRelX: target.relX
  });
  setBoundsSafe({ x: target.x, y: target.y, width: BASE_W, height: BASE_H });
  getDockShape().snapPill();
  applyTopmost();
  hoverInside = false;
  leaveSince = 0;
  startDockPolling();
  pushState();
}

function undockWindow() {
  if (!win || win.isDestroyed()) return;
  clearHoverTimers();
  runtime.docked = false;
  runtime.expanded = false;
  runtime.pinned = false;
  settings.docked = false;
  settings.dockPinned = false;
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  const clamped = {
    x: Math.min(Math.max(b.x, wa.x - Math.round((BASE_W - PILL_W) / 2)), wa.x + Math.max(0, wa.width - PILL_W)),
    y: Math.min(Math.max(b.y, wa.y), wa.y + Math.max(0, wa.height - BASE_H)),
    width: BASE_W,
    height: BASE_H
  };
  setBoundsSafe(clamped);
  getDockShape().snapFull();
  persist({ docked: false, dockPinned: false, winPos: { x: clamped.x, y: clamped.y } });
  applyTopmost();
  refreshTrayMenu();
  pushState();
  win.show();
  win.focus();
}

function expandDock() {
  if (!win || win.isDestroyed() || !runtime.docked) return;
  runtime.expanded = true;
  runtime.docked = true;
  clearHoverTimers();
  // 先取消待执行的胶囊形状回收并立即放开完整画布，再让渲染层开始液相展开。
  getDockShape().expand();
  pushState({ full: true });
}

function collapseDock(force = false) {
  if (!win || win.isDestroyed() || !runtime.docked || runtime.expanded === false) return;
  if (!force && (runtime.drawerOpen || runtime.pinned)) return;
  runtime.expanded = false;
  runtime.pinned = false;
  settings.dockPinned = false;
  persist({ dockPinned: false });
  leaveSince = 0;
  hoverInside = false;
  pushState();
  // 主进程等待 320ms 确保 280ms CSS 收缩彻底结束后再归还桌面点击穿透。
  // 若期间再次展开，expandDock → getDockShape().expand() 会同步取消此定时器。
  getDockShape().collapse();
}

function clearHoverTimers() {
  if (hoverTimer) clearTimeout(hoverTimer);
  hoverTimer = null;
  leaveSince = 0;
}

function cursorInDockZone() {
  if (!win || win.isDestroyed() || !win.isVisible()) return false;
  if (dragBase) return false;
  const b = win.getBounds();
  const p = screen.getCursorScreenPoint();
  if (runtime.expanded) {
    return p.x >= b.x && p.x <= b.x + BASE_W && p.y >= b.y && p.y <= b.y + BASE_H;
  }
  const r = pillRect();
  const x = b.x + r.x;
  const y = b.y + r.y;
  return p.x >= x && p.x <= x + r.width && p.y >= y && p.y <= y + r.height;
}

function updateHoverZone(forceInside) {
  if (!win || win.isDestroyed() || !runtime.docked || !win.isVisible()) {
    hoverInside = false;
    leaveSince = 0;
    return;
  }
  const inside = typeof forceInside === 'boolean' ? forceInside : cursorInDockZone();
  const now = Date.now();
  if (!runtime.expanded) {
    if (inside) {
      if (!hoverInside) {
        hoverInside = true;
        hoverSince = now;
      }
      if (!hoverTimer) {
        const wait = Math.max(0, EXPAND_DELAY - (now - hoverSince));
        hoverTimer = setTimeout(() => {
          hoverTimer = null;
          if (runtime.docked && !runtime.expanded && cursorInDockZone()) expandDock();
        }, wait);
      }
    } else {
      hoverInside = false;
      clearHoverTimers();
    }
    return;
  }
  if (runtime.drawerOpen || runtime.pinned) {
    leaveSince = 0;
    return;
  }
  if (inside) {
    leaveSince = 0;
    return;
  }
  if (!leaveSince) leaveSince = now;
  if (now - leaveSince >= COLLAPSE_DELAY) collapseDock();
}

function startDockPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => updateHoverZone(), DOCK_POLL_MS);
}

function stopDockPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  clearHoverTimers();
}

function checkSnap() {
  if (!win || win.isDestroyed() || win.isMinimized()) return;
  if (Date.now() < programmaticUntil) return;
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  if (!settings.edgeDock) {
    if (runtime.docked) undockWindow();
    return;
  }
  if (!runtime.docked) {
    if (b.y - wa.y <= SNAP_IN) dockWindow();
  } else if (b.y - wa.y > SNAP_OUT) {
    undockWindow();
  } else {
    dockWindow();
  }
}

let glueU32 = null;
function glueInit() {
  if (glueU32) return glueU32;
  try {
    const koffi = require('koffi');
    const u = koffi.load('user32.dll');
    glueU32 = {
      getDesktop: u.func('void *GetDesktopWindow()'),
      getWindow: u.func('void *GetWindow(void *h, uint cmd)'),
      getClassName: u.func('int GetClassNameW(void *h, uint16 *buf, int max)'),
      getRect: u.func('bool GetWindowRect(void *h, void *rect)'),
      isVisible: u.func('bool IsWindowVisible(void *h)'),
      setPos: u.func('bool SetWindowPos(void *h, void *after, int x, int y, int cx, int cy, uint flags)')
    };
  } catch (err) {
    console.warn('[NezhaSky] koffi 桌面层不可用，使用普通窗口层级', err.message);
    glueU32 = null;
  }
  return glueU32;
}

function wallpaperLayer() {
  const A = glueInit();
  if (!A) return null;
  let p = A.getWindow(A.getDesktop(), 5);
  let n = 0;
  const seen = new Set();
  const buf = Buffer.alloc(512);
  let visibleTop = null;
  let hiddenBottom = null;
  while (p && p !== 0n && n < 2500) {
    const key = String(p);
    if (seen.has(key)) break;
    seen.add(key);
    const len = A.getClassName(p, buf, 256);
    if (buf.subarray(0, Math.max(0, len) * 2).toString('utf16le') === 'WorkerW') {
      const r = Buffer.alloc(16);
      if (A.getRect(p, r)) {
        const w = r.readInt32LE(8) - r.readInt32LE(0);
        const h = r.readInt32LE(12) - r.readInt32LE(4);
        if (w > 1200 && h > 700) {
          if (A.isVisible(p)) {
            if (!visibleTop) visibleTop = p;
          } else {
            hiddenBottom = p;
          }
        }
      }
    }
    p = A.getWindow(p, 2);
    n++;
  }
  return visibleTop || hiddenBottom;
}

function glueTick() {
  if (!win || win.isDestroyed() || !runtime.docked || settings.alwaysOnTop) return;
  const A = glueInit();
  if (!A) return;
  const wall = wallpaperLayer();
  if (!wall) return;
  const wallRaised = A.isVisible(wall);
  if (!wallRaised && (win.isFocused() || runtime.expanded)) return;
  try {
    const hwnd = win.getNativeWindowHandle().readBigUInt64LE(0);
    if (A.getWindow(hwnd, 2) !== wall) {
      const anchor = A.getWindow(wall, 3) || 0n;
      A.setPos(hwnd, anchor, 0, 0, 0, 0, 0x1b);
    }
  } catch (_) {}
}

function setGlue(on) {
  on = !!on && !!win && !win.isDestroyed() && runtime.docked && !settings.alwaysOnTop;
  if (on) {
    if (!glueTimer) glueTimer = setInterval(glueTick, 200);
    glueTick();
  } else if (glueTimer) {
    clearInterval(glueTimer);
    glueTimer = null;
  }
}

function applyTopmost() {
  if (!win || win.isDestroyed()) return;
  try {
    if (settings.alwaysOnTop) {
      win.setAlwaysOnTop(true, runtime.docked ? 'screen-saver' : 'floating');
      setGlue(false);
    } else {
      win.setAlwaysOnTop(false);
      setGlue(runtime.docked);
    }
  } catch (_) {}
}

function applyAutoLaunch(on) {
  const options = {
    openAtLogin: !!on,
    path: process.execPath
  };
  if (!app.isPackaged) options.args = [app.getAppPath()];
  app.setLoginItemSettings(options);
}

/* ---------------- 认证、数据与通知 ---------------- */

function recoverSession() {
  if (runtime.reauthPromise) return runtime.reauthPromise;
  const generation = authGeneration;
  runtime.reauthPromise = (async () => {
    if (!runtime.password) return false;
    try {
      const token = await nezha.loginOnly(settings.auth.baseUrl, settings.auth.username, runtime.password);
      const verified = await nezha.verifyAndFetch(settings.auth.baseUrl, token);
      if (generation !== authGeneration) return false;
      const tokenEnc = encryptSecret(token, 'Token');
      persist({
        auth: Object.assign({}, settings.auth, {
          tokenEnc,
          siteName: verified.siteName || settings.auth.siteName
        })
      });
      runtime.token = token;
      runtime.authenticated = true;
      runtime.acceptData = true;
      runtime.loginError = '';
      runtime.lastError = '';
      runtime.siteName = verified.siteName || runtime.siteName;
      if (verified.protectedIsService) runtime.services = parseServicesPayload(verified.servicesRaw);
      pushState();
      return true;
    } catch (err) {
      if (generation !== authGeneration) return false;
      runtime.acceptData = false;
      runtime.authenticated = false;
      runtime.loginError = `自动重新登录失败：${errorMessage(err)}`;
      runtime.wsState = 'offline';
      nezha.stop();
      pushState();
      return false;
    } finally {
      runtime.reauthPromise = null;
    }
  })();
  return runtime.reauthPromise;
}

let nezha = null;
function createService() {
  nezha = new NezhaService({
    getAuth: () => ({ baseUrl: settings.auth.baseUrl, token: runtime.token }),
    onUnauthorized: recoverSession,
    onServers: (servers, options) => {
      if (!runtime.acceptData) return;
      const previous = runtime.servers;
      runtime.servers = mergeServers(previous, servers, { now: options.now || Date.now(), full: !!options.full });
      runtime.lastUpdate = Date.now();
      notifyTransitions(previous, runtime.servers);
      if (notifyCooldown.size > 256) {
        const live = new Set(runtime.servers.map(s => String(s.id)));
        const cutoff = Date.now() - 10 * 60_000;
        for (const [id, stamp] of notifyCooldown) {
          if (!live.has(id) || stamp < cutoff) notifyCooldown.delete(id);
        }
      }
      pushState();
    },
    onGroups: groups => {
      if (!runtime.acceptData) return;
      runtime.groups = groups;
      runtime.lastUpdate = Date.now();
      pushState();
    },
    onServices: services => {
      if (!runtime.acceptData) return;
      runtime.services = services;
      runtime.lastUpdate = Date.now();
      pushState();
    },
    onSite: siteName => {
      if (!runtime.acceptData || !siteName) return;
      runtime.siteName = siteName;
      if (settings.auth.siteName !== siteName) {
        persist({ auth: Object.assign({}, settings.auth, { siteName }) });
      }
      pushState();
    },
    onWsState: (state, attempt, delay) => {
      if (!runtime.acceptData) return;
      runtime.wsState = state;
      runtime.wsAttempt = attempt || 0;
      runtime.wsNextRetryAt = state === 'reconnecting' ? Date.now() + (delay || 0) : 0;
      pushState();
    },
    onError: err => {
      if (!runtime.acceptData) return;
      runtime.lastError = errorMessage(err);
      if (runtime.authenticated) pushState();
    }
  });
}

function errorMessage(err) {
  if (!err) return '未知错误';
  if (typeof err === 'string') return err;
  if (err.message) return err.message;
  return String(err);
}

const notifyCooldown = new Map();
function notifyTransitions(previous, next) {
  const enabled = runtime.baselineServers;
  runtime.baselineServers = true;
  if (!enabled) return;
  if (!settings.notify || !Notification.isSupported()) return;
  const prevMap = new Map((previous || []).map(s => [String(s.id), s]));
  const now = Date.now();
  for (const node of next || []) {
    const old = prevMap.get(String(node.id));
    if (!old || old.online === node.online) continue;
    if (now - (notifyCooldown.get(String(node.id)) || 0) < 60_000) continue;
    notifyCooldown.set(String(node.id), now);
    try {
      const n = new Notification({
        title: node.online ? `${node.name} 已恢复在线` : `${node.name} 已离线`,
        body: node.online
          ? `${runtime.siteName || '哪吒监控'} · 节点已重新上报心跳`
          : `${runtime.siteName || '哪吒监控'} · 超过 30 秒未收到心跳`,
        silent: false
      });
      n.on('click', () => showWindow());
      n.show();
    } catch (_) {}
  }
}

async function initializeAuthentication() {
  const generation = authGeneration;
  if (!runtime.token && !runtime.password) {
    runtime.loading = false;
    runtime.authenticated = false;
    runtime.loginError = '';
    pushState();
    return;
  }
  runtime.loading = true;
  runtime.loginError = '';
  pushState();
  let verified = null;
  try {
    const result = await ensureAuthenticated({
      token: runtime.token,
      password: runtime.password,
      login: () => nezha.loginOnly(settings.auth.baseUrl, settings.auth.username, runtime.password),
      verify: async token => {
        verified = await nezha.verifyAndFetch(settings.auth.baseUrl, token);
        return true;
      }
    });
    if (generation !== authGeneration) return;
    runtime.token = result.token;
    if (result.relogin) {
      persist({
        auth: Object.assign({}, settings.auth, {
          tokenEnc: encryptSecret(result.token, 'Token'),
          siteName: (verified && verified.siteName) || settings.auth.siteName
        })
      });
    } else if (verified && verified.siteName) {
      runtime.siteName = verified.siteName;
    }
    if (verified && verified.protectedIsService) {
      runtime.services = parseServicesPayload(verified.servicesRaw);
    }
    runtime.siteName = (verified && verified.siteName) || runtime.siteName;
    runtime.authenticated = true;
    runtime.acceptData = true;
    runtime.loading = false;
    runtime.loginError = '';
    runtime.baselineServers = false;
    nezha.startRealtime();
    nezha.refreshAll().catch(() => {});
    pushState();
  } catch (err) {
    if (generation !== authGeneration) return;
    runtime.acceptData = false;
    runtime.authenticated = false;
    runtime.loading = false;
    runtime.loginError = errorMessage(err);
    runtime.wsState = 'offline';
    nezha.stop();
    pushState();
  }
}

async function performLogin(input) {
  if (runtime.loading) return { ok: false, error: '正在验证，请稍候' };
  const generation = authGeneration;
  runtime.loading = true;
  runtime.loginError = '';
  pushState();
  try {
    const payload = input && typeof input === 'object' ? input : {};
    const baseUrl = cleanBaseUrl(payload.baseUrl);
    const mode = payload.mode === 'token' ? 'token' : 'password';
    const suppliedUsername = String(payload.username == null ? '' : payload.username).trim();
    const username = suppliedUsername || (mode === 'token' ? settings.auth.username : '');
    const sameIdentity = baseUrl === settings.auth.baseUrl
      && (mode === 'token' || username === settings.auth.username);

    if (mode === 'password' && !username) throw new Error('请输入用户名');
    let token = '';
    let password = '';
    let verified;

    if (mode === 'password') {
      password = payload.password == null ? '' : String(payload.password);
      if (!password && sameIdentity && runtime.password) password = runtime.password;
      if (!password) throw new Error('请输入密码');
      token = await nezha.loginOnly(baseUrl, username, password);
      verified = await nezha.verifyAndFetch(baseUrl, token);
    } else {
      token = String(payload.token == null ? '' : payload.token).trim();
      if (!token && sameIdentity && runtime.token) token = runtime.token;
      if (!token) throw new Error('请输入 API Token');
      verified = await nezha.verifyAndFetch(baseUrl, token);
    }

    if (generation !== authGeneration) throw new Error('登录已取消');
    const tokenEnc = encryptSecret(token, 'Token');
    const passwordEnc = mode === 'password' ? encryptSecret(password, '密码') : '';
    const nextAuth = {
      baseUrl,
      username,
      mode,
      tokenEnc,
      passwordEnc,
      siteName: verified.siteName || runtime.siteName || settings.auth.siteName || ''
    };
    // 只有登录与受保护接口校验均成功后才替换持久化配置。
    persist({ auth: nextAuth });
    runtime.token = token;
    runtime.password = mode === 'password' ? password : '';
    runtime.authenticated = true;
    runtime.acceptData = true;
    runtime.siteName = nextAuth.siteName;
    runtime.lastError = '';
    runtime.wsState = 'offline';
    runtime.baselineServers = false;
    if (mode === 'token' && verified.protectedIsService) {
      runtime.services = parseServicesPayload(verified.servicesRaw);
    } else if (mode === 'token') {
      runtime.services = [];
    }
    runtime.loading = false;
    runtime.loginError = '';
    runtime.drawerOpen = false;
    authGeneration += 1;
    nezha.stop();
    nezha.startRealtime();
    nezha.refreshAll().catch(() => {});
    pushState();
    refreshTrayMenu();
    toast('验证成功，已连接实时数据', 'success');
    return { ok: true };
  } catch (err) {
    if (generation !== authGeneration) return { ok: false, error: '登录已取消' };
    runtime.loading = false;
    runtime.loginError = errorMessage(err);
    pushState();
    return { ok: false, error: runtime.loginError };
  }
}

function logout() {
  authGeneration += 1;
  const nextAuth = Object.assign({}, settings.auth, {
    tokenEnc: '',
    passwordEnc: '',
    siteName: ''
  });
  persist({ auth: nextAuth, dockPinned: false });
  runtime.token = '';
  runtime.password = '';
  runtime.loading = false;
  runtime.authenticated = false;
  runtime.acceptData = false;
  runtime.loginError = '';
  runtime.lastError = '';
  runtime.siteName = '';
  runtime.servers = [];
  runtime.groups = [];
  runtime.services = [];
  runtime.wsState = 'offline';
  runtime.lastUpdate = 0;
  runtime.baselineServers = false;
  runtime.pinned = false;
  notifyCooldown.clear();
  nezha.stop();
  pushState();
  refreshTrayMenu();
  toast('已断开连接并清除安全凭据', 'info');
  return { ok: true };
}

function refreshAll() {
  if (!runtime.authenticated) {
    runtime.loginError = '请先登录监控面板';
    toast(runtime.loginError, 'error');
    pushState();
    return Promise.resolve({ ok: false, error: runtime.loginError });
  }
  if (refreshPromise) return refreshPromise;
  const generation = authGeneration;
  refreshPromise = (async () => {
    try {
      await nezha.refreshAll();
      if (generation !== authGeneration || !runtime.authenticated) {
        return { ok: false, error: '登录状态已变化，刷新结果已忽略' };
      }
      pushState();
      toast('数据已刷新', 'info');
      return { ok: true };
    } catch (err) {
      const message = errorMessage(err);
      toast(message, 'error');
      return { ok: false, error: message };
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/* ---------------- 窗口、托盘与 IPC ---------------- */

function trayIcon() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  try {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) return img;
  } catch (_) {}
  return nativeImage.createEmpty();
}

function refreshTrayMenu() {
  if (!tray) return;
  const site = runtime.siteName || '哪吒监控';
  const item = {
    auth: runtime.authenticated,
    site,
    online: runtime.servers.filter(s => s.online).length,
    total: runtime.servers.length,
    theme: settings.theme,
    edgeDock: !!settings.edgeDock,
    alwaysOnTop: !!settings.alwaysOnTop,
    pinned: !!runtime.pinned,
    expanded: !!runtime.expanded,
    drawer: !!runtime.drawerOpen
  };
  const signature = JSON.stringify(item);
  if (signature === trayMenuSignature) return;
  trayMenuSignature = signature;
  try {
    tray.setToolTip(`${APP_NAME} · ${site}`);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: runtime.authenticated ? `${site} · ${runtime.servers.filter(s => s.online).length}/${runtime.servers.length} 在线` : '尚未登录', enabled: false },
      { type: 'separator' },
      { label: runtime.expanded ? '聚焦当前大窗' : '显示 / 展开大窗', click: () => showWindow(true) },
      { label: '立即刷新', click: () => refreshAll(), enabled: runtime.authenticated },
      {
        label: '固定展开（移出鼠标不收回）',
        type: 'checkbox',
        checked: !!runtime.pinned,
        enabled: !!(runtime.docked && runtime.expanded),
        click: menuItem => setDockPinned(menuItem.checked)
      },
      {
        label: '顶部吸附',
        type: 'checkbox',
        checked: !!settings.edgeDock,
        click: menuItem => updateSettings({ edgeDock: menuItem.checked })
      },
      {
        label: '窗口置顶',
        type: 'checkbox',
        checked: !!settings.alwaysOnTop,
        click: menuItem => updateSettings({ alwaysOnTop: menuItem.checked })
      },
      {
        label: '主题',
        submenu: [
          { label: '日间天光', type: 'radio', checked: settings.theme === 'light', click: () => updateSettings({ theme: 'light' }) },
          { label: '夜色星空', type: 'radio', checked: settings.theme === 'dark', click: () => updateSettings({ theme: 'dark' }) }
        ]
      },
      { label: '设置与登录', click: () => { showWindow(true); setDrawerOpen(true); } },
      { type: 'separator' },
      { label: '退出 NezhaSky', click: () => { quitting = true; app.quit(); } }
    ]));
  } catch (_) {}
}

function createTray() {
  try {
    tray = new Tray(trayIcon());
    refreshTrayMenu();
    tray.on('click', () => showWindow(true));
    tray.on('double-click', () => showWindow(true));
  } catch (err) {
    console.warn('[NezhaSky] 托盘创建失败', err.message);
  }
}

function showWindow(expand = false) {
  if (!win || win.isDestroyed()) return;
  if (!win.isVisible()) win.show();
  if (win.isMinimized()) win.restore();
  if (expand && runtime.docked) {
    if (!runtime.expanded) expandDock();
  }
  win.focus();
  if (settings.alwaysOnTop) {
    try { win.moveTop(); } catch (_) {}
  }
}

function trimHiddenRenderer() {
  hiddenTrimTimer = null;
  if (!win || win.isDestroyed() || rendererVisible()) return;
  send('renderer:trim', { reason: 'hidden' });
  try {
    const job = win.webContents.executeJavaScript(
      'window.NezhaRendererTrim && window.NezhaRendererTrim(); if (typeof window.gc === "function") window.gc(); true;',
      true
    );
    if (job && typeof job.catch === 'function') job.catch(() => {});
  } catch (_) {}
}

function scheduleHiddenTrim() {
  if (hiddenTrimTimer) clearTimeout(hiddenTrimTimer);
  hiddenTrimTimer = setTimeout(trimHiddenRenderer, 1200);
  hiddenTrimTimer.unref?.();
}

function setRendererVisible(visible) {
  rendererVisibility = !!visible;
  send('win:visibility', { visible: rendererVisibility });
  if (!win || win.isDestroyed()) return;
  try { win.webContents.setBackgroundThrottling(!rendererVisibility); } catch (_) {}
  if (rendererVisibility) {
    if (hiddenTrimTimer) clearTimeout(hiddenTrimTimer);
    hiddenTrimTimer = null;
    pushState({ full: true });
  } else {
    scheduleHiddenTrim();
  }
}

function toggleWindow() {
  if (!win || win.isDestroyed()) return;
  if (!win.isVisible()) {
    showWindow(true);
    return;
  }
  if (runtime.docked && !runtime.expanded) {
    expandDock();
    win.focus();
    return;
  }
  if (runtime.docked && runtime.expanded) {
    if (runtime.drawerOpen) setDrawerOpen(false);
    if (runtime.pinned) setDockPinned(false);
    collapseDock(true);
    return;
  }
  if (win.isFocused()) win.hide();
  else showWindow(false);
}

function setDrawerOpen(open) {
  runtime.drawerOpen = !!open;
  if (runtime.drawerOpen) {
    leaveSince = 0;
    if (runtime.docked && !runtime.expanded) expandDock();
  }
  pushState();
}

function setDockPinned(pinned) {
  runtime.pinned = !!pinned && runtime.docked && runtime.expanded;
  settings.dockPinned = runtime.pinned;
  persist({ dockPinned: runtime.pinned });
  if (runtime.pinned) leaveSince = 0;
  pushState();
}

function updateSettings(patch) {
  const p = patch && typeof patch === 'object' ? patch : {};
  const next = {};
  if (p.theme === 'light' || p.theme === 'dark') next.theme = p.theme;
  if (typeof p.pillMetric === 'string' && PILL_METRIC_KEYS.includes(p.pillMetric)) {
    next.pillMetric = p.pillMetric;
  }
  for (const key of ['edgeDock', 'alwaysOnTop', 'autoLaunch', 'notify']) {
    if (typeof p[key] === 'boolean') next[key] = p[key];
  }
  if (!Object.keys(next).length) return publicState().settings;
  if (typeof next.autoLaunch === 'boolean') {
    try {
      applyAutoLaunch(next.autoLaunch);
    } catch (err) {
      runtime.lastError = `开机自启设置失败：${errorMessage(err)}`;
      pushState();
      throw err;
    }
  }
  if (next.edgeDock === false && runtime.docked) {
    // undockWindow 会写 docked=false；先应用 settings，避免写回 true。
    settings.edgeDock = false;
    persist(next);
    undockWindow();
  } else {
    persist(next);
  }
  if (typeof next.alwaysOnTop === 'boolean') applyTopmost();
  refreshTrayMenu();
  pushState();
  return publicState().settings;
}

function registerIpc() {
  const allowed = handler => async (event, ...args) => {
    if (!isTrustedSender(event)) throw new Error('拒绝来自未知页面的请求');
    return handler(...args);
  };
  ipcMain.handle('app:get-state', allowed(() => publicState()));
  ipcMain.handle('auth:login', allowed(payload => performLogin(payload)));
  ipcMain.handle('auth:logout', allowed(() => logout()));
  ipcMain.handle('data:refresh', allowed(() => refreshAll()));
  ipcMain.handle('settings:update', allowed(patch => updateSettings(patch)));
  ipcMain.handle('settings:open-drawer', allowed(open => { setDrawerOpen(open); return true; }));
  ipcMain.handle('dock:set-pinned', allowed(pinned => { setDockPinned(pinned); return runtime.pinned; }));
  ipcMain.handle('win:hide', allowed(() => { win && win.hide(); return true; }));
  ipcMain.handle('ext:open', allowed(async rawUrl => {
    const url = safeExternalUrl(rawUrl);
    if (!url) return false;
    try {
      await shell.openExternal(url);
      return true;
    } catch (_) {
      return false;
    }
  }));
  ipcMain.handle('app:version', allowed(() => app.getVersion()));
  ipcMain.handle('app:quit', allowed(() => { quitting = true; app.quit(); return true; }));
  ipcMain.handle('update:get-state', allowed(() => publicUpdateState()));
  ipcMain.handle('update:check', allowed(rawUrl => checkForUpdates(rawUrl)));
  ipcMain.handle('update:download', allowed(() => downloadUpdate()));
  ipcMain.handle('update:install', allowed(() => installUpdate()));
  ipcMain.handle('update:set-source', allowed(rawUrl => setUpdateSource(rawUrl)));

  ipcMain.on('dock:hover', (event, inside) => {
    if (!isTrustedSender(event)) return;
    if (typeof inside === 'boolean' && runtime.docked) updateHoverZone(inside);
  });

  ipcMain.on('win:drag-start', (event, sx, sy) => {
    if (!isTrustedSender(event) || !win || win.isDestroyed()) return;
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
    if (runtime.docked && runtime.expanded && (runtime.drawerOpen || runtime.pinned)) return;
    const [wx, wy] = win.getPosition();
    dragBase = { sx, sy, wx, wy };
    if (runtime.docked) {
      runtime.expanded = false;
      runtime.pinned = false;
      clearHoverTimers();
      getDockShape().snapPill();
      pushState();
    }
    if (dragTimer) clearTimeout(dragTimer);
    dragTimer = setTimeout(() => { dragBase = null; }, 30_000);
  });
  ipcMain.on('win:drag', (event, sx, sy) => {
    if (!isTrustedSender(event) || !dragBase || !win || win.isDestroyed()) return;
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
    programmaticUntil = Date.now() + 120;
    win.setPosition(
      Math.round(dragBase.wx + sx - dragBase.sx),
      Math.round(dragBase.wy + sy - dragBase.sy)
    );
  });
  ipcMain.on('win:drag-end', event => {
    if (!isTrustedSender(event) || !dragBase) return;
    dragBase = null;
    if (dragTimer) clearTimeout(dragTimer);
    dragTimer = null;
    programmaticUntil = 0;
    setTimeout(checkSnap, 40);
  });
}

function createWindow() {
  const primary = screen.getPrimaryDisplay();
  const wa = primary.workArea;
  let x;
  let y;
  const startDocked = !!settings.docked && settings.edgeDock;
  if (startDocked) {
    const restored = computeDockRestore({
      dockX: Number.isFinite(settings.dockX) ? settings.dockX : null,
      dockDisplayId: settings.dockDisplayId,
      dockRelX: Number.isFinite(settings.dockRelX) ? settings.dockRelX : null,
      displays: screen.getAllDisplays(),
      primary,
      baseW: BASE_W
    });
    x = restored.x;
    y = restored.y;
    settings.dockX = restored.pillX;
    settings.dockDisplayId = restored.displayId;
    settings.dockRelX = restored.relX;
  } else if (settings.winPos && Number.isFinite(settings.winPos.x) && Number.isFinite(settings.winPos.y)) {
    x = settings.winPos.x;
    y = settings.winPos.y;
  } else {
    x = wa.x + wa.width - BASE_W - 26;
    y = wa.y + Math.max(18, Math.round((wa.height - BASE_H) / 2));
  }
  const onScreen = screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return x < a.x + a.width && x + BASE_W > a.x && y < a.y + a.height && y + BASE_H > a.y;
  });
  if (!onScreen) {
    x = wa.x + wa.width - BASE_W - 26;
    y = wa.y + Math.max(18, Math.round((wa.height - BASE_H) / 2));
  }

  runtime.docked = startDocked;
  runtime.expanded = false;
  runtime.pinned = false;

  win = new BrowserWindow({
    x: Math.round(x),
    y: Math.round(y),
    width: BASE_W,
    height: BASE_H,
    minWidth: BASE_W,
    maxWidth: BASE_W,
    minHeight: BASE_H,
    maxHeight: BASE_H,
    frame: false,
    transparent: true,
    thickFrame: false,
    resizable: false,
    maximizable: false,
    minimizable: true,
    fullscreenable: false,
    alwaysOnTop: !!settings.alwaysOnTop,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    title: APP_NAME,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  try {
    win.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    win.webContents.session.setPermissionCheckHandler(() => false);
  } catch (_) {}

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => {
    if (startDocked) getDockShape().snapPill(); else getDockShape().snapFull();
    win.show();
    applyTopmost();
    if (startDocked) startDockPolling();
    pushState({ full: true });
  });
  win.webContents.on('did-finish-load', () => pushState({ full: true }));
  win.webContents.on('console-message', event => {
    if (event && (event.level === 'warning' || event.level === 'error')) {
      console.log('[renderer]', event.message);
    }
  });

  const undoMinimize = () => {
    if (!win || win.isDestroyed() || !runtime.docked || !win.isMinimized()) return;
    try { win.showInactive(); } catch (_) {}
    try { win.moveTop(); } catch (_) {}
    applyTopmost();
  };
  win.on('minimize', event => {
    if (!runtime.docked) return;
    event.preventDefault();
    setImmediate(undoMinimize);
    setTimeout(undoMinimize, 60);
    setTimeout(undoMinimize, 260);
  });
  win.on('hide', () => {
    stopDockPolling();
    setGlue(false);
    setRendererVisible(false);
  });
  win.on('show', () => {
    applyTopmost();
    if (runtime.docked) startDockPolling();
    setRendererVisible(true);
  });
  win.on('blur', () => {
    if (!runtime.docked || runtime.drawerOpen || runtime.pinned) return;
    updateHoverZone(false);
  });
  win.on('move', () => {
    if (saveGeomTimer) clearTimeout(saveGeomTimer);
    saveGeomTimer = setTimeout(() => {
      if (!win || win.isDestroyed() || runtime.docked) return;
      const b = win.getBounds();
      persist({ winPos: { x: b.x, y: b.y } });
    }, 350);
  });
  win.on('close', event => {
    if (quitting) return;
    event.preventDefault();
    win.hide();
  });
  win.on('closed', () => {
    stopDockPolling();
    setGlue(false);
    if (hiddenTrimTimer) clearTimeout(hiddenTrimTimer);
    hiddenTrimTimer = null;
    getDockShape().dispose();
    win = null;
  });
}

app.on('second-instance', () => showWindow(true));
app.on('before-quit', () => {
  quitting = true;
  if (nezha) nezha.stop();
});
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (dockShape) dockShape.dispose();
  dockShape = null;
  if (hiddenTrimTimer) clearTimeout(hiddenTrimTimer);
  hiddenTrimTimer = null;
  if (glueTimer) clearInterval(glueTimer);
  if (updateFirstTimer) clearTimeout(updateFirstTimer);
  if (updateIntervalTimer) clearInterval(updateIntervalTimer);
  updateFirstTimer = null;
  updateIntervalTimer = null;
});
app.on('window-all-closed', event => {
  if (!quitting && event && typeof event.preventDefault === 'function') event.preventDefault();
});

app.whenReady().then(async () => {
  loadSettings();
  loadRuntimeSecrets();
  createService();
  registerIpc();
  createWindow();
  createTray();
  initUpdates();
  try {
    // 每次启动都让系统登录项与持久化设置对齐，避免“开关与实际不一致”。
    applyAutoLaunch(settings.autoLaunch);
  } catch (err) {
    if (settings.autoLaunch) {
      settings.autoLaunch = false;
      persist({ autoLaunch: false });
    }
    console.warn('[NezhaSky] 开机自启同步失败', err.message);
  }
  try {
    const ok = globalShortcut.register('Alt+N', toggleWindow);
    if (!ok) console.warn('[NezhaSky] Alt+N 全局快捷键注册失败');
  } catch (err) {
    console.warn('[NezhaSky] Alt+N 注册失败', err.message);
  }
  initializeAuthentication().catch(err => {
    runtime.loading = false;
    runtime.loginError = errorMessage(err);
    pushState();
  });
});
