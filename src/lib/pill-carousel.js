(function initPillCarousel(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./brand-icons.js'), require('./flag-icons.js'));
  } else {
    root.NezhaPillCarousel = factory(root.NezhaBrandIcons, root.NezhaFlagIcons);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function createPillCarousel(brandIcons, flagIcons) {
  'use strict';

  const PILL_CAROUSEL_INTERVAL = 4000;
  const HIGH_LOAD = 85;
  const OVERVIEW_KEY = 'overview';
  const IDLE_KEY = 'idle';
  const PILL_METRICS = ['cpu', 'memory', 'disk', 'load', 'network'];
  const METRIC_META = {
    cpu: { label: 'CPU' },
    memory: { label: 'MEM' },
    disk: { label: 'DSK' },
    load: { label: 'LD' },
    network: { label: 'NET' }
  };
  // 网速弧使用 0..1GiB/s 的对数刻度，低速也能有可辨识的脉冲，高速不会瞬间顶满。
  const NETWORK_ARC_MAX = 1024 * 1024 * 1024;

  function safeNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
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

  function fmtCompactSize(value) {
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

  function normalizePillMetric(value) {
    const key = String(value == null ? '' : value);
    return PILL_METRICS.includes(key) ? key : 'cpu';
  }

  function gaugeLevel(percent, offline) {
    if (offline) return 'offline';
    const p = clamp(safeNumber(percent), 0, 100);
    if (p >= 90) return 'danger';
    if (p >= 75) return 'warn';
    return 'normal';
  }

  function networkPercent(speed) {
    const bytes = Math.max(0, safeNumber(speed));
    if (!bytes) return 0;
    return clamp(Math.log1p(bytes) / Math.log1p(NETWORK_ARC_MAX) * 100, 0, 100);
  }

  /**
   * 胶囊右侧拟物表盘的统一数据契约。
   * percent 只决定弧长；displayValue 是圆心小号等宽主值，可与百分比不同（如内存 4.2G）。
   */
  function buildGaugeData(server, pillMetric = 'cpu') {
    const metricKey = normalizePillMetric(pillMetric);
    const label = METRIC_META[metricKey].label;
    if (!server || typeof server !== 'object') {
      return { metricKey, label, displayValue: '--', percent: 0, level: 'offline', offline: true };
    }
    const online = !!server.online;
    if (!online) {
      return { metricKey, label, displayValue: 'OFF', percent: 0, level: 'offline', offline: true };
    }
    let percent = 0;
    let displayValue = '';
    switch (metricKey) {
      case 'memory': {
        percent = clamp(safeNumber(server.mem), 0, 100);
        displayValue = safeNumber(server.memUsed) > 0
          ? fmtCompactSize(server.memUsed)
          : `${Math.round(percent)}%`;
        break;
      }
      case 'disk': {
        percent = clamp(safeNumber(server.disk), 0, 100);
        displayValue = safeNumber(server.diskUsed) > 0
          ? fmtCompactSize(server.diskUsed)
          : `${Math.round(percent)}%`;
        break;
      }
      case 'load': {
        const load1 = Math.max(0, safeNumber(server.load1));
        const cores = Math.max(1, Math.round(safeNumber(server.cores, 1)));
        percent = typeof server.loadPct === 'number' && Number.isFinite(server.loadPct)
          ? clamp(server.loadPct, 0, 100)
          : clamp(load1 / cores * 100, 0, 100);
        displayValue = load1 >= 10 ? load1.toFixed(1) : load1.toFixed(2);
        break;
      }
      case 'network': {
        const speed = Math.max(0, safeNumber(server.netInSpeed)) + Math.max(0, safeNumber(server.netOutSpeed));
        percent = networkPercent(speed);
        displayValue = fmtCompactSize(speed);
        break;
      }
      case 'cpu':
      default: {
        percent = clamp(safeNumber(server.cpu), 0, 100);
        displayValue = `${Math.round(percent)}%`;
        break;
      }
    }
    return {
      metricKey,
      label,
      displayValue,
      percent,
      level: gaugeLevel(percent, false),
      offline: false
    };
  }

  /** 与节点列表保持同一当前排序（在线优先、按 id），再把离线节点稳定前置。 */
  function orderServersForCarousel(servers) {
    const list = (Array.isArray(servers) ? servers : []).filter(server => server && typeof server === 'object');
    const sorted = list.slice().sort((a, b) => (
      Number(!!b.online) - Number(!!a.online)
      || String(a.id).localeCompare(String(b.id))
    ));
    return sorted.filter(server => !server.online).concat(sorted.filter(server => server.online));
  }

  function isHighLoad(server) {
    return !!server.online && (
      clamp(safeNumber(server.cpu), 0, 100) >= HIGH_LOAD
      || clamp(safeNumber(server.mem), 0, 100) >= HIGH_LOAD
    );
  }

  function nodeTitle(server) {
    const name = String(server.name == null ? '' : server.name).trim();
    if (name) return name;
    return server.id == null ? '节点' : `节点 ${server.id}`;
  }

  /**
   * 构造吸顶胶囊的循环序列：
   * - 未登录 / 连接中 / 0 台服务器：仅一个站点总览兜底帧；
   * - 已登录且存在 ≥ 1 台服务器：只包含真实服务器节点帧，绝不混入总览帧。
   */
  function buildPillFrames({ authenticated = false, servers = [], siteName = 'NezhaSky', wsConnected = false, serviceDown = 0, pillMetric = 'cpu' } = {}) {
    const safeSite = String(siteName == null || siteName === '' ? 'NezhaSky' : siteName);
    const metricKey = normalizePillMetric(pillMetric);
    if (!authenticated) {
      return [{
        key: IDLE_KEY,
        kind: 'idle',
        nodeId: null,
        title: `${safeSite} · 未连接`,
        sub: 'LIVE',
        detail: '点击大窗完成登录',
        value: '--/--',
        badge: 'idle',
        subTone: '',
        online: false,
        highLoad: false,
        brand: null,
        countryCode: '',
        countryName: '',
        gauge: buildGaugeData(null, metricKey),
        aria: `${safeSite} · 未连接监控面板`
      }];
    }

    const all = (Array.isArray(servers) ? servers : []).filter(Boolean);
    const total = all.length;

    // 0 台服务器：站点总览兜底帧（不进入有节点时的轮播队列）。
    if (total === 0) {
      return [{
        key: OVERVIEW_KEY,
        kind: 'overview',
        nodeId: null,
        title: safeSite,
        sub: wsConnected ? 'LIVE' : '连接中',
        detail: wsConnected ? '已连接 · 等待节点上报' : '等待实时数据',
        value: '--',
        badge: wsConnected ? 'ok' : 'idle',
        subTone: '',
        online: false,
        highLoad: false,
        brand: null,
        countryCode: '',
        countryName: '',
        gauge: buildGaugeData(null, metricKey),
        aria: `${safeSite} · 等待节点数据`
      }];
    }

    // ≥ 1 台服务器：只展示真实节点帧（离线优先）。
    return orderServersForCarousel(all).map(server => {
      const online = !!server.online;
      const cpu = clamp(safeNumber(server.cpu), 0, 100);
      const mem = clamp(safeNumber(server.mem), 0, 100);
      const cpuText = `${Math.round(cpu)}%`;
      const memText = `${Math.round(mem)}%`;
      const title = nodeTitle(server);
      const highLoad = isHighLoad(server);
      const brand = brandIcons ? brandIcons.detectBrand(server) : 'server';
      const countryCode = flagIcons ? flagIcons.resolveServerCountry(server) : '';
      const countryName = flagIcons && countryCode ? flagIcons.countryName(countryCode) : '';
      const downText = `${fmtCompactSpeed(server.netInSpeed)}/s`;
      return {
        key: `node:${server.id == null ? '' : server.id}`,
        kind: 'node',
        nodeId: server.id == null ? '' : String(server.id),
        title,
        // 中下：● CPU XX% · ↓ X.XM/s（离线：● 节点离线，由 pill-sub.offline 标红）
        sub: online ? `CPU ${cpuText}` : '节点离线',
        detail: online ? `· ↓ ${downText}` : '',
        value: online ? cpuText : 'OFF',
        badge: (!online || highLoad) ? 'warn' : 'ok',
        subTone: online ? '' : 'offline',
        online,
        highLoad,
        brand,
        countryCode,
        countryName,
        gauge: buildGaugeData({ ...server, online }, metricKey),
        aria: online
          ? `${title}${countryName ? ` · ${countryName}` : ''} · CPU ${cpuText} · 内存 ${memText} · 下行 ${downText}`
          : `${title}${countryName ? ` · ${countryName}` : ''} · 节点离线`
      };
    });
  }

  function frameKey(frame) {
    if (!frame || typeof frame !== 'object') return '';
    if (frame.key) return String(frame.key);
    if (frame.kind === 'node') return `node:${frame.nodeId == null ? '' : frame.nodeId}`;
    return String(frame.kind || OVERVIEW_KEY);
  }

  /** 是否满足自动轮播条件；悬停、拖动、展开、自由窗、未登录或节点不足都暂停。 */
  function isPillCarouselActive({
    docked = false,
    expanded = false,
    authenticated = false,
    serverCount = 0,
    hovered = false,
    dragging = false
  } = {}) {
    return !!(docked && !expanded && authenticated && safeNumber(serverCount) >= 2 && !hovered && !dragging);
  }

  function nextCarouselIndex(index, frameCount) {
    const count = Math.max(0, Math.floor(safeNumber(frameCount)));
    if (count < 2) return 0;
    const current = Math.floor(safeNumber(index));
    return ((current % count) + count) % count;
  }

  /** 胶囊底部进度微标：仅在 ≥ 2 个真实节点帧时返回 1/N…N/N，单节点/兜底帧返回空串。 */
  function progressLabel(index, frameCount) {
    const count = Math.max(0, Math.floor(safeNumber(frameCount)));
    if (count < 2) return '';
    const current = nextCarouselIndex(index, count);
    return `${current + 1}/${count}`;
  }

  /**
   * 数据刷新时按稳定键对账当前帧：WS 每秒更新指标不会重置索引；
   * 离线状态变化导致排序移动时，仍尽量停留在同一节点帧上。
   */
  function reconcileCarousel(current, frames) {
    const list = Array.isArray(frames) ? frames : [];
    if (!list.length) return { index: 0, key: '' };
    const state = current && typeof current === 'object' ? current : {};
    const wantedKey = state.key ? String(state.key) : '';
    if (wantedKey) {
      const found = list.findIndex(frame => frameKey(frame) === wantedKey);
      if (found >= 0) return { index: found, key: wantedKey };
    }
    const raw = Math.floor(safeNumber(state.index, 0));
    const index = clamp(raw, 0, list.length - 1);
    return { index, key: frameKey(list[index]) };
  }

  return {
    PILL_CAROUSEL_INTERVAL,
    HIGH_LOAD,
    PILL_METRICS,
    NETWORK_ARC_MAX,
    fmtCompactSpeed,
    fmtCompactSize,
    normalizePillMetric,
    networkPercent,
    gaugeLevel,
    buildGaugeData,
    orderServersForCarousel,
    buildPillFrames,
    frameKey,
    isPillCarouselActive,
    nextCarouselIndex,
    progressLabel,
    reconcileCarousel
  };
});
