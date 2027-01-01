// 触屏操作（手机 / 平板）：GBA 风格十字方向键 + 右侧 A/B 等按钮；暂停键在屏幕正上方居中。
// 只在触屏设备（或 ?touch=1）启用；状态放在 G.touch，由 js/input.js 读取。
// 标题 / 选择菜单用十字键方向脉冲 + A 确认 / B 返回，
// 游戏内十字键移动、A 攻击（可按住连击）、B 跳跃、冲 冲刺、E / Q 技能、START 打开暂停。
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
  const dpad = document.getElementById('t-dpad');
  if (!root || !dpad) return;

  const BTN = { 't-a': 'A', 't-b': 'B', 't-dash': 'DASH', 't-e': 'E', 't-q': 'Q', 't-menu': 'MENU' };
  const btnEls = {}, btnSub = {};
  for (const id in BTN) {
    const el = document.getElementById(id);
    if (!el) continue;
    const name = BTN[id];
    btnEls[name] = el;
    btnSub[name] = el.querySelector('i');
  }
  const armEls = {};
  ['up', 'down', 'left', 'right'].forEach((d) => { armEls[d] = dpad.querySelector('.darm.' + d); });

  const btnPtr = {};        // 按钮名 -> 当前按住的 pointerId
  let padId = null;         // 十字方向键当前按住的 pointerId

  function unlock() {
    if (G.audio && G.audio.unlock) { try { G.audio.unlock(); } catch (e) { /* 忽略 */ } }
  }
  function isShown() {
    return !!(root.getClientRects && root.getClientRects().length);
  }
  function setArms() {
    if (armEls.up) armEls.up.classList.toggle('on', T.ly < -0.1);
    if (armEls.down) armEls.down.classList.toggle('on', T.ly > 0.1);
    if (armEls.left) armEls.left.classList.toggle('on', T.lx < -0.1);
    if (armEls.right) armEls.right.classList.toggle('on', T.lx > 0.1);
  }
  function releasePad() {
    if (padId !== null) {
      try { dpad.releasePointerCapture(padId); } catch (e) { /* 忽略 */ }
    }
    padId = null;
    dpad.classList.remove('on');
    T.lx = 0; T.ly = 0;
    setArms();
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
    if (padId !== null) {
      try { dpad.releasePointerCapture(padId); } catch (e) { /* 忽略 */ }
    }
    padId = null;
    dpad.classList.remove('on');
    T.lx = 0; T.ly = 0;
    setArms();
  }
  // 十字方向键 → 数字方向（八方向）：按相对中心的方向角判断；斜向同时输出两个轴，34% 死区外才响应
  function updatePad(x, y) {
    const r = dpad.getBoundingClientRect();
    const half = Math.max(1, r.width / 2);
    const dx = x - (r.left + half), dy = y - (r.top + half);
    const d = Math.hypot(dx, dy);
    if (d < half * 0.16) { T.lx = 0; T.ly = 0; setArms(); return; }
    const ux = dx / d, uy = dy / d;
    // 与坐标轴夹角 ≤ 约 22.5° 算正方向，其余算斜向（同时触发相邻两臂）
    T.lx = Math.abs(ux) >= 0.38 ? (ux > 0 ? 1 : -1) : 0;
    T.ly = Math.abs(uy) >= 0.38 ? (uy > 0 ? 1 : -1) : 0;
    setArms();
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

  // ---- 十字方向键（左下，固定位置；按在十字内任意位置 / 按住滑动都能改变方向） ----
  dpad.addEventListener('pointerdown', (e) => {
    if (padId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.cancelable) e.preventDefault();
    unlock();
    padId = e.pointerId;
    dpad.classList.add('on');
    try { dpad.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    updatePad(e.clientX, e.clientY);
  });
  dpad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== padId) return;
    if (e.cancelable) e.preventDefault();
    updatePad(e.clientX, e.clientY);
  });
  const endPad = (e) => {
    if (e.pointerId !== padId) return;
    padId = null;
    dpad.classList.remove('on');
    T.lx = 0; T.ly = 0;
    setArms();
    try { dpad.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
  };
  dpad.addEventListener('pointerup', endPad);
  dpad.addEventListener('pointercancel', endPad);
  dpad.addEventListener('lostpointercapture', endPad);
  dpad.addEventListener('contextmenu', (e) => e.preventDefault());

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
      // 菜单 / 对话框 / 提示框显示时触摸层隐藏：把没松开的十字键与按钮全部复位，避免角色卡着走
      if (padId !== null || Object.keys(btnPtr).length) resetInputs();
      else { T.lx = 0; T.ly = 0; setArms(); }
      syncMode();
      return;
    }
    // 十字键方向 → 菜单脉冲：推到方向立即一次，按住约每 16 帧（约 0.27 秒）重复一次；
    // 比手柄摇杆的连发慢一点，避免快速点按时因为触摸事件延迟而误多移一格。
    let dx = 0, dy = 0;
    const m = Math.hypot(T.lx, T.ly);
    if (m >= 0.55) {
      // 十字键是数字方向：斜向（同时按了上下和左右）优先取上下，标题主菜单等纵向菜单更跟手；纯左右取左右
      if (Math.abs(T.ly) >= Math.abs(T.lx)) dy = T.ly > 0 ? 1 : -1;
      else dx = T.lx > 0 ? 1 : -1;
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
      if (T.menuHold >= 16) { T.menuHold = 0; T.menuX = dx; T.menuY = dy; }
    }
    syncMode();
  };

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

  syncMode();
})();
