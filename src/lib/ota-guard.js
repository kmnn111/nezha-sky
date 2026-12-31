'use strict';
/**
 * OTA 守卫（纯逻辑，主进程 / 构建脚本 / 单元测试共用）：
 * 1. 更新源白名单：仅 HTTPS；HTTP 只允许 localhost / 127.0.0.1 / [::1] 本机调试。
 * 2. latest.yml 与安装包一致性校验（无代码签名模式）：
 *    校验 version / ASCII 文件名与路径 / size / SHA-512 全部一致。
 */
const yaml = require('js-yaml');

const DEFAULT_UPDATE_SOURCE = 'https://github.com/kmnn111/nezha-sky/releases/latest/download';
const LOCAL_HTTP_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * 校验并归一化更新源。
 * 空值代表使用默认 GitHub Releases 官方源。
 * 返回 { ok, url, custom, error }；拒绝非 http(s)、明文远程 HTTP、带账号密码的 URL。
 */
function validateUpdateSource(raw) {
  const input = raw == null ? '' : String(raw).trim();
  if (!input) {
    return { ok: true, url: DEFAULT_UPDATE_SOURCE, custom: false, error: '' };
  }
  let parsed;
  try {
    parsed = new URL(input);
  } catch (_) {
    return { ok: false, url: '', custom: true, error: '更新源地址格式无效，请填写完整的 https:// 地址' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, url: '', custom: true, error: '更新源仅支持 HTTPS（本地调试支持 http://localhost）' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, url: '', custom: true, error: '更新源地址不能包含用户名或密码' };
  }
  if (parsed.protocol === 'http:' && !LOCAL_HTTP_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, url: '', custom: true, error: '自定义更新源必须使用 HTTPS；HTTP 仅允许 localhost / 127.0.0.1 / [::1]' };
  }
  // 目录型 feed 地址去掉末尾斜杠，交由 electron-updater 拼接 latest.yml / 安装包文件名。
  parsed.hash = '';
  const normalized = parsed.toString().replace(/\/+$/, '');
  if (normalized === DEFAULT_UPDATE_SOURCE) {
    return { ok: true, url: DEFAULT_UPDATE_SOURCE, custom: false, error: '' };
  }
  return { ok: true, url: normalized, custom: true, error: '' };
}

/** 校验失败时抛出带中文说明的 Error，成功返回归一化 URL。 */
function normalizeUpdateSource(raw) {
  const result = validateUpdateSource(raw);
  if (!result.ok) throw new Error(result.error);
  return result.url;
}

/** electron-builder / OTA 发布校验：latest.yml 必须与同目录安装包完全一致。 */
function validateLatestYml(ymlText, options) {
  const opts = options || {};
  const fs = opts.fs || require('node:fs');
  const path = opts.path || require('node:path');
  const crypto = opts.crypto || require('node:crypto');
  const dir = opts.dir;
  const expectedVersion = opts.expectedVersion;
  const errors = [];
  let doc = null;
  try {
    doc = yaml.load(String(ymlText || ''));
  } catch (err) {
    errors.push('latest.yml YAML 解析失败: ' + (err && err.message ? err.message : err));
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    errors.push('latest.yml 内容为空或非对象');
    return { ok: false, errors, manifest: null };
  }
  if (expectedVersion && String(doc.version) !== String(expectedVersion)) {
    errors.push(`version 不一致: ${doc.version} != ${expectedVersion}`);
  }
  if (!Array.isArray(doc.files) || !doc.files.length) {
    errors.push('files 缺失');
    return { ok: false, errors, manifest: doc };
  }
  const safeName = name => typeof name === 'string'
    && /^[\x20-\x7e]+$/.test(name)
    && !/[\\/]/.test(name)
    && name !== '.'
    && name !== '..';
  const first = doc.files[0];
  if (!first || !safeName(first.url)) errors.push('files[0].url 必须是 ASCII 文件名且不能含路径');
  if (doc.path !== (first && first.url)) errors.push('path 与 files[0].url 不一致');
  if (doc.sha512 !== (first && first.sha512)) errors.push('顶层 sha512 与 files[0].sha512 不一致');
  // electron-builder 的 latest.yml 通常只在 files[0].size 写大小，顶层 size 可选；
  // 若顶层存在则必须与 files[0].size 及真实文件一致。
  if (doc.size != null && Number(doc.size) !== Number(first && first.size)) {
    errors.push('顶层 size 与 files[0].size 不一致');
  }

  for (let i = 0; i < doc.files.length; i++) {
    const file = doc.files[i];
    if (!file || !safeName(file.url)) {
      errors.push(`files[${i}].url 非法`);
      continue;
    }
    if (!dir) {
      errors.push('未提供安装包目录');
      continue;
    }
    const full = path.join(dir, file.url);
    if (!fs.existsSync(full)) {
      errors.push('安装包不存在: ' + file.url);
      continue;
    }
    const buf = fs.readFileSync(full);
    if (Number(file.size) !== buf.length) errors.push(`size 不一致: ${file.size} != ${buf.length}`);
    if (i === 0 && doc.size != null && Number(doc.size) !== buf.length) {
      errors.push(`顶层 size 不一致: ${doc.size} != ${buf.length}`);
    }
    const sha = crypto.createHash('sha512').update(buf).digest('base64');
    if (sha !== file.sha512) errors.push('sha512 不一致: ' + file.url);
  }
  return { ok: errors.length === 0, errors, manifest: doc };
}

module.exports = {
  DEFAULT_UPDATE_SOURCE,
  LOCAL_HTTP_HOSTS,
  validateUpdateSource,
  normalizeUpdateSource,
  validateLatestYml
};
