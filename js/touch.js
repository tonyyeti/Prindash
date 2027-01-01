// 触屏操作（手机 / 平板）：左下虚拟摇杆 + 右下按钮；只在触屏设备（或 ?touch=1）启用。
// 状态放在 G.touch，由 js/input.js 读取；标题 / 选择菜单用摇杆方向脉冲 + A 确认 / B 返回，
// 游戏内 A 攻击（可按住连击）、B 跳跃、冲 冲刺、E / Q 技能、菜单 打开暂停。
(function () {
  const G = window.G;
  const T = (G.touch = {
    lx: 0, ly: 0,
    held: {}, press: {}, release: {},
    menuX: 0, menuY: 0, menuDirX: 0, menuDirY: 0, menuHold: 0,
    update: null
  });
  if (!G.touchMode) return;

  const root = document.getElementById('touch');
  const zone = document.getElementById('t-zone');
  const base = document.getElementById('t-base');
  const knob = document.getElementById('t-knob');
  if (!root || !zone || !base || !knob) return;

  const BTN = { 't-a': 'A', 't-b': 'B', 't-dash': 'DASH', 't-e': 'E', 't-q': 'Q', 't-menu': 'MENU' };
  const btnEls = {}, btnSub = {};
  for (const id in BTN) {
    const el = document.getElementById(id);
    if (!el) continue;
    const name = BTN[id];
    btnEls[name] = el;
    btnSub[name] = el.querySelector('i');
  }

  const btnPtr = {};        // 按钮名 -> 当前按住的 pointerId
  let stickId = null;       // 摇杆当前按住的 pointerId
  let defX = 0, defY = 0;   // 摇杆默认中心
  let cx = 0, cy = 0;       // 当前底座中心
  let R = 54, MAX = 31, needLayout = true;

  function unlock() {
    if (G.audio && G.audio.unlock) { try { G.audio.unlock(); } catch (e) { /* 忽略 */ } }
  }
  function isShown() {
    return !!(root.getClientRects && root.getClientRects().length);
  }
  function safeInsets() {
    const cs = window.getComputedStyle ? getComputedStyle(document.documentElement) : null;
    const num = (name) => {
      const v = cs ? parseFloat(cs.getPropertyValue(name)) : 0;
      return isFinite(v) ? v : 0;
    };
    return { l: num('--sal'), r: num('--sar'), t: num('--sat'), b: num('--sab') };
  }
  function setKnob(dx, dy) {
    knob.style.transform = 'translate(-50%, -50%) translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)';
  }
  function layout() {
    if (!isShown()) { needLayout = true; return; }
    needLayout = false;
    R = (base.offsetWidth || 108) / 2;
    MAX = Math.max(12, R * 0.58);
    const ins = safeInsets();
    const vx = G.viewX || 0, vy = G.viewY || 0;
    const vw = G.viewW || window.innerWidth, vh = G.viewH || window.innerHeight;
    defX = vx + ins.l + 20 + R;
    defY = vy + vh - ins.b - 20 - R;
    if (stickId === null) {
      base.style.left = defX + 'px';
      base.style.top = defY + 'px';
    }
  }
  function releaseStick() {
    stickId = null;
    T.lx = 0; T.ly = 0;
    setKnob(0, 0);
    base.classList.remove('on');
    base.style.left = defX + 'px';
    base.style.top = defY + 'px';
  }
  function resetInputs() {
    for (const name in btnEls) {
      if (btnPtr[name] !== undefined) {
        try { btnEls[name].releasePointerCapture(btnPtr[name]); } catch (e) { /* 忽略 */ }
        delete btnPtr[name];
      }
      T.held[name] = false;
      btnEls[name].classList.remove('on');
    }
    if (stickId !== null) {
      try { zone.releasePointerCapture(stickId); } catch (e) { /* 忽略 */ }
    }
    releaseStick();
  }
  function moveStick(x, y) {
    let dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d > MAX) { dx = dx / d * MAX; dy = dy / d * MAX; }
    setKnob(dx, dy);
    const m = Math.hypot(dx, dy);
    if (m < MAX * 0.18) { T.lx = 0; T.ly = 0; }
    else { T.lx = dx / MAX; T.ly = dy / MAX; }
  }

  // ---- 按钮 ----
  for (const name in btnEls) {
    const el = btnEls[name];
    el.addEventListener('pointerdown', (e) => {
      if (btnPtr[name] !== undefined) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.cancelable) e.preventDefault();
      unlock();
      btnPtr[name] = e.pointerId;
      T.held[name] = true;
      T.press[name] = true;
      el.classList.add('on');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    const end = (e) => {
      if (btnPtr[name] !== e.pointerId) return;
      delete btnPtr[name];
      T.held[name] = false;
      T.release[name] = true;
      el.classList.remove('on');
      try { el.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---- 虚拟摇杆（左下区域，手指按下的位置即底座中心；按在默认位置附近则用默认中心） ----
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.cancelable) e.preventDefault();
    unlock();
    if (needLayout || !R) layout();
    stickId = e.pointerId;
    const vx = G.viewX || 0, vy = G.viewY || 0;
    const vw = G.viewW || window.innerWidth, vh = G.viewH || window.innerHeight;
    if (Math.hypot(e.clientX - defX, e.clientY - defY) <= R * 1.2) {
      cx = defX; cy = defY;
    } else {
      cx = Math.min(Math.max(e.clientX, vx + R + 6), vx + vw - R - 6);
      cy = Math.min(Math.max(e.clientY, vy + R + 6), vy + vh - R - 6);
    }
    base.style.left = cx + 'px';
    base.style.top = cy + 'px';
    base.classList.add('on');
    try { zone.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    moveStick(e.clientX, e.clientY);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    if (e.cancelable) e.preventDefault();
    moveStick(e.clientX, e.clientY);
  });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    releaseStick();
    try { zone.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  zone.addEventListener('lostpointercapture', endStick);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- 状态 / 按钮文字：标题与死亡画面 A = 确认 / 重来、B = 返回；游戏中显示全部按钮 ----
  let lastState = '';
  function syncMode() {
    const gm = G.game;
    const state = gm ? gm.state : 'title';
    if (state === lastState) return;
    lastState = state;
    const inplay = state === 'play';
    root.classList.toggle('inplay', inplay);
    if (btnSub.A) btnSub.A.textContent = inplay ? '攻击' : (state === 'dead' ? '重来' : '确认');
    if (btnSub.B) btnSub.B.textContent = inplay ? '跳跃' : '返回';
  }

  // ---- 每帧（由 input.endFrame 调用）：清除一次性 press / release，推进菜单方向脉冲 ----
  T.update = function () {
    T.press = {};
    T.release = {};
    T.menuX = 0; T.menuY = 0;
    if (!isShown()) {
      // 菜单 / 对话框 / 提示框显示时触摸层隐藏：把没松开的摇杆与按钮全部复位，避免角色卡着走
      if (stickId !== null || Object.keys(btnPtr).length) resetInputs();
      else { T.lx = 0; T.ly = 0; }
      needLayout = true;
      syncMode();
      return;
    }
    if (needLayout) layout();
    // 摇杆方向 → 菜单脉冲（与手柄左摇杆一致：推到方向立即一次，按住每 10 帧一次）
    let dx = 0, dy = 0;
    const m = Math.hypot(T.lx, T.ly);
    if (m >= 0.55) {
      if (Math.abs(T.lx) >= Math.abs(T.ly)) dx = T.lx > 0 ? 1 : -1;
      else dy = T.ly > 0 ? 1 : -1;
    } else if (m < 0.28) {
      dx = 0; dy = 0;
    } else {
      dx = T.menuDirX; dy = T.menuDirY;   // 介于按下与松开死区之间：保持原方向，不产生新脉冲
    }
    if (!dx && !dy) {
      T.menuDirX = 0; T.menuDirY = 0; T.menuHold = 0;
    } else if (dx !== T.menuDirX || dy !== T.menuDirY) {
      T.menuDirX = dx; T.menuDirY = dy; T.menuHold = 0;
      T.menuX = dx; T.menuY = dy;
    } else {
      T.menuHold++;
      if (T.menuHold >= 10) { T.menuHold = 0; T.menuX = dx; T.menuY = dy; }
    }
    syncMode();
  };

  window.addEventListener('gameviewresize', layout);
  window.addEventListener('blur', resetInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetInputs(); });

  // ---- 禁止页面双指缩放 / 双击放大（列表纵向滚动仍可用） ----
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

  // ---- 竖屏提示：知道了之后本次页面内不再提示 ----
  const rotateOk = document.getElementById('t-rotate-ok');
  if (rotateOk) {
    rotateOk.addEventListener('click', (e) => {
      e.preventDefault();
      document.documentElement.classList.add('portrait-ok');
    });
  }

  layout();
  syncMode();
})();
