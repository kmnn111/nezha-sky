'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const { once } = require('node:events');

const core = require(path.join(__dirname, '..', 'src', 'core', 'nezha.js'));
const { ensureAuthenticated } = require(path.join(__dirname, '..', 'src', 'core', 'auth-flow.js'));
const { NezhaService } = require(path.join(__dirname, '..', 'src', 'core', 'nezha-service.js'));
const { NativeWebSocket, acceptKey } = require(path.join(__dirname, '..', 'src', 'core', 'native-websocket.js'));
const dock = require(path.join(__dirname, '..', 'src', 'lib', 'dock-geom.js'));
const dockMorph = require(path.join(__dirname, '..', 'src', 'lib', 'dock-morph.js'));
const { reconcileKeyed } = require(path.join(__dirname, '..', 'src', 'lib', 'keyed-dom.js'));
const { safeExternalUrl } = require(path.join(__dirname, '..', 'src', 'lib', 'url-policy.js'));
const pillCarousel = require(path.join(__dirname, '..', 'src', 'lib', 'pill-carousel.js'));
const otaGuard = require(path.join(__dirname, '..', 'src', 'lib', 'ota-guard.js'));

test('登录 Token：优先读取 data.token，并兼容多条 Set-Cookie 里的 nz-jwt', () => {
  assert.equal(core.extractLoginToken({ code: 0, data: { token: 'json-token' } }, {}), 'json-token');
  assert.equal(core.extractLoginToken({ data: { token: { value: 'nested-token' } } }, {}), 'nested-token');
  const headers = {
    'set-cookie': ['theme=light; Path=/', 'nz-jwt=cookie-token%2Bvalue; Path=/; HttpOnly; SameSite=Lax']
  };
  assert.equal(core.extractLoginToken({ code: 0, data: {} }, headers), 'cookie-token+value');
  const response = new Response('{}', { headers: [['Set-Cookie', 'a=1; Path=/'], ['Set-Cookie', 'nz-jwt=real-token; Path=/']] });
  assert.equal(core.extractLoginToken({}, response.headers), 'real-token');
});

test('ApiErrorUnauthorized 同时按 HTTP 401、业务 code 与消息识别', () => {
  assert.equal(core.isUnauthorizedPayload({}, 401), true);
  assert.equal(core.isUnauthorizedPayload({ code: 401, message: 'nope' }, 200), true);
  assert.equal(core.isUnauthorizedPayload({ code: 0, message: 'success' }, 200), false);
  assert.equal(core.isUnauthorizedPayload({ code: 0, message: 'ApiErrorUnauthorized' }, 200), true);
  assert.equal(core.isUnauthorizedPayload('{"msg":"ApiErrorUnauthorized"}', 403), true);
});

test('无 Token 时自动登录；旧 Token 失效时也自动刷新，且必须再次经过受保护校验', async () => {
  const calls = [];
  const first = await ensureAuthenticated({
    token: '',
    password: 'secret',
    login: async () => { calls.push('login'); return 'fresh-token'; },
    verify: async token => { calls.push(`verify:${token}`); return true; }
  });
  assert.deepEqual(first, { token: 'fresh-token', relogin: true, verified: true });
  assert.deepEqual(calls, ['login', 'verify:fresh-token']);

  const secondCalls = [];
  const second = await ensureAuthenticated({
    token: 'expired-token',
    password: 'secret',
    login: async () => { secondCalls.push('login'); return 'renewed-token'; },
    verify: async token => {
      secondCalls.push(`verify:${token}`);
      if (token === 'expired-token') throw new Error('ApiErrorUnauthorized');
      return true;
    }
  });
  assert.equal(second.token, 'renewed-token');
  assert.equal(second.relogin, true);
  assert.deepEqual(secondCalls, ['verify:expired-token', 'login', 'verify:renewed-token']);
});

test('无 Token 也无密码时不会假成功；校验失败直接抛出真实错误', async () => {
  await assert.rejects(
    ensureAuthenticated({ token: '', password: '', login: async () => 'x', verify: async () => true }),
    /尚未登录/
  );
  await assert.rejects(
    ensureAuthenticated({
      token: '',
      password: 'bad',
      login: async () => 'still-bad',
      verify: async () => { throw new Error('ApiErrorUnauthorized'); }
    }),
    /ApiErrorUnauthorized/
  );
});

test('原生 WebSocket 握手携带 Authorization、Cookie、Origin，并解析推送帧', async () => {
  let capturedHeaders = null;
  const sockets = new Set();
  const server = http.createServer();
  server.on('upgrade', (req, socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    capturedHeaders = req.headers;
    const accept = acceptKey(req.headers['sec-websocket-key']);
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );
    const payload = Buffer.from(JSON.stringify({
      servers: [{ id: 7, name: 'edge-hk', state: { cpu: 12.5, last_active: Math.floor(Date.now() / 1000) } }]
    }));
    const frame = payload.length < 126
      ? Buffer.from([0x81, payload.length])
      : Buffer.from([0x81, 126, payload.length >> 8, payload.length & 255]);
    socket.write(Buffer.concat([frame, payload]));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;

  const ws = new NativeWebSocket(`ws://127.0.0.1:${port}/api/v1/ws/server`, {
    headers: {
      Authorization: 'Bearer test-token',
      Cookie: 'nz-jwt=test-token',
      Origin: 'https://nezha.example.test'
    },
    pingInterval: 60_000
  });
  ws.on('error', () => {});
  const messagePromise = once(ws, 'message');
  ws.connect();
  const [raw] = await messagePromise;
  assert.equal(capturedHeaders.authorization, 'Bearer test-token');
  assert.equal(capturedHeaders.cookie, 'nz-jwt=test-token');
  assert.equal(capturedHeaders.origin, 'https://nezha.example.test');
  const parsed = core.extractWsServers(raw);
  assert.equal(parsed.servers.length, 1);
  assert.equal(parsed.servers[0].name, 'edge-hk');
  ws.close();
  for (const socket of sockets) socket.destroy();
  const closed = once(server, 'close');
  server.close();
  await closed;
});

test('服务器快照按 id 增量合并，保留旧字段并维护 30 点 CPU 历史', () => {
  const now = 1_800_000_000_000;
  const first = core.mergeServers([], [{
    id: 1,
    name: '香港一号',
    host: { platform: 'debian', arch: 'amd64', core: 2, mem_total: 1000, disk_total: 2000 },
    state: {
      cpu: [10, 20, 30],
      mem_used: 300,
      disk_used: 500,
      net_in_speed: 120,
      net_out_speed: 80,
      load_1: 0.5
    },
    last_active: Math.floor(now / 1000)
  }], { now });
  assert.equal(first[0].cpu, 20);
  assert.equal(first[0].mem, 30);
  assert.equal(first[0].history.length, 1);

  const second = core.mergeServers(first, [{
    id: 1,
    state: { cpu: [20] }
  }], { now: now + 1000 });
  assert.equal(second.length, 1);
  assert.equal(second[0].name, '香港一号');
  assert.equal(second[0].platform, 'debian');
  assert.equal(second[0].netInSpeed, 120);
  assert.equal(second[0].mem, 30);
  assert.equal(second[0].cpu, 20);
  assert.equal(second[0].history.length, 1, '2.5 秒内的微小采样不应刷爆 30 点图');
  assert.equal(second[0].online, true);

  const third = core.mergeServers(second, [{
    id: 1,
    state: { cpu: [40, 50] }
  }], { now: now + 1500 });
  assert.equal(third[0].cpu, 45);
  assert.equal(third[0].history.length, 2);

  const fourth = core.mergeServers(third, [{
    id: 2,
    name: '新加坡',
    state: { cpu: [60], last_active: now + 500 }
  }], { now: now + 1500 });
  assert.deepEqual(fourth.map(s => s.id).sort(), ['1', '2']);
});

test('CPU 核数解析：Virtual/Physical、多路累加、数组推断与字段回退', () => {
  assert.equal(core.parseCpuCores({ cpu: ['Intel(R) Xeon(R) Platinum 8369B CPU @ 2.70GHz 2 Virtual Core'] }, {}, {}), 2);
  assert.equal(core.parseCpuCores({ cpu: ['AMD EPYC 7T83 64-Core Processor 4 Physical Core'] }, {}, {}), 4);
  assert.equal(core.parseCpuCores({
    cpu: ['Intel Xeon Gold 6248 4 Virtual Core', 'Intel Xeon Gold 6248 4 Virtual Core']
  }, {}, {}), 8, '双路 4+4 必须累加为 8 核');
  assert.equal(core.parseCpuCores({ cpu: ['Intel Xeon E5-2680', 'Intel Xeon E5-2680'] }, {}, {}), 2,
    '多条无数字后缀的同型号条目按条目数推断');
  assert.equal(core.parseCpuCores({ cpu: '8 Core' }, {}, {}), 8);
  assert.equal(core.parseCpuCores({ cpu: '16 vCPU' }, {}, {}), 16);
  assert.equal(core.parseCpuCores({ cpu: '4 核' }, {}, {}), 4);
  assert.equal(core.parseCpuCores({ cpu: ['Intel N100'] }, {}, {}), 1, '无任何核数线索时兜底为 1 核而非 4 核');
  assert.equal(core.parseCpuCores({ cpu: ['Intel N100'], cores: 6 }, {}, {}), 6);
  assert.equal(core.parseCpuCores({ core: 3 }, {}, {}), 3);
  assert.equal(core.parseCpuCores({ cpu_cores: 4 }, {}, {}), 4);
  assert.equal(core.parseCpuCores({}, { cpucore: 8 }, {}), 8);
  assert.equal(core.parseCpuCores({}, {}, { cpucore: 12 }), 12);
  assert.equal(core.parseCpuCores({}, {}, { cores: 2 }), 2);
  assert.equal(core.parseCpuCores({}, {}, {}), 1);

  const dual = core.normalizeServer({
    id: 1,
    host: { cpu: ['Intel Xeon Gold 6248 4 Virtual Core', 'Intel Xeon Gold 6248 4 Virtual Core'] },
    state: {}
  });
  assert.equal(dual.cores, 8);
  assert.equal(dual.cpuModel, 'Intel Xeon Gold 6248', '相同型号多路去重合并');

  const mixed = core.normalizeServer({
    id: 2,
    host: { cpu: ['Intel Xeon Gold 6248 2 Virtual Core', 'AMD EPYC 7T83 4 Physical Core'] },
    state: {}
  });
  assert.equal(mixed.cores, 6);
  assert.match(mixed.cpuModel, /Intel Xeon Gold 6248 \+ AMD EPYC 7T83/);
});

test('系统负载 load1/5/15 完整解析，连续 merge 不串值且不被归一化字段污染', () => {
  const now = 1_800_000_000_000;
  const host = { cpu: ['AMD EPYC 7T83 64-Core Processor 4 Physical Core'] };
  const approx = (actual, expected, message) => {
    assert.ok(Math.abs(actual - expected) < 1e-6, `${message || '数值不相等'}: ${actual} != ${expected}`);
  };
  const first = core.mergeServers([], [{
    id: 3,
    name: '负载节点',
    host,
    state: { cpu: [10], load_1: 0.18, load_5: 0.25, load_15: 0.30, last_active: now / 1000 }
  }], { now });
  assert.equal(first[0].cores, 4);
  assert.equal(first[0].load1, 0.18);
  assert.equal(first[0].load5, 0.25);
  assert.equal(first[0].load15, 0.30);
  approx(first[0].loadPct, 4.5);

  const second = core.mergeServers(first, [{
    id: 3,
    state: { cpu: [20], load_1: 0.42, load_5: 0.35, load_15: 0.38 }
  }], { now: now + 1000 });
  assert.equal(second[0].cores, 4, 'CPU 核数在增量帧中保持');
  assert.equal(second[0].load1, 0.42, '新帧 load_1 必须覆盖旧值');
  assert.equal(second[0].load5, 0.35);
  assert.equal(second[0].load15, 0.38);
  approx(second[0].loadPct, 0.42 / 4 * 100);

  const third = core.mergeServers(second, [{ id: 3, state: { load_1: 1.2 } }], { now: now + 2000 });
  assert.equal(third[0].load1, 1.2);
  assert.equal(third[0].load5, 0.35, '缺省字段沿用上一帧原始 state');
  assert.equal(third[0].load15, 0.38);
  approx(third[0].loadPct, 30);

  const alias = core.normalizeServer({
    id: 4,
    host,
    state: { load1: 0.5, load5: 0.6, load15: 0.7 }
  }, now);
  assert.deepEqual([alias.load1, alias.load5, alias.load15], [0.5, 0.6, 0.7]);

  const fourth = core.mergeServers(third, [{ id: 3, state: { cpu: [30] } }], { now: now + 3000 });
  assert.equal(fourth[0].load1, 1.2, '空更新帧不把扁平化的 load1 串回原始 state');
  assert.equal(fourth[0].load5, 0.35);
  assert.equal(fourth[0].load15, 0.38);
  approx(fourth[0].loadPct, 30);
});

test('离线判定支持 Unix 秒、Unix 毫秒、ISO8601，并严格执行 30 秒超时', () => {
  const now = Date.parse('2026-12-31T12:00:00.000Z');
  assert.equal(core.toMs(now / 1000), now);
  assert.equal(core.toMs(now), now);
  assert.equal(core.toMs('2026-12-31T12:00:00.000Z'), now);
  const fresh = core.normalizeServer({ id: 1, state: { last_active: now / 1000 - 29 } }, now);
  const stale = core.normalizeServer({ id: 1, state: { last_active: new Date(now - 31_000).toISOString() } }, now);
  assert.equal(fresh.online, true);
  assert.equal(stale.online, false);
});

test('分组与 30 格服务监控解析、可用率及异常置顶', () => {
  const groups = core.extractServerGroups({
    code: 0,
    data: [
      { id: 2, name: '华东', servers: [1, '2', { id: 3 }] },
      { id: 3, name: '海外', server_ids: [9] }
    ]
  });
  assert.deepEqual(groups, [
    { id: '2', name: '华东', serverIds: ['1', '2', '3'] },
    { id: '3', name: '海外', serverIds: ['9'] }
  ]);

  const services = core.parseServicesPayload({
    code: 0,
    data: [
      {
        id: 1,
        name: '正常站点',
        target: 'https://ok.example',
        service_history: Array.from({ length: 30 }, (_, i) => ({
          created_at: 1_800_000_000 + i * 60,
          status: 1,
          delay: 80 + i
        }))
      },
      {
        id: 2,
        name: '异常站点',
        target: 'https://bad.example',
        monitor_status: {
          '2026-12-31T11:58:00Z': { status: 1, delay: 20 },
          '2026-12-31T11:59:00Z': { status: 1, delay: 25 },
          '2026-12-31T12:00:00Z': { status: 0, delay: 0 }
        }
      }
    ]
  });
  assert.equal(services.length, 2);
  assert.equal(services[0].name, '异常站点', '异常服务必须自动置顶');
  assert.equal(services[0].status, 'down');
  assert.equal(services[0].availability, 66.7);
  assert.equal(services[0].bars.length, 30);
  assert.equal(services[0].bars.filter(b => b.status === 'down').length, 1);
  assert.equal(services[0].bars.filter(b => b.status === 'unknown').length, 27);
  assert.equal(services[1].status, 'up');
  assert.equal(services[1].availability, 100);
  assert.equal(services[1].bars.length, 30);
  assert.equal(services[1].delay, 109);
});

test('新版 service 聚合结构：services 映射、每日上下线次数、提示延迟与降级状态', () => {
  const up = Array.from({ length: 30 }, () => 32);
  const down = Array.from({ length: 30 }, () => 0);
  up[29] = 29;
  down[29] = 1;
  const delay = Array.from({ length: 30 }, (_, i) => 40 + i);
  const services = core.parseServicesPayload({
    success: true,
    data: {
      services: {
        42: { service_name: '支付网关', total_up: 954, total_down: 4, up, down, delay },
        43: {
          service_name: '主站',
          total_up: 960,
          total_down: 0,
          up: Array.from({ length: 30 }, () => 32),
          down: Array.from({ length: 30 }, () => 0),
          delay: Array.from({ length: 30 }, () => 20)
        }
      },
      cycle_transfer_stats: {}
    }
  });
  assert.equal(services.length, 2);
  assert.equal(services[0].name, '支付网关');
  assert.equal(services[0].id, '42');
  assert.equal(services[0].status, 'warn');
  assert.equal(services[0].delay, 69);
  assert.equal(services[0].availability, 99.6);
  assert.equal(services[0].bars.length, 30);
  assert.equal(services[0].bars[28].status, 'up');
  assert.equal(services[0].bars[29].status, 'warn');
  assert.equal(services[0].up, 954);
  assert.equal(services[0].down, 4);
  assert.equal(services[1].status, 'up');
});

test('WebSocket 重连退避严格为 2s → 4s → 8s → 15s → 30s 后封顶', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 99].map(core.calculateBackoff), [2000, 4000, 8000, 15000, 30000, 30000, 30000]);
});

test('手动刷新复用进行中的请求，并向上传递真实失败而不是假成功', async () => {
  let calls = 0;
  let reported = '';
  const service = new NezhaService({ getAuth: () => ({ baseUrl: 'http://local.test', token: '' }), onError: err => { reported = err.message; } });
  service.pullServerGroups = async () => { calls += 1; await new Promise(resolve => setTimeout(resolve, 25)); throw new Error('服务器暂时不可用'); };
  service.pullServices = async () => [];
  service.pullSetting = async () => ({});
  const first = service.refreshAll();
  const second = service.refreshAll();
  await assert.rejects(first, /服务器暂时不可用/);
  await assert.rejects(second, /服务器暂时不可用/);
  assert.equal(calls, 1, '刷新进行中再次点击不得重复发请求');
  assert.equal(reported, '服务器暂时不可用');
  assert.equal(service.polling, false);
  assert.equal(service.pollPromise, null);
});

test('NezhaService 登录后必须通过受保护 service 接口，并读取公开 setting 的站名', async () => {
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');
    const authorized = req.headers.authorization === 'Bearer fresh-token' && req.headers.cookie === 'nz-jwt=fresh-token';
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'POST' && req.url === '/api/v1/login') {
      assert.deepEqual(JSON.parse(body), { username: 'admin', password: 'pw' });
      res.end(JSON.stringify({ code: 0, data: { token: 'fresh-token' } }));
    } else if (req.url === '/api/v1/setting') {
      res.end(JSON.stringify({ code: 0, data: { site_name: '云上测试站', force_auth: true } }));
    } else if (!authorized) {
      // 默认面板的真实返回形态：HTTP 200 + error 字段，而不是 HTTP 401。
      res.end(JSON.stringify({ error: 'ApiErrorUnauthorized' }));
    } else if (req.url === '/api/v1/service') {
      res.end(JSON.stringify({ code: 0, data: [{ id: 9, name: 'API', service_history: [{ status: 1, delay: 12 }] }] }));
    } else {
      res.end(JSON.stringify({ code: 0, data: [] }));
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const service = new NezhaService({ getAuth: () => ({ baseUrl, token: 'fresh-token' }) });
  const token = await service.loginOnly(baseUrl, 'admin', 'pw');
  const verified = await service.verifyAndFetch(baseUrl, token);
  assert.equal(verified.siteName, '云上测试站');
  assert.equal(verified.protectedIsService, true);
  assert.equal(verified.servicesRaw.length, 1);
  await assert.rejects(service.verifyAndFetch(baseUrl, 'wrong-token'), /ApiErrorUnauthorized/);
  const completed = once(server, 'close');
  server.close();
  await completed;
});

test('dock-geom 多屏吸附：负坐标、DPI 宽度、边缘夹紧与拔屏恢复', () => {
  const displays = [
    { id: 11, workArea: { x: -1920, y: 0, width: 1920, height: 1040 } },
    { id: 22, workArea: { x: 0, y: 40, width: 1440, height: 860 } }
  ];
  const primary = displays[1];
  const leftTarget = dock.dockTarget({
    bounds: { x: -2100, y: 70, width: 420, height: 640 },
    displays,
    primary,
    baseW: 420
  });
  assert.equal(leftTarget.displayId, 11);
  assert.equal(leftTarget.pillX, -1920);
  assert.equal(leftTarget.x, -2006);
  assert.equal(leftTarget.y, 0);

  const rightTarget = dock.dockTarget({
    bounds: { x: 1320, y: 42, width: 420, height: 640 },
    displays,
    primary,
    baseW: 420
  });
  assert.equal(rightTarget.displayId, 22);
  assert.equal(rightTarget.pillX, 1192);
  assert.equal(rightTarget.relX, 1);

  const dpiRestored = dock.computeDockRestore({
    dockX: 0,
    dockDisplayId: 22,
    dockRelX: 0.5,
    displays: [{ id: 22, workArea: { x: 0, y: 0, width: 2560, height: 1400 } }],
    primary: { id: 22, workArea: { x: 0, y: 0, width: 2560, height: 1400 } },
    baseW: 420
  });
  assert.equal(dpiRestored.pillX, 1156);
  assert.equal(dpiRestored.x, 1070);

  const monitorUnplugged = dock.computeDockRestore({
    dockX: -100,
    dockDisplayId: 999,
    dockRelX: 0.8,
    displays: [primary],
    primary,
    baseW: 420
  });
  assert.equal(monitorUnplugged.displayId, 22);
  assert.equal(monitorUnplugged.pillX, 0);
  assert.equal(monitorUnplugged.x, -86);
  assert.deepEqual(dock.pillShapeRect(), { x: 78, y: 0, width: 264, height: 80 });
  assert.equal(264 - dock.PILL_W, 16, '胶囊左右各保留 8px 透明安全边距');
  assert.equal(80 - dock.PILL_H, 16, '胶囊上下各保留 8px 透明安全边距');
  assert.deepEqual(dock.pillVisualClip(), { top: 8, right: 86, bottom: 568, left: 86, radius: 32 });
  const clip = dock.pillVisualClip();
  assert.equal(dock.BASE_H - clip.top - clip.bottom, dock.PILL_H, 'CSS clip-path 与 64px 胶囊高度严格对齐');
  assert.equal(dock.BASE_W - clip.left - clip.right, dock.PILL_W, 'CSS clip-path 与 248px 胶囊宽度严格对齐');
});

test('Keyed DOM 增量复用：同键同序零写入，仅增删或排序变化时移动已有节点', () => {
  class FakeNode {
    constructor(key) {
      this.key = key;
      this.parentNode = null;
    }
    get nextElementSibling() {
      if (!this.parentNode) return null;
      const index = this.parentNode.children.indexOf(this);
      return this.parentNode.children[index + 1] || null;
    }
  }
  class FakeContainer {
    constructor() {
      this.children = [];
      this.operations = [];
    }
    get firstElementChild() { return this.children[0] || null; }
    insertBefore(node, reference) {
      this.operations.push(['insert', node.key, reference && reference.key]);
      if (node.parentNode) node.parentNode.children.splice(node.parentNode.children.indexOf(node), 1);
      const index = reference ? this.children.indexOf(reference) : this.children.length;
      this.children.splice(index < 0 ? this.children.length : index, 0, node);
      node.parentNode = this;
    }
    removeChild(node) {
      this.operations.push(['remove', node.key]);
      const index = this.children.indexOf(node);
      if (index >= 0) this.children.splice(index, 1);
      node.parentNode = null;
    }
  }

  const container = new FakeContainer();
  const records = new Map();
  let created = 0;
  const create = key => ({ node: new FakeNode(key), created: ++created });
  let result = reconcileKeyed(container, ['a', 'b', 'c'], records, create);
  assert.deepEqual({ inserted: result.inserted, moved: result.moved, removed: result.removed }, { inserted: 3, moved: 0, removed: 0 });
  const originalNodes = new Map(Array.from(records, ([key, record]) => [key, record.node]));

  container.operations.length = 0;
  result = reconcileKeyed(container, ['a', 'b', 'c'], records, () => {
    throw new Error('同键同序不应创建新节点');
  });
  assert.equal(container.operations.length, 0, '每秒刷新必须保持零 DOM 写入');
  assert.deepEqual({ inserted: result.inserted, moved: result.moved, removed: result.removed }, { inserted: 0, moved: 0, removed: 0 });

  result = reconcileKeyed(container, ['c', 'a', 'd'], records, create);
  assert.deepEqual(container.children.map(node => node.key), ['c', 'a', 'd']);
  assert.equal(records.get('a').node, originalNodes.get('a'), '已有卡片复用同一 DOM 实例');
  assert.equal(records.get('c').node, originalNodes.get('c'), '排序变化只移动，不重建');
  assert.equal(result.inserted, 1);
  assert.equal(result.removed, 1);
  assert.equal(result.moved, 1);
  assert.equal(created, 4);
});

test('外链白名单只放行 HTTP / HTTPS，拦截脚本协议和控制字符', () => {
  assert.equal(safeExternalUrl(' https://nezha.example.com/panel?x=1 '), 'https://nezha.example.com/panel?x=1');
  assert.equal(safeExternalUrl('http://127.0.0.1:8080'), 'http://127.0.0.1:8080/');
  assert.equal(safeExternalUrl('javascript:alert(1)'), null);
  assert.equal(safeExternalUrl('file:///C:/Windows/System32/calc.exe'), null);
  assert.equal(safeExternalUrl('https://example.com/\nfile'), null);
  assert.equal(safeExternalUrl('not a url'), null);
});

test('吸顶胶囊轮播帧：只包含真实节点帧，离线优先、在线指标与负载徽章', () => {
  const frames = pillCarousel.buildPillFrames({
    authenticated: true,
    siteName: '云上节点',
    serviceDown: 0,
    servers: [
      { id: '1', name: '东京主节点', online: true, cpu: 23.4, mem: 45.6, netInSpeed: 1024 * 1024 * 1.5, netOutSpeed: 1024 * 300 },
      { id: '2', name: '离线节点', online: false, cpu: 0, mem: 0, netInSpeed: 0, netOutSpeed: 0 }
    ]
  });
  assert.equal(frames.length, 2, '2 台服务器只轮播 2 个真实节点帧，不再混入总览帧');
  assert.ok(frames.every(frame => frame.kind === 'node'));
  assert.ok(!frames.some(frame => frame.key === 'overview' || frame.kind === 'overview'));

  const offline = frames[0];
  assert.equal(offline.key, 'node:2', '离线节点优先排在节点序列前面');
  assert.equal(offline.title, '离线节点');
  assert.equal(offline.sub, '节点离线');
  assert.equal(offline.detail, '');
  assert.equal(offline.subTone, 'offline');
  assert.equal(offline.value, 'OFF');
  assert.equal(offline.badge, 'warn');

  const online = frames[1];
  assert.equal(online.key, 'node:1');
  assert.equal(online.title, '东京主节点');
  assert.equal(online.sub, 'CPU 23%');
  assert.equal(online.detail, '· ↓ 1.5M/s');
  assert.equal(online.value, '23%');
  assert.equal(online.subTone, '');
  assert.equal(online.badge, 'ok');

  const healthy = pillCarousel.buildPillFrames({
    authenticated: true,
    siteName: '健康站点',
    servers: [{ id: '9', name: '低负载', online: true, cpu: 12, mem: 30 }]
  });
  assert.equal(healthy.length, 1, '单节点固定展示该节点，不附加总览帧');
  assert.equal(healthy[0].badge, 'ok');

  const highCpu = pillCarousel.buildPillFrames({
    authenticated: true,
    servers: [{ id: 'a', name: '高负载', online: true, cpu: 85, mem: 20 }]
  });
  assert.equal(highCpu[0].value, '85%');
  assert.equal(highCpu[0].badge, 'warn', 'CPU ≥ 85% 时节点徽章为琥珀红');

  const highMem = pillCarousel.buildPillFrames({
    authenticated: true,
    servers: [{ id: 'b', name: '高内存', online: true, cpu: 10, mem: 85 }]
  });
  assert.equal(highMem[0].badge, 'warn', '内存 ≥ 85% 时节点徽章为琥珀红');

  const empty = pillCarousel.buildPillFrames({ authenticated: true, servers: [], siteName: '云上节点' });
  assert.equal(empty.length, 1, '0 台服务器时仅显示站点总览兜底帧');
  assert.equal(empty[0].kind, 'overview');
  assert.equal(empty[0].key, 'overview');
  assert.equal(empty[0].title, '云上节点');
  assert.equal(empty[0].value, '--');
  assert.equal(empty[0].badge, 'idle');

  const idle = pillCarousel.buildPillFrames({ authenticated: false, servers: [{ id: '1', name: '不应出现', online: true }] });
  assert.equal(idle.length, 1, '未登录时仅显示未连接兜底帧');
  assert.equal(idle[0].kind, 'idle');
  assert.equal(idle[0].key, 'idle');
});

test('3 台服务器只轮播 3 帧：1/3 → 2/3 → 3/3 循环，绝不混入总览帧', () => {
  const servers = [
    { id: 'ali', name: '阿里云 · 杭州 ECS', country: '中国', platform: 'Ubuntu', platformVersion: '22.04', online: true, cpu: 23, mem: 45, netInSpeed: 1024 * 1024 * 1.5 },
    { id: 'fn', name: '飞牛 fnOS 香港', country: '', platform: 'Debian', platformVersion: '12', virtualization: 'fnOS', online: false, cpu: 0, mem: 0, netInSpeed: 0 },
    { id: 'ug', name: '绿联 NAS · 新加坡', country: '', platform: 'Linux', online: true, cpu: 61, mem: 72, netInSpeed: 2048 }
  ];
  const frames = pillCarousel.buildPillFrames({ authenticated: true, servers, siteName: '阿里云监控中心' });
  assert.equal(frames.length, 3, '3 台真实服务器就是 3 帧，不含站点总览');
  assert.deepEqual(frames.map(frame => frame.key), ['node:fn', 'node:ali', 'node:ug'], '离线节点优先，其余保持当前列表顺序');
  assert.ok(frames.every(frame => frame.kind === 'node'));
  assert.ok(!frames.some(frame => frame.title === '阿里云监控中心' || frame.kind === 'overview'));
  assert.deepEqual(frames.map(frame => frame.brand), ['fnos', 'aliyun', 'ugreen']);
  assert.deepEqual(frames.map(frame => frame.countryCode), ['HK', 'CN', 'SG']);
  assert.equal(frames.filter(frame => frame.online).length, 2);
  assert.equal(frames[0].value, 'OFF');
  assert.equal(frames[1].sub, 'CPU 23%');
  assert.equal(frames[1].detail, '· ↓ 1.5M/s');
  assert.equal(frames[2].sub, 'CPU 61%');
  assert.equal(frames[2].detail, '· ↓ 2.0K/s');

  let index = 0;
  const visited = [];
  for (let step = 0; step < 4; step++) {
    visited.push(`${index + 1}/${frames.length}`);
    index = pillCarousel.nextCarouselIndex(index + 1, frames.length);
  }
  assert.deepEqual(visited, ['1/3', '2/3', '3/3', '1/3'], '三帧循环且末帧直接回到首帧');
  assert.deepEqual(
    [0, 1, 2, 3].map(index => pillCarousel.progressLabel(index, frames.length)),
    ['1/3', '2/3', '3/3', '1/3'],
    '底部进度微标随真实节点帧同步变化'
  );
  assert.equal(pillCarousel.progressLabel(0, 1), '', '单节点不显示进度');
  assert.equal(pillCarousel.progressLabel(0, 0), '');

  const active = pillCarousel.isPillCarouselActive({
    docked: true, expanded: false, authenticated: true, serverCount: 3, hovered: false, dragging: false
  });
  assert.equal(active, true);
  assert.equal(pillCarousel.isPillCarouselActive({
    docked: true, expanded: false, authenticated: true, serverCount: 1, hovered: false, dragging: false
  }), false, '单节点固定展示，不轮播');
});

test('吸顶胶囊轮播顺序：离线优先，其余保持节点列表的当前排序', () => {
  const servers = [
    { id: '4', name: '在线 4', online: true },
    { id: '2', name: '离线 2', online: false },
    { id: '1', name: '在线 1', online: true },
    { id: '3', name: '离线 3', online: false }
  ];
  const ordered = pillCarousel.orderServersForCarousel(servers).map(server => server.id);
  assert.deepEqual(ordered, ['2', '3', '1', '4'], '离线节点整体前置，在线节点保持当前排序');
  const frames = pillCarousel.buildPillFrames({ authenticated: true, servers, siteName: '排序' });
  assert.deepEqual(frames.map(frame => frame.key), ['node:2', 'node:3', 'node:1', 'node:4']);
});

test('吸顶胶囊轮播条件：仅收起吸顶、已登录、节点 ≥ 2 且未悬停/拖动时运行', () => {
  const base = { docked: true, expanded: false, authenticated: true, serverCount: 2, hovered: false, dragging: false };
  assert.equal(pillCarousel.PILL_CAROUSEL_INTERVAL, 4000);
  assert.equal(pillCarousel.isPillCarouselActive(base), true);
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, serverCount: 1 }), false, '单节点不轮播');
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, serverCount: 0 }), false);
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, authenticated: false }), false);
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, expanded: true }), false);
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, docked: false }), false, '自由窗不轮播');
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, hovered: true }), false);
  assert.equal(pillCarousel.isPillCarouselActive({ ...base, dragging: true }), false);

  const single = pillCarousel.buildPillFrames({
    authenticated: true,
    servers: [{ id: '1', name: '唯一节点', online: true, cpu: 5, mem: 6 }],
    siteName: '单节点'
  });
  assert.equal(single.length, 1, '单节点只返回该节点帧');
  assert.equal(single[0].key, 'node:1');
  assert.equal(single[0].kind, 'node');
});

test('吸顶胶囊 WS 刷新：保持当前帧索引与计时不被重置，排序变动时跟住同一节点', () => {
  const makeFrames = (cpu, online2) => pillCarousel.buildPillFrames({
    authenticated: true,
    siteName: '刷新',
    servers: [
      { id: '1', name: '节点 A', online: true, cpu, mem: 30, netInSpeed: 100 },
      { id: '2', name: '节点 B', online: online2, cpu: 20, mem: 40, netInSpeed: 200 }
    ]
  });
  const initial = makeFrames(20, true);
  let state = pillCarousel.reconcileCarousel({ index: 0, key: '' }, initial);
  assert.deepEqual(state, { index: 0, key: 'node:1' });
  assert.equal(initial[state.index].key, 'node:1');
  state = { index: 1, key: pillCarousel.frameKey(initial[1]) };
  assert.equal(state.key, 'node:2');

  const refreshed = makeFrames(77, true);
  const afterWs = pillCarousel.reconcileCarousel(state, refreshed);
  assert.deepEqual(afterWs, state, '每秒 WS 指标更新不得把轮播索引重置回 0');
  assert.equal(refreshed[afterWs.index].value, '20%', '原位保持当前帧');
  const firstRefreshed = pillCarousel.reconcileCarousel({ index: 0, key: 'node:1' }, refreshed);
  assert.equal(refreshed[firstRefreshed.index].value, '77%', '同一节点帧的数值随 WS 更新');
  assert.equal(pillCarousel.nextCarouselIndex(1 + 1, refreshed.length), 0, '两帧末位之后直接循环回首帧，不回到总览');
  assert.equal(pillCarousel.nextCarouselIndex(0 + 1, refreshed.length), 1);

  const reordered = makeFrames(77, false);
  assert.deepEqual(reordered.map(frame => frame.key), ['node:2', 'node:1'], '离线节点前置');
  const afterReorder = pillCarousel.reconcileCarousel(firstRefreshed, reordered);
  assert.deepEqual(afterReorder, { index: 1, key: 'node:1' }, '离线状态变化导致重排时仍展示同一节点帧');
});

test('胶囊拟物表盘：5 种主指标统一输出 metricKey/label/displayValue/percent/level/offline', () => {
  const server = {
    id: '1',
    online: true,
    cpu: 78.4,
    mem: 72.5,
    memUsed: 4.2 * 1024 ** 3,
    disk: 64,
    diskUsed: 210 * 1024 ** 3,
    load1: 0.42,
    loadPct: 10.5,
    cores: 4,
    netInSpeed: 1024 ** 2 * 1.5,
    netOutSpeed: 0
  };
  const cpu = pillCarousel.buildGaugeData(server, 'cpu');
  assert.equal(cpu.metricKey, 'cpu');
  assert.equal(cpu.label, 'CPU');
  assert.equal(cpu.displayValue, '78%');
  assert.equal(cpu.percent, 78.4);
  assert.equal(cpu.level, 'warn');
  assert.equal(cpu.offline, false);

  const memory = pillCarousel.buildGaugeData(server, 'memory');
  assert.equal(memory.label, 'MEM');
  assert.equal(memory.displayValue, '4.2G', '内存圆心显示已用容量，弧长仍按使用率');
  assert.equal(memory.percent, 72.5);
  assert.equal(memory.level, 'normal');

  const disk = pillCarousel.buildGaugeData(server, 'disk');
  assert.equal(disk.label, 'DSK');
  assert.equal(disk.displayValue, '210G');
  assert.equal(disk.percent, 64);

  const load = pillCarousel.buildGaugeData(server, 'load');
  assert.equal(load.label, 'LD');
  assert.equal(load.displayValue, '0.42');
  assert.equal(load.percent, 10.5);
  const loadFallback = pillCarousel.buildGaugeData({ online: true, load1: 1.2, cores: 4 }, 'load');
  assert.equal(loadFallback.percent, 30, '缺少 loadPct 时按 load1 / CPU 核数归一化');

  const network = pillCarousel.buildGaugeData(server, 'network');
  assert.equal(network.label, 'NET');
  assert.equal(network.displayValue, '1.5M');
  assert.ok(Math.abs(network.percent - pillCarousel.networkPercent(1024 ** 2 * 1.5)) < 1e-9);
  assert.ok(network.percent > 0 && network.percent < 100);

  assert.equal(pillCarousel.buildGaugeData(server, 'unknown').metricKey, 'cpu', '非法配置回退 CPU');
  const frames = pillCarousel.buildPillFrames({ authenticated: true, servers: [server], pillMetric: 'network' });
  assert.equal(frames[0].gauge.metricKey, 'network');
  assert.equal(frames[0].gauge.displayValue, '1.5M');
});

test('胶囊表盘边界：75/90 分级、离线 OFF/虚线、空闲占位与对数网速刻度', () => {
  assert.equal(pillCarousel.buildGaugeData({ online: true, cpu: 74.9 }, 'cpu').level, 'normal');
  assert.equal(pillCarousel.buildGaugeData({ online: true, cpu: 75 }, 'cpu').level, 'warn');
  assert.equal(pillCarousel.buildGaugeData({ online: true, cpu: 89.9 }, 'cpu').level, 'warn');
  assert.equal(pillCarousel.buildGaugeData({ online: true, cpu: 90 }, 'cpu').level, 'danger');
  assert.equal(pillCarousel.buildGaugeData({ online: true, cpu: 140 }, 'cpu').percent, 100);
  assert.equal(pillCarousel.buildGaugeData({ online: true, cpu: -5 }, 'cpu').percent, 0);
  assert.equal(pillCarousel.buildGaugeData({ online: true, mem: 80 }, 'memory').displayValue, '80%', '无容量时以百分比兜底');
  assert.equal(pillCarousel.buildGaugeData({ online: true, disk: 90 }, 'disk').displayValue, '90%');

  const offline = pillCarousel.buildGaugeData({ online: false, cpu: 99, netInSpeed: 999 }, 'network');
  assert.equal(offline.offline, true);
  assert.equal(offline.level, 'offline');
  assert.equal(offline.displayValue, 'OFF');
  assert.equal(offline.percent, 0);

  const empty = pillCarousel.buildGaugeData(null, 'memory');
  assert.equal(empty.offline, true);
  assert.equal(empty.displayValue, '--');
  const idle = pillCarousel.buildPillFrames({ authenticated: false });
  assert.equal(idle[0].gauge.metricKey, 'cpu');
  assert.equal(idle[0].gauge.offline, true);

  assert.equal(pillCarousel.networkPercent(0), 0);
  assert.equal(pillCarousel.networkPercent(pillCarousel.NETWORK_ARC_MAX), 100);
  assert.equal(pillCarousel.networkPercent(pillCarousel.NETWORK_ARC_MAX * 64), 100, '超高速率封顶 100%');
  const low = pillCarousel.networkPercent(64 * 1024);
  const mid = pillCarousel.networkPercent(64 * 1024 ** 2);
  const high = pillCarousel.networkPercent(64 * 1024 ** 3);
  assert.ok(low > 0 && low < mid && mid < high, '网速弧随速率单调递增');
  assert.equal(pillCarousel.normalizePillMetric('network'), 'network');
  assert.equal(pillCarousel.normalizePillMetric(''), 'cpu');
});

test('胶囊 ↔ 大窗形变状态机：260ms 后收形状，过程中反向展开可取消', () => {
  assert.equal(dockMorph.MORPH_EXPAND_MS, 240);
  assert.equal(dockMorph.MORPH_COLLAPSE_MS, 240);
  assert.equal(dockMorph.COLLAPSE_SHAPE_DELAY, 260);
  assert.ok(dockMorph.COLLAPSE_SHAPE_DELAY > dockMorph.MORPH_COLLAPSE_MS, '主进程收形状必须晚于 CSS 收缩完成');

  let now = 0;
  let nextId = 0;
  const timers = new Map();
  const events = [];
  const controller = dockMorph.createDockShapeController({
    setFullShape: () => events.push('full'),
    setPillShape: () => events.push('pill'),
    beforeCollapseShape: () => events.push('persist'),
    setTimeoutFn: (fn, ms) => {
      const id = ++nextId;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeoutFn: id => timers.delete(id)
  });
  const advance = ms => {
    now += ms;
    for (const [id, timer] of Array.from(timers)) {
      if (timer.at <= now) {
        timers.delete(id);
        timer.fn();
      }
    }
  };

  assert.equal(controller.collapse(), true);
  assert.equal(controller.isCollapsePending(), true);
  assert.equal(controller.collapse(), false, '重复收起不会重置 260ms 倒计时');
  advance(259);
  assert.deepEqual(events, [], '动画未彻底结束前不得提前 setPillShape');
  advance(1);
  assert.deepEqual(events, ['persist', 'pill']);
  assert.equal(controller.isCollapsePending(), false);

  events.length = 0;
  controller.expand();
  assert.deepEqual(events, ['full'], '展开立即 setFullShape，不等待任何定时器');
  controller.collapse();
  advance(200);
  assert.equal(events.filter(item => item === 'pill').length, 0);
  controller.expand();
  assert.equal(controller.isCollapsePending(), false, '收缩途中再次展开必须取消 setPillShape');
  advance(500);
  assert.deepEqual(events, ['full', 'full'], '取消后 500ms 内不得再回收到胶囊形状');

  events.length = 0;
  controller.collapse();
  controller.expand();
  controller.collapse();
  controller.expand();
  advance(1000);
  assert.deepEqual(events, ['full', 'full'], '快速往返只保留完整画布，不会残留半透明点击区域');

  const timed = dockMorph.createDockShapeController({
    setFullShape: () => events.push('snap-full'),
    setPillShape: () => events.push('snap-pill')
  });
  timed.snapPill();
  assert.equal(timed.getPhase(), 'collapsed');
  timed.snapFull();
  assert.equal(timed.getPhase(), 'expanded');
});

test('Keyed DOM 移除节点时调用 dispose 并删除 Map 引用', () => {
  const container = {
    children: [],
    get firstElementChild() { return this.children[0] || null; },
    insertBefore(node) {
      if (node.parentNode) node.parentNode.children.splice(node.parentNode.children.indexOf(node), 1);
      node.parentNode = this;
      this.children.push(node);
    },
    removeChild(node) {
      this.children.splice(this.children.indexOf(node), 1);
      node.parentNode = null;
    }
  };
  const records = new Map();
  const disposed = [];
  const removed = [];
  const create = key => ({ node: { key, parentNode: null, nextElementSibling: null }, dispose() { disposed.push(key); } });
  reconcileKeyed(container, ['a', 'b'], records, create, record => removed.push(record));
  assert.equal(records.size, 2);
  const result = reconcileKeyed(container, [], records, create, record => removed.push(record));
  assert.equal(result.removed, 2);
  assert.equal(records.size, 0, 'Map 不再保留已下线节点');
  assert.deepEqual(disposed.sort(), ['a', 'b']);
  assert.equal(removed.length, 2);
});

test('品牌识别：优先识别现有阿里云 / 飞牛 fnOS / 绿联 NAS，并覆盖主流云、NAS 与系统兜底', () => {
  const brandIcons = require(path.join(__dirname, '..', 'src', 'lib', 'brand-icons.js'));
  const cases = [
    [{ name: '杭州 ECS 节点', platform: 'Ubuntu 22.04' }, 'aliyun'],
    [{ name: '阿里云香港轻量', platform: 'Debian 12' }, 'aliyun'],
    [{ name: '家庭云盘', tag: '阿里云', platform: 'Ubuntu' }, 'aliyun'],
    [{ name: '家庭云盘', platform: 'fnOS', platformVersion: '0.8' }, 'fnos'],
    [{ name: '飞牛主机', virtualization: 'fnOS', platform: 'Debian' }, 'fnos'],
    [{ name: '主机', platform: 'trim', platformVersion: 'fnOS' }, 'fnos'],
    [{ name: '绿联 NAS 深圳', platform: 'Linux' }, 'ugreen'],
    [{ name: '家用存储', tag: 'UGOS', platform: 'Debian' }, 'ugreen'],
    [{ name: '腾讯云轻量', platform: 'CentOS 7' }, 'tencent'],
    [{ name: '广州主机', tag: 'qcloud' }, 'tencent'],
    [{ name: '华为云耀', platform: 'Ubuntu' }, 'huawei'],
    [{ name: 'HK', tag: 'AWS', platform: 'Amazon Linux' }, 'aws'],
    [{ name: '东京 Azure VM', platform: 'Ubuntu' }, 'azure'],
    [{ name: 'GCP 加州', platform: 'Debian' }, 'gcp'],
    [{ name: 'CF Workers', tag: 'Cloudflare' }, 'cloudflare'],
    [{ name: '甲骨文免费机', platform: 'Ubuntu' }, 'oracle'],
    [{ name: '新加坡 VPS', tag: 'DigitalOcean' }, 'digitalocean'],
    [{ name: '东京', tag: 'Vultr', platform: 'Ubuntu' }, 'vultr'],
    [{ name: 'Akamai 节点', platform: 'Debian' }, 'linode'],
    [{ name: '搬瓦工 CN2', platform: 'Debian' }, 'bandwagon'],
    [{ name: 'DMIT 洛杉矶', platform: 'Debian' }, 'dmit'],
    [{ name: 'RackNerd 圣何塞', platform: 'AlmaLinux' }, 'racknerd'],
    [{ name: '群晖 DS920', platform: 'DSM 7.2' }, 'synology'],
    [{ name: '威联通 TS-464', platform: 'QTS' }, 'qnap'],
    [{ name: '极空间 Z4 Pro', platform: 'Linux' }, 'zspace'],
    [{ name: 'TrueNAS Scale', platform: 'Debian' }, 'truenas'],
    [{ name: 'Unraid 存储', platform: 'Linux' }, 'unraid'],
    [{ name: 'PVE 宿主', virtualization: 'Proxmox VE 8' }, 'pve'],
    [{ name: 'ESXi 宿主', virtualization: 'VMware ESXi 8' }, 'esxi'],
    [{ name: '软路由', platform: 'OpenWrt 23.05' }, 'openwrt'],
    [{ name: '树莓派 5', platform: 'Debian' }, 'raspberry'],
    [{ name: '东京主节点', platform: 'Ubuntu', platformVersion: '22.04' }, 'ubuntu'],
    [{ name: '东京主节点', platform: 'Debian', platformVersion: '12' }, 'debian'],
    [{ name: '小主机', platform: 'Alpine Linux' }, 'alpine'],
    [{ name: '洛杉矶', platform: 'Rocky Linux', platformVersion: '9' }, 'centos'],
    [{ name: '法兰克福', platform: 'AlmaLinux' }, 'centos'],
    [{ name: '新加坡', platform: 'Arch Linux' }, 'arch'],
    [{ name: 'Windows Server 2022', platform: 'windows' }, 'windows'],
    [{ name: 'Mac mini', platform: 'macOS 15' }, 'macos'],
    [{ name: '容器主机', tag: 'Docker', cpu: 'Intel Xeon', platform: 'Linux' }, 'docker'],
    [{ name: '香港一号', platform: 'Linux', cpu: 'AMD EPYC' }, 'server'],
    [{}, 'server']
  ];
  for (const [server, expected] of cases) {
    assert.equal(brandIcons.detectBrand(server), expected, `${JSON.stringify(server)} 应识别为 ${expected}`);
  }
  assert.equal(brandIcons.detectBrand('飞牛 fnOS 家庭云盘'), 'fnos', '也支持直接传入文本');
});

test('品牌 SVG：统一 24×24 内联矢量，并使用各厂商官方本色', () => {
  const brandIcons = require(path.join(__dirname, '..', 'src', 'lib', 'brand-icons.js'));
  const aliyun = brandIcons.brandIconSvg({ name: '阿里云杭州' });
  assert.match(aliyun, /^<svg class="brand-icon brand-aliyun"/);
  assert.match(aliyun, /viewBox="0 0 24 24"/);
  assert.match(aliyun, /color:#FF6A00/);
  assert.match(aliyun, /#FF6A00/);
  assert.match(aliyun, /data-brand="aliyun"/);
  assert.doesNotMatch(aliyun, /<img|https?:|data:image/);

  const fnos = brandIcons.brandIconSvg('fnos');
  assert.match(fnos, /brand-fnos/);
  assert.match(fnos, /color:#1D63ED/);
  assert.match(fnos, /#38BDF8/);
  const ugreen = brandIcons.brandIconSvg('ugreen');
  assert.match(ugreen, /brand-ugreen/);
  assert.match(ugreen, /color:#00B578/);
  assert.match(ugreen, /#00B578/);

  const officialColors = {
    tencent: '#006EFF',
    huawei: '#CF0A2C',
    aws: '#FF9900',
    azure: '#0078D4',
    gcp: '#EA4335',
    cloudflare: '#F38020',
    oracle: '#F80000',
    synology: '#0086E5',
    qnap: '#00A0E9',
    pve: '#E57000',
    ubuntu: '#E95420',
    debian: '#D70A53',
    windows: '#00A4EF',
    docker: '#2496ED',
    raspberry: '#C51A4A'
  };
  for (const [key, color] of Object.entries(officialColors)) {
    assert.match(brandIcons.brandIconSvg(key), new RegExp(color, 'i'), `${key} 应含官方色 ${color}`);
  }

  for (const key of Object.keys(brandIcons.BRANDS)) {
    const svg = brandIcons.brandIconSvg(key);
    assert.match(svg, /viewBox="0 0 24 24"/, `${key} 必须使用 24×24 viewBox`);
    assert.ok(svg.length > 120, `${key} 应包含实际矢量图形`);
    assert.doesNotMatch(svg, /currentColor/i, `${key} 不应被容器统一涂成单色`);
    assert.ok(brandIcons.brandMeta(key).color.match(/^#[0-9A-F]{6}$/i), `${key} 品牌色必须是合法十六进制`);
  }
});

test('地区国旗：ISO 两位码、中文国名映射与节点名称兜底推断', () => {
  const flagIcons = require(path.join(__dirname, '..', 'src', 'lib', 'flag-icons.js'));
  const required = ['CN', 'HK', 'TW', 'MO', 'JP', 'KR', 'SG', 'US', 'GB', 'DE', 'FR', 'NL', 'CA', 'AU', 'RU', 'IN', 'CH', 'SE', 'FI', 'MY', 'TH', 'VN', 'ID', 'TR', 'BR', 'AE', 'PL', 'IT', 'ES'];
  for (const code of required) {
    assert.ok(flagIcons.SUPPORTED_FLAGS.includes(code), `必须支持 ${code}`);
    assert.ok(flagIcons.flagSvg(code).startsWith('<svg'), `${code} 应输出内联 SVG`);
  }
  assert.equal(flagIcons.resolveServerCountry({ countryCode: 'cn' }), 'CN');
  assert.equal(flagIcons.resolveServerCountry({ country: 'us' }), 'US');
  assert.equal(flagIcons.resolveServerCountry({ country: '美国' }), 'US');
  assert.equal(flagIcons.resolveServerCountry({ country: '中国香港' }), 'HK');
  assert.equal(flagIcons.resolveServerCountry({ country: 'UK' }), 'GB');
  assert.equal(flagIcons.resolveServerCountry({ country: '新加坡' }), 'SG');
  assert.equal(flagIcons.resolveServerCountry({ country: '未知地区' }), '');

  const infer = name => flagIcons.resolveServerCountry({ name, country: '' });
  assert.equal(infer('杭州 阿里云'), 'CN');
  assert.equal(infer('北京 腾讯云'), 'CN');
  assert.equal(infer('飞牛 fnOS 家庭云盘'), 'CN');
  assert.equal(infer('绿联 NAS'), 'CN');
  assert.equal(infer('香港 阿里云'), 'HK', '香港关键词优先于国内品牌');
  assert.equal(infer('飞牛 fnOS 香港节点'), 'HK');
  assert.equal(infer('日本 东京'), 'JP');
  assert.equal(infer('大阪 VPS'), 'JP');
  assert.equal(infer('新加坡 狮城'), 'SG');
  assert.equal(infer('美国 洛杉矶'), 'US');
  assert.equal(infer('圣何塞 RackNerd'), 'US');
  assert.equal(infer('韩国 首尔'), 'KR');
  assert.equal(infer('德国 法兰克福'), 'DE');
  assert.equal(infer('英国 伦敦'), 'GB');
  assert.equal(infer('未知节点'), '', '无法判断时不显示假国旗');
  assert.equal(flagIcons.countryName('CN'), '中国');
  assert.equal(flagIcons.countryLabel('CN'), '中国 (CN)');
  assert.equal(flagIcons.countryLabel('HK'), '中国香港 (HK)');
});

test('地区国旗 SVG：内联圆角矢量、带唯一裁剪 id、绝不输出国旗 Emoji', () => {
  const flagIcons = require(path.join(__dirname, '..', 'src', 'lib', 'flag-icons.js'));
  const a = flagIcons.flagSvg('CN');
  const b = flagIcons.flagSvg('CN');
  assert.match(a, /^<svg class="flag-icon flag-CN"/);
  assert.match(a, /viewBox="0 0 24 18"/);
  assert.match(a, /<clipPath id="nzf\d+">/);
  assert.notEqual(a.match(/id="(nzf\d+)"/)[1], b.match(/id="(nzf\d+)"/)[1], '重复国旗的 clipPath id 必须唯一');
  for (const code of flagIcons.SUPPORTED_FLAGS) {
    const svg = flagIcons.flagSvg(code);
    assert.match(svg, /viewBox="0 0 24 18"/, `${code} 使用 24×18 viewBox`);
    assert.doesNotMatch(svg, /<img|https?:|data:image|[\u{1F1E6}-\u{1F1FF}]/u, `${code} 必须是纯内联矢量，不能带图片或国旗 Emoji`);
  }
  assert.equal(flagIcons.flagSvg('XX'), '', '未知地区返回空串，由前端隐藏国旗位');
  assert.equal(flagIcons.flagSvg(''), '');
});

test('节点归一化保留地区码、标签、虚拟化与 CPU 型号，供品牌与国旗识别使用', () => {
  const now = 1_800_000_000_000;
  const list = core.mergeServers([], [{
    id: 7,
    name: '绿联 NAS',
    country_code: 'sg',
    tags: ['NAS', '家庭云盘'],
    host: { platform: 'Debian', platform_version: '12', arch: 'arm64', virtualization: 'Docker', cpu: 'Intel N100' },
    state: { cpu: [12], last_active: now }
  }], { now });
  assert.equal(list.length, 1);
  assert.equal(list[0].countryCode, 'SG');
  assert.equal(list[0].country, '新加坡');
  assert.deepEqual(list[0].tags, ['NAS', '家庭云盘']);
  assert.equal(list[0].tag, 'NAS 家庭云盘');
  assert.equal(list[0].virtualization, 'Docker');
  assert.equal(list[0].cpuModel, 'Intel N100');
});

test('OTA 更新源白名单：默认 GitHub 源、HTTPS 自定义源与本机 HTTP 调试源', () => {
  const byDefault = otaGuard.validateUpdateSource('');
  assert.equal(byDefault.ok, true);
  assert.equal(byDefault.custom, false);
  assert.equal(byDefault.url, 'https://github.com/kmnn111/nezha-sky/releases/latest/download');
  assert.equal(otaGuard.DEFAULT_UPDATE_SOURCE, byDefault.url);

  const https = otaGuard.validateUpdateSource('https://updates.example.com/nezha-sky/');
  assert.equal(https.ok, true);
  assert.equal(https.custom, true);
  assert.equal(https.url, 'https://updates.example.com/nezha-sky');
  assert.equal(otaGuard.normalizeUpdateSource('https://updates.example.com/nezha-sky'), 'https://updates.example.com/nezha-sky');

  for (const local of [
    'http://localhost:8787/feed/',
    'http://127.0.0.1:8787/feed',
    'http://[::1]:8787/feed'
  ]) {
    const allowed = otaGuard.validateUpdateSource(local);
    assert.equal(allowed.ok, true, `${local} 应允许用于本地调试`);
    assert.equal(allowed.custom, true);
  }

  for (const bad of [
    'http://updates.example.com/feed',
    'ftp://updates.example.com/feed',
    'file:///C:/updates/feed',
    'javascript:alert(1)',
    'https://user:secret@updates.example.com/feed',
    'not a url'
  ]) {
    const rejected = otaGuard.validateUpdateSource(bad);
    assert.equal(rejected.ok, false, `${bad} 必须被拒绝`);
    assert.ok(rejected.error.length > 0);
    assert.throws(() => otaGuard.normalizeUpdateSource(bad), /HTTPS|格式|密码|支持/);
  }

  const backToDefault = otaGuard.validateUpdateSource('https://github.com/kmnn111/nezha-sky/releases/latest/download/');
  assert.equal(backToDefault.ok, true);
  assert.equal(backToDefault.custom, false, '官方源带末尾斜杠仍视为默认源');
});

test('OTA latest.yml 解析与校验：version / ASCII path / sha512 / size 必须与安装包一致', () => {
  const yaml = require('js-yaml');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nezha-ota-'));
  try {
    const fileName = 'NezhaSky-Setup-1.0.0.exe';
    const payload = Buffer.from('NezhaSky unsigned installer payload for OTA manifest test', 'utf8');
    fs.writeFileSync(path.join(dir, fileName), payload);
    const sha512 = crypto.createHash('sha512').update(payload).digest('base64');
    const goodDoc = {
      version: '1.0.0',
      files: [{ url: fileName, sha512, size: payload.length }],
      path: fileName,
      sha512,
      size: payload.length
    };
    const dump = doc => yaml.dump(doc, { lineWidth: -1 });
    const check = (doc, expectedVersion = '1.0.0') => otaGuard.validateLatestYml(dump(doc), {
      expectedVersion, dir, fs, path, crypto
    });

    const good = check(goodDoc);
    assert.equal(good.ok, true, good.errors.join('\n'));
    assert.deepEqual(good.errors, []);
    assert.equal(good.manifest.version, '1.0.0');
    assert.equal(good.manifest.path, fileName);
    assert.equal(good.manifest.size, payload.length);

    const wrongVersion = check(goodDoc, '1.0.1');
    assert.equal(wrongVersion.ok, false);
    assert.ok(wrongVersion.errors.some(error => error.includes('version 不一致')));

    const wrongPath = check({ ...goodDoc, path: 'Other-Setup-1.0.0.exe' });
    assert.equal(wrongPath.ok, false);
    assert.ok(wrongPath.errors.some(error => error.includes('path 与 files[0].url 不一致')));

    const wrongSize = check({
      ...goodDoc,
      size: payload.length + 1,
      files: [{ ...goodDoc.files[0], size: payload.length + 1 }]
    });
    assert.equal(wrongSize.ok, false);
    assert.ok(wrongSize.errors.some(error => error.includes('size')));

    const noTopLevelSize = { ...goodDoc };
    delete noTopLevelSize.size;
    const withoutTopSize = check(noTopLevelSize);
    assert.equal(withoutTopSize.ok, true, 'electron-builder 默认省略顶层 size 时应以 files[0].size 校验');

    const wrongSha = check({ ...goodDoc, sha512: Buffer.alloc(64, 1).toString('base64') });
    assert.equal(wrongSha.ok, false);
    assert.ok(wrongSha.errors.some(error => error.includes('sha512')));

    const traversal = check({ ...goodDoc, path: '../evil.exe', files: [{ ...goodDoc.files[0], url: '../evil.exe' }] });
    assert.equal(traversal.ok, false);
    assert.ok(traversal.errors.some(error => error.includes('ASCII 文件名')));

    const missing = check({ ...goodDoc, path: 'Missing.exe', files: [{ ...goodDoc.files[0], url: 'Missing.exe' }] });
    assert.equal(missing.ok, false);
    assert.ok(missing.errors.some(error => error.includes('安装包不存在')));

    const malformed = otaGuard.validateLatestYml('version: [unterminated', { expectedVersion: '1.0.0', dir, fs, path, crypto });
    assert.equal(malformed.ok, false);
    assert.ok(malformed.errors.some(error => error.includes('YAML 解析失败')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
