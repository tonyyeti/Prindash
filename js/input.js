// 键盘 + 鼠标输入。pressed 系列只在按下那一帧为 true，endFrame() 清空
(function () {
  const G = window.G;
  const keys = {};
  const pressed = {};
  const mouse = { x: 0, y: 0, left: false, right: false, active: false };

  const BLOCK = { Space: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Backspace: 1 };

  window.addEventListener('keydown', (e) => {
    if (BLOCK[e.code]) e.preventDefault();
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true;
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
    const r = G.canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / G.scale;
    mouse.y = (e.clientY - r.top) / G.scale;
    mouse.active = true;
  }

  G.canvas.addEventListener('mousemove', mousePos);
  G.canvas.addEventListener('mousedown', (e) => {
    mousePos(e);
    if (e.button === 0) mouse.left = true;
    if (e.button === 2) mouse.right = true;
    if (G.audio) G.audio.unlock();
    e.preventDefault();
  });
  G.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  G.input = {
    axisX() {
      return (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    },
    axisY() {
      return (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    },
    jumpPressed() {
      return !!pressed.Space;
    },
    attackPressed() {
      return mouse.left;
    },
    prayHeld() {
      return !!keys.KeyE;
    },
    skillEPressed() {
      return !!pressed.KeyE;
    },
    ultimatePressed() {
      return !!pressed.KeyQ;
    },
    keyDash() {
      return !!(pressed.KeyK || pressed.ShiftLeft || pressed.ShiftRight);
    },
    mouseDash() {
      return mouse.right;
    },
    // 光标相对世界坐标 (px, py) 的方向角；光标从未进入过画布时返回 null
    aimAngle(px, py, cam) {
      if (!mouse.active) return null;
      return Math.atan2(mouse.y + cam.y - py, mouse.x + cam.x - px);
    },
    restart() {
      return !!(pressed.KeyR || pressed.Enter);
    },
    // 标题菜单：上下选择 / 确认 / 数字键直选 / 鼠标点击
    menuUp() {
      return !!(pressed.ArrowUp || pressed.KeyW);
    },
    menuDown() {
      return !!(pressed.ArrowDown || pressed.KeyS);
    },
    menuLeft() {
      return !!(pressed.ArrowLeft || pressed.KeyA);
    },
    menuRight() {
      return !!(pressed.ArrowRight || pressed.KeyD);
    },
    menuConfirm() {
      return !!(pressed.Enter || pressed.Space || pressed.KeyJ);
    },
    menuBack() {
      return !!(pressed.Escape || pressed.Backspace);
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
      return mouse.active ? { x: mouse.x, y: mouse.y } : null;
    },
    // 让下一帧算作一次左键按下（提示框上「按鼠标左键结束」时，那一下左键同时打出普通攻击）
    simulateAttack() {
      mouse.left = true;
    },
    any() {
      return Object.keys(pressed).length > 0 || mouse.left || mouse.right;
    },
    endFrame() {
      for (const k in pressed) delete pressed[k];
      mouse.left = false;
      mouse.right = false;
    }
  };
})();
