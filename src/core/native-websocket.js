'use strict';

const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const http = require('node:http');
const https = require('node:https');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME = 16 * 1024 * 1024;

function acceptKey(key) {
  return crypto.createHash('sha1').update(key + GUID).digest('base64');
}

function encodeClientFrame(opcode, payload = Buffer.alloc(0)) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload));
  const len = data.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = 0x80 | len;
  } else if (len <= 0xffff) {
    header = Buffer.alloc(4);
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  header[0] = 0x80 | (opcode & 0x0f);
  const mask = crypto.randomBytes(4);
  const masked = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) masked[i] = data[i] ^ mask[i & 3];
  return Buffer.concat([header, mask, masked]);
}

/**
 * 极简 RFC6455 客户端，仅支持本项目需要的文本帧、分片、ping/pong 与 close。
 * 使用 http.request 的 headers 参数，因此可同时发送 Authorization / Cookie / Origin。
 */
class NativeWebSocket extends EventEmitter {
  constructor(url, options = {}) {
    super();
    this.url = new URL(url);
    this.options = options;
    this.readyState = 0; // CONNECTING
    this.socket = null;
    this.req = null;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = 0;
    this.closed = false;
    this.pingTimer = null;
    this.connectTimer = null;
  }

  connect() {
    if (this.req || this.closed) return;
    if (!['ws:', 'wss:'].includes(this.url.protocol)) {
      queueMicrotask(() => this._fail(new Error('WebSocket 地址必须使用 ws:// 或 wss://')));
      return;
    }
    const secure = this.url.protocol === 'wss:';
    const key = crypto.randomBytes(16).toString('base64');
    const headers = Object.assign({}, this.options.headers || {}, {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Key': key,
      'Sec-WebSocket-Version': '13'
    });
    const transport = secure ? https : http;
    const requestOptions = {
      protocol: secure ? 'https:' : 'http:',
      hostname: this.url.hostname,
      port: this.url.port || (secure ? 443 : 80),
      path: `${this.url.pathname || '/'}${this.url.search || ''}`,
      method: 'GET',
      headers,
      agent: false
    };
    this.req = transport.request(requestOptions);
    this.connectTimer = setTimeout(() => this._fail(new Error('WebSocket 连接超时')), this.options.timeout || 12000);

    this.req.on('upgrade', (res, socket, head) => {
      clearTimeout(this.connectTimer);
      const expected = acceptKey(key);
      if (res.statusCode !== 101 || String(res.headers['sec-websocket-accept'] || '') !== expected) {
        socket.destroy();
        this._fail(new Error(`WebSocket 握手被拒绝 (${res.statusCode || 'invalid'})`));
        return;
      }
      this.socket = socket;
      this.readyState = 1; // OPEN
      socket.setNoDelay(true);
      socket.on('data', chunk => this._onData(chunk));
      socket.on('error', err => this._fail(err));
      socket.on('close', () => this._finish(1006, 'socket closed'));
      if (head && head.length) this._onData(head);
      this._startHeartbeat();
      this.emit('open');
    });
    this.req.on('response', res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8').slice(0, 1000);
        const err = new Error(`WebSocket 握手被拒绝 (${res.statusCode})`);
        err.statusCode = res.statusCode;
        err.body = body;
        this._fail(err);
      });
    });
    this.req.on('error', err => this._fail(err));
    this.req.end();
  }

  _startHeartbeat() {
    const every = this.options.pingInterval || 25000;
    this.pingTimer = setInterval(() => {
      if (this.readyState === 1) {
        try { this._write(0x9, Buffer.from(`nz-sky:${Date.now()}`)); } catch (_) {}
      }
    }, every);
    this.pingTimer.unref?.();
  }

  _write(opcode, payload) {
    if (!this.socket || this.socket.destroyed) throw new Error('WebSocket 已关闭');
    this.socket.write(encodeClientFrame(opcode, payload));
  }

  send(data) {
    if (this.readyState !== 1) throw new Error('WebSocket 尚未连接');
    this._write(0x1, Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)));
  }

  ping(data = '') {
    if (this.readyState !== 1) return;
    this._write(0x9, Buffer.from(String(data)));
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    if (this.readyState === 1) {
      try {
        const r = Buffer.from(String(reason).slice(0, 120));
        const p = Buffer.alloc(2 + r.length);
        p.writeUInt16BE(code, 0);
        r.copy(p, 2);
        this._write(0x8, p);
      } catch (_) {}
      try { this.socket.end(); } catch (_) {}
    } else if (this.req) {
      try { this.req.destroy(); } catch (_) {}
    }
    this.readyState = 2; // CLOSING
    this._finish(code, reason);
  }

  _onData(chunk) {
    if (this.closed) return;
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const fin = !!(b0 & 0x80);
      const opcode = b0 & 0x0f;
      const masked = !!(b1 & 0x80);
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        const big = this.buffer.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME)) return this._protocolError('帧过大');
        len = Number(big);
        offset = 10;
      }
      if (len > MAX_FRAME) return this._protocolError('帧过大');
      const maskOffset = offset;
      if (masked) offset += 4;
      if (this.buffer.length < offset + len) return;
      let payload = this.buffer.subarray(offset, offset + len);
      if (masked) {
        const mask = this.buffer.subarray(maskOffset, maskOffset + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      } else {
        payload = Buffer.from(payload);
      }
      this.buffer = this.buffer.subarray(offset + len);

      if (opcode === 0x8) {
        const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
        const reason = payload.length > 2 ? payload.subarray(2).toString('utf8') : '';
        if (this.readyState === 1) { try { this._write(0x8, payload.subarray(0, 2)); } catch (_) {} }
        this._finish(code, reason);
        try { this.socket.end(); } catch (_) {}
        return;
      }
      if (opcode === 0x9) { try { this._write(0xA, payload); } catch (_) {} continue; }
      if (opcode === 0xA) { this.emit('pong', payload); continue; }
      if (opcode === 0x1 || opcode === 0x2) {
        if (fin) {
          if (opcode === 0x1) this.emit('message', payload.toString('utf8'));
          else this.emit('binary', payload);
        } else {
          this.fragmentOpcode = opcode;
          this.fragments = [payload];
        }
        continue;
      }
      if (opcode === 0x0) {
        if (!this.fragmentOpcode) return this._protocolError('非法续帧');
        this.fragments.push(payload);
        const total = this.fragments.reduce((n, p) => n + p.length, 0);
        if (total > MAX_FRAME) return this._protocolError('分片消息过大');
        if (fin) {
          const all = Buffer.concat(this.fragments);
          const op = this.fragmentOpcode;
          this.fragments = [];
          this.fragmentOpcode = 0;
          if (op === 0x1) this.emit('message', all.toString('utf8'));
          else this.emit('binary', all);
        }
      }
    }
  }

  _protocolError(message) {
    try { this._write(0x8, Buffer.from([0x03, 0xea])); } catch (_) {}
    this._fail(new Error(message));
    try { this.socket.destroy(); } catch (_) {}
  }

  _fail(err) {
    if (this.closed) return;
    this.emit('error', err);
    try { this.socket && this.socket.destroy(); } catch (_) {}
    try { this.req && this.req.destroy(); } catch (_) {}
    this._finish(1006, err.message);
  }

  _finish(code, reason) {
    if (this.closed) return;
    this.closed = true;
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.connectTimer = null;
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
    const socket = this.socket;
    const req = this.req;
    this.socket = null;
    this.req = null;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = 0;
    if (socket) {
      try { socket.removeAllListeners(); socket.on('error', () => {}); } catch (_) {}
      try { socket.end(); } catch (_) {}
    }
    if (req) {
      try { req.removeAllListeners(); req.on('error', () => {}); } catch (_) {}
    }
    this.readyState = 3; // CLOSED
    this.emit('close', Number(code) || 1006, String(reason || ''));
  }
}

module.exports = { NativeWebSocket, acceptKey, encodeClientFrame };
