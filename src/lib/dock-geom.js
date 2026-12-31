'use strict';

const PILL_W = 248;
const PILL_H = 64;
const BASE_W = 420;
const BASE_H = 640;
const PILL_INSET_TOP = 8;
const PILL_INSET_X = Math.round((BASE_W - PILL_W) / 2); // 86：与 renderer CSS 使用同一 DIP 坐标系
const PILL_INSET_BOTTOM = BASE_H - PILL_INSET_TOP - PILL_H; // 568
const PILL_RADIUS = 32;
const SHELL_RADIUS = 26;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/** setShape 使用的安全外框：四周保留透明边距，避免圆角投影被窗口硬裁切。 */
function pillShapeRect({ baseW = BASE_W, pillW = PILL_W, pillH = PILL_H, margin = 8 } = {}) {
  const safeMargin = Math.max(0, Math.round(margin));
  return {
    x: Math.round((baseW - pillW) / 2) - safeMargin,
    y: 0,
    width: pillW + safeMargin * 2,
    height: pillH + safeMargin * 2
  };
}

/**
 * 对应 renderer/polish.css 的 clip-path: inset(8px 86px 568px 86px round 32px)。
 * CSS 像素与 Electron setShape 的 DIP 在 100/125/150% 缩放下保持一致，禁止在 JS 里乘缩放系数。
 */
function pillVisualClip() {
  return {
    top: PILL_INSET_TOP,
    right: PILL_INSET_X,
    bottom: PILL_INSET_BOTTOM,
    left: PILL_INSET_X,
    radius: PILL_RADIUS
  };
}

function displayContainingPill(displays, pillX, fallback) {
  const list = Array.isArray(displays) ? displays : [];
  const cx = pillX + PILL_W / 2;
  let best = null;
  let bestDist = Infinity;
  for (const d of list) {
    if (!d || !d.workArea) continue;
    const wa = d.workArea;
    if (cx >= wa.x && cx <= wa.x + wa.width) return d;
    const dist = cx < wa.x ? wa.x - cx : cx - (wa.x + wa.width);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best || fallback || list[0] || null;
}

/** 计算窗口应吸附到的屏幕和胶囊相对大窗的落点，单位均为 Electron DIP。 */
function dockTarget({ bounds, displays, primary, baseW = BASE_W, pillW = PILL_W }) {
  const list = Array.isArray(displays) ? displays : [];
  const rawPillX = Math.round(bounds.x + baseW / 2 - pillW / 2);
  const display = displayContainingPill(list, rawPillX, primary) || primary;
  if (!display || !display.workArea) {
    return { displayId: null, pillX: rawPillX, x: Math.round(bounds.x), y: Math.round(bounds.y), relX: 0 };
  }
  const wa = display.workArea;
  const minPillX = wa.x;
  const maxPillX = wa.x + Math.max(0, wa.width - pillW);
  const pillX = clamp(rawPillX, minPillX, maxPillX);
  const span = wa.width - pillW;
  return {
    displayId: display.id,
    pillX,
    x: pillX - Math.round((baseW - pillW) / 2),
    y: wa.y,
    relX: span > 0 ? clamp((pillX - wa.x) / span, 0, 1) : 0
  };
}

/** 重启恢复：优先显示器 id + 相对位置，其次绝对坐标，屏幕被拔掉时落到最近屏幕。 */
function computeDockRestore({
  dockX,
  dockDisplayId,
  dockRelX,
  displays,
  primary,
  baseW = BASE_W,
  pillW = PILL_W
}) {
  const list = Array.isArray(displays) ? displays : [];
  const prim = primary || list[0] || null;
  const idMatch = dockDisplayId != null
    ? list.find(d => d && String(d.id) === String(dockDisplayId))
    : null;
  let target = idMatch;
  let pillX;

  if (target && typeof dockRelX === 'number' && Number.isFinite(dockRelX)) {
    const wa = target.workArea;
    pillX = wa.x + Math.round(clamp(dockRelX, 0, 1) * Math.max(0, wa.width - pillW));
  } else {
    const savedX = typeof dockX === 'number' && Number.isFinite(dockX)
      ? dockX
      : (prim ? prim.workArea.x + prim.workArea.width - pillW - 28 : 0);
    if (!target) target = displayContainingPill(list, savedX, prim);
    if (!target) target = prim;
    if (!target || !target.workArea) {
      return { displayId: null, pillX: savedX, x: Math.round(savedX), y: 0, relX: 0 };
    }
    const wa = target.workArea;
    pillX = clamp(Math.round(savedX), wa.x, wa.x + Math.max(0, wa.width - pillW));
  }

  const wa = target.workArea;
  pillX = clamp(Math.round(pillX), wa.x, wa.x + Math.max(0, wa.width - pillW));
  const span = wa.width - pillW;
  return {
    displayId: target.id,
    pillX,
    x: pillX - Math.round((baseW - pillW) / 2),
    y: wa.y,
    relX: span > 0 ? clamp((pillX - wa.x) / span, 0, 1) : 0
  };
}

module.exports = {
  PILL_W,
  PILL_H,
  BASE_W,
  BASE_H,
  PILL_RADIUS,
  SHELL_RADIUS,
  clamp,
  pillShapeRect,
  pillVisualClip,
  displayContainingPill,
  dockTarget,
  computeDockRestore
};
