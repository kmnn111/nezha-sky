'use strict';
/**
 * 生成 v1.0.1 视觉审核截图到系统 TEMP，不写入工作区或安装包。
 * 静态审核页复用 renderer/styles.css / polish.css 与真实 index.html 片段，
 * 由 Headless Chrome 截图，用于核对拟物表盘与设置抽屉布局。
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const pillCarousel = require('../src/lib/pill-carousel.js');
const brandIcons = require('../src/lib/brand-icons.js');
const flagIcons = require('../src/lib/flag-icons.js');

const root = path.resolve(__dirname, '..');
const outDir = path.join(os.tmpdir(), 'nz_ui_audit_v101');
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nz-audit-html-'));
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);
const chrome = chromeCandidates.find(candidate => fs.existsSync(candidate));
if (!chrome) {
  console.error('[audit] 未找到 Chrome / Edge');
  process.exit(1);
}

const indexHtml = fs.readFileSync(path.join(root, 'renderer', 'index.html'), 'utf8');
const pillMatch = indexHtml.match(/<aside id="pill"[\s\S]*?<\/aside>/);
const drawerMatch = indexHtml.match(/<aside id="drawer"[\s\S]*?<\/aside>/);
if (!pillMatch || !drawerMatch) {
  console.error('[audit] 无法从 renderer/index.html 提取胶囊或抽屉结构');
  process.exit(1);
}
const pillTemplate = pillMatch[0];
const drawerTemplate = drawerMatch[0];
const spriteMatch = indexHtml.match(/<svg class="svg-sprite"[\s\S]*?<\/svg>/);
const spriteMarkup = spriteMatch ? spriteMatch[0] : '';
const stylesHref = pathToFileURL(path.join(root, 'renderer', 'styles.css')).href;
const polishHref = pathToFileURL(path.join(root, 'renderer', 'polish.css')).href;
const circle = 2 * Math.PI * 17.4;

const states = [
  {
    name: '东京 ECS · CPU 78%',
    sub: 'CPU 78%',
    detail: '↓ 1.5M/s',
    online: true,
    brand: 'aliyun',
    countryCode: 'CN',
    gauge: pillCarousel.buildGaugeData({ online: true, cpu: 78.4 }, 'cpu')
  },
  {
    name: '香港 NAS · 内存 4.2G',
    sub: 'MEM 72%',
    detail: '↓ 820K/s',
    online: true,
    brand: 'fnos',
    countryCode: 'HK',
    gauge: pillCarousel.buildGaugeData({ online: true, mem: 72.5, memUsed: 4.2 * 1024 ** 3 }, 'memory')
  },
  {
    name: '新加坡节点 · 磁盘 93%',
    sub: 'DSK 93%',
    detail: '↓ 204K/s',
    online: true,
    brand: 'ugreen',
    countryCode: 'SG',
    gauge: pillCarousel.buildGaugeData({ online: true, disk: 93 }, 'disk')
  },
  {
    name: '杭州节点 · 负载 0.42',
    sub: 'LOAD 21%',
    detail: '↓ 96K/s',
    online: true,
    brand: 'azure',
    countryCode: 'DE',
    gauge: pillCarousel.buildGaugeData({ online: true, load1: 0.42, cores: 2, loadPct: 21 }, 'load')
  },
  {
    name: '法兰克福 · 网速 1.5M',
    sub: 'NET 68%',
    detail: '↑ 320K/s',
    online: true,
    brand: 'gcp',
    countryCode: 'JP',
    gauge: pillCarousel.buildGaugeData({ online: true, netInSpeed: 1024 ** 2 * 1.5, netOutSpeed: 0 }, 'network')
  },
  {
    name: '离线节点 · 断开连接',
    sub: '节点离线',
    detail: '',
    online: false,
    brand: 'oracle',
    countryCode: 'US',
    gauge: pillCarousel.buildGaugeData({ online: false }, 'memory')
  }
];

const brandStates = [
  {
    name: '阿里云 · 杭州',
    detail: '↓ 1.5M/s',
    online: true,
    brand: 'aliyun',
    countryCode: 'CN',
    progress: '1/3',
    gauge: pillCarousel.buildGaugeData({ online: true, cpu: 23, mem: 45 }, 'cpu')
  },
  {
    name: '飞牛 fnOS · 香港',
    detail: '↓ 820K/s',
    online: true,
    brand: 'fnos',
    countryCode: 'HK',
    progress: '2/3',
    highLoad: true,
    gauge: pillCarousel.buildGaugeData({ online: true, cpu: 88, mem: 62 }, 'cpu')
  },
  {
    name: '绿联 NAS · 狮城',
    detail: '',
    online: false,
    brand: 'ugreen',
    countryCode: 'SG',
    progress: '3/3',
    gauge: pillCarousel.buildGaugeData({ online: false, cpu: 0, mem: 0 }, 'cpu')
  }
];

function auditPill(state, index) {
  const gauge = state.gauge;
  const offset = gauge.offline ? 0 : circle * (1 - Math.max(0, Math.min(100, gauge.percent)) / 100);
  const gradientId = `pillArcGradAudit${index}`;
  const brandKey = state.brand || 'server';
  const countryCode = state.countryCode || '';
  const tone = !state.online || gauge.offline
    ? 'offline'
    : (gauge.level === 'danger'
      ? 'danger'
      : ((gauge.level === 'warn' || state.highLoad) ? 'warn' : 'ok'));
  let html = pillTemplate;
  html = html.replace(/<aside id="pill"/, `<aside id="pill"${state.online ? ' class="online"' : ''}`);
  html = html.replace(/class="pill-badge[^"]*"/, `class="pill-badge ${tone}"`);
  html = html.replace(
    '<svg><use href="#i-lotus"/></svg>',
    `${brandIcons.brandIconSvg(brandKey)}<i class="pill-status-dot" aria-hidden="true"></i>`
  );
  html = html.replace(
    /<span class="pill-flag" id="pillFlag"[^>]*>[\s\S]*?<\/span>/,
    `<span class="pill-flag" id="pillFlag">${countryCode ? flagIcons.flagSvg(countryCode) : ''}</span>`
  );
  html = html.replace(/<span class="pill-name" id="pillName">[\s\S]*?<\/span>/, `<span class="pill-name">${state.name}</span>`);
  html = html.replace(
    /<div class="pill-sub" id="pillSub">[\s\S]*?<\/div>/,
    `<div class="pill-sub${state.online ? '' : ' offline'}"><span class="pill-live"><i></i><span>${state.online ? 'LIVE' : '节点离线'}</span></span>${state.detail ? `<span class="pill-speed">${state.detail}</span>` : ''}</div>`
  );
  html = html.replace(
    /<div class="pill-gauge"[^>]*>/,
    `<div class="pill-gauge" data-metric="${gauge.metricKey}" data-level="${gauge.level}" role="img" aria-label="${gauge.label} ${gauge.displayValue}">`
  );
  html = html.replace(/id="pillArcGrad"/, `id="${gradientId}"`).replace(/url\(#pillArcGrad\)/g, `url(#${gradientId})`);
  html = html.replace(/<span class="pill-gauge-label"[^>]*>[^<]*<\/span>/, `<span class="pill-gauge-label">${gauge.label}</span>`);
  html = html.replace(/<b class="pill-gauge-value"[^>]*>[^<]*<\/b>/, `<b class="pill-gauge-value">${gauge.displayValue}</b>`);
  html = html.replace(
    /class="pill-gauge-arc"/,
    `class="pill-gauge-arc" style="stroke:url(#${gradientId});stroke-dashoffset:${offset.toFixed(2)}"`
  );
  const progress = state.progress || '';
  html = html.replace(
    /<span class="pill-progress"[^>]*>[\s\S]*?<\/span>/,
    `<span class="pill-progress"${progress ? '' : ' hidden'}>${progress}</span>`
  );
  return html;
}

function pillPage(theme) {
  const cards = states.map((state, i) => `
    <div class="audit-card">
      <div class="audit-caption"><b>${state.gauge.label} · ${state.gauge.displayValue}</b><span>${state.name}</span></div>
      <div class="audit-pill-slot">${auditPill(state, i)}</div>
    </div>`).join('');
  const isDark = theme === 'dark';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <link rel="stylesheet" href="${stylesHref}"><link rel="stylesheet" href="${polishHref}">
  <style>
    html, body { width: 660px; height: 580px; min-height: 580px; overflow: hidden; }
    body.audit-pill-page {
      margin: 0; padding: 24px 24px 20px; display: block;
      background: ${isDark ? 'radial-gradient(circle at 80% 0%, #33478d, transparent 42%), linear-gradient(155deg, #0e1836, #171d40 54%, #0c1228)' : 'radial-gradient(circle at 84% 2%, #fff, transparent 37%), linear-gradient(155deg, #b6dcfb, #e9f5ff 52%, #f8f4ff)'};
    }
    .audit-head { height: 52px; display: flex; align-items: flex-start; justify-content: space-between; }
    .audit-head b { display: block; color: ${isDark ? '#f1f5ff' : '#173354'}; font-size: 17px; font-weight: 600; letter-spacing: -.1px; }
    .audit-head span { display: block; margin-top: 3px; color: ${isDark ? 'rgba(215,227,255,.64)' : 'rgba(34,64,101,.58)'}; font-size: 10px; letter-spacing: .25px; }
    .audit-chip { padding: 5px 9px; border-radius: 999px; color: ${isDark ? '#c9dcff' : '#356fa6'}; background: ${isDark ? 'rgba(87,120,210,.2)' : 'rgba(255,255,255,.55)'}; border: 1px solid ${isDark ? 'rgba(215,229,255,.16)' : 'rgba(255,255,255,.8)'}; font-size: 9px; }
    .audit-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 18px; }
    .audit-card { border-radius: 20px; padding: 9px 10px 11px; background: ${isDark ? 'rgba(25,39,78,.42)' : 'rgba(255,255,255,.30)'}; border: 1px solid ${isDark ? 'rgba(210,226,255,.10)' : 'rgba(255,255,255,.56)'}; }
    .audit-caption { height: 30px; padding: 0 4px; display: flex; align-items: center; justify-content: space-between; gap: 8px; color: ${isDark ? 'rgba(217,230,255,.66)' : 'rgba(31,63,102,.62)'}; font-size: 9px; }
    .audit-caption b { color: ${isDark ? '#e6efff' : '#1d406a'}; font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .audit-pill-slot { position: relative; height: 80px; display: flex; align-items: center; }
    .audit-pill-slot #pill { position: relative !important; left: auto !important; top: auto !important; flex: none; opacity: 1 !important; transform: translateY(0) scale(1) !important; pointer-events: none; }
    .audit-footer { margin-top: 12px; color: ${isDark ? 'rgba(207,223,255,.5)' : 'rgba(35,68,109,.5)'}; font-size: 8.5px; text-align: right; letter-spacing: .2px; }
  </style></head>
  <body class="audit-pill-page docked" data-theme="${theme}">
    <div class="audit-head"><div><b>${isDark ? '夜色星空' : '日间天光'} · 拟物玻璃圆环仪表</b><span>46×46px · 12 枚刻度微点 · 8px 透明安全区 · 360ms 弧线过渡</span></div><span class="audit-chip">v1.0.1</span></div>
    <div class="audit-grid">${cards}</div>
    <div class="audit-footer">覆盖：CPU 偏高琥珀 · 内存正常蓝绿 · 磁盘高负载珊瑚 · 负载 · 网速对数弧 · 离线暗红虚线 OFF</div>
  </body></html>`;
}

function brandPillPage(theme) {
  const cards = brandStates.map((state, i) => `
    <div class="audit-card">
      <div class="audit-caption"><b>${state.brand === 'aliyun' ? '阿里云 #FF6A00' : (state.brand === 'fnos' ? '飞牛 fnOS · 双色蓝' : '绿联 NAS #00B578')}</b><span>${state.progress} · ${state.countryCode} · ${state.online ? (state.highLoad ? '偏高琥珀' : '正常翠绿') : '离线红'}</span></div>
      <div class="audit-pill-slot">${auditPill(state, i)}</div>
    </div>`).join('');
  const isDark = theme === 'dark';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <link rel="stylesheet" href="${stylesHref}"><link rel="stylesheet" href="${polishHref}">
  <style>
    html, body { width: 660px; height: 450px; min-height: 450px; overflow: hidden; }
    body.audit-brand-page {
      margin: 0; padding: 20px 24px 16px; display: block;
      background: ${isDark ? 'radial-gradient(circle at 82% 0%, #3a4b99, transparent 42%), linear-gradient(155deg, #0e1836, #171d40 54%, #0c1228)' : 'radial-gradient(circle at 84% 2%, #fff, transparent 37%), linear-gradient(155deg, #b6dcfb, #e9f5ff 52%, #f8f4ff)'};
    }
    .audit-head { height: 54px; display: flex; align-items: flex-start; justify-content: space-between; }
    .audit-head b { display: block; color: ${isDark ? '#f1f5ff' : '#173354'}; font-size: 17px; font-weight: 600; letter-spacing: -.1px; }
    .audit-head span { display: block; margin-top: 4px; color: ${isDark ? 'rgba(215,227,255,.66)' : 'rgba(34,64,101,.62)'}; font-size: 10px; letter-spacing: .2px; }
    .audit-chip { padding: 5px 9px; border-radius: 999px; color: ${isDark ? '#c9dcff' : '#356fa6'}; background: ${isDark ? 'rgba(87,120,210,.2)' : 'rgba(255,255,255,.58)'}; border: 1px solid ${isDark ? 'rgba(215,229,255,.16)' : 'rgba(255,255,255,.82)'}; font-size: 9px; }
    .audit-grid { display: grid; grid-template-columns: 1fr; gap: 11px; }
    .audit-card { border-radius: 20px; padding: 8px 11px 9px; background: ${isDark ? 'rgba(25,39,78,.44)' : 'rgba(255,255,255,.34)'}; border: 1px solid ${isDark ? 'rgba(210,226,255,.10)' : 'rgba(255,255,255,.62)'}; }
    .audit-caption { height: 24px; padding: 0 5px; display: flex; align-items: center; justify-content: space-between; gap: 8px; color: ${isDark ? 'rgba(217,230,255,.68)' : 'rgba(31,63,102,.66)'}; font-size: 9px; }
    .audit-caption b { color: ${isDark ? '#e6efff' : '#1d406a'}; font-size: 10px; font-weight: 600; }
    .audit-pill-slot { position: relative; height: 72px; display: flex; align-items: center; }
    .audit-pill-slot #pill { position: relative !important; left: auto !important; top: auto !important; flex: none; opacity: 1 !important; transform: translateY(0) scale(1) !important; pointer-events: none; }
    .audit-footer { margin-top: 10px; color: ${isDark ? 'rgba(207,223,255,.55)' : 'rgba(35,68,109,.56)'}; font-size: 8.5px; text-align: right; letter-spacing: .15px; }
  </style></head>
  <body class="audit-brand-page" data-theme="${theme}">
    <div class="audit-head"><div><b>${isDark ? '夜色星空' : '日间天光'} · 官方本色品牌徽章</b><span>清透玻璃底 · 真实多色内联 SVG · 右下角 1.5px 描边状态点 · 内联 SVG 国旗 · 拟物圆环表盘</span></div><span class="audit-chip">v1.0.1</span></div>
    <div class="audit-grid">${cards}</div>
    <div class="audit-footer">正常 #10B981 · 偏高 #F59E0B · 离线 / 高危 #EF4444 · 阿里云 / 飞牛 / 绿联三帧依次 1/3 → 2/3 → 3/3</div>
  </body></html>`;
}

function settingsPage() {
  let drawer = drawerTemplate.replace(/class="metric-choice active" data-metric-choice="cpu" role="radio" aria-checked="true"/, 'class="metric-choice" data-metric-choice="cpu" role="radio" aria-checked="false"')
    .replace(/class="metric-choice" data-metric-choice="memory" role="radio" aria-checked="false"/, 'class="metric-choice active" data-metric-choice="memory" role="radio" aria-checked="true"')
    .replace(/<span class="update-version" id="updateVersion">v1\.0\.0<\/span>/, '<span class="update-version" id="updateVersion">v1.0.1</span>');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <link rel="stylesheet" href="${stylesHref}"><link rel="stylesheet" href="${polishHref}">
  <style>
    html, body { width: 468px; height: 880px; min-height: 880px; overflow: hidden; }
    body.audit-settings-page { margin: 0; padding: 18px; background: radial-gradient(circle at 80% 0%, #d8ecff, transparent 38%), linear-gradient(155deg, #b6dcfb, #eef7ff 55%, #f7f4ff); }
    .audit-note { height: 30px; display: flex; align-items: center; justify-content: space-between; padding: 0 6px; color: #315b8d; font-size: 10px; }
    .audit-note b { font-size: 12px; font-weight: 600; }
    #drawer { position: relative; inset: auto; width: 432px; height: auto; min-height: 805px; transform: none !important; visibility: visible !important; overflow: visible; border-radius: 26px; }
    #drawer .drawer-scroll { overflow: visible; max-height: none; padding-bottom: 12px; }
    #drawer .login-panel { display: none; }
    #drawer .account-panel { display: none; }
    #drawer .drawer-footer-actions { padding-top: 8px; }
  </style></head>
  <body class="audit-settings-page drawer-open" data-theme="light">
    ${spriteMarkup}
    <div class="audit-note"><b>设置抽屉 · 胶囊主指标 & 软件更新</b><span>v1.0.1 · 点击即持久化并热切换</span></div>
    ${drawer}
  </body></html>`;
}

function docsMainPage(theme) {
  const isDark = theme === 'dark';
  const servers = [
    { name: '阿里云 · 杭州', brand: 'aliyun', flag: 'CN', platform: 'Ubuntu 22.04 LTS x86_64', cpu: 23.4, mem: 45.6, disk: 38.2, load: '0.42 · 4 核', up: '320 KB/s', down: '1.50 MB/s', traffic: '108 GB', uptime: '14 天 6 小时' },
    { name: '飞牛 fnOS · 香港', brand: 'fnos', flag: 'HK', platform: 'Debian 12 x86_64', cpu: 41.2, mem: 62.3, disk: 71.8, load: '0.86 · 4 核', up: '140 KB/s', down: '820 KB/s', traffic: '1.53 TB', uptime: '6 天 3 小时' },
    { name: '绿联 NAS · 新加坡', brand: 'ugreen', flag: 'SG', platform: 'Linux UGOS Pro aarch64', cpu: 61.8, mem: 72.4, disk: 54.6, load: '1.24 · 4 核', up: '960 B/s', down: '2.00 KB/s', traffic: '658 GB', uptime: '3 天 9 小时' }
  ];
  const card = server => {
    const makeSeg = (label, percent, text) => {
      const count = Math.max(0, Math.min(18, Math.round(percent / 100 * 18)));
      const cells = Array.from({ length: 18 }, (_, i) => `<i class="seg${i < count ? ' on' : ''}"></i>`).join('');
      return `<div class="seg-item"><div class="seg-meta"><span>${label}</span><b>${text}</b></div><div class="seg-bar">${cells}</div></div>`;
    };
    const meta = brandIcons.brandMeta(server.brand);
    return `<article class="node-card">
      <button class="node-main" type="button">
        <div class="node-head">
          <span class="node-mark" data-brand="${server.brand}" style="--brand:${meta.color}">${brandIcons.brandIconSvg(server.brand)}</span>
          <span class="node-title"><span class="node-name-row"><span class="node-flag">${flagIcons.flagSvg(server.flag)}</span><b>${server.name}</b></span><small>${server.platform}</small></span>
          <span class="node-status"><i></i><span>在线</span></span>
        </div>
        <div class="seg-grid">
          ${makeSeg('处理器', server.cpu, `${server.cpu.toFixed(1)}%`)}
          ${makeSeg('内存', server.mem, `${server.mem.toFixed(1)}%`)}
          ${makeSeg('磁盘', server.disk, `${server.disk.toFixed(1)}%`)}
          ${makeSeg('系统负载', 22, server.load)}
        </div>
        <div class="node-foot">
          <span><i class="net-up">↑</i> 上行 <b>${server.up}</b></span>
          <span><i class="net-down">↓</i> 下行 <b>${server.down}</b></span>
          <span class="traffic">总流量 <b>${server.traffic}</b></span>
          <span>在线 <b>${server.uptime}</b></span>
          <span class="chevron"><svg><use href="#i-chevron"/></svg></span>
        </div>
      </button>
    </article>`;
  };
  const firstPill = auditPill(brandStates[0], 900);
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <link rel="stylesheet" href="${stylesHref}"><link rel="stylesheet" href="${polishHref}">
  <style>
    html { width: 840px; height: 1800px; overflow: hidden; }
    body.docs-main-page { width: 420px; height: 900px; transform: scale(2); transform-origin: 0 0; background: ${isDark ? '#10182e' : '#dceeff'}; }
    body.docs-main-page #frame { position: absolute; inset: 0; border-radius: 0; }
    body.docs-main-page #app { padding-top: 8px; }
    .docs-pill-strip { position: relative; height: 72px; margin: 2px 16px 0; flex: 0 0 72px; display: flex; align-items: center; }
    .docs-pill-strip #pill { position: relative !important; left: auto !important; top: auto !important; opacity: 1 !important; transform: scale(.96) !important; transform-origin: left center !important; pointer-events: none; margin-left: 2px; }
    .docs-main-page .scroll-shell { position: relative; flex: none; height: auto; min-height: 0; overflow: visible; }
    .docs-main-page .scroller { position: relative; inset: auto; overflow: visible; height: auto; }
    .docs-main-page .node-card { flex: none; }
  </style></head>
  <body class="docs-main-page" data-theme="${theme}">
    ${spriteMarkup}
    <div id="frame">
      <div class="sky-layer" aria-hidden="true"><div class="sky-glow glow-a"></div><div class="sky-glow glow-b"></div><div class="sky-glow glow-c"></div><div class="stars"></div><div class="cloud cloud-a"></div><div class="cloud cloud-b"></div></div>
      <main id="app">
        <header class="topbar">
          <button class="site-chip no-drag" type="button"><span class="site-orb"><i></i></span><span class="site-name">阿里云监控中心</span><span class="site-caret"><svg><use href="#i-chevron"/></svg></span></button>
          <nav class="top-actions no-drag">
            <button class="glass-btn" type="button"><svg><use href="#i-refresh"/></svg></button>
            <button class="glass-btn" type="button"><svg><use href="${isDark ? '#i-sun' : '#i-moon'}"/></svg></button>
            <button class="glass-btn" type="button"><svg><use href="#i-settings"/></svg></button>
            <button class="glass-btn subtle" type="button"><svg><use href="#i-close"/></svg></button>
          </nav>
        </header>
        <section class="hero">
          <div class="hero-main">
            <div class="hero-summary">
              <div class="eyebrow"><span class="live-dot"></span><span>云上节点实时概览</span></div>
              <div class="hero-number"><span>3</span><span class="hero-denom">/3</span></div>
              <div class="hero-caption">全部在线 · 2 项服务正常</div>
            </div>
            <div class="hero-time"><div class="clock">13:17:22</div><div class="live-pill"><i></i><span>LIVE</span></div><div class="updated">13:17:19 更新</div></div>
          </div>
          <div class="metrics-strip">
            <div class="metric"><span class="metric-label"><i class="metric-arrow down">↓</i>入站网速</span><strong>2.30 MB/s</strong></div>
            <div class="metric"><span class="metric-label"><i class="metric-arrow up">↑</i>出站网速</span><strong>461 KB/s</strong></div>
            <div class="metric"><span class="metric-label">累计入站</span><strong>1.82 TB</strong></div>
            <div class="metric"><span class="metric-label">累计出站</span><strong>470 GB</strong></div>
          </div>
        </section>
        <div class="docs-pill-strip">${firstPill}</div>
        <section class="view-section">
          <div class="view-tools">
            <div class="tabs"><button class="tab active" type="button">节点监控 <em>3</em></button><button class="tab" type="button">服务监控 <em>2</em></button></div>
            <div class="search-box"><svg><use href="#i-search"/></svg><input type="search" placeholder="搜索节点或服务" tabindex="-1"></div>
          </div>
          <div class="group-row"><span class="group-chip active">全部 3</span><span class="group-chip">云上节点 3</span></div>
          <div class="scroll-shell"><div class="scroller"><div class="list"><div class="list-cards">${servers.map(card).join('')}</div></div></div></div>
        </section>
      </main>
    </div>
  </body></html>`;
}

function render(html, filename, width, height, profile, scale = 1) {
  const htmlPath = path.join(workDir, filename.replace(/\.png$/, '.html'));
  const pngPath = path.join(outDir, filename);
  fs.writeFileSync(htmlPath, html, 'utf8');
  const args = [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-gpu-compositing',
    '--disable-features=Vulkan,UseSkiaRenderer', '--hide-scrollbars', '--no-first-run',
    '--disable-extensions', '--disable-background-networking', `--force-device-scale-factor=${scale}`,
    '--allow-file-access-from-files', `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`, `--screenshot=${pngPath}`, pathToFileURL(htmlPath).href
  ];
  const result = spawnSync(chrome, args, { encoding: 'utf8', timeout: 60_000 });
  if (result.status !== 0 || !fs.existsSync(pngPath)) {
    console.error(result.stderr || result.stdout || `[audit] Chrome 截图失败: ${filename}`);
    process.exit(1);
  }
  return pngPath;
}

fs.mkdirSync(outDir, { recursive: true });
const profile = path.join(workDir, 'profile');
const day = render(pillPage('light'), 'day.png', 660, 580, profile);
const night = render(pillPage('dark'), 'night.png', 660, 580, profile);
const compose = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1320px;height:580px;overflow:hidden;background:#0d1830;display:flex}
  img{display:block;width:660px;height:580px}
</style></head><body><img src="${pathToFileURL(day).href}"><img src="${pathToFileURL(night).href}"></body></html>`;
render(compose, 'pill_v101.png', 1320, 580, path.join(workDir, 'profile-pill'));
render(settingsPage(), 'settings_v101.png', 468, 880, path.join(workDir, 'profile-settings'));
for (const intermediate of [day, night]) {
  try { fs.rmSync(intermediate, { force: true }); } catch (_) {}
}

const brandDay = render(brandPillPage('light'), 'brand-day.png', 660, 450, path.join(workDir, 'profile-brand-day'));
const brandNight = render(brandPillPage('dark'), 'brand-night.png', 660, 450, path.join(workDir, 'profile-brand-night'));
const brandCompose = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1320px;height:450px;overflow:hidden;background:#0b142c;display:flex}
  img{display:block;width:660px;height:450px}
</style></head><body><img src="${pathToFileURL(brandDay).href}"><img src="${pathToFileURL(brandNight).href}"></body></html>`;
const brandAuditPath = render(brandCompose, 'pill_brands_v101.png', 1320, 450, path.join(workDir, 'profile-brand-audit'));
for (const intermediate of [brandDay, brandNight]) {
  try { fs.rmSync(intermediate, { force: true }); } catch (_) {}
}

const docsDir = path.join(root, 'docs', 'images');
fs.mkdirSync(docsDir, { recursive: true });
fs.copyFileSync(brandAuditPath, path.join(docsDir, 'pill-preview.png'));
render(docsMainPage('light'), 'docs-main-light.png', 840, 1800, path.join(workDir, 'profile-docs-light'));
fs.copyFileSync(path.join(outDir, 'docs-main-light.png'), path.join(docsDir, 'main-light.png'));
render(docsMainPage('dark'), 'docs-main-dark.png', 840, 1800, path.join(workDir, 'profile-docs-dark'));
fs.copyFileSync(path.join(outDir, 'docs-main-dark.png'), path.join(docsDir, 'main-dark.png'));

try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}
console.log('[audit] pill_v101.png   ->', path.join(outDir, 'pill_v101.png'));
console.log('[audit] settings_v101.png ->', path.join(outDir, 'settings_v101.png'));
console.log('[audit] pill_brands_v101.png ->', brandAuditPath);
console.log('[audit] docs images synced ->', docsDir);
