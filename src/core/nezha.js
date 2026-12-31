'use strict';

const OFFLINE_MS = 30_000;
const HISTORY_POINTS = 30;

function cleanBaseUrl(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) throw new Error('请填写面板地址');
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch (_) {
    throw new Error('面板地址格式不正确');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('面板地址仅支持 http:// 或 https://');
  }
  url.hash = '';
  url.search = '';
  return url.toString().replace(/\/+$/, '');
}

function headerValues(headers, name) {
  if (!headers) return [];
  if (typeof headers.getSetCookie === 'function' && name.toLowerCase() === 'set-cookie') {
    return headers.getSetCookie();
  }
  if (typeof headers.raw === 'function') {
    const raw = headers.raw();
    const hit = Object.keys(raw).find(k => k.toLowerCase() === name.toLowerCase());
    return hit ? (Array.isArray(raw[hit]) ? raw[hit] : [raw[hit]]) : [];
  }
  if (typeof headers.get === 'function') {
    const val = headers.get(name);
    if (!val) return [];
    return name.toLowerCase() === 'set-cookie' ? String(val).split(/,(?=\s*[^;,=\s]+=)/) : [String(val)];
  }
  const hit = Object.keys(headers).find(k => k.toLowerCase() === name.toLowerCase());
  if (!hit) return [];
  return Array.isArray(headers[hit]) ? headers[hit] : [String(headers[hit])];
}

/** 同时兼容 Nezha 的 data.token JSON 响应与 nz-jwt Set-Cookie。 */
function extractLoginToken(body, headers) {
  let jsonToken = '';
  if (body && typeof body === 'object') {
    if (typeof body.data === 'string') jsonToken = body.data;
    else if (body.data && typeof body.data.token === 'string') jsonToken = body.data.token;
    else if (typeof body.token === 'string') jsonToken = body.token;
    else if (body.data && body.data.token && typeof body.data.token.value === 'string') {
      jsonToken = body.data.token.value;
    }
  } else if (typeof body === 'string' && body.trim().startsWith('{')) {
    try { return extractLoginToken(JSON.parse(body), headers); } catch (_) {}
  }
  if (jsonToken.trim()) return jsonToken.trim();

  for (const line of headerValues(headers, 'set-cookie')) {
    const m = /(?:^|[;,]\s*)nz-jwt=([^;,\s]+)/i.exec(String(line));
    if (m && m[1]) {
      try { return decodeURIComponent(m[1]); } catch (_) { return m[1]; }
    }
  }
  return '';
}

function isUnauthorizedPayload(payload, status) {
  if (status === 401) return true;
  if (!payload) return false;
  if (typeof payload === 'string') {
    return /ApiErrorUnauthorized|unauthori[sz]ed|未授权|请先登录/i.test(payload);
  }
  const code = Number(payload.code);
  const msg = `${payload.message || ''} ${payload.msg || ''} ${payload.error || ''}`;
  return code === 401 || /ApiErrorUnauthorized|unauthori[sz]ed/i.test(msg);
}

function apiError(payload, status, fallback = '请求失败') {
  const msg = payload && (payload.message || payload.msg || payload.error);
  const text = msg ? String(msg) : fallback;
  const err = new Error(text);
  err.status = status;
  err.code = payload && payload.code;
  err.unauthorized = isUnauthorizedPayload(payload, status);
  return err;
}

function unwrapData(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  if (payload.success === false) throw apiError(payload, 0);
  if (payload.code != null && Number(payload.code) !== 0) throw apiError(payload, 0);
  return Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload;
}

function toMs(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value <= 0) return null;
    return value < 1e12 ? Math.round(value * 1000) : Math.round(value);
  }
  const s = String(value).trim();
  if (!s) return null;
  if (/^\d+(?:\.\d+)?$/.test(s)) return toMs(Number(s));
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : null;
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function pct(used, total) {
  if (!(total > 0)) return 0;
  return clamp(Math.max(0, used) / total * 100, 0, 100);
}

function clamp(n, lo, hi) {
  return Math.min(Math.max(n, lo), hi);
}

function positiveCount(value) {
  if (value == null || value === '') return 0;
  const n = Number(value);
  if (Number.isFinite(n) && n > 0) return Math.round(n);
  const m = /(\d+)/.exec(String(value));
  if (!m) return 0;
  const parsed = parseInt(m[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function cpuEntries(host) {
  const value = host && host.cpu;
  if (Array.isArray(value)) {
    return value.map(item => (item == null ? '' : String(item).trim())).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

function cpuEntryCores(text) {
  const patterns = [
    /(\d+)\s*(?:Virtual|Physical)\s*Cores?/i,
    /\b(\d+)\s*(?:v?CPUs?|Cores?)\b/i,
    /(?:^|\s)(\d+)\s*核/
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    const count = parseInt(match[1], 10);
    if (Number.isFinite(count) && count > 0) return count;
  }
  return 0;
}

/**
 * 解析真实 CPU 核数：
 * 1) host.cpu 数组/字符串逐项匹配 Virtual/Physical Core、vCPU/Core、N 核；多项各自带核数时求和；
 * 2) 多条无数字后缀的 host.cpu 条目按条目数推断（双路同型号）；
 * 3) 回退 host.cores / host.core / host.cpu_cores / state.cpucore / raw.cpucore / raw.cores；
 * 4) 仍无法判断时仅兜底 1 核，绝不硬编码 4 核。
 */
function parseCpuCores(host, state, raw) {
  const entries = cpuEntries(host);
  let counted = 0;
  let sum = 0;
  for (const entry of entries) {
    const count = cpuEntryCores(entry);
    if (count > 0) {
      counted += 1;
      sum += count;
    }
  }
  if (counted > 0) return Math.max(1, sum);
  if (entries.length > 1) return entries.length;

  const fallbacks = [
    host && host.cores,
    host && host.core,
    host && host.cpu_cores,
    state && state.cpucore,
    raw && raw.cpucore,
    raw && raw.cores
  ];
  for (const value of fallbacks) {
    const count = positiveCount(value);
    if (count > 0) return count;
  }
  return 1;
}

function cpuEntryModel(text) {
  return text
    .replace(/\s+\d+\s*(?:Virtual|Physical)\s*Cores?\b.*$/i, '')
    .replace(/\s+\d+\s*(?:v?CPUs?|Cores?)\b.*$/i, '')
    .replace(/\s+\d+\s*核.*$/, '')
    .trim();
}

function parseCpuModel(host, raw) {
  const models = [];
  const seen = new Set();
  for (const entry of cpuEntries(host)) {
    const model = cpuEntryModel(entry) || entry;
    const key = model.toLowerCase();
    if (model && !seen.has(key)) {
      seen.add(key);
      models.push(model);
    }
  }
  if (models.length) return models.join(' + ');
  const candidates = [
    host && host.cpu_model,
    host && host.cpuModel,
    raw && raw.cpu_model,
    raw && raw.cpuModel,
    raw && raw.processor
  ];
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function normalizeServer(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.server_id ?? raw.serverId;
  if (id == null) return null;
  const host = raw.host && typeof raw.host === 'object' ? raw.host : {};
  const rawState = raw.state && typeof raw.state === 'object' ? Object.assign({}, raw.state) : {};
  const state = Object.assign({}, raw, rawState);
  const cpuRaw = state.cpu ?? raw.cpu;
  let cpu = 0;
  if (Array.isArray(cpuRaw)) {
    const tail = cpuRaw.slice(-Math.min(20, cpuRaw.length)).map(v => Math.abs(num(v)));
    cpu = tail.length ? tail.reduce((a, b) => a + b, 0) / tail.length : 0;
  } else {
    cpu = Math.abs(num(cpuRaw));
  }
  const memTotal = num(
    state.mem_total ?? state.memtotal ?? raw.mem_total ?? raw.memtotal ?? raw.memTotal ??
    host.mem_total ?? host.memtotal ?? host.memTotal
  );
  const memUsed = num(state.mem_used ?? raw.mem_used ?? raw.memUsed);
  const swapTotal = num(state.swap_total ?? raw.swap_total ?? raw.swapTotal ?? host.swap_total ?? host.swapTotal);
  const swapUsed = num(state.swap_used ?? raw.swap_used ?? raw.swapUsed);
  const diskTotal = num(
    state.disk_total ?? state.disktotal ?? raw.disk_total ?? raw.disktotal ?? raw.diskTotal ??
    host.disk_total ?? host.disktotal ?? host.diskTotal
  );
  const diskUsed = num(state.disk_used ?? raw.disk_used ?? raw.diskUsed);
  const cores = parseCpuCores(host, state, raw);
  const load1 = Math.max(0, num(state.load_1 ?? state.load1 ?? raw.load_1 ?? raw.load1));
  const load5 = Math.max(0, num(state.load_5 ?? state.load5 ?? raw.load_5 ?? raw.load5));
  const load15 = Math.max(0, num(state.load_15 ?? state.load15 ?? raw.load_15 ?? raw.load15));
  const lastActive = toMs(state.last_active ?? raw.last_active ?? raw.lastActive ??
    (raw.state && raw.state.last_active != null ? raw.state.last_active : null));
  const explicitOnline = typeof state.online === 'boolean' ? state.online
    : (typeof raw.online === 'boolean' ? raw.online : null);
  const rawCountry = raw.country_code ?? raw.countryCode ?? raw.country ?? raw.geoip?.country_code ?? raw.geoip?.country ?? host.country_code ?? host.country;
  const countryCode = typeof rawCountry === 'string' && /^[a-z]{2}$/i.test(rawCountry.trim())
    ? rawCountry.trim().toUpperCase()
    : '';
  const decodedCountry = (() => {
    const value = rawCountry;
    if (typeof value !== 'string' || !value) return '';
    const map = { cn: '中国', hk: '中国香港', tw: '中国台湾', jp: '日本', us: '美国',
      sg: '新加坡', de: '德国', gb: '英国', uk: '英国', fr: '法国', kr: '韩国', au: '澳大利亚' };
    return map[value.toLowerCase()] || value;
  })();
  const rawTags = raw.tags ?? raw.tag ?? raw.labels ?? [];
  const tags = (Array.isArray(rawTags) ? rawTags : [rawTags])
    .map(tag => String(tag == null ? '' : tag).trim())
    .filter(Boolean);
  const platform = String(host.platform || raw.platform || '');
  const platformVersion = String(host.platform_version || raw.platform_version || '');
  const arch = String(host.arch || raw.arch || '');
  const virtualization = String(host.virtualization || raw.virtualization || raw.virtualization_type || raw.virt || '');
  const cpuModel = parseCpuModel(host, raw);
  // 保存归一化的原始快照：后续增量合并只基于原始字段，避免上一帧的扁平结果污染新帧。
  const rawHost = Object.assign({}, host);
  const rawBase = {};
  for (const key of Object.keys(raw)) {
    if (key === 'host' || key === 'state') continue;
    rawBase[key] = raw[key];
  }
  return {
    id: String(id),
    name: String(raw.name || host.name || raw.display_name || `节点 ${id}`),
    note: String(raw.note || ''),
    tag: tags.join(' '),
    tags,
    platform,
    platformVersion,
    arch,
    virtualization,
    cpuModel,
    country: decodedCountry,
    countryCode,
    cpu: clamp(cpu, 0, 100),
    mem: pct(memUsed, memTotal),
    disk: pct(diskUsed, diskTotal),
    load1,
    load5,
    load15,
    loadPct: clamp(load1 / cores * 100, 0, 100),
    memUsed,
    memTotal,
    swapUsed,
    swapTotal,
    diskUsed,
    diskTotal,
    netInSpeed: Math.max(0, num(state.net_in_speed ?? raw.net_in_speed ?? raw.netInSpeed)),
    netOutSpeed: Math.max(0, num(state.net_out_speed ?? raw.net_out_speed ?? raw.netOutSpeed)),
    netInTransfer: Math.max(0, num(state.net_in_transfer ?? raw.net_in_transfer ?? raw.netInTransfer)),
    netOutTransfer: Math.max(0, num(state.net_out_transfer ?? raw.net_out_transfer ?? raw.netOutTransfer)),
    uptime: Math.max(0, num(state.uptime ?? raw.uptime)),
    tcp: Math.max(0, num(state.tcp_conn_count ?? state.tcp ?? raw.tcp_conn_count)),
    udp: Math.max(0, num(state.udp_conn_count ?? state.udp ?? raw.udp_conn_count)),
    process: Math.max(0, num(state.process_count ?? state.process ?? raw.process_count)),
    cores,
    rawHost,
    rawState,
    rawBase,
    lastActive,
    online: explicitOnline === false ? false
      : (lastActive != null ? now - lastActive <= OFFLINE_MS : explicitOnline === true),
    history: []
  };
}

/** 以 server.id 为键合并全量/增量快照，缺失字段不抹掉旧状态，并保留 30 点 CPU 历史。 */
function mergeServers(existing, incoming, { now = Date.now(), full = false } = {}) {
  const oldList = Array.isArray(existing) ? existing : [];
  const oldMap = new Map(oldList.filter(Boolean).map(s => [String(s.id), s]));
  const rawList = Array.isArray(incoming) ? incoming : (incoming && typeof incoming === 'object' ? [incoming] : []);
  const result = full ? new Map() : new Map(oldMap);

  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const id = raw.id ?? raw.server_id ?? raw.serverId;
    if (id == null) continue;
    const key = String(id);
    const previous = oldMap.get(key);
    let mergedPatch;
    if (previous) {
      // 仅合并 rawBase / rawHost / rawState，不把上一帧已 normalize 的 cpu、load1、loadPct 混进原始字段。
      mergedPatch = Object.assign({}, previous.rawBase || {}, raw);
      mergedPatch.state = Object.assign({}, previous.rawState || {}, raw.state || {});
      // 新帧的顶层状态字段（旧接口形态）优先于上一帧 rawState，避免旧 state 覆盖新 load_*。
      for (const field of Object.keys(raw)) {
        if (field === 'host' || field === 'state') continue;
        if (Object.prototype.hasOwnProperty.call(mergedPatch.state, field)) delete mergedPatch.state[field];
      }
      mergedPatch.host = Object.assign({}, previous.rawHost || {}, raw.host || {});
    } else {
      mergedPatch = raw;
    }
    const next = normalizeServer(mergedPatch, now);
    if (!next) continue;
    if (previous && Array.isArray(previous.history)) next.history = previous.history.slice(-HISTORY_POINTS);
    const stamp = now;
    const lastPoint = next.history[next.history.length - 1];
    if (!lastPoint || stamp - lastPoint.t > 2500 || Math.abs(lastPoint.v - next.cpu) > 0.01) {
      next.history.push({ t: stamp, v: Number(next.cpu.toFixed(2)) });
      if (next.history.length > HISTORY_POINTS) next.history = next.history.slice(-HISTORY_POINTS);
    }
    result.set(key, next);
  }
  return Array.from(result.values());
}

function extractWsServers(payload) {
  let p = payload;
  if (Buffer.isBuffer(p)) p = p.toString('utf8');
  if (typeof p === 'string') {
    try { p = JSON.parse(p); } catch (_) { return { servers: [], full: false, now: null }; }
  }
  if (!p || typeof p !== 'object') return { servers: [], full: false, now: null };
  let servers = [];
  const full = p.full === true || p.type === 'full' || p.replace === true;
  const snapshotNow = !Array.isArray(p) && p.now != null ? toMs(p.now) : null;
  if (Array.isArray(p)) servers = p;
  else if (Array.isArray(p.servers)) servers = p.servers;
  else if (p.data && Array.isArray(p.data.servers)) servers = p.data.servers;
  else if (p.data && Array.isArray(p.data)) servers = p.data;
  else if (p.server && typeof p.server === 'object') servers = [p.server];
  else if (p.id != null || p.server_id != null) servers = [p];
  return { servers, full, now: snapshotNow };
}

function extractServerGroups(payload) {
  let data = payload;
  try {
    if (payload && typeof payload === 'object' && ('code' in payload || 'data' in payload)) {
      data = unwrapData(payload);
    }
  } catch (_) {}
  const rows = Array.isArray(data) ? data : (data && Array.isArray(data.groups) ? data.groups : []);
  const groups = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const members = row.servers ?? row.server_ids ?? row.serverIds ?? [];
    const serverIds = Array.isArray(members) ? members.map(v => String(v && typeof v === 'object' ? v.id : v)) : [];
    groups.push({
      id: String(row.id ?? row.name),
      name: String(row.name || '未命名分组'),
      serverIds
    });
  }
  return groups;
}

function statusValue(value) {
  if (typeof value === 'string') {
    const s = value.toLowerCase();
    if (['up', 'online', 'success', 'ok', '1', 'true'].includes(s)) return 1;
    if (['down', 'offline', 'failed', 'fail', '0', 'false'].includes(s)) return 0;
    return -1;
  }
  if (value === 1 || value === true) return 1;
  if (value === 0 || value === false) return 0;
  return -1;
}

function serviceHistory(raw) {
  let source = raw.service_history ?? raw.history ?? raw.state_history ?? raw.monitor_status;
  let rows = [];
  if (Array.isArray(source)) rows = source.slice();
  else if (source && typeof source === 'object') {
    rows = Object.keys(source)
      .sort((a, b) => (toMs(a) || 0) - (toMs(b) || 0))
      .map(k => {
        const val = source[k];
        return val && typeof val === 'object' ? Object.assign({ created_at: k }, val) : { created_at: k, status: val };
      });
  }
  return rows.map(item => {
    if (!item || typeof item !== 'object') return { status: statusValue(item), delay: 0, time: null };
    return {
      status: statusValue(item.status ?? item.value ?? item.result),
      delay: Math.max(0, num(item.delay ?? item.latency ?? item.response_time)),
      time: toMs(item.created_at ?? item.createdAt ?? item.time ?? item.timestamp)
    };
  }).filter(x => x.time != null || x.status >= 0).slice(-HISTORY_POINTS);
}

function normalizeService(raw) {
  if (!raw || typeof raw !== 'object') return null;
  // 新版本 /api/v1/service 返回近 30 天的按日聚合：up/down 是每日成功/失败次数，
  // delay 是对应平均延迟；不能把 up/down 当作数组历史逐条解析。
  const aggregated = Array.isArray(raw.up) || Array.isArray(raw.down) ||
    Array.isArray(raw.delay) || raw.service_name != null || raw.total_up != null;
  if (aggregated) {
    const upDays = Array.isArray(raw.up) ? raw.up.slice(-HISTORY_POINTS).map(v => Math.max(0, num(v))) : [];
    const downDays = Array.isArray(raw.down) ? raw.down.slice(-HISTORY_POINTS).map(v => Math.max(0, num(v))) : [];
    const delays = Array.isArray(raw.delay) ? raw.delay.slice(-HISTORY_POINTS).map(v => Math.max(0, num(v))) : [];
    const length = Math.min(HISTORY_POINTS, Math.max(upDays.length, downDays.length, delays.length));
    const offset = length - HISTORY_POINTS;
    const bars = Array.from({ length: HISTORY_POINTS }, (_, i) => {
      const source = i + offset;
      if (source < 0 || source >= length) return { status: 'unknown' };
      const u = upDays[source] || 0;
      const d = downDays[source] || 0;
      if (u + d <= 0) return { status: 'unknown' };
      const ratio = u / (u + d);
      return {
        status: ratio >= 0.99 ? 'up' : (ratio >= 0.9 ? 'warn' : 'down'),
        delay: delays[source] || 0
      };
    });
    let lastKnown = null;
    let lastDelay = 0;
    for (let i = bars.length - 1; i >= 0; i--) {
      if (!lastKnown && bars[i].status !== 'unknown') lastKnown = bars[i].status;
      if (!lastDelay && bars[i].delay) lastDelay = bars[i].delay;
      if (lastKnown && lastDelay) break;
    }
    const totalUp = Math.max(0, num(raw.total_up, upDays.reduce((a, b) => a + b, 0)));
    const totalDown = Math.max(0, num(raw.total_down, downDays.reduce((a, b) => a + b, 0)));
    const total = totalUp + totalDown;
    return {
      id: String(raw.id ?? raw.name ?? raw.service_name ?? ''),
      name: String(raw.service_name || raw.name || raw.target || `服务 ${raw.id ?? ''}`),
      target: String(raw.target || ''),
      type: num(raw.type),
      status: lastKnown || 'unknown',
      delay: lastDelay ? Math.round(lastDelay * 100) / 100 : 0,
      availability: total > 0 ? Math.round(totalUp / total * 1000) / 10 : null,
      up: totalUp,
      down: totalDown,
      bars
    };
  }
  const history = serviceHistory(raw);
  const first = history[0] || {};
  const last = history[history.length - 1] || {};
  const known = history.filter(h => h.status >= 0);
  const up = known.filter(h => h.status === 1).length;
  const down = known.filter(h => h.status === 0).length;
  const visible = history.slice(-HISTORY_POINTS);
  const bars = Array.from({ length: HISTORY_POINTS }, (_, i) => {
    const offset = HISTORY_POINTS - visible.length;
    const item = i >= offset ? visible[i - offset] : null;
    if (!item || item.status < 0) return { status: 'unknown' };
    return { status: item.status === 1 ? 'up' : 'down', delay: item.delay, time: item.time };
  });
  let status = statusValue(first.status);
  if (last && last.status >= 0) status = last.status;
  if (raw.status != null && history.length === 0) status = statusValue(raw.status);
  return {
    id: String(raw.id ?? raw.name),
    name: String(raw.name || raw.target || `服务 ${raw.id ?? ''}`),
    target: String(raw.target || ''),
    type: num(raw.type),
    status: status < 0 ? 'unknown' : (status === 1 ? 'up' : 'down'),
    delay: last && last.status >= 0 ? Math.round(last.delay * 100) / 100 : 0,
    availability: known.length ? Math.round(up / known.length * 1000) / 10 : null,
    up,
    down,
    bars
  };
}

function parseServicesPayload(payload) {
  let data = payload;
  try {
    if (payload && typeof payload === 'object' && ('code' in payload || 'data' in payload)) data = unwrapData(payload);
  } catch (err) {
    throw err;
  }
  let rows = [];
  if (Array.isArray(data)) {
    rows = data;
  } else if (data && data.services != null) {
    if (Array.isArray(data.services)) {
      rows = data.services;
    } else if (data.services && typeof data.services === 'object') {
      rows = Object.entries(data.services).map(([id, item]) => Object.assign({ id }, item || {}));
    }
  } else if (data && typeof data === 'object') {
    if (data.service_name != null || Array.isArray(data.up) || Array.isArray(data.down)) {
      rows = [data];
    } else {
      rows = Object.entries(data).map(([id, item]) => Object.assign({ id }, item || {}));
    }
  }
  return rows.map(normalizeService).filter(Boolean).sort((a, b) => {
    const rank = x => (x.status === 'down' ? 0 : x.status === 'warn' ? 1 : x.status === 'unknown' ? 2 : 3);
    return rank(a) - rank(b) || a.name.localeCompare(b.name, 'zh-CN');
  });
}

function calculateBackoff(attempt) {
  const schedule = [2, 4, 8, 15, 30];
  return schedule[Math.min(Math.max(0, attempt), schedule.length - 1)] * 1000;
}

module.exports = {
  OFFLINE_MS,
  HISTORY_POINTS,
  cleanBaseUrl,
  extractLoginToken,
  isUnauthorizedPayload,
  apiError,
  unwrapData,
  toMs,
  parseCpuCores,
  parseCpuModel,
  normalizeServer,
  mergeServers,
  extractWsServers,
  extractServerGroups,
  normalizeService,
  parseServicesPayload,
  calculateBackoff
};
