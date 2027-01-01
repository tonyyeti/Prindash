// 序幕过场（重做）：前 3 幕改为在地图上实时演示，只保留原来的「海上风浪」一幕（并加上巨浪把船打翻的动画）
// 1) map0.1 雷雨之夜：北面城堡的部分窗户燃烧着火焰；护卫骑士带着公主从城门逃出，向南穿过地图消失；一队黑暗骑士追出来
// 2) map0.2 海岸码头：两人逃到码头被黑暗骑士围住 → 对话 → 公主上船、护卫骑士上前拖住敌人 → 船向南驶离、长枪飞来落在船上 → 对话
// 3) 海上风浪：巨浪把船打翻，公主落水
// 4) 渐暗 → 第一章 map0.3 的出生点：公主醒来（由 game.startNew 里的开场教学接手；之后经 map0.4 到 map1.1 / 破船）
// 按 Esc 可跳过整段序幕
(function () {
  const G = window.G, ctx = G.ctx;
  const uiEl = document.getElementById('ui');

  // ---------------- 小工具 ----------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function ease(t) { return 1 - (1 - t) * (1 - t); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function bands(y0, y1, colors) {
    const n = colors.length, h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = colors[i];
      ctx.fillRect(0, Math.round(y0 + i * h), G.W, Math.ceil(h) + 1);
    }
  }
  function fillCircle(cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
    }
  }

  // ---------------- 序幕局部粒子（世界坐标或屏幕坐标，统一由入参换算） ----------------
  const fx = [];
  function fxBurst(x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (o.speed || 60) * (0.4 + Math.random() * 0.9);
      const life = (o.life || 0.35) * (0.6 + Math.random() * 0.7);
      fx.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: life, max: life,
        color: Array.isArray(o.color) ? o.color[(Math.random() * o.color.length) | 0] : (o.color || '#fff'),
        size: o.size || 1
      });
    }
  }
  function fxUpdate(dt) {
    const drag = Math.pow(0.03, dt);
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life -= dt;
      if (p.life <= 0) { fx.splice(i, 1); continue; }
      p.vx *= drag; p.vy *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  function fxDraw(camX, camY) {
    for (const p of fx) {
      ctx.fillStyle = p.color;
      const sz = p.life / p.max < 0.35 && p.size > 1 ? p.size - 1 : p.size;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), sz, sz);
    }
  }

  // ---------------- 雷雨夜空滤镜：暗色、斜雨、闪电 ----------------
  function lightning(t, period, seed) {
    const fl = t % period;
    if (fl >= 0.16) return;
    const a = 1 - fl / 0.16;
    ctx.fillStyle = 'rgba(214,232,255,' + (0.30 * a).toFixed(3) + ')';
    ctx.fillRect(0, 0, G.W, G.H);
    const idx = Math.floor(t / period);
    let bx = 30 + rnd(idx + seed) * 220, by = 0;
    ctx.fillStyle = 'rgba(240,247,255,' + Math.min(1, a * 2.2).toFixed(3) + ')';
    for (let k = 0; k < 8; k++) {
      const nx = bx + (rnd(k * 3 + idx * 7 + seed) - 0.5) * 20;
      ctx.fillRect(Math.round(bx), by, 2, 8);
      ctx.fillRect(Math.round(nx + (k % 2 ? 5 : -5)), by + 4, 1, 5);
      bx = nx; by += 8;
    }
  }
  function weather(t) {
    ctx.fillStyle = 'rgba(12, 16, 44, 0.36)';
    ctx.fillRect(0, 0, G.W, G.H);
    // 斜雨
    ctx.fillStyle = 'rgba(176, 198, 236, 0.5)';
    for (let i = 0; i < 100; i++) {
      const sp = 170 + rnd(i) * 110;
      const x = rnd(i + 50) * 380 - t * 72 * (0.5 + rnd(i + 9) * 0.5);
      const xx = ((x % 360) + 360) % 360 - 20;
      const y = ((rnd(i + 30) * 220 + t * sp) % 220) - 10;
      ctx.fillRect(Math.round(xx), Math.round(y), 1, 4);
    }
    lightning(t, 2.6, 3);
  }

  // ---------------- 序幕对话框（复用 index.html 的 .dlg 样式 / 立绘） ----------------
  const porUrls = {};
  const EXPR_KEYS = ['calm', 'angry', 'happy', 'scared', 'pain', 'shout', 'sad'];
  function exprName(v) { return EXPR_KEYS.indexOf(v) >= 0 ? v : 'calm'; }
  function porUrl(character, expr) {
    const ex = exprName(expr);
    const cacheKey = character.heroId + '|' + ex;
    if (!porUrls[cacheKey]) {
      let sp = null;
      if (ex !== 'calm') sp = ((G.SPR.heroPortraitExpr || {})[character.heroId] || {})[ex] || null;
      if (!sp) sp = G.SPR[character.key];
      porUrls[cacheKey] = sp && sp.img ? sp.img.toDataURL() : '';
    }
    return porUrls[cacheKey];
  }
  const PRIN = { key: 'portraitPrincess', heroId: 'princess', name: '公主' };
  const GUARD = { key: 'portraitGuard', heroId: 'guard', name: '护卫骑士' };
  function hideUI() {
    uiEl.classList.remove('cine');
    uiEl.classList.remove('dlgmode');
    uiEl.classList.add('hidden');
    uiEl.innerHTML = '';
  }
  function showStory(lines) {
    if (G.placeUI) G.placeUI();
    uiEl.innerHTML = '<div class="story">' + lines.map((l) => '<p>' + l + '</p>').join('') + '</div>';
    uiEl.classList.remove('hidden');
    uiEl.classList.remove('dlgmode');
    uiEl.classList.add('cine');
  }
  function showDialog(left, right, pages, onDone) {
    intro.dlg = { left: left, right: right, pages: pages, i: 0, onDone: onDone || null };
    renderDialog();
  }
  function renderDialog() {
    const d = intro.dlg;
    if (!d) return;
    const pg = d.pages[d.i] || d.pages[0];
    const leftTalk = pg.who === 'left';
    const pgExpr = exprName(pg.expr);
    if (G.placeUI) G.placeUI();
    uiEl.innerHTML = '<div class="dlg"><div class="dlg-stage">' +
      '<img class="por left' + (leftTalk ? '' : ' off') + '" width="48" height="60" alt="" src="' + porUrl(d.left, leftTalk ? pgExpr : 'calm') + '">' +
      '<img class="por right' + (leftTalk ? ' off' : '') + '" width="48" height="60" alt="" src="' + porUrl(d.right, leftTalk ? 'calm' : pgExpr) + '">' +
      '</div><div class="dlg-box" id="dlg-box"><div class="dlg-head">' +
      '<span class="dlg-name">' + (leftTalk ? d.left.name : d.right.name) + '</span></div>' +
      '<div class="dlg-text">' + pg.text + (G.touchMode ? '<div class="padhint thint">触屏：点按继续</div>' : '') + '</div></div></div>';
    uiEl.classList.remove('hidden');
    uiEl.classList.remove('cine');
    uiEl.classList.add('dlgmode');
    // 左键点对话框内外任意位置都翻到下一句
    const root = uiEl.querySelector('.dlg');
    if (root) root.onclick = () => dlgAdvance();
  }
  function dlgAdvance() {
    const d = intro.dlg;
    if (!d) return;
    if (d.i < d.pages.length - 1) {
      d.i++;
      G.audio.talk();
      renderDialog();
      return;
    }
    intro.dlg = null;
    hideUI();
    if (d.onDone) d.onDone();
  }

  // ---------------- 角色绘制（地图场景：世界坐标 - 相机） ----------------
  const T = 16;
  function legIdx(t) { return [0, 1, 0, 2][((t * 8) | 0) % 4]; }
  // opt: { alpha, spear(默认护卫骑士持枪), spearAng(枪的方向), spearLen(枪长，突刺时伸长), thrust(0..1 突刺伸展程度，>0.45 时带速度线) }
  function drawKid(camX, camY, kind, x, y, dir, leg, opt) {
    opt = opt || {};
    const a = opt.alpha == null ? 1 : opt.alpha;
    if (a <= 0.01) return;
    const set = kind === 'guard' ? G.SPR.player : G.SPR.princess;
    const frames = set[dir] || set.down;
    const fr = frames[leg % frames.length] || frames[0];
    const sx = Math.round(x - camX), sy = Math.round(y - camY);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,' + (0.28 * a).toFixed(3) + ')';
    ctx.fillRect(sx - 5, sy + 1, 10, 3);
    G.draw(fr.img, sx - 6, sy - (fr.h - 3));   // 脚底对齐 y（护卫骑士的红缨比 12x13 的公主高出几行）
    if (kind === 'guard' && opt.spear !== false) {
      const dirAng = { down: Math.PI / 2, up: -Math.PI / 2, left: Math.PI, right: 0 };
      const ang = opt.spearAng != null ? opt.spearAng : (dirAng[dir] != null ? dirAng[dir] : Math.PI / 2) + 0.5;
      const len = opt.spearLen != null ? opt.spearLen : 10;
      const cy = sy - 4;
      if (opt.thrust > 0.45) {
        // 突刺时枪尖两侧的速度线（和公主的普通攻击一致）
        const dx = Math.cos(ang), dy = Math.sin(ang), pxx = -dy, pyy = dx;
        for (const s of [-3, 3]) {
          for (let k = 0; k < 5; k++) {
            ctx.fillStyle = k < 2 ? (s < 0 ? '#c0cbdc' : '#ffffff') : 'rgba(255,255,255,' + (0.55 - k * 0.1).toFixed(2) + ')';
            ctx.fillRect(Math.round(sx + dx * (len - 2 + k) + pxx * s), Math.round(cy + dy * (len - 2 + k) + pyy * s), 1, 1);
          }
        }
      }
      G.drawSpear(sx, cy, ang, len);
    }
    ctx.globalAlpha = 1;
  }
  // 黑暗骑士（程序化像素小人：暗甲 + 红眼 + 长枪，脚底在 (x, y)）
  function drawDarkKnight(camX, camY, x, y, t, seed, opt) {
    opt = opt || {};
    const sx = Math.round(x - camX), sy = Math.round(y - camY);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(sx - 6, sy - 1, 12, 3);
    const R = (lx, ly, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(sx + lx, sy + ly, w, h); };
    const run = !!opt.run;
    const bob = run ? -Math.round(Math.abs(Math.sin(t * 11 + seed)) * 1.6) : Math.round(Math.sin(t * 2.2 + seed) * 0.8);
    const step = run ? (Math.sin(t * 12 + seed) > 0 ? 1 : -1) : 0;
    // 披风
    R(-6, -13 + bob, 2, 8, '#1b1630');
    // 腿
    R(-4, -5 + bob + Math.min(0, step), 3, 5, '#151226');
    R(1, -5 + bob + Math.min(0, -step), 3, 5, '#151226');
    R(-4, -1 + bob, 3, 1, '#3a3157');
    R(1, -1 + bob, 3, 1, '#3a3157');
    // 躯干与肩甲
    R(-4, -13 + bob, 8, 8, '#241d3a');
    R(-3, -13 + bob, 6, 6, '#332a55');
    R(-1, -12 + bob, 2, 4, '#453a70');
    R(-4, -8 + bob, 8, 1, '#5a4634');
    R(-6, -13 + bob, 2, 3, '#3d3366');
    R(4, -13 + bob, 2, 3, '#3d3366');
    // 头盔与红眼
    R(-3, -19 + bob, 6, 6, '#1c1830');
    R(-2, -19 + bob, 4, 2, '#3a3157');
    R(-3, -16 + bob, 6, 1, '#0b0912');
    R(-2, -20 + bob, 1, 1, '#6b5aa0');
    R(1, -20 + bob, 1, 1, '#6b5aa0');
    if (opt.flash || Math.sin(t * 5 + seed * 2) > -0.8) {
      R(-2, -16 + bob, 1, 1, '#ff5a4d');
      R(1, -16 + bob, 1, 1, '#ff5a4d');
    }
    // 长枪
    R(6, -21 + bob, 1, 22, '#3a3f52');
    R(6, -23 + bob, 1, 3, '#c0cbdc');
    R(5, -18 + bob, 3, 1, '#8a94ad');
    if (opt.flash) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(sx - 6, sy - 20, 12, 20);
    }
  }
  // 树 / 巨岩 / 岩石 是动态绘制（不在底图里），按 y 一起排序
  function addScenery(list) {
    for (const tr of G.world.trees) list.push(tr);
    for (const bo of G.world.boulders) list.push(bo);
    for (const st of G.world.statues) list.push(st);
    for (const ro of G.world.rocks) list.push(ro);
  }
  // 小船（完好的小帆船 S.boatOK，24×13；以船身水线中心为原点，可旋转缩放）
  function drawBoatSprite(ctx2, x, y, ang, sc) {
    const b = G.SPR.boatOK;
    ctx2.save();
    ctx2.translate(Math.round(x), Math.round(y));
    if (ang) ctx2.rotate(ang);
    ctx2.imageSmoothingEnabled = false;
    ctx2.drawImage(b.img, -Math.round(b.w * sc / 2), Math.round(2 - 10 * sc), Math.round(b.w * sc), Math.round(b.h * sc));
    ctx2.restore();
  }

  // =====================================================================
  // 第 1 幕：map0.1 雷雨之夜 · 逃出城堡
  // =====================================================================
  const ESC = {
    map: 4,                   // MAPS 下标：4 = map0.1（0..3 留给第一章 1.1~1.4，序章地图排在最后）
    gateX: 360, gateY: 207,
    runT0: 0.45, runV: 86,
    runEndY: 518, vanishT: 0.32,   // 跑到南侧边缘前就原地淡出消失（不穿出地图）
    tPan0: 4.55, panT: 0.75, tChase: 5.3, chaseV: 78, dur: 8.9, out0: 8.3,
    camX: 200, castleCamY: 48
  };
  ESC.tReach = ESC.runT0 + (ESC.runEndY - ESC.gateY) / ESC.runV;
  function escGuardY(t) { return Math.min(ESC.runEndY, ESC.gateY + Math.max(0, t - ESC.runT0) * ESC.runV); }
  function escKnightY(t, i) { return ESC.gateY + Math.max(0, t - ESC.tChase - i * 0.22) * ESC.chaseV; }
  function escCamY(t) {
    if (t < ESC.tPan0) return clamp(escGuardY(t) - 158, ESC.castleCamY, 364);
    if (t < ESC.tChase) return lerp(364, ESC.castleCamY, ease((t - ESC.tPan0) / ESC.panT));
    return Math.max(ESC.castleCamY, clamp(escKnightY(t, 0) - 158, 0, 364));
  }
  function startEscape() {
    hideUI();
    fx.length = 0;
    G.world.load(ESC.map);
    intro.phase = 'escape';
    intro.esc = { t: 0 };
    intro.dock = null;
    intro.storm = null;
  }
  function updateEscape(dt, game) {
    const e = intro.esc;
    e.t += dt;
    if (e.t >= ESC.dur) startDock();
  }
  function drawEscape() {
    const e = intro.esc, t = e.t;
    const camX = ESC.camX, camY = escCamY(t);
    G.world.cam.x = camX; G.world.cam.y = camY;
    G.world.draw(0, 0);
    const list = [];
    addScenery(list);
    // 城堡
    const cs = G.world.castles[0];
    if (cs) {
      list.push({
        y: cs.y,
        draw: () => G.world.drawCastle(ctx, Math.round(cs.tx0 * T - camX), Math.round(cs.ty0 * T - camY), t + 2)
      });
    }
    // 逃跑的护卫骑士与公主（从城门出来，一路向南，跑到南侧边缘前淡出消失）
    if (t >= 0.28) {
      const gy = escGuardY(t);
      const va = 1 - clamp((t - ESC.tReach) / ESC.vanishT, 0, 1);
      if (va > 0) {
        const leg = legIdx(t);
        list.push({ y: gy, draw: () => drawKid(camX, camY, 'guard', 352, gy, 'down', leg, { alpha: va }) });
        list.push({ y: gy + 1, draw: () => drawKid(camX, camY, 'princess', 368, gy + 2, 'down', leg, { alpha: va }) });
      }
    }
    // 追出来的黑暗骑士
    if (t >= ESC.tChase) {
      for (let i = 0; i < 5; i++) {
        const ky = escKnightY(t, i);
        if (t < ESC.tChase + i * 0.22) continue;
        const kx = ESC.gateX - 16 + i * 8 + Math.sin(t * 2.2 + i * 1.3) * 1.5;
        list.push({ y: ky, draw: () => drawDarkKnight(camX, camY, kx, ky, t, i * 1.7 + 1, { run: true }) });
      }
    }
    list.sort((a, b) => a.y - b.y);
    const cam = { x: camX, y: camY };
    for (const o of list) o.draw(cam);
    fxDraw(camX, camY);
    weather(t + 5);
    // 淡入 / 淡出
    const a = Math.max(clamp(1 - t / 0.6, 0, 1), clamp((t - ESC.out0) / (ESC.dur - ESC.out0), 0, 1));
    if (a > 0.003) {
      ctx.fillStyle = 'rgba(4,5,10,' + a.toFixed(3) + ')';
      ctx.fillRect(0, 0, G.W, G.H);
    }
  }

  // =====================================================================
  // 第 2 幕：map0.2 海岸码头 · 被围 → 上船 → 断后 → 长枪飞来
  // =====================================================================
  const DOCK = {
    map: 5,                   // MAPS 下标：5 = map0.2
    camX: 168, camY: 196,
    guardStart: { x: 318, y: 22 }, princessStart: { x: 334, y: 28 },
    guardEnd: { x: 306, y: 248 }, princessEnd: { x: 330, y: 252 },
    fight: { x: 302, y: 236 },
    boatX: 328, boatY0: 344,
    surround: [{ x: 264, y: 228 }, { x: 248, y: 248 }, { x: 272, y: 254 }, { x: 356, y: 226 }, { x: 372, y: 244 }],
    kStart: [{ x: 312, y: -14 }, { x: 324, y: -30 }, { x: 338, y: -10 }, { x: 346, y: -42 }, { x: 330, y: -54 }],
    tThrow: 2.2, tRel: 0.18, tFly: 1.05, tTalk2: 3.95, sailDur: 5.2, sailLen: 20
  };
  DOCK.atkIdx = 0;   // 冲上来打落长枪的黑暗骑士
  DOCK.landSail = Math.min(1, (DOCK.tThrow + DOCK.tRel + DOCK.tFly) / DOCK.sailDur);
  // 过场对话来自 js/story.js 的 window.STORY（可用 storyEditor.html 编辑：增删改每一句）；缺省 / 为空时用内置默认台词
  const STORY = window.STORY || {};
  function storyPages(key, def) {
    const a = STORY[key];
    if (!Array.isArray(a)) return def;
    const pages = a.map((p) => (typeof p === 'string' ? { who: 'right', text: p } : p))
      .filter((p) => p && p.text)
      .map((p) => ({ who: p.who === 'left' ? 'left' : 'right', text: String(p.text), expr: p.expr }));
    return pages.length ? pages : def;
  }
  function storyLines(key, def) {
    const a = STORY[key];
    if (!Array.isArray(a)) return def;
    const lines = a.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).filter((t) => t);
    return lines.length ? lines : def;
  }
  const PAGES_DOCK1 = storyPages('dock1', [
    { who: 'right', text: '“可恶，又被追上了。”' },
    { who: 'left', text: '“护卫骑士，你没有受伤吧？”' },
    { who: 'right', text: '“哼，一点小伤，无足轻重。”' },
    { who: 'right', text: '“公主，你先上船，我来拖住他们！”' },
    { who: 'left', text: '“护卫骑士！”' }
  ]);
  const PAGES_DOCK2 = storyPages('dock2', [
    { who: 'right', text: '“公主，保护好自己！”' },
    { who: 'left', text: '“护卫骑士！！！”' }
  ]);
  function dockSailY(sail) { return DOCK.boatY0 + DOCK.sailLen * smooth(sail); }
  function boatPos() {
    const d = intro.dock;
    return {
      x: DOCK.boatX + Math.sin(d.animT * 1.1) * 0.8,
      y: dockSailY(d.sail) + Math.sin(d.animT * 2.3) * 1.4,
      ang: Math.sin(d.animT * 2.0 + 0.6) * 0.05
    };
  }
  function startDock() {
    hideUI();
    fx.length = 0;
    G.world.load(DOCK.map);
    intro.phase = 'dock';
    intro.esc = null;
    intro.dock = {
      step: 'run', t: 0, animT: 0, camY: 0, cam0: 0,
      guard: { x: DOCK.guardStart.x, y: DOCK.guardStart.y },
      princess: { x: DOCK.princessStart.x, y: DOCK.princessStart.y },
      knights: DOCK.kStart.map((k) => ({ x: k.x, y: k.y, kb: 0, moving: true })),
      sail: 0, onBoat: false, thrust: null, hitCyc: -1, loose: false, hitU: null,
      spearFly: null, spearDone: false, spearLanded: false
    };
  }
  function updateDock(dt, game, inDialog) {
    const d = intro.dock;
    if (!d) return;
    d.animT += dt;
    for (const kn of d.knights) if (kn.kb > 0) kn.kb = Math.max(0, kn.kb - dt * 4);
    if (inDialog) {
      // 对话期间：已经起航的船继续缓缓向南
      if (d.sail > 0 && d.sail < 1) {
        d.sail = Math.min(1, d.sail + dt / DOCK.sailDur);
        d.camY = lerp(DOCK.camY, DOCK.camY + 14, smooth(d.sail));
      }
      return;
    }
    d.t += dt;
    const st = d.step;
    if (st === 'run' || st === 'surround') {
      // 黑暗骑士追向各自的包围位
      const kv = st === 'run' ? 92 : 112;
      for (let i = 0; i < 5; i++) {
        const kn = d.knights[i], tg = DOCK.surround[i];
        const dx = tg.x - kn.x, dy = tg.y - kn.y, dist = Math.hypot(dx, dy);
        const step = kv * dt;
        if (dist > 0.5) {
          const m = Math.min(dist, step);
          kn.x += (dx / dist) * m; kn.y += (dy / dist) * m;
          kn.moving = true;
        } else {
          kn.moving = false;
          kn.x = tg.x; kn.y = tg.y;
        }
      }
    }
    if (st === 'run') {
      const kG = clamp(d.t / 2.46, 0, 1), kP = clamp(d.t / 2.44, 0, 1);
      d.guard.x = lerp(DOCK.guardStart.x, DOCK.guardEnd.x, kG);
      d.guard.y = lerp(DOCK.guardStart.y, DOCK.guardEnd.y, kG);
      d.princess.x = lerp(DOCK.princessStart.x, DOCK.princessEnd.x, kP);
      d.princess.y = lerp(DOCK.princessStart.y, DOCK.princessEnd.y, kP);
      d.camY = clamp(Math.max(d.guard.y, d.princess.y) - 104, 0, DOCK.camY);
      if (kG >= 1 && kP >= 1) {
        d.step = 'surround'; d.t = 0; d.cam0 = d.camY;
      }
    } else if (st === 'surround') {
      d.camY = lerp(d.cam0, DOCK.camY, ease(clamp(d.t / 0.6, 0, 1)));
      const allIn = d.knights.every((kn) => !kn.moving);
      if ((d.t >= 0.8 && allIn) || d.t >= 1.6) {
        d.step = 'talk1'; d.t = 0; d.thrust = null;
        G.audio.talk();
        showDialog(PRIN, GUARD, PAGES_DOCK1, () => { d.step = 'board'; d.t = 0; });
      }
    } else if (st === 'board') {
      // 公主沿木码头走向船尾，再跨上船
      const p0 = DOCK.princessEnd;
      if (!d.onBoat) {
        const k1 = clamp(d.t / 1.25, 0, 1);
        d.princess.x = lerp(p0.x, DOCK.boatX, k1);
        d.princess.y = lerp(p0.y, 337, k1);
        if (k1 >= 1) {
          const k2 = clamp((d.t - 1.25) / 0.45, 0, 1);
          d.princess.x = DOCK.boatX;
          d.princess.y = lerp(337, dockSailY(0) + 3, k2);
          if (k2 >= 1) d.onBoat = true;
        }
      }
      // 护卫骑士上前一步挡在前面
      const kg = clamp(d.t / 0.5, 0, 1);
      d.guard.x = lerp(DOCK.guardEnd.x, DOCK.fight.x, kg);
      d.guard.y = lerp(DOCK.guardEnd.y, DOCK.fight.y, kg);
      if (d.t >= 2.0) { d.onBoat = true; d.step = 'fight'; d.t = 0; }
    } else if (st === 'fight') {
      // 船渐渐向南驶离
      d.sail = Math.min(1, d.sail + dt / DOCK.sailDur);
      d.camY = lerp(DOCK.camY, DOCK.camY + 14, smooth(d.sail));
      // 护卫骑士连续突刺（和公主的普通攻击一样：枪尖快速刺出再收回），把冲上来的黑暗骑士一次次打退
      const cyc = Math.floor(d.t / 0.62);
      const ph = (d.t - cyc * 0.62) / 0.62;
      d.thrust = ph < 0.55 && !d.loose ? { p: ph / 0.55, cyc: cyc } : null;
      if (d.thrust && d.thrust.p > 0.45 && d.hitCyc !== cyc) {
        d.hitCyc = cyc;
        const kn = d.knights[cyc % 3];
        kn.kb = 1;
        const ang = Math.atan2(kn.y - d.guard.y, kn.x - d.guard.x);
        fxBurst(kn.x + Math.cos(ang) * 6, kn.y - 8, 10, { speed: 72, life: 0.35, color: ['#ffcd75', '#ffffff', '#ef7d57'], size: 2 });
        G.audio.swing();
        G.audio.hit();
      }
      // 黑暗骑士扑上来一击：长枪被打得脱手，在空中旋转着飞向小船、落在船上
      if (d.t >= DOCK.tThrow) {
        const u = d.t - DOCK.tThrow;
        d.hitU = u;
        if (!d.loose && u >= DOCK.tRel) {
          d.loose = true;
          d.thrust = null;
          fxBurst(DOCK.fight.x + 1, DOCK.fight.y - 10, 12, { speed: 66, life: 0.35, color: ['#ffffff', '#c0cbdc', '#ffcd75'], size: 2 });
          G.audio.hit();
        }
        if (d.loose && !d.spearDone) {
          d.spearFly = clamp((u - DOCK.tRel) / DOCK.tFly, 0, 1);
          if (d.spearFly >= 1) {
            d.spearDone = true;
            d.spearLanded = true;
            const bt = boatPos();
            fxBurst(bt.x + 3, bt.y - 9, 16, { speed: 78, life: 0.42, color: ['#ffffff', '#ffcd75', '#c0cbdc'], size: 2 });
            G.audio.hit();
            G.audio.chest();
          }
        }
      }
      if (d.t >= DOCK.tTalk2) {
        d.step = 'talk2'; d.t = 0; d.thrust = null; d.hitU = null;
        G.audio.talk();
        showDialog(PRIN, GUARD, PAGES_DOCK2, () => { d.step = 'fade'; d.t = 0; });
      }
    } else if (st === 'fade') {
      if (d.t >= 0.85) startStorm();
    }
  }
  function drawDock() {
    const d = intro.dock, t = d.animT;
    const camX = DOCK.camX, camY = d.camY;
    G.world.cam.x = camX; G.world.cam.y = camY;
    G.world.draw(0, 0);
    const bt = boatPos();
    const list = [];
    addScenery(list);
    // 护卫骑士
    let gDir = 'left';
    if (d.step === 'run') gDir = 'down';
    else if (d.step === 'board') gDir = d.t < 0.7 ? 'left' : 'up';
    const gMove = d.step === 'run' || d.step === 'board';
    const gx = d.guard.x, gy = d.guard.y;
    const inFight = d.step === 'fight';
    // 长枪被打落时护卫骑士会被震退一点
    const stag = inFight && d.loose && d.hitU != null && d.hitU < 0.55 ? Math.max(0, 1 - (d.hitU - DOCK.tRel) / 0.35) : 0;
    const atk = d.knights[DOCK.atkIdx];
    const adx = gx - atk.x, ady = gy - atk.y, al = Math.hypot(adx, ady) || 1;
    const gsx = gx + (adx / al) * 3 * stag, gsy = gy + (ady / al) * 3 * stag;
    // 护卫骑士手持长枪；长枪被打落后空手。战斗时用突刺（枪尖快速刺出再收回，指向目标骑士）
    const spearHeld = !d.loose && d.spearFly == null && !d.spearDone;
    let spearAng = null, spearLen = 10, thrustExt = 0;
    if (spearHeld && inFight && d.thrust) {
      const tg = d.knights[d.thrust.cyc % 3];
      spearAng = Math.atan2(tg.y - gsy, tg.x - gsx);
      thrustExt = Math.sin(Math.min(1, d.thrust.p * 1.15) * Math.PI);
      spearLen = 7 + 11 * thrustExt;
    }
    list.push({ y: gsy, draw: () => drawKid(camX, camY, 'guard', gsx, gsy, gDir, gMove ? legIdx(t) : 0, { spear: spearHeld, spearAng: spearAng, spearLen: spearLen, thrust: thrustExt }) });
    // 公主（上船前）
    if (!d.onBoat) {
      const px = d.princess.x, py = d.princess.y;
      const pMove = d.step === 'run' || d.step === 'board';
      list.push({ y: py, draw: () => drawKid(camX, camY, 'princess', px, py, 'down', pMove ? legIdx(t) : 0) });
    }
    // 黑暗骑士（被击退时向远离护卫骑士的方向弹开；打落长枪的那一个会扑上来）
    const lunge = inFight && d.loose && d.hitU != null && d.hitU >= 0 && d.hitU < 0.5 ? Math.sin(Math.min(1, d.hitU / 0.5) * Math.PI) : 0;
    for (let i = 0; i < 5; i++) {
      const kn = d.knights[i];
      const dx = d.guard.x - kn.x, dy = d.guard.y - kn.y, dl = Math.hypot(dx, dy) || 1;
      const kb = kn.kb || 0;
      const lg = i === DOCK.atkIdx ? lunge * 9 : 0;
      const kx = kn.x - (dx / dl) * kb * 5 + (dx / dl) * lg + Math.sin(t * 1.7 + i * 2) * 0.6;
      const ky = kn.y - (dy / dl) * kb * 5 + (dy / dl) * lg;
      const moving = kn.moving;
      list.push({ y: ky, draw: () => drawDarkKnight(camX, camY, kx, ky, t, i * 1.7 + 1, { run: moving, flash: kb > 0.55 || lg > 7 }) });
    }
    // 小船（船上的公主、插在船上的断枪都在这里按 y 排序绘制）
    list.push({
      y: bt.y,
      draw: () => {
        const sx = Math.round(bt.x - camX), sy = Math.round(bt.y - camY);
        ctx.fillStyle = 'rgba(8,14,34,0.35)';
        ctx.fillRect(sx - 15, sy + 3, 30, 4);
        drawBoatSprite(ctx, sx, sy, bt.ang, 1);
        if (d.onBoat) {
          // 公主站在船里（船尾一侧，桅杆左边），望向岸上的护卫骑士；再用船身船板盖住她的脚，看起来是“在船里”
          const fr = G.SPR.princess.up[0];
          G.draw(fr.img, sx - 13, sy - 10);
          const bsp = G.SPR.boatOK;
          ctx.drawImage(bsp.img, 0, 10, bsp.w, 5, sx - 14, sy + 2, bsp.w, 5);
        }
        const ic = G.SPR.itemIcon && G.SPR.itemIcon['w_broken'];
        if (d.spearLanded && ic) G.draw(ic.img, sx - 21, sy - 12);
      }
    });
    list.sort((a, b) => a.y - b.y);
    const cam = { x: camX, y: camY };
    for (const o of list) o.draw(cam);
    // 被打飞的长枪：在空中旋转着划一道弧线落到船上
    if (d.spearFly != null && !d.spearDone) {
      const u = d.spearFly;
      const sx0 = DOCK.fight.x + 2, sy0 = DOCK.fight.y - 10;
      const sx1 = DOCK.boatX + 3, sy1 = dockSailY(DOCK.landSail) - 9;
      const x = lerp(sx0, sx1, u);
      const y = lerp(sy0, sy1, u) - Math.sin(u * Math.PI) * 44;
      const ang = -2.2 + u * 11.5;
      if (Math.random() < 0.85) fxBurst(x, y, 1, { speed: 14, life: 0.3, color: ['#ffcd75', '#ffffff', '#ffcd75'] });
      const ic = G.SPR.itemIcon && G.SPR.itemIcon['w_broken'];
      if (ic) {
        ctx.save();
        ctx.translate(Math.round(x - camX), Math.round(y - camY));
        ctx.rotate(ang + 2.356);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(ic.img, -6, -6);
        ctx.restore();
      }
    }
    fxDraw(camX, camY);
    weather(t + 40);
    // 淡入 / 淡出
    let a = 0;
    if (d.step === 'run') a = clamp(1 - d.t / 0.5, 0, 1);
    else if (d.step === 'fade') a = clamp(d.t / 0.85, 0, 1);
    if (a > 0.003) {
      ctx.fillStyle = 'rgba(4,5,10,' + a.toFixed(3) + ')';
      ctx.fillRect(0, 0, G.W, G.H);
    }
  }

  // =====================================================================
  // 第 3 幕：海上风浪（原第 4 幕）——巨浪把船打翻
  // =====================================================================
  const ST = { T_CAP: 3.4, capT: 2.9, fadeT: 0.9 };
  function startStorm() {
    hideUI();
    fx.length = 0;
    intro.phase = 'storm';
    intro.dock = null;
    intro.esc = null;
    intro.storm = { t: 0, hit: false, splash: false };
    showStory(storyLines('storm', ['风暴中，浪头一个接一个打来……船，翻了。']));
  }
  function waveLayer(baseY, amp, sp, len, col, crest, t, lift) {
    for (let x = 0; x < G.W; x++) {
      const y = Math.round(baseY - (lift || 0) + Math.sin(x * 0.045 + t * sp) * amp + Math.sin(x * 0.11 - t * sp * 1.6) * amp * 0.35);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, G.H - y);
      if ((x + Math.floor(t * 40)) % len < 3) {
        ctx.fillStyle = crest;
        ctx.fillRect(x, y, 1, 2);
      }
    }
  }
  // 卷起的巨浪：由一组圆堆成，右侧是向前卷下的浪尖与白沫
  function bigWave(cx, baseY, grow) {
    const B = (x, y, r, c) => fillCircle(cx + x, baseY + y, Math.max(1, Math.round(r * grow)), c);
    B(-46, -6, 54, '#16264e'); B(-16, -30, 48, '#16264e'); B(20, -34, 40, '#16264e'); B(46, -20, 32, '#16264e'); B(60, -42, 21, '#16264e');
    B(-46, -6, 49, '#1e3160'); B(-16, -30, 43, '#27407e'); B(20, -34, 35, '#27407e'); B(46, -20, 27, '#27407e'); B(60, -44, 17, '#27407e');
    B(-18, -34, 26, '#3d63b8'); B(16, -38, 20, '#3d63b8'); B(44, -26, 14, '#3d63b8');
    B(66, -58, 7, '#cfe0f5'); B(72, -62, 4, '#f0f6fa'); B(58, -48, 5, '#8fa8e0'); B(74, -54, 3, '#cfe0f5');
    for (let i = 0; i < 10; i++) {
      const fx2 = -70 + i * 15;
      ctx.fillStyle = i % 2 ? '#cfe0f5' : '#8fa8e0';
      ctx.fillRect(Math.round(cx + fx2), Math.round(baseY - 2 - (i % 3) * 3), 6, 2);
    }
  }
  function stormBoat(u, t) {
    // 打翻进度：u 为进入“打翻段”后的时间
    const boatBaseY = 96;
    const bobY = Math.sin(t * 2.1) * 6;
    const tip = clamp((u - 0.5) / 0.6, 0, 1);
    const k = clamp((u - 0.5) / 1.2, 0, 1);
    const sink = Math.max(0, u - 1.3) * 28;
    const bx = 150 + (u > 0 ? Math.min(u, 1.2) * 30 + Math.max(0, u - 1.2) * 30 : 0);
    const by = boatBaseY + bobY - Math.sin(k * Math.PI) * 30 + sink;
    const ang = u > 0 ? 1.15 * smooth(tip) + clamp(u - 1.05, 0, 1.2) * 1.85 : Math.sin(t * 2.1 + 0.8) * 0.05;
    return { x: bx, y: by, ang: ang };
  }
  function updateStorm(dt, game) {
    const s = intro.storm;
    s.t += dt;
    const u = s.t - ST.T_CAP;
    if (u >= 0.85 && !s.hit) {
      s.hit = true;
      const b = stormBoat(0.85, ST.T_CAP + 0.85);
      fxBurst(b.x + 10, b.y + 2, 30, { speed: 105, life: 0.6, color: ['#ffffff', '#cfe0f5', '#8fa8e0'], size: 2 });
    }
    if (u >= 1.78 && !s.splash) {
      s.splash = true;
      fxBurst(224, 124, 26, { speed: 95, life: 0.55, color: ['#ffffff', '#cfe0f5', '#8fa8e0'], size: 2 });
    }
    if (s.t >= ST.T_CAP + ST.capT + ST.fadeT) {
      intro.finish(game);
    }
  }
  function drawStorm() {
    const s = intro.storm, t = s.t;
    const W = G.W, H = G.H;
    const u = t - ST.T_CAP;
    ctx.imageSmoothingEnabled = false;
    // 夜空
    bands(0, 110, ['#0a0e1e', '#121a33', '#1b2545', '#232f55']);
    ctx.fillStyle = '#0a0e1e';
    ctx.fillRect(0, 0, W, H);
    // 雨（斜落）
    ctx.fillStyle = 'rgba(180,200,235,0.45)';
    for (let i = 0; i < 70; i++) {
      const sp = 150 + rnd(i) * 90;
      const x = (rnd(i + 50) * 360 - t * 60 * (0.5 + rnd(i + 9)));
      const xx = ((x % 340) + 340) % 340 - 10;
      const y = ((rnd(i + 30) * 200 + t * sp) % 200) - 10;
      ctx.fillRect(Math.round(xx), Math.round(y), 1, 4);
    }
    // 闪电（打翻时更频繁）
    lightning(t, u > 0.2 && u < 2.2 ? 1.1 : 2.8, 11);
    // 后层浪（开始打翻时海浪整体抬高）
    const swell = clamp(u / 0.9, 0, 1) * 8;
    waveLayer(94, 7 + swell * 0.5, 2.2, 23, '#1e3160', '#8fa8e0', t, swell);
    // 巨浪（从左侧涌来，扫过小船）
    if (u > 0) {
      const grow = smooth(clamp(u / 0.45, 0, 1));
      const wcx = -70 + u * 215;
      bigWave(wcx, 122, grow);
    }
    if (u <= 0) {
      // 正常航行：完好的白色风帆小船在浪里起伏，公主坐在船尾一侧（桅杆左边）
      const b = stormBoat(-1, t);
      drawBoatSprite(ctx, b.x, b.y, b.ang, 2);
      const pr = G.SPR.princess.down[0].img;
      const bk = G.SPR.boatOK.img;
      const tiltX = Math.round(Math.sin(t * 2.1 + 0.8) * 2);
      const bx0 = Math.round(b.x), by0 = Math.round(b.y);
      ctx.drawImage(pr, 0, 0, 12, 13, bx0 - 14 + tiltX, by0 - 12, 15, 16);
      ctx.drawImage(bk, 0, 10, 28, 5, bx0 - 28, by0 + 2, 56, 10);   // 用船板盖住她的下半身
    } else if (u < 2.35) {
      // 被打翻：小船被浪托起、倾斜、掀翻，最后沉入浪里
      const b = stormBoat(u, t);
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));
      ctx.rotate(b.ang);
      ctx.imageSmoothingEnabled = false;
      const sp = G.SPR.boatOK;
      ctx.drawImage(sp.img, -28, -18, 56, 30);
      if (u < 0.95) {
        const pr = G.SPR.princess.down[0].img;
        ctx.drawImage(pr, 0, 0, 12, 13, -14, -12, 15, 16);
        ctx.drawImage(sp.img, 0, 10, 28, 5, -28, 2, 56, 10);
      }
      ctx.restore();
    }
    // 浪花盖过小船（把船“吞掉”的白沫）
    if (u >= 0.85 && u < 2.3) {
      const kf = clamp((u - 0.85) / 0.35, 0, 1);
      const fade = 1 - clamp((u - 1.9) / 0.4, 0, 1);
      const wcx = -70 + u * 215;
      const rr = (r) => Math.round(r * kf * fade);
      if (rr(24) > 0) {
        fillCircle(wcx + 22, 108, rr(22), 'rgba(143,168,224,0.9)');
        fillCircle(wcx + 52, 104, rr(15), 'rgba(207,224,245,0.92)');
        fillCircle(wcx + 38, 96, rr(10), 'rgba(240,246,250,0.95)');
        fillCircle(wcx - 4, 112, rr(16), 'rgba(39,64,126,0.9)');
      }
    }
    // 被甩出小船的公主：抛物线落入海中
    if (u >= 0.95 && u < 1.78) {
      const v = (u - 0.95) / 0.83;
      const x = lerp(180, 224, v);
      const y = lerp(66, 124, v) - Math.sin(v * Math.PI) * 28;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(v * 5.2);
      ctx.imageSmoothingEnabled = false;
      const pr = G.SPR.princess.down[0].img;
      ctx.drawImage(pr, 0, 0, 12, 13, -12, -13, 24, 26);
      ctx.restore();
    }
    // 前层浪（盖住沉下去的小船）
    waveLayer(116, 9, -1.8, 19, '#27407e', '#cfe0f5', t);
    waveLayer(134, 8, 2.6, 17, '#1a2a55', '#8fa8e0', t);
    // 船边的水花
    ctx.fillStyle = '#cfe0f5';
    const b2 = stormBoat(u > 0 ? u : -1, t);
    for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(b2.x) - 26 + i * 12, 116 + (i % 2) * 2, 4, 1);
    fxDraw(0, 0);
    // 淡入 / 渐暗
    const fa = clamp((t - (ST.T_CAP + ST.capT)) / ST.fadeT, 0, 1);
    const a = Math.max(fa, clamp(1 - t / 0.5, 0, 1));
    if (a > 0.003) {
      ctx.fillStyle = 'rgba(4,5,10,' + a.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // =====================================================================
  // 导演：G.intro
  // =====================================================================
  const intro = (G.intro = {
    active: false, phase: '', dlg: null, esc: null, dock: null, storm: null,
    start(game) {
      if (!window.MAPS || !window.MAPS[ESC.map] || !window.MAPS[DOCK.map]) { this.finish(game); return; }
      this.active = true;
      this.dlg = null;
      startEscape();
    },
    finish(game) {
      this.active = false;
      this.dlg = null;
      this.esc = null; this.dock = null; this.storm = null;
      fx.length = 0;
      hideUI();
      game.startAfterIntro(game.pendingSlot);
    },
    update(dt, game) {
      if (!this.active) return;
      const inp = G.input;
      if (inp.menuBack()) { this.finish(game); return; }   // Esc 跳过整段序幕
      fxUpdate(dt);
      if (this.dlg) {
        if (this.phase === 'dock') updateDock(dt, game, true);
        if (inp.menuConfirm()) dlgAdvance();
        return;
      }
      if (this.phase === 'escape') updateEscape(dt, game);
      else if (this.phase === 'dock') updateDock(dt, game, false);
      else if (this.phase === 'storm') updateStorm(dt, game);
    },
    draw(ctx2) {
      if (!this.active) return;
      ctx2.imageSmoothingEnabled = false;
      if (this.phase === 'escape') drawEscape();
      else if (this.phase === 'dock') drawDock();
      else if (this.phase === 'storm') drawStorm();
    }
  });
})();
