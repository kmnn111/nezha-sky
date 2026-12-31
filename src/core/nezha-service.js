'use strict';

const {
  cleanBaseUrl,
  extractLoginToken,
  isUnauthorizedPayload,
  apiError,
  unwrapData,
  mergeServers,
  extractWsServers,
  extractServerGroups,
  parseServicesPayload,
  calculateBackoff
} = require('./nezha');
const { NativeWebSocket } = require('./native-websocket');

const WS_PATHS = ['/api/v1/ws/server', '/ws/server'];

class NezhaService {
  constructor(options = {}) {
    this.getAuth = options.getAuth || (() => ({ baseUrl: '', token: '' }));
    this.onUnauthorized = options.onUnauthorized || (async () => false);
    this.onServers = options.onServers || (() => {});
    this.onGroups = options.onGroups || (() => {});
    this.onServices = options.onServices || (() => {});
    this.onWsState = options.onWsState || (() => {});
    this.onSite = options.onSite || (() => {});
    this.onError = options.onError || (() => {});
    this.ws = null;
    this.wsGeneration = 0;
    this.wsAttempt = 0;
    this.wsPathIndex = 0;
    this.reconnectTimer = null;
    this.stopped = true;
    this.pollTimer = null;
    this.polling = false;
    this.pollPromise = null;
    this.sessionId = 0;
  }

  async _rawJson(baseUrl, path, { method = 'GET', token = '', body, timeout = 15000, origin } = {}) {
    const url = `${cleanBaseUrl(baseUrl)}${path}`;
    const headers = { Accept: 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      headers.Cookie = `nz-jwt=${token}`;
    }
    if (origin) headers.Origin = origin;
    let payload = null;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: payload,
        signal: AbortSignal.timeout(timeout),
        redirect: 'follow'
      });
    } catch (err) {
      if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        throw new Error('连接面板超时，请检查地址与网络');
      }
      throw new Error(`无法连接面板：${err && err.message ? err.message : String(err)}`);
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch (_) { data = text; }
    }
    return { response, data, text, url };
  }

  _throwIfFailed(result) {
    const { response, data } = result;
    if (isUnauthorizedPayload(data, response.status)) {
      throw apiError(data, response.status, 'ApiErrorUnauthorized');
    }
    if (!response.ok) {
      throw apiError(data, response.status, `面板请求失败 (HTTP ${response.status})`);
    }
    if (data && typeof data === 'object' && 'code' in data && Number(data.code) !== 0) {
      throw apiError(data, response.status, `面板返回错误 (${data.code})`);
    }
    if (data && typeof data === 'object' && data.success === false) {
      throw apiError(data, response.status, '面板返回失败');
    }
  }

  async _explicitCall(baseUrl, path, options = {}) {
    const result = await this._rawJson(baseUrl, path, options);
    this._throwIfFailed(result);
    return { data: unwrapData(result.data), raw: result.data, result };
  }

  /** 仅提交账号密码并提取 Token；是否有效由 verifyAndFetch 的受保护接口继续确认。 */
  async loginOnly(baseUrl, username, password) {
    const { raw, result } = await this._explicitCall(baseUrl, '/api/v1/login', {
      method: 'POST',
      body: { username, password }
    });
    const token = extractLoginToken(raw, result.response.headers);
    if (!token) throw new Error('登录响应中未找到 Token（data.token 与 nz-jwt 均为空）');
    return token;
  }

  /**
   * 必须确认受保护接口，不能只依赖可能公开的 /setting。
   * 返回验证时顺带拿到的服务、分组与站点设置。
   */
  async verifyAndFetch(baseUrl, token) {
    let protectedResult;
    let protectedData;
    try {
      protectedResult = await this._explicitCall(baseUrl, '/api/v1/service', { token });
      protectedData = protectedResult.data;
    } catch (err) {
      // 个别旧面板尚未挂载 service 路由，仍必须用受保护的 server-group 完成鉴权确认。
      if (err.status === 404) {
        protectedResult = await this._explicitCall(baseUrl, '/api/v1/server-group', { token });
        protectedData = protectedResult.data;
      } else {
        throw err;
      }
    }
    const settingCall = await this._explicitCall(baseUrl, '/api/v1/setting', { token });
    const setting = settingCall.data && typeof settingCall.data === 'object'
      ? (settingCall.data.setting || settingCall.data.config || settingCall.data)
      : {};
    const siteName = String(setting.site_name || setting.siteName || setting.site || '').trim();
    const servicesSource = Array.isArray(protectedData)
      ? protectedData
      : (protectedData && (protectedData.services || protectedData.list || protectedData.items));
    return {
      token,
      siteName,
      setting,
      servicesRaw: servicesSource || [],
      protectedIsService: Array.isArray(servicesSource) ||
        (!!servicesSource && typeof servicesSource === 'object')
    };
  }

  async _authorizedCall(path, options = {}, allowRetry = true) {
    const session = this.sessionId;
    const auth = this.getAuth();
    const result = await this._rawJson(auth.baseUrl, path, Object.assign({}, options, { token: auth.token }));
    if (session !== this.sessionId) throw new Error('会话已停止，忽略过期响应');
    if (isUnauthorizedPayload(result.data, result.response.status)) {
      if (allowRetry && await this.onUnauthorized()) {
        return this._authorizedCall(path, options, false);
      }
      throw apiError(result.data, result.response.status, 'ApiErrorUnauthorized');
    }
    this._throwIfFailed(result);
    return { data: unwrapData(result.data), raw: result.data };
  }

  async pullServerGroups() {
    const { data } = await this._authorizedCall('/api/v1/server-group');
    const groups = extractServerGroups(data);
    this.onGroups(groups);
    return groups;
  }

  async pullServices() {
    const { data } = await this._authorizedCall('/api/v1/service');
    const services = parseServicesPayload(data);
    this.onServices(services);
    return services;
  }

  async pullSetting() {
    const { data } = await this._authorizedCall('/api/v1/setting');
    const setting = data && typeof data === 'object' ? (data.setting || data.config || data) : {};
    const siteName = String(setting.site_name || setting.siteName || setting.site || '').trim();
    if (siteName) this.onSite(siteName);
    return setting;
  }

  async refreshAll() {
    if (this.pollPromise) return this.pollPromise;
    this.polling = true;
    this.pollPromise = (async () => {
      try {
        const results = await Promise.allSettled([
          this.pullServerGroups(),
          this.pullServices(),
          this.pullSetting()
        ]);
        const rejected = results.find(r => r.status === 'rejected');
        if (rejected) {
          this.onError(rejected.reason);
          throw rejected.reason;
        }
        return results.map(r => r.status === 'fulfilled' ? r.value : null);
      } finally {
        this.polling = false;
        this.pollPromise = null;
      }
    })();
    return this.pollPromise;
  }

  startPolling() {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => { this.refreshAll().catch(() => {}); }, 30_000);
    this.pollTimer.unref?.();
  }

  stopPolling() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  startRealtime() {
    this.sessionId++;
    this.stopped = false;
    this.wsAttempt = 0;
    this._connectRealtime();
    this.startPolling();
  }

  stop() {
    this.sessionId++;
    this.stopped = true;
    this.wsGeneration++;
    this.stopPolling();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.removeAllListeners();
        // close 内部仍保留本地清理；主动断开后不会回调上层重连逻辑。
        ws.close(1000, 'client stop');
      } catch (_) {}
    }
    this.polling = false;
    this.pollPromise = null;
    this.onWsState('offline', 0);
  }

  _wsUrl(baseUrl, path) {
    const url = new URL(baseUrl);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.pathname = path;
    url.search = '';
    url.hash = '';
    return url.toString();
  }

  _connectRealtime() {
    if (this.stopped) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    const auth = this.getAuth();
    if (!auth.baseUrl || !auth.token) {
      this.onWsState('offline', 0);
      return;
    }
    const generation = ++this.wsGeneration;
    const path = WS_PATHS[this.wsPathIndex % WS_PATHS.length];
    let ws;
    try {
      ws = new NativeWebSocket(this._wsUrl(auth.baseUrl, path), {
        headers: {
          Authorization: `Bearer ${auth.token}`,
          Cookie: `nz-jwt=${auth.token}`,
          Origin: cleanBaseUrl(auth.baseUrl)
        }
      });
    } catch (err) {
      this.onError(err);
      this._scheduleReconnect(generation);
      return;
    }
    this.ws = ws;
    this.onWsState(this.wsAttempt ? 'reconnecting' : 'connecting', this.wsAttempt);
    let opened = false;
    let authRejected = false;

    ws.on('open', () => {
      if (generation !== this.wsGeneration) return;
      opened = true;
      this.wsAttempt = 0;
      this.onWsState('connected', 0);
    });
    ws.on('message', payload => {
      if (generation !== this.wsGeneration) return;
      const parsed = extractWsServers(payload);
      if (parsed.servers.length) this.onServers(parsed.servers, { full: parsed.full, now: parsed.now });
    });
    ws.on('error', err => {
      if (generation !== this.wsGeneration) return;
      if (!opened && err.statusCode === 404) {
        this.wsPathIndex = (this.wsPathIndex + 1) % WS_PATHS.length;
      }
      if (!opened && (err.statusCode === 401 || err.statusCode === 403 ||
          /ApiErrorUnauthorized|unauthori[sz]ed/i.test(String(err.body || err.message || '')))) {
        authRejected = true;
      }
      this.onError(err);
    });
    ws.on('close', async (code, reason) => {
      if (generation !== this.wsGeneration) return;
      if (this.ws === ws) this.ws = null;
      try { ws.removeAllListeners(); } catch (_) {}
      if (this.stopped) return;
      if (authRejected || /unauthor|401/i.test(reason) || code === 4401 || code === 1008) {
        const recovered = await this.onUnauthorized();
        if (recovered && !this.stopped) {
          this.wsAttempt = 0;
          this._connectRealtime();
          return;
        }
      }
      this._scheduleReconnect(generation);
    });
    ws.connect();
  }

  _scheduleReconnect(generation) {
    if (this.stopped || generation !== this.wsGeneration) return;
    const delay = calculateBackoff(this.wsAttempt);
    this.wsAttempt++;
    this.onWsState('reconnecting', this.wsAttempt, delay);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.stopped && generation === this.wsGeneration) this._connectRealtime();
    }, delay);
    this.reconnectTimer.unref?.();
  }
}

module.exports = { NezhaService, WS_PATHS };
