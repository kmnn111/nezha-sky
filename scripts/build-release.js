'use strict';
/**
 * NezhaSky 无签名 OTA 发布构建（仅本地产出 dist-gh，不上传 / 不创建 Release）：
 *   npm run build:release
 * 产物固定为 ASCII 文件名（GitHub releases/latest/download 直链不 404）：
 *   dist-gh/NezhaSky-Setup-<version>.exe
 *   dist-gh/NezhaSky-Setup-<version>.exe.blockmap
 *   dist-gh/latest.yml
 * 无签名模式：不读取 / 不写入 publisherName，运行时不强制 Authenticode 验签；
 * 完整性由 HTTPS 传输 + latest.yml 的 SHA-512 / size 一次性校验保证。
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { validateLatestYml, DEFAULT_UPDATE_SOURCE } = require('../src/lib/ota-guard.js');

const root = path.resolve(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const outDir = path.join(root, 'dist-gh');
const FORBIDDEN_PATTERNS = ['_ref_ota', 'docs', 'tests', 'dist', 'dist-gh'];

function die(message) {
  console.error('[release] ERROR:', message);
  process.exit(1);
}

function assertFilesWhitelist(files) {
  if (!Array.isArray(files) || !files.length) die('package.json build.files 为空');
  for (const raw of files) {
    const clean = String(raw || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/^!/, '').replace(/\/+$/, '');
    const head = clean.split('/')[0].toLowerCase();
    if (FORBIDDEN_PATTERNS.includes(head)) {
      die(`build.files 不得包含参考/文档/测试/构建产物目录: ${raw}`);
    }
  }
}

function cleanPublishList(list) {
  return (Array.isArray(list) ? list : []).map(item => {
    if (!item || typeof item !== 'object') return item;
    const { publisherName: _ignored, ...rest } = item; // 无签名模式：明确剥离任何 publisherName
    return rest;
  });
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${bytes} B`;
}

function main() {
  const build = pkg.build || {};
  assertFilesWhitelist(build.files);
  const publish = cleanPublishList(build.publish);
  if (!publish.length || publish[0].provider !== 'generic' || publish[0].url !== DEFAULT_UPDATE_SOURCE) {
    die(`build.publish 必须指向默认更新源 ${DEFAULT_UPDATE_SOURCE}`);
  }
  if (build.appId !== 'com.kmnn111.nezhasky') die('build.appId 必须为 com.kmnn111.nezhasky');
  if (build.productName !== 'NezhaSky') die('build.productName 必须为 NezhaSky');

  if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
  const artifactName = `NezhaSky-Setup-${pkg.version}.\${ext}`;
  const config = {
    appId: build.appId,
    productName: build.productName,
    copyright: build.copyright,
    asar: build.asar !== false,
    compression: build.compression || 'normal',
    directories: {
      ...build.directories,
      output: outDir,
      buildResources: path.resolve(root, (build.directories && build.directories.buildResources) || 'assets')
    },
    files: build.files,
    asarUnpack: build.asarUnpack || [],
    publish,
    win: { ...build.win },
    nsis: {
      ...(build.nsis || {}),
      artifactName
    }
  };
  delete config.publisherName;
  if (config.win) {
    const { publisherName: _ignored, ...winRest } = config.win;
    config.win = winRest;
  }

  console.log(`[release] NezhaSky v${pkg.version} target=nsis x64 out=${outDir} (unsigned)`);
  const tmpConfig = path.join(os.tmpdir(), `nezha-sky-release-${process.pid}.json`);
  fs.writeFileSync(tmpConfig, JSON.stringify(config, null, 2), 'utf8');

  const cli = require.resolve('electron-builder/cli.js');
  // 显式清除签名相关环境变量，保证任何情况下都不会意外签名或写入 publisherName。
  const env = { ...process.env };
  for (const key of [
    'CSC_LINK', 'CSC_KEY_PASSWORD', 'WIN_CSC_LINK', 'WIN_CSC_KEY_PASSWORD', 'CSC_NAME',
    'CSC_IDENTITY_AUTO_DISCOVERY', 'SKY_PUBLISHER_NAME', 'SKY_CERT_SUBJECT', 'SKY_CERT_SHA1',
    'SKY_AZURE_ENDPOINT', 'SKY_AZURE_ACCOUNT', 'SKY_AZURE_PROFILE',
    'ELECTRON_BUILDER_CSC_LINK', 'ELECTRON_BUILDER_CSC_KEY_PASSWORD', 'SIGNTOOL_CERT_SUBJECT'
  ]) {
    delete env[key];
  }
  env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';

  let result;
  try {
    result = spawnSync(
      process.execPath,
      [cli, '--win', 'nsis', '--x64', '--publish', 'never', '--config', tmpConfig],
      { cwd: root, stdio: 'inherit', env }
    );
  } finally {
    try { fs.unlinkSync(tmpConfig); } catch (_) {}
  }
  if (result.error) die('electron-builder 启动失败: ' + result.error.message);
  if (result.status !== 0) die('electron-builder 失败，退出码 ' + result.status);

  const exeName = `NezhaSky-Setup-${pkg.version}.exe`;
  const exePath = path.join(outDir, exeName);
  const blockmapPath = `${exePath}.blockmap`;
  const ymlPath = path.join(outDir, 'latest.yml');
  if (!fs.existsSync(exePath)) die('安装包不存在: ' + exePath);
  if (!fs.existsSync(blockmapPath)) die('blockmap 不存在: ' + blockmapPath);
  if (!fs.existsSync(ymlPath)) die('latest.yml 不存在: ' + ymlPath);

  const yml = fs.readFileSync(ymlPath, 'utf8');
  if (/publisherName\s*:/.test(yml)) die('latest.yml 不应包含 publisherName');
  const check = validateLatestYml(yml, {
    expectedVersion: pkg.version,
    dir: outDir,
    fs,
    path,
    crypto
  });
  if (!check.ok) die('latest.yml 与安装包不一致:\n - ' + check.errors.join('\n - '));
  const manifest = check.manifest;
  if (manifest.path !== exeName || !manifest.files[0] || manifest.files[0].url !== exeName) {
    die(`latest.yml 的 path / files[0].url 必须为 ${exeName}`);
  }

  const appUpdatePath = path.join(outDir, 'win-unpacked', 'resources', 'app-update.yml');
  if (fs.existsSync(appUpdatePath)) {
    const appUpdate = fs.readFileSync(appUpdatePath, 'utf8');
    if (/publisherName\s*:/.test(appUpdate)) {
      die('app-update.yml 不应包含 publisherName（无签名模式）');
    }
    if (!appUpdate.includes(DEFAULT_UPDATE_SOURCE)) {
      die('app-update.yml 未指向默认 GitHub 更新源');
    }
  }

  const exeStat = fs.statSync(exePath);
  const blockStat = fs.statSync(blockmapPath);
  const manifestSize = manifest.files && manifest.files[0] ? manifest.files[0].size : manifest.size;
  console.log('[release] OK:', exeName);
  console.log(`[release]   exe       ${formatBytes(exeStat.size)} (${exeStat.size} bytes)`);
  console.log(`[release]   blockmap  ${formatBytes(blockStat.size)} (${blockStat.size} bytes)`);
  console.log(`[release]   latest.yml version=${manifest.version} path=${manifest.path} size=${manifestSize}`);
  console.log(`[release]   sha512    ${String(manifest.sha512).slice(0, 32)}…`);
  console.log('[release] latest.yml 校验通过（version / ASCII path / sha512 / size 与安装包完全一致）');
  console.log('[release] 无签名三件套已输出至 dist-gh/（本脚本不上传、不创建 Release）');
}

try {
  main();
} catch (err) {
  die(String((err && err.stack) || err));
}
