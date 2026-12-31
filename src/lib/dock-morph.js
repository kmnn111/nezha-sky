'use strict';

/**
 * 胶囊 ↔ 大窗形变的主进程状态机。
 * CSS 负责 280/360ms 的视觉收缩与展开；主进程只在收缩动画彻底结束后
 * （320ms）收回系统窗口形状。任何再次展开都会同步取消未完成的定时器，
 * 并把形状保持为完整画布，避免点击穿透和透明残影。
 */
const MORPH_EXPAND_MS = 360;
const MORPH_COLLAPSE_MS = 280;
const COLLAPSE_SHAPE_DELAY = 320;

function createDockShapeController(options = {}) {
  const setFullShape = typeof options.setFullShape === 'function' ? options.setFullShape : () => {};
  const setPillShape = typeof options.setPillShape === 'function' ? options.setPillShape : () => {};
  const beforeCollapseShape = typeof options.beforeCollapseShape === 'function' ? options.beforeCollapseShape : () => {};
  const onPhaseChange = typeof options.onPhaseChange === 'function' ? options.onPhaseChange : () => {};
  const setTimeoutFn = typeof options.setTimeoutFn === 'function' ? options.setTimeoutFn : setTimeout;
  const clearTimeoutFn = typeof options.clearTimeoutFn === 'function' ? options.clearTimeoutFn : clearTimeout;

  let collapseTimer = null;
  let phase = 'expanded';

  function setPhase(next) {
    if (phase === next) return;
    phase = next;
    onPhaseChange(phase);
  }

  function cancelCollapse() {
    if (collapseTimer !== null) {
      clearTimeoutFn(collapseTimer);
      collapseTimer = null;
      return true;
    }
    return false;
  }

  /** 展开：先取消待执行的 setPillShape，立即放开完整画布。 */
  function expand() {
    cancelCollapse();
    setFullShape();
    setPhase('expanded');
    return true;
  }

  /** 收起：只调度一次 320ms 后的形状回收；重复调用不重置倒计时。 */
  function collapse() {
    if (collapseTimer !== null) return false;
    setPhase('collapsing');
    collapseTimer = setTimeoutFn(() => {
      collapseTimer = null;
      beforeCollapseShape();
      setPillShape();
      setPhase('collapsed');
    }, COLLAPSE_SHAPE_DELAY);
    return true;
  }

  function snapFull() {
    cancelCollapse();
    setFullShape();
    setPhase('expanded');
  }

  function snapPill() {
    cancelCollapse();
    setPillShape();
    setPhase('collapsed');
  }

  function dispose() {
    cancelCollapse();
  }

  return {
    expand,
    collapse,
    snapFull,
    snapPill,
    cancel: cancelCollapse,
    isCollapsePending: () => collapseTimer !== null,
    getPhase: () => phase,
    dispose
  };
}

module.exports = {
  MORPH_EXPAND_MS,
  MORPH_COLLAPSE_MS,
  COLLAPSE_SHAPE_DELAY,
  createDockShapeController
};
