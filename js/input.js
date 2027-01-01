// 键盘 / 鼠标 / 手柄输入。pressed 系列只在按下那一帧为 true，endFrame() 清空
// 任天堂 NS Pro 布局（A/B 已交换）：A（button 1）= 攻击 / 确认，B（button 0）= 跳跃 / 返回；
// 左摇杆 / 左十字键移动、右摇杆冲刺、LB / RB 保留为备用跳跃 / 攻击、LT=Q、RT=E、Start 暂停。
// 按住 LT/RT 时立即进入技能瞄准：目标方向锁定为按下瞬间的主角朝向（右摇杆已推则取右摇杆方向），
// 之后只随右摇杆改变；左摇杆 / 十字键 / 方向键的移动不会改变技能弹道。松开技能键释放（需要方向的 Q/E 技能）；潜行等无方向技能仍按下即触发。
// 菜单：标题菜单可用方向键 / 十字键 / 左摇杆 / 右摇杆选择；暂停菜单 / 商店打开时手柄右摇杆、左摇杆和十字键（以及键盘方向键 / WASD）都能移动光标，
// A / Enter / Space / J 确认使用，B / Esc / Start 退出。暂停菜单打开时游戏暂停，移动键不再控制主角移动。
(function () {
  const G = window.G;
  const keys = {};
  const pressed = {};
  const mouse = { x: 0, y: 0, left: false, right: false, active: false };

  const GP_MOVE_DEAD = 0.28, GP_RSTICK_DEAD = 0.45, GP_RSTICK_RELEASE = 0.22, GP_AIM_DEAD = 0.25;
  const GP_LMENU_DEAD = 0.5, GP_LMENU_RELEASE = 0.25;   // 菜单（标题 / 暂停 / 商店）用左摇杆选择：比移动死区大一些，避免误触
  const GP_A = 1, GP_B = 0;   // NS Pro：A 在右（1）= 攻击 / 确认，B 在下（0）= 跳跃 / 返回
  let padConsumed = false;    // 本帧手柄输入已被菜单消费：同帧关闭菜单后不再触发攻击 / 跳跃
  const gp = {
    connected: false, lx: 0, ly: 0, rx: 0, ry: 0, buttons: [], press: {}, release: {},
    rstickDown: false, rDashPressed: false, rDashAngle: 0,
    menuX: 0, menuY: 0, menuDirX: 0, menuDirY: 0, menuHoldFrames: 0,
    lmenuX: 0, lmenuY: 0, lmenuDirX: 0, lmenuDirY: 0, lmenuHoldFrames: 0
  };
  let usingGamepad = false;
  // RT/LT 技能瞄准的锁定角：按下瞬间取主角当前朝向（或已推动的右摇杆方向），
  // 按住期间只有右摇杆能更新它；移动键（左摇杆 / 十字键 / 键盘方向键）不参与。
  let aimLatch = 0, aimLatchOn = false;
  // 手柄主控时隐藏战斗画面上的鼠标十字光标：手柄有输入即置 true，只有移动 / 点击鼠标才恢复
  // （键盘按键不改变它，避免用键盘操作时十字光标凭空出现）。
  let mouseCursorHidden = false;
  function gamepadUiOpen() {
    const gm = G.game;
    return !!(gm && (gm.ui || gm.state !== 'play'));
  }
  // ---- 触屏输入（js/touch.js）：仅触屏设备启用；游戏内仅在可操作时生效（菜单 / 提示框打开时不漏成攻击） ----
  function touch() { return (G.touchMode && G.touch) ? G.touch : null; }
  function touchPlay() {
    const t = touch();
    if (!t) return false;
    const gm = G.game;
    return !!(gm && gm.state === 'play' && !gm.ui && !gm.tip);
  }
  function touchHeld(name) { return !!(touchPlay() && G.touch.held[name]); }
  function touchPress(name) { return !!(touchPlay() && G.touch.press[name]); }
  function touchAnyPress(name) { const t = touch(); return !!(t && t.press[name]); }

  function pollGamepad(init) {
    gp.press = {};
    gp.release = {};
    gp.rDashPressed = false;
    gp.menuX = 0;
    gp.menuY = 0;
    gp.lmenuX = 0;
    gp.lmenuY = 0;
    padConsumed = false;
    let pad = null;
    try {
      if (typeof navigator.getGamepads === 'function') {
        const list = navigator.getGamepads();
        if (list) for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected) { pad = list[i]; break; }
      }
    } catch (e) { pad = null; }
    if (!pad) {
      gp.connected = false; gp.lx = 0; gp.ly = 0; gp.rx = 0; gp.ry = 0; gp.buttons = []; gp.rstickDown = false;
      gp.menuDirX = 0; gp.menuDirY = 0; gp.menuHoldFrames = 0;
      gp.lmenuDirX = 0; gp.lmenuDirY = 0; gp.lmenuHoldFrames = 0;
      aimLatchOn = false; aimLatch = 0;
      return;
    }
    gp.connected = true;
    const ax = pad.axes || [];
    const lx0 = +ax[0] || 0, ly0 = +ax[1] || 0;
    const lm = Math.hypot(lx0, ly0);
    gp.lx = lm >= GP_MOVE_DEAD ? lx0 : 0;
    gp.ly = lm >= GP_MOVE_DEAD ? ly0 : 0;
    const now = [];
    const btns = pad.buttons || [];
    for (let i = 0; i < 17; i++) {
      const b = btns[i];
      now[i] = !!(b && (b.pressed || +b.value > 0.5));
    }
    if (!init) for (let i = 0; i < 17; i++) {
      if (now[i] && !gp.buttons[i]) gp.press[i] = true;
      if (!now[i] && gp.buttons[i]) gp.release[i] = true;
    }
    gp.buttons = now;
    const rx = +ax[2] || 0, ry = +ax[3] || 0;
    gp.rx = rx; gp.ry = ry;
    const rm = Math.hypot(rx, ry);
    if (init) {
      gp.rstickDown = rm >= GP_RSTICK_DEAD;
    } else if (gp.rstickDown) {
      if (rm < GP_RSTICK_RELEASE) gp.rstickDown = false;
    } else if (rm >= GP_RSTICK_DEAD) {
      gp.rstickDown = true;
      gp.rDashPressed = true;
      gp.rDashAngle = Math.atan2(ry, rx);
    }
    // 技能瞄准（RT/LT）：按下瞬间锁定主角当前朝向（右摇杆若正推着则取右摇杆方向），
    // 之后只有右摇杆能改变角度；松开那一帧仍保留，供同帧释放的火焰弹 / 终结突刺 / 手里剑使用。
    const aimPressedTurn = !!(gp.press[6] || gp.press[7]);
    const aimReleasedTurn = !!(gp.release[6] || gp.release[7]);
    const gmNow = G.game;
    const aimF = (gmNow && gmNow.player && gmNow.player.f) || {};
    // 只有按住的扳机对应可瞄准技能（RT=火焰弹 / LT=终结突刺 / 螺旋手里剑）时才锁定方向；
    // 潜行、祈祷等没有弹道的技能保持普通移动朝向。
    const aimSkillHeld = !!((now[7] && aimF.flame) || (now[6] && (aimF.ulti || aimF.shuriken)));
    if (aimSkillHeld) {
      if (!aimLatchOn || aimPressedTurn) {
        aimLatch = rm >= GP_AIM_DEAD ? Math.atan2(ry, rx) : (gmNow && gmNow.player ? gmNow.player.facing : 0);
        aimLatchOn = true;
      } else if (rm >= GP_AIM_DEAD) {
        aimLatch = Math.atan2(ry, rx);
      }
    } else if (!(aimReleasedTurn && aimLatchOn)) {
      aimLatchOn = false;
    }
    // 右摇杆的菜单方向脉冲：推到方向时立刻给一次，按住约每 10 帧重复一次（8 方向取主轴）
    let mdx = 0, mdy = 0;
    if (gp.rstickDown) {
      if (Math.abs(rx) >= Math.abs(ry)) { if (Math.abs(rx) >= GP_RSTICK_DEAD) mdx = rx > 0 ? 1 : -1; }
      else if (Math.abs(ry) >= GP_RSTICK_DEAD) mdy = ry > 0 ? 1 : -1;
    }
    if (init) {
      gp.menuDirX = mdx; gp.menuDirY = mdy; gp.menuHoldFrames = 0;
    } else if (!mdx && !mdy) {
      gp.menuDirX = 0; gp.menuDirY = 0; gp.menuHoldFrames = 0;
    } else if (mdx !== gp.menuDirX || mdy !== gp.menuDirY) {
      gp.menuDirX = mdx; gp.menuDirY = mdy; gp.menuHoldFrames = 0;
      gp.menuX = mdx; gp.menuY = mdy;
    } else {
      gp.menuHoldFrames++;
      if (gp.menuHoldFrames >= 10) { gp.menuHoldFrames = 0; gp.menuX = mdx; gp.menuY = mdy; }
    }
    // 左摇杆的菜单方向脉冲（用于标题菜单和暂停菜单 / 商店光标）：推到方向立刻给一次，按住约每 10 帧重复一次（8 方向取主轴）
    // 暂停菜单打开时游戏暂停，这套脉冲同时用来移动菜单光标；游戏内左摇杆仍照常移动主角。
    let ldx = 0, ldy = 0;
    if (lm >= GP_LMENU_DEAD) {
      if (Math.abs(lx0) >= Math.abs(ly0)) ldx = lx0 > 0 ? 1 : -1;
      else ldy = ly0 > 0 ? 1 : -1;
    } else if (lm < GP_LMENU_RELEASE) {
      ldx = 0; ldy = 0;
    } else {
      ldx = gp.lmenuDirX; ldy = gp.lmenuDirY;   // 介于按下与松开死区之间：保持当前方向，不产生新脉冲
    }
    if (init) {
      gp.lmenuDirX = ldx; gp.lmenuDirY = ldy; gp.lmenuHoldFrames = 0;
    } else if (!ldx && !ldy) {
      gp.lmenuDirX = 0; gp.lmenuDirY = 0; gp.lmenuHoldFrames = 0;
    } else if (ldx !== gp.lmenuDirX || ldy !== gp.lmenuDirY) {
      gp.lmenuDirX = ldx; gp.lmenuDirY = ldy; gp.lmenuHoldFrames = 0;
      gp.lmenuX = ldx; gp.lmenuY = ldy;
    } else {
      gp.lmenuHoldFrames++;
      if (gp.lmenuHoldFrames >= 10) { gp.lmenuHoldFrames = 0; gp.lmenuX = ldx; gp.lmenuY = ldy; }
    }
    if (!init && (lm >= GP_MOVE_DEAD || gp.rDashPressed || now.some(Boolean))) {
      usingGamepad = true;
      mouseCursorHidden = true;
    }
  }

  const BLOCK = { Space: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Backspace: 1 };

  window.addEventListener('keydown', (e) => {
    if (BLOCK[e.code]) e.preventDefault();
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true;
    usingGamepad = false;
    if (G.audio) G.audio.unlock();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  window.addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', clearKeys);

  function clearKeys() {
    // 失焦或切到后台时收不到 keyup，不清掉会导致按键卡住、角色一直走
    for (const k in keys) keys[k] = false;
  }

  function mousePos(e) {
    // 触屏设备上忽略鼠标事件：避免触摸产生的合成鼠标事件改变瞄准方向或误触攻击
    if (G.touchMode) return;
    const r = G.canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / G.scale;
    mouse.y = (e.clientY - r.top) / G.scale;
    mouse.active = true;
    usingGamepad = false;
    mouseCursorHidden = false;
  }

  G.canvas.addEventListener('mousemove', mousePos);
  G.canvas.addEventListener('mousedown', (e) => {
    if (G.touchMode) { e.preventDefault(); return; }
    mousePos(e);
    if (e.button === 0) mouse.left = true;
    if (e.button === 2) mouse.right = true;
    if (G.audio) G.audio.unlock();
    e.preventDefault();
  });
  G.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  G.input = {
    axisX() {
      const k = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      const d = (gp.buttons[15] ? 1 : 0) - (gp.buttons[14] ? 1 : 0);   // 左十字键左右
      return k || d || gp.lx || (touchPlay() ? G.touch.lx : 0);
    },
    axisY() {
      const k = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      const d = (gp.buttons[13] ? 1 : 0) - (gp.buttons[12] ? 1 : 0);   // 左十字键上下
      return k || d || gp.ly || (touchPlay() ? G.touch.ly : 0);
    },
    jumpPressed() {
      return !!(pressed.Space || (!padConsumed && !gamepadUiOpen() && (gp.press[4] || gp.press[GP_B])) || touchPress('B'));
    },
    attackPressed() {
      // 触屏 A 按住时连续攻击（和按住鼠标左键一致）
      return !!(mouse.left || (!padConsumed && !gamepadUiOpen() && (gp.press[5] || gp.press[GP_A])) || touchHeld('A'));
    },
    prayHeld() {
      return !!(keys.KeyE || (!gamepadUiOpen() && gp.buttons[7]) || touchHeld('E'));
    },
    skillEPressed() {
      return !!(pressed.KeyE || (!padConsumed && !gamepadUiOpen() && gp.press[7]) || touchPress('E'));
    },
    skillEKeyboardPressed() {
      return !!(pressed.KeyE || touchPress('E'));
    },
    skillEGamepadReleased() {
      return !padConsumed && !gamepadUiOpen() && !!gp.release[7];
    },
    ultimatePressed() {
      return !!(pressed.KeyQ || (!padConsumed && !gamepadUiOpen() && gp.release[6]) || touchPress('Q'));
    },
    keyDash() {
      return !!(pressed.KeyK || pressed.ShiftLeft || pressed.ShiftRight);
    },
    mouseDash() {
      return mouse.right;
    },
    dashPressed() {
      const aiming = !!(gp.buttons[6] || gp.buttons[7]);
      return !!(this.keyDash() || this.mouseDash() || (!padConsumed && !gamepadUiOpen() && gp.rDashPressed && !aiming) || touchPress('DASH'));
    },
    dashAngle() {
      if (padConsumed || gamepadUiOpen() || gp.buttons[6] || gp.buttons[7]) return null;
      return gp.rDashPressed ? gp.rDashAngle : null;
    },
    gamepadAimAngle() {
      if (padConsumed || gamepadUiOpen() || !aimLatchOn) return null;
      return aimLatch;   // 技能瞄准锁定方向：按下 RT/LT 时的主角朝向，之后只随右摇杆改变
    },
    // 当前按住的技能扳机：1 = RT（E 技能，如火焰弹），2 = LT（Q 技能，如终结突刺 / 螺旋手里剑）
    gamepadAimHeld() {
      if (padConsumed || gamepadUiOpen()) return 0;
      return (gp.buttons[7] ? 1 : 0) | (gp.buttons[6] ? 2 : 0);
    },
    // 光标相对世界坐标 (px, py) 的方向角；光标从未进入过画布时返回 null
    aimAngle(px, py, cam) {
      if (padConsumed || gamepadUiOpen()) return null;
      // 按住 RT/LT 使用技能（或松开那一帧释放技能）时，技能方向只取锁定的瞄准角；
      // 即使同时按着方向键 / 左摇杆，或移动了鼠标，也不改变弹道。
      if (aimLatchOn) return aimLatch;
      if (usingGamepad) return null;
      if (!mouse.active) return null;
      return Math.atan2(mouse.y + cam.y - py, mouse.x + cam.x - px);
    },
    restart() {
      return !!(pressed.KeyR || pressed.Enter || gp.press[GP_A] || touchAnyPress('A'));
    },
    // 标题菜单（开始菜单）：上下左右选择，支持键盘、十字键、左摇杆、右摇杆 / 确认 / 数字键直选 / 鼠标点击
    menuUp() {
      const t = touch();
      return !!(pressed.ArrowUp || pressed.KeyW || gp.press[12] || gp.menuY < 0 || gp.lmenuY < 0 || (t && t.menuY < 0));
    },
    menuDown() {
      const t = touch();
      return !!(pressed.ArrowDown || pressed.KeyS || gp.press[13] || gp.menuY > 0 || gp.lmenuY > 0 || (t && t.menuY > 0));
    },
    menuLeft() {
      const t = touch();
      return !!(pressed.ArrowLeft || pressed.KeyA || gp.press[14] || gp.menuX < 0 || gp.lmenuX < 0 || (t && t.menuX < 0));
    },
    menuRight() {
      const t = touch();
      return !!(pressed.ArrowRight || pressed.KeyD || gp.press[15] || gp.menuX > 0 || gp.lmenuX > 0 || (t && t.menuX > 0));
    },
    menuConfirm() {
      return !!(pressed.Enter || pressed.Space || pressed.KeyJ || gp.press[GP_A] || touchAnyPress('A'));
    },
    menuBack() {
      if (pressed.Escape || pressed.Backspace) return true;
      if (!gp.press[GP_B] && !touchAnyPress('B')) return false;
      const gm = G.game;
      return !!(gm && (gm.ui || gm.state !== 'play'));   // 游戏中 B 是跳跃，不在无菜单时当返回键
    },
    startPressed() {
      return !!(gp.press[9] || touchAnyPress('MENU'));
    },
    connected() {
      return gp.connected;
    },
    mouseCursorHidden() {
      return mouseCursorHidden;
    },
    padConfirm() {
      return !!gp.press[GP_A];
    },
    padMenuX() {
      // 菜单光标左右：右摇杆（原有）+ 左摇杆脉冲 + 十字键 + 键盘方向键 / WASD（按住左摇杆会按脉冲连发）
      const dp = (gp.press[15] ? 1 : 0) - (gp.press[14] ? 1 : 0);
      const k = (pressed.ArrowRight || pressed.KeyD ? 1 : 0) - (pressed.ArrowLeft || pressed.KeyA ? 1 : 0);
      return gp.menuX || gp.lmenuX || dp || k;
    },
    padMenuY() {
      // 菜单光标上下：右摇杆（原有）+ 左摇杆脉冲 + 十字键 + 键盘方向键 / WASD
      const dp = (gp.press[13] ? 1 : 0) - (gp.press[12] ? 1 : 0);
      const k = (pressed.ArrowDown || pressed.KeyS ? 1 : 0) - (pressed.ArrowUp || pressed.KeyW ? 1 : 0);
      return gp.menuY || gp.lmenuY || dp || k;
    },
    consumeGamepad() {
      padConsumed = true;
    },
    digitPressed() {
      for (let d = 1; d <= 3; d++) {
        if (pressed['Digit' + d] || pressed['Numpad' + d]) return d;
      }
      return 0;
    },
    digitPressed9() {
      for (let d = 1; d <= 9; d++) {
        if (pressed['Digit' + d] || pressed['Numpad' + d]) return d;
      }
      return 0;
    },
    // 1-10 直选（0 = 10）；地图菜单每页最多 10 张
    digitPressed10() {
      for (let d = 1; d <= 9; d++) {
        if (pressed['Digit' + d] || pressed['Numpad' + d]) return d;
      }
      if (pressed.Digit0 || pressed.Numpad0) return 10;
      return 0;
    },
    click() {
      return mouse.left ? { x: mouse.x, y: mouse.y } : null;
    },
    // 鼠标当前在画布内的逻辑坐标（还没移到画布上时返回 null）；开始菜单用它做「悬停到某条目就高亮该条目」
    pos() {
      return mouse.active && !usingGamepad ? { x: mouse.x, y: mouse.y } : null;
    },
    // 让下一帧算作一次左键按下（提示框上「按鼠标左键结束」时，那一下左键同时打出普通攻击）
    simulateAttack() {
      mouse.left = true;
    },
    any() {
      return Object.keys(pressed).length > 0 || mouse.left || mouse.right || Object.keys(gp.press).length > 0 || gp.buttons.some(Boolean) || touchAnyPress('A') || touchAnyPress('B');
    },
    endFrame() {
      for (const k in pressed) delete pressed[k];
      mouse.left = false;
      mouse.right = false;
      pollGamepad();
      if (G.touch && G.touch.update) G.touch.update();
    }
  };
  pollGamepad(true);
})();
