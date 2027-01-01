// 渲染基础：画布缩放、调色板、字符网格烘焙精灵、3x5 像素字体、像素直线
(function () {
  const G = (window.G = {});
  G.W = 320;
  G.H = 180;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  G.canvas = canvas;
  G.ctx = ctx;
  G.scale = 1;

  // 触屏设备检测：手机 / 平板（粗指针或没有悬停的触摸设备）。可用 ?touch=1 / ?touch=0 强制开关，方便测试。
  // 触屏设备上加 html.touchmode：画布按屏幕铺满（不再用整数倍缩放），并启用 js/touch.js 的虚拟摇杆 / 按钮。
  function detectTouchMode() {
    try {
      const m = /[?&]touch=([01])(?:&|$)/.exec(location.search || '');
      if (m) return m[1] === '1';
    } catch (e) { /* 忽略 */ }
    const mq = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
    const points = (navigator.maxTouchPoints || 0) > 0 || ('ontouchstart' in window);
    if (!points) return false;
    // 主指针是触摸 / 没有悬停的设备
    if (mq('(pointer: coarse)') || (mq('(hover: none)') && !mq('(any-pointer: fine)'))) return true;
    const ua = String(navigator.userAgent || '');
    // 接了触控板 / 鼠标的 iPad（UA 可能伪装成 Macintosh，但只有 iPad 同时有触摸点）或手机 / 平板
    if (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1) return true;
    return mq('(any-pointer: coarse)') && /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|OpenHarmony/i.test(ua);
  }
  G.touchMode = detectTouchMode();
  G.canvas.style.touchAction = 'none';
  if (G.touchMode) {
    document.documentElement.classList.add('touchmode');
    G.canvas.classList.add('touchcanvas');
  }

  function resize() {
    if (G.touchMode) {
      // 触屏：按可见区域（visualViewport，含地址栏伸缩）最大化铺满，不预留底部 52px；画布固定居中，左右 / 上下留黑边
      const vv = window.visualViewport;
      const vw = Math.max(1, (vv && vv.width) || window.innerWidth);
      const vh = Math.max(1, (vv && vv.height) || window.innerHeight);
      const ox = (vv && vv.offsetLeft) || 0, oy = (vv && vv.offsetTop) || 0;
      const s = Math.max(0.1, Math.min(vw / G.W, vh / G.H));
      const cw = Math.round(G.W * s * 100) / 100, ch = Math.round(G.H * s * 100) / 100;
      G.scale = s;
      G.viewX = ox; G.viewY = oy; G.viewW = vw; G.viewH = vh;
      canvas.style.position = 'fixed';
      canvas.style.left = Math.round(ox + (vw - cw) / 2) + 'px';
      canvas.style.top = Math.round(oy + (vh - ch) / 2) + 'px';
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
    } else {
      // 桌面：保持原来的整数倍缩放（预留底部 52px）
      const s = Math.max(1, Math.floor(Math.min(window.innerWidth / G.W, (window.innerHeight - 52) / G.H)));
      G.scale = s;
      G.viewX = 0; G.viewY = 0; G.viewW = window.innerWidth; G.viewH = window.innerHeight;
      canvas.style.position = '';
      canvas.style.left = '';
      canvas.style.top = '';
      canvas.style.width = G.W * s + 'px';
      canvas.style.height = G.H * s + 'px';
    }
    // 通知覆盖层（对话 / 暂停 / 商店 / 提示框 / 触摸控件）重新贴合画布
    try { window.dispatchEvent(new Event('gameviewresize')); } catch (e) { /* 忽略 */ }
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => { setTimeout(resize, 60); setTimeout(resize, 260); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resize);
    window.visualViewport.addEventListener('scroll', resize);
  }
  resize();

  const PAL = {
    k: '#181425', w: '#ffffff', l: '#ead4aa', s: '#c0cbdc', S: '#8b9bb4',
    b: '#3b5dc9', B: '#29366f', r: '#b13e53', R: '#73172d', y: '#ffcd75',
    o: '#ef7d57', g: '#38b764', G: '#257179', n: '#a7f070', p: '#5d275d',
    P: '#3b1f47', m: '#b55088', e: '#94b0c2', E: '#566c86', d: '#333c57',
    a: '#3a6a45', A: '#203a2b', q: '#587f5b', N: '#8e9c5a',   // 暗苔绿 / 深苔绿 / 亮苔绿 / 橄榄肚皮（癞蛤蟆大王的暗色怪物配色）
    t: '#c28569', T: '#8a5a3c'
  };
  G.PAL = PAL;

  // 把字符网格烘焙成离屏画布；'.' 为透明。white=true 时生成全白剪影（受击闪白用）
  function bake(rows, white) {
    const h = rows.length, w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const ch = rows[j][i];
        if (ch === '.') continue;
        x.fillStyle = white ? '#ffffff' : PAL[ch];
        x.fillRect(i, j, 1, 1);
      }
    }
    return c;
  }
  G.bake = bake;

  G.draw = function (img, x, y, flip) {
    x = Math.round(x);
    y = Math.round(y);
    if (flip) {
      ctx.save();
      ctx.translate(x + img.width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(img, x, y);
    }
  };

  G.px = function (x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };

  // 3x5 字体：每个字形 5 行，每行 3 bit（高位在左）
  const FONT = {
    0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717',
    6: '74757', 7: '71122', 8: '75757', 9: '75717',
    A: '25755', B: '65656', C: '34443', D: '65556', E: '77647', F: '77644',
    G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447',
    M: '57755', N: '65555', O: '25552', P: '65644', Q: '25573', R: '65655',
    S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
    Y: '55222', Z: '71247', ' ': '00000', '!': '22202', ':': '02020',
    '-': '00700', '.': '00002', '/': '11244', '+': '02720', '>': '42124'
  };

  function glyphs(str, x, y, sc, color) {
    ctx.fillStyle = color;
    let cx = x;
    for (const ch of String(str).toUpperCase()) {
      const g = FONT[ch];
      if (g) {
        for (let j = 0; j < 5; j++) {
          const bits = +g[j];
          for (let i = 0; i < 3; i++) {
            if (bits & (4 >> i)) ctx.fillRect(cx + i * sc, y + j * sc, sc, sc);
          }
        }
      }
      cx += 4 * sc;
    }
  }

  G.textWidth = (str, sc) => (String(str).length * 4 - 1) * (sc || 1);

  G.text = function (str, x, y, color, opts) {
    const sc = (opts && opts.scale) || 1;
    const shadow = opts && opts.shadow;
    x = Math.round(x);
    y = Math.round(y);
    if (shadow) glyphs(str, x + sc, y + sc, sc, shadow);
    glyphs(str, x, y, sc, color);
  };

  G.textCenter = function (str, y, color, opts) {
    const sc = (opts && opts.scale) || 1;
    G.text(str, (G.W - G.textWidth(str, sc)) / 2, y, color, opts);
  };
})();
