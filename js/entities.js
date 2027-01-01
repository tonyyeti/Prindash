// 实体：主角（移动 / 跳跃 / 冲刺撞击）、敌人、粒子
(function () {
  const G = window.G, ctx = G.ctx, S = G.SPR, PAL = G.PAL;
  // 主角精灵来自 js/heroes.js 的 window.HEROES（可用 heroEditor.html 可视化编辑）
  const HERO_SPR = (G.SPR.heroes = {});
  for (const d of (window.HEROES || [])) {
    const fr = d.frames || {};
    const set = {};
    for (const dir of ['down', 'up', 'left', 'right']) {
      set[dir] = (fr[dir] || []).map((rows) => ({ img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length }));
    }
    HERO_SPR[d.id] = set;
  }
  // 序幕、暂停头像、选角、preview.html 仍按名字取 S.princess / S.ronin；护卫骑士 guard：序幕 / 立绘改用 heroes.js 里 guard 的精灵与立绘（覆盖 sprites.js 的默认 S.player / S.portraitGuard）
  if (HERO_SPR.princess) S.princess = HERO_SPR.princess;
  if (HERO_SPR.ronin) S.ronin = HERO_SPR.ronin;
  if (HERO_SPR.guard) S.player = HERO_SPR.guard;
  // 主角立绘来自 js/heroes.js 的 portrait 字段（48×60 字符网格，可用 heroEditor.html 编辑）：按主角 id 记到 S.heroPortrait[id]，并只为内置角色 id 覆盖对应立绘键
  S.heroPortrait = {};
  for (const d of (window.HEROES || [])) {
    const pr = d.portrait;
    if (Array.isArray(pr) && pr.length && pr[0]) {
      const b = { img: G.bake(pr, false), white: G.bake(pr, true), w: pr[0].length, h: pr.length };
      S.heroPortrait[d.id] = b;
      if (d.id === 'princess') S.portraitPrincess = b;
      else if (d.id === 'ronin') S.portraitRonin = b;
      else if (d.id === 'guard') S.portraitGuard = b;
    }
  }
  // 差分立绘（平静以外的表情）来自 portraitExpr 字段；空 / 缺失的差分不注册，运行时会自动回退主立绘
  function bakeExprPortrait(rows) {
    if (!Array.isArray(rows) || !rows.length || !rows[0]) return null;
    if (!rows.some((r) => typeof r === 'string' && /[^.]/.test(r))) return null;
    return { img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length };
  }
  S.heroPortraitExpr = {};
  for (const d of (window.HEROES || [])) {
    const map = {};
    const expr = d.portraitExpr && typeof d.portraitExpr === 'object' ? d.portraitExpr : {};
    for (const k in expr) {
      const b = bakeExprPortrait(expr[k]);
      if (b) map[k] = b;
    }
    S.heroPortraitExpr[d.id] = map;
  }
  // NPC 精灵来自 js/npcs.js 的 window.NPCS（可用 npcEditor.html 可视化编辑）
  const NPC_SPR = (G.SPR.npcs = {});
  for (const d of (window.NPCS || [])) {
    NPC_SPR[d.id] = (d.frames || []).map((rows) => ({ img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length }));
  }
  if (NPC_SPR.merchant && NPC_SPR.merchant[0]) S.npc = NPC_SPR.merchant[0];
  // NPC 立绘来自 js/npcs.js 的 portrait 字段（字符网格：默认 48×60，宽度按行宽，如癞蛤蟆大王 96×60；可用 npcEditor.html 编辑）：G.SPR.portraitNpc[id] = { img, white, w, h }
  S.portraitNpc = {};
  for (const d of (window.NPCS || [])) {
    const pr = d.portrait;
    if (Array.isArray(pr) && pr.length && pr[0]) S.portraitNpc[d.id] = { img: G.bake(pr, false), white: G.bake(pr, true), w: pr[0].length, h: pr.length };
  }
  S.portraitNpcExpr = {};
  for (const d of (window.NPCS || [])) {
    const map = {};
    const expr = d.portraitExpr && typeof d.portraitExpr === 'object' ? d.portraitExpr : {};
    for (const k in expr) {
      const b = bakeExprPortrait(expr[k]);
      if (b) map[k] = b;
    }
    S.portraitNpcExpr[d.id] = map;
  }
  // 石碑的立绘（48×60 棕色石碑：圆顶碑身 + 顶部鸟人徽记 + 刻满鸟人族文字 + 发光的金色符文 + 裂纹 / 青苔）；仅在 npcs.js 里石碑没画立绘（空白）时使用
  function makeStelePortraitRows() {
    const W = 48, H = 60, g = [];
    for (let y = 0; y < H; y++) g.push(new Array(W).fill('.'));
    const put = (x, y, ch) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch; };
    for (let y = 2; y < H; y++) {
      const hw = y < 21 ? 16.5 * Math.sqrt(Math.max(0, 1 - ((21 - y) / 19) * ((21 - y) / 19))) : 16.5;
      const x0 = Math.round(23.5 - hw), x1 = Math.round(23.5 + hw);
      for (let x = x0; x <= x1; x++) put(x, y, (x === x0 || x === x1) ? 'k' : 'T');
    }
    for (let y = 2; y < H; y++) for (let x = 0; x < W; x++) {   // 受光倒角：内侧紧挨轮廓 / 空白的上、左边缘一格换成 t
      if (g[y][x] !== 'T') continue;
      const up = g[y - 1] && g[y - 1][x], lf = g[y][x - 1];
      if ((up !== 't' && up !== 'T') || (lf !== 't' && lf !== 'T')) put(x, y, 't');
    }
    const emblem = [
      '.....kkkkkk.....', '...kkTTTTTTkk...', '..kTTTTTTTTTTk..', '..kTTTkoookTTk..', '..kTTkoyyokTTk..',
      '..kTTTkoookTTk..', '..kTTTTTTTTTTk..', '...kkTTTTTTkk...', '.....kkkkkk.....'
    ];
    for (let r = 0; r < emblem.length; r++) for (let i = 0; i < 16; i++) if (emblem[r][i] !== '.') put(16 + i, 11 + r, emblem[r][i]);
    const glyph = [
      'tTkTkTTTTTkkTTTTTkTkTTk', 'tTTTTTTTTkTTkTTTTTTTTTk', 'tTTkTkTTkTTTTkTTkTkTTTk',
      'tTTTTTTTTkTTkTTTTTTTTTk', 'tTkTkTTTTTkkTTTTTkTkTTk', 'tTTkTkTTTTTTTTTTkTkTTTk'
    ];
    let gi = 0;
    for (let by = 25; by + 1 < H - 1; by += 6) {
      for (let r = 0; r < 2; r++) {
        const row = glyph[(gi + r) % glyph.length];
        for (let i = 0; i < row.length; i++) put(9 + i, by + r, row[i]);
      }
      gi += 2;
    }
    for (const [x, y, ch] of [[13, 26, 'y'], [17, 27, 'o'], [21, 32, 'y'], [24, 33, 'o'], [31, 38, 'y'], [29, 39, 'o'], [15, 44, 'y'], [19, 45, 'o'], [26, 50, 'y'], [22, 51, 'o'], [32, 56, 'y'], [28, 57, 'o']]) put(x, y, ch);
    for (const [x, y] of [[30, 22], [31, 23], [31, 24], [32, 24], [12, 39], [13, 40], [13, 41], [14, 41], [14, 42], [37, 47], [36, 48], [36, 49], [35, 49]]) put(x, y, 'k');
    for (const [x, y] of [[10, 58], [11, 57], [12, 58], [11, 59], [37, 57], [38, 58], [36, 59]]) put(x, y, 'G');
    for (const [x, y] of [[10, 30], [10, 46]]) put(x, y, 'l');
    return g.map((r) => r.join(''));
  }
  // 鸟人石像的对话立绘（棕色石像）：取鸟人族立绘的字符网格，按世界里的鸟人石像同一套棕色石材配色重上色 + 石纹 / 裂纹 / 上亮下暗
  function makeBirdmanStonePortrait() {
    const bm = (window.NPCS || []).find((n) => n.id === 'birdman');
    const src = bm && Array.isArray(bm.portrait) ? bm.portrait : [];
    if (!src.length) return null;
    const H = src.length, W = src[0].length;
    const col = { k: [38, 28, 21], w: [212, 200, 174], l: [198, 184, 156], n: [188, 162, 128], y: [172, 142, 104], t: [156, 124, 92], g: [140, 114, 86], o: [120, 94, 68], T: [112, 86, 62], G: [94, 74, 54] };
    const crack = new Set(['30,8', '31,9', '31,10', '32,11', '32,12', '33,13', '14,30', '15,31', '15,32', '16,33', '16,34', '17,35', '38,44', '37,45', '37,46', '24,50', '25,51', '25,52']);
    const mk = (white) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      const isFill = (xx, yy) => yy >= 0 && yy < H && xx >= 0 && xx < W && src[yy][xx] !== '.' && src[yy][xx] !== 'k';
      for (let yy = 0; yy < H; yy++) {
        for (let xx = 0; xx < W; xx++) {
          const ch = src[yy][xx], base = col[ch];
          if (!base) continue;
          if (white) { x.fillStyle = '#ffffff'; x.fillRect(xx, yy, 1, 1); continue; }
          let r = base[0], g = base[1], b = base[2];
          if (ch !== 'k') {
            if (!isFill(xx, yy - 1)) { r += 18; g += 16; b += 14; }
            if (!isFill(xx, yy + 1)) { r -= 16; g -= 14; b -= 12; }
            const hs = ((xx * 37 + yy * 91 + xx * yy * 13) % 11) - 5;
            r += hs; g += hs; b += hs;
            if (crack.has(xx + ',' + yy)) { r -= 44; g -= 38; b -= 32; }
          }
          x.fillStyle = 'rgb(' + Math.max(0, Math.min(255, r)) + ',' + Math.max(0, Math.min(255, g)) + ',' + Math.max(0, Math.min(255, b)) + ')';
          x.fillRect(xx, yy, 1, 1);
        }
      }
      return c;
    };
    return { img: mk(false), white: mk(true), w: W, h: H };
  }
  {
    const st = (window.NPCS || []).find((n) => n.id === 'stele');
    const pr = st && Array.isArray(st.portrait) ? st.portrait : null;
    const blank = !pr || !pr.length || pr.every((r) => !/[^.]/.test(r || ''));
    if (blank) {
      const rows = makeStelePortraitRows();
      S.portraitNpc.stele = { img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length };
    }
    const stone = makeBirdmanStonePortrait();
    if (stone) S.portraitNpc.birdman_stone = stone;
  }
  // 装备图标来自 js/items.js 的 window.ITEMS（可用 equipEditor.html 可视化编辑）：G.SPR.itemIcon[id] = { img, white, w, h }
  S.itemIcon = {};
  for (const d of (window.ITEMS || [])) {
    const rows = d.icon;
    if (Array.isArray(rows) && rows.length && rows[0]) S.itemIcon[d.id] = { img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length };
  }
  // 道具图标来自 js/props.js 的 window.PROPS（铁砧 / 铁块 / 怪物精华…）：G.SPR.propIcon[id] = { img, white, w, h }
  S.propIcon = {};
  for (const d of (window.PROPS || [])) {
    const rows = d.icon;
    if (Array.isArray(rows) && rows.length && rows[0]) S.propIcon[d.id] = { img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length };
  }
  const TAU = Math.PI * 2;
  const DASH_TIME = 0.2;     // 冲刺持续时间（240px/s × 0.2s ≈ 48px，外加惯性）
  const DASH_DMG = 2;        // 冲刺撞击伤害
  const DASH_PAD = 7;        // 冲刺撞击判定的外扩像素
  const SWING_HALF = 1.2;    // 挥砍弧半角（约 69°）
  const SWING_T = 0.16;      // 普通攻击（左键）单次时长
  const SWING_CD = 0.26;     // 普通攻击冷却（骑士 / 浪人）
  const SWING_CD_P = 0.34;   // 公主的普通攻击冷却（稍慢一些）
  const REACH = 28;          // 骑士挥剑判定半径
  const SWING_KB = 0.2;      // 公主普通攻击（长枪刺击/横劈）的击退倍率（比默认击退短很多）
  const GRAV = 640;          // 重力加速度
  const JUMP_V = 185;        // 起跳初速度（最高约 27px）
  const DASH_RECHARGE = JUMP_V / GRAV;   // 在地面用完冲刺次数后要等的时间 ≈ 从跳跃最高点落到地面的时间（约 0.29 秒）
  const P_HZ = 13;           // 主角身体占用的 z 区间高度
  const ULT_T = 0.28;        // 终结突刺（Q）时长
  const SLIDE_T = 0.18;      // 冲过岩石却停在岩石上时，滑回起冲一侧的时长
  const PIT_FALL_T = 0.55;   // 掉进洞穴深坑的掉落动画时长（播完再扣 1 颗心并回到安全点）
  const PUSH_T = (G.world && G.world.PUSH_T) || 0.3;   // 推圆石移动一格的时长（和 world.js 的 PUSH_T 一致）
  const PARRY_T = 0.22;      // 武士道指环：按下左键后的格挡窗口
  const PARRY_FX = 0.28;     // 十字斩特效时长
  const PRAY_T = 3;          // 祈祷蓄力时长（秒）
  const PRAY_COST = 5;       // 祈祷消耗的冲刺能量
  const FLAME_COST = 1;      // 火焰弹消耗的冲刺能量
  const FLAME_SPEED = 250;   // 火焰弹速度（像素/秒）
  const FLAME_R = 7;         // 火焰弹命中半径
  const FLAME_MARGIN = 10;   // 火焰弹射程比当前可见区域边缘再短一点（像素）
  const FLAME_MUZZLE = 8;    // 火焰弹发射点：主角前方 8px（瞄准线也按这个枪口计算）
  const ULT_REACH = 76;      // 终结突刺完全伸出时枪尖到主角的距离（判定 tipD = 26 + 50，绘制 len + 7 = 19 + 50 + 7）
  const SHURIKEN_SPEED = 330; // 浪人「螺旋手里剑」飞行速度（像素/秒）
  const SHURIKEN_LIFE = 1.8;  // 螺旋手里剑存活时长（秒）
  const SHURIKEN_MUZZLE = 8;  // 螺旋手里剑发射点：主角前方 8px
  const REGEN_T = 15;        // 钢铁之心回血间隔（秒）
  const AOE_R = 46;          // 十字斩 / 荆棘的作用半径
  const AIR_HIT_PAD = 4;     // 空中敌人（黄蜂 / 魔眼 / 蝙蝠等）额外受击余量（像素）：影子 + 浮空本体双判定之外再略微放宽
  // 黑骑士（knight 模板）挥砍攻击：蓄力 → 挥砍 → 硬直
  const KNIGHT_WINDUP = 0.45, KNIGHT_SLASH = 0.24, KNIGHT_REST = 0.55, KNIGHT_REACH = 32, KNIGHT_HALF = 1.15;
  // 咏唱者（caster 模板）：保持中距离 → 蓄力 → 向四周放射一圈慢速弹丸 → 收招
  const CAST_WINDUP = 0.6, CAST_REST = 0.8, CAST_SHOTS = 8, CAST_SPEED = 62;
  // 突刺者（lunge 模板）：短蓄力 → 固定距离直线突刺（撞墙自晕）→ 硬直
  const LUNGE_WINDUP = 0.5, LUNGE_SPEED = 260, LUNGE_DIST = 74, LUNGE_REST = 0.7;
  // 自爆者（bomber 模板）：贴近 → 点引信（闪烁 + 范围预警）→ 爆炸（自身走正常死亡/掉落结算）
  const BOMB_FUSE = 0.6, BOMB_R = 30, BOMB_DMG = 2;
  // 盾卫（shield 模板）：举盾推进（正面减伤）→ 近身蓄力盾击 → 收盾硬直（破绽）
  const SHIELD_WINDUP = 0.4, SHIELD_BASH = 0.22, SHIELD_REST = 0.75, SHIELD_REACH = 26, SHIELD_HALF = 1.0;
  // 章鱼怪（octopus 模板）：只在水面活动，主角靠近时游向安全水域，拉开距离后喷石头
  // 逃离能力削弱：更晚开始后撤（38，原 46）、更早停下（50，原 62），后撤游速倍率也更低（1.35，原 1.75）
  const OCTO_FLEE_DIST = 38, OCTO_SAFE_DIST = 50, OCTO_SPIT_T = 0.32, OCTO_STONE_SPEED = 80, OCTO_SWIM = 1.35;
  const OCTO_STONE_LIFE = 3.2 * 2 / 3;   // 石头飞行距离比原来（3.2 秒 × 80）减少 1/3，约 170.7px
  const OCTO_STONE_RANGE = OCTO_STONE_SPEED * OCTO_STONE_LIFE;
  const WATER_SINK = 0.75;   // 身体区域落在水面上的比例达到这个值才算“落水”（只在岸边沾到一点水不算）
  const WATER_INV_T = 2.0;       // 落水扣血后的无敌时间（普通受击为 1 秒）
  const WATER_SHORE_MARGIN = 8;  // 落水复活点周围希望留出的干地余量（像素）
  const WATER_SHORE_STEP = 4;    // 复活点朝远离落水方向逐级内移的步长
  const WATER_SHORE_MAX = 24;    // 复活点最远内移距离（再远找不到合适位置就退回原安全点）
  const FALL_GUARD_DOT = 0.5;    // 复位保护：当前方向与掉落时方向的夹角超过 60° 就算“换了方向”，解除保护
  const BUBBLE_N = 2;        // 珍珠头冠：每次攻击（普攻 / 冲刺 / 终结突刺，空挥或命中）都只冒 2 个泡泡

  function angDiff(a, b) {
    let d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  // 敌人的受击中心：地面敌人只有本体 / 影子重合的一个点；空中敌人同时返回地面投影（影子上方）
  // 与浮空本体（e.y - e.z）两个点，和火焰弹的 groundHit / airHit 双重判定一致。
  // 普通攻击、冲刺、终结突刺、十字斩 / 荆棘、手里剑、火焰弹都共用这个列表。
  function enemyHitPoints(e) {
    if (!e) return [];
    if (e.t && e.t.air) return [{ x: e.x, y: e.y }, { x: e.x, y: e.y - (e.z || 0) }];
    return [{ x: e.x, y: e.y }];
  }

  // 章鱼怪后退方向：在周围 16 个方向里挑“更远离主角、周围水面更开阔”的可走水域；找不到就返回 null
  function octopusRetreatDir(e, p) {
    let best = null, bestScore = -Infinity;
    for (const R of [22, 11]) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const ux = Math.cos(a), uy = Math.sin(a);
        const tx = e.x + ux * R, ty = e.y + uy * R;
        if (G.world.collides({ x: tx, y: ty, w: e.w, h: e.h, z: 0, floor: e.floor || 0, waterOnly: true })) continue;
        let open = 0;
        for (let j = 0; j < 8; j++) {
          const b = (j / 8) * TAU;
          if (G.world.isWater(tx + Math.cos(b) * 10, ty + Math.sin(b) * 10)) open++;
        }
        const score = Math.hypot(p.x - tx, p.y - ty) + open * 5;
        if (score > bestScore) { bestScore = score; best = { x: ux, y: uy }; }
      }
      if (best) break;
    }
    return best;
  }

  // 从点 (x,y) 沿方向到相机可见区域边缘的距离（像素）：用于技能射程 / 瞄准线
  function viewEdgeRange(x, y, dx, dy) {
    const sx = x - G.world.cam.x, sy = y - G.world.cam.y;
    let r = Infinity;
    if (dx > 0.0001) r = Math.min(r, (G.W - sx) / dx);
    else if (dx < -0.0001) r = Math.min(r, sx / -dx);
    if (dy > 0.0001) r = Math.min(r, (G.H - sy) / dy);
    else if (dy < -0.0001) r = Math.min(r, sy / -dy);
    if (!isFinite(r)) r = 0;
    return r;
  }
  // 火焰弹的射程：从枪口沿方向到相机可见区域边缘的距离，再向内收 FLAME_MARGIN 像素
  function flameRange(x, y, dx, dy) {
    return Math.max(0, viewEdgeRange(x, y, dx, dy) - FLAME_MARGIN);
  }
  const ease = (t) => 1 - (1 - t) * (1 - t);

  // Bresenham 像素直线，保证任意角度都是硬边像素
  function pxLine(x0, y0, x1, y1, color) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = color;
    for (let n = 0; n < 200; n++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // ---------------- 粒子 ----------------
  const P = (G.particles = { list: [] });
  P.burst = function (x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = (o.speed || 60) * (0.35 + Math.random() * 0.9);
      const life = (o.life || 0.35) * (0.6 + Math.random() * 0.7);
      const color = Array.isArray(o.color) ? o.color[(Math.random() * o.color.length) | 0] : o.color;
      P.list.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: life, max: life, color: color, size: o.size || 1
      });
    }
  };
  // 泡泡（珍珠头冠特效）：带白色高光的蓝白圆泡泡，从命中点缓缓升起、左右摇摆，寿命结束时破掉
  P.bubbles = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 16 + Math.random() * 30;
      const life = 0.62 + Math.random() * 0.48;
      P.list.push({
        kind: 'bubble', x: x + (Math.random() * 12 - 6), y: y + (Math.random() * 8 - 4),
        vx: Math.cos(a) * sp * 0.7, vy: -Math.abs(Math.sin(a)) * sp - 14,
        life: life, max: life, r: Math.random() < 0.5 ? 3 : 2,
        wob: Math.random() * TAU, pop: 0
      });
    }
  };
  // 泡泡像素图案：'#' 轮廓（亮蓝）、'w' 高光（白，左上角小块）；索引 = 半径
  const BUBBLES = {
    2: ['.###.', '#ww.#', '#w..#', '#...#', '.###.'],
    3: ['..###..', '.#ww.#.', '#w....#', '#.....#', '#.....#', '.#...#.', '..###..']
  };
  P.update = function (dt) {
    const drag = Math.pow(0.02, dt);
    for (let i = P.list.length - 1; i >= 0; i--) {
      const p = P.list[i];
      p.life -= dt;
      if (p.kind === 'bubble') {
        if (p.life <= 0) { p.pop = 0.14; p.kind = 'pop'; p.max = p.pop; p.life = p.pop; p.x += Math.sin(p.wob) * 4; continue; }
        p.vy += (-24 - p.vy) * Math.min(1, 3.2 * dt);          // 浮力：很快变成缓慢匀速上浮
        p.vx *= Math.pow(0.06, dt);
        p.x += (p.vx + Math.sin(p.life * 9 + p.wob) * 14) * dt;  // 左右摇摆
        p.y += p.vy * dt;
        continue;
      }
      if (p.life <= 0) { P.list.splice(i, 1); continue; }
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  };
  P.draw = function (cam) {
    for (const p of P.list) {
      if (p.kind === 'bubble' || p.kind === 'pop') {
        const px = Math.round(p.x - cam.x), py = Math.round(p.y - cam.y);
        if (p.kind === 'pop') {
          // 破泡：向四周溅开的小白点
          const k = 1 - p.life / p.max;                // 0 → 1
          const d = Math.round(2 + k * 5);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(px - d, py - d + 1, 2, 2); ctx.fillRect(px + d - 1, py - d + 1, 2, 2);
          ctx.fillRect(px - d, py + d - 1, 2, 2); ctx.fillRect(px + d - 1, py + d - 1, 2, 2);
          continue;
        }
        const rows = BUBBLES[p.r] || BUBBLES[2], size = rows.length;
        const bx = px - (size - 1) / 2, by = py - (size - 1) / 2;
        ctx.globalAlpha = p.life < 0.16 ? Math.max(0.3, p.life / 0.16) : 1;
        for (let j = 0; j < size; j++) {
          for (let i = 0; i < size; i++) {
            const ch = rows[j][i];
            if (ch === '.') continue;
            ctx.fillStyle = ch === 'w' ? '#ffffff' : '#6fd4ff';
            ctx.fillRect(bx + i, by + j, 1, 1);
          }
        }
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.fillStyle = p.color;
      const s = p.life / p.max < 0.35 && p.size > 1 ? p.size - 1 : p.size;
      ctx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), s, s);
    }
  };

  // ---------------- 剑与挥砍弧光 ----------------
  function drawSword(px, py, ang, len) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const hx = px + dx * 5, hy = py + dy * 5;        // 护手
    const tx = hx + dx * len, ty = hy + dy * len;    // 剑尖
    const bx = hx - dx * 3, by = hy - dy * 3;        // 柄尾
    for (const o of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      pxLine(hx + o[0], hy + o[1], tx + o[0], ty + o[1], PAL.k);
      pxLine(bx + o[0], by + o[1], hx + o[0], hy + o[1], PAL.k);
    }
    pxLine(hx, hy, tx, ty, PAL.s);
    pxLine(hx + dx * (len - 4), hy + dy * (len - 4), tx, ty, PAL.w);
    pxLine(bx, by, hx, hy, PAL.T);
    pxLine(hx - dy * 2, hy + dx * 2, hx + dy * 2, hy - dx * 2, PAL.y);
  }

  // 骑士长枪：短木杆（杆尾只在手后露 2px）+ 银色小锥形护手 + 银白枪头
  function drawSpear(px, py, ang, len) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const bx = px - dx * 2, by = py - dy * 2;            // 杆尾
    const hx = px + dx * len, hy = py + dy * len;        // 枪头根部（护手前沿）
    const tx = hx + dx * 7, ty = hy + dy * 7;            // 枪尖
    const gx = -dy, gy = dx;                             // 垂直于枪杆的方向
    // 枪杆
    for (const o of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      pxLine(bx + o[0], by + o[1], hx + o[0], hy + o[1], PAL.k);
    }
    pxLine(bx, by, hx, hy, PAL.T);
    pxLine(bx + dx, by + dy, hx, hy, PAL.t);
    // 枪头
    for (const o of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      pxLine(hx + o[0], hy + o[1], tx + o[0], ty + o[1], PAL.k);
    }
    pxLine(hx, hy, tx, ty, PAL.s);
    pxLine(hx + dx * 3, hy + dy * 3, tx, ty, PAL.w);
    // 护手：银色小锥形，靠枪杆一侧最宽，往枪头方向收成尖
    const lx = hx - dx * 3 - gx * 3, ly = hy - dy * 3 - gy * 3;  // 底边左后角
    const rx = hx - dx * 3 + gx * 3, ry = hy - dy * 3 + gy * 3;  // 底边右后角
    for (const o of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      pxLine(lx + o[0], ly + o[1], rx + o[0], ry + o[1], PAL.k);
      pxLine(lx + o[0], ly + o[1], hx + o[0], hy + o[1], PAL.k);
      pxLine(rx + o[0], ry + o[1], hx + o[0], hy + o[1], PAL.k);
    }
    for (let i = 0; i <= 2; i++) {
      const cx = hx - dx * i, cy = hy - dy * i;
      const hw = 0.8 + i * 1.1;
      pxLine(cx - gx * hw, cy - gy * hw, cx + gx * hw, cy + gy * hw, i >= 1 ? PAL.s : PAL.S);
    }
  }

  // 挥砍月牙：逐像素按极坐标判定，保证硬边像素观感
  function drawSlash(px, py, aim, p, dir) {
    const R = 28;
    const head = -SWING_HALF + 2 * SWING_HALF * ease(p);
    const span = 1.75 * (1 - p * p * p * 0.85);
    const tail = head - span;
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y);
        if (d > R || d < 6) continue;
        const rel = dir * angDiff(Math.atan2(y, x), aim);
        if (rel < tail || rel > head) continue;
        const u = (rel - tail) / span;            // 0 = 尾，1 = 头
        if (d < R - 12 * Math.pow(u, 0.8)) continue;
        ctx.fillStyle = d >= R - 2 ? PAL.w : d >= R - 5 ? PAL.y : PAL.s;
        ctx.fillRect(Math.round(px) + x, Math.round(py) + y, 1, 1);
      }
    }
  }

  // ---------------- 主角 ----------------
  class Player {
    constructor(x, y) {
      this.x = x; this.y = y; this.w = 8; this.h = 6;
      this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      this.z = 0; this.vz = 0;
      this.isPlayer = true;
      this.air = false;
      this.visSurf = 0;                                 // 平滑后的视觉台面高度，避免上下高台时瞬移
      this.safeX = x; this.safeY = y; this.safeZ = 0;   // 最近一次站立的安全点（落水后从这里再往内陆挪一点复活）
      // 落水 / 落坑复位后的“按原方向不会立刻再掉进去”保护：noHazard 为 true 时水面 / 深坑暂时当墙（见 world.collides）
      this.fallGuard = false; this.fallGuardX = 0; this.fallGuardY = 0; this.noHazard = false;
      this.fallGuardHX = 0; this.fallGuardHY = 0; this.fallGuardRX = 0; this.fallGuardRY = 0;
      this.fallGuardToward = false;
      this.lastMoveX = 0; this.lastMoveY = 0;
      this.pitGuardX = 0; this.pitGuardY = 0;
      this.hp = 5; this.maxHp = 5; this.inv = 0;
      this.facing = Math.PI / 2;
      this.aim = Math.PI / 2;      // 普通攻击方向
      this.swingDir = 1;
      this.swingT = 0; this.swingCd = 0; this.swingHit = new Set();
      this.hero = 0;               // 0 = 浪人（模板 'ronin'），1 = 公主（模板 'princess'）；由 recalc 从 HEROES 数据里同步
      this.tmpl = 'ronin';         // 行为模板：'princess' / 'ronin'
      this.spr = null;             // 该主角的精灵帧集合（js/heroes.js 烘焙）
      this.thrust = 0;             // 公主突刺进度（0..1）
      this.dashTime = DASH_TIME;   // 冲刺持续时间（飞马靴加长）
      this.dmg = DASH_DMG;         // 攻击力（基础 + 装备）
      this.canAttack = true;       // 公主未装备武器时不能普通攻击（recalc 里按 eq.weapon 设置）
      // ---- 装备系统（公主；骑士也走同一套数据，只是初始背包为空） ----
      this.canDash = true;         // 公主需通过冲刺试炼解锁
      this.canWalkWater = false;   // 三叉戟
      this.speed = 94;             // 移动速度（风之靴加成）
      this.f = {};                 // 已穿戴装备汇总出的效果标记
      this.thornDmg = 0;           // 荆冠反伤
      this.bag = [];               // 已拥有的装备 id
      this.eq = {};                // 各部位当前穿戴的装备 id（null = 空）
      this.sweep = false;          // 本次普通攻击为「横劈」（单刃枪 + 能量）
      this.parryT = 0;             // 武士道指环格挡窗口
      this.parryFx = 0;            // 十字斩特效计时
      this.ultiT = 0; this.ultiAim = 0; this.ultiHit = new Set();
      this.prayT = 0;              // 祈祷蓄力进度
      this.regenT = 0;             // 钢铁之心回血计时
      this.stealthT = 0;           // 浪人「潜行刺杀」剩余隐身时间
      this.hitSet = new Set();
      this.dashT = 0; this.ddx = 0; this.ddy = 0;
      this.maxDash = 1; this.dashLeft = 1; this.dashCd = 0;   // 连续冲刺次数：可用次数 / 剩余次数 / 地面冷却计时（由 game.js 的 recalc / applyAbilities 设置）
      this.dashX = x; this.dashY = y;              // 本轮冲刺的起点（被岩石挡落时滑回这里）
      this.slideT = 0; this.slideX0 = 0; this.slideY0 = 0; this.slideZ0 = 0; this.slideX1 = 0; this.slideY1 = 0;
      this.pitT = 0; this.pitX = 0; this.pitY = 0;   // 掉进洞穴深坑的掉落动画计时（>0 时正在往下掉，不接受操作）
      this.pushT = 0; this.pushDx = 0; this.pushDy = 0; this.pushX0 = 0; this.pushY0 = 0;   // 推圆石的动画计时（>0 时主角和圆石一起滑一格，不接受操作）
      this.onStairs = false; this.stairTx = 0; this.stairRun = null;   // 楼梯状态：onStairs=true 时人正在楼梯上（W/S 手动上下爬）；stairTx 楼梯列；stairRun 这一列连续楼梯的范围与两端出口
      this.walkT = 0; this.trail = [];
    }

    dirName() {
      const a = this.facing;
      if (a > -Math.PI / 4 && a <= Math.PI / 4) return 'right';
      if (a > Math.PI / 4 && a <= (3 * Math.PI) / 4) return 'down';
      if (a > (-3 * Math.PI) / 4 && a <= -Math.PI / 4) return 'up';
      return 'left';
    }

    update(dt, game) {
      // 剧情对话期间由 game.ui 暂停整个游戏；底部提示显示时也锁住操作，避免主角在提示 / 字幕下继续走动
      const inp = (game.playerLocked || game.tip) ? LOCKED_INP : G.input;
      const F = this.f || {};
      this.inv = Math.max(0, this.inv - dt);
      if (this.dashT > 0) this.dashT = Math.max(0, this.dashT - dt);
      // 连续冲刺次数：次数用完后回满——在空中用完的要落地（落地判定里回满）；在地面用完的要等 DASH_RECHARGE（≈ 从跳跃最高点落到地面的时间）
      if (this.dashT <= 0 && this.dashLeft <= 0 && this.z <= G.world.surface(this) + 0.01) {
        if (this.dashCd > 0) {
          this.dashCd = Math.max(0, this.dashCd - dt);
          if (this.dashCd <= 0) this.dashLeft = this.maxDash;
        } else {
          this.dashLeft = this.maxDash;   // 空中冲刺用完、落地后：立即回满
        }
      }
      this.swingCd = Math.max(0, this.swingCd - dt);
      if (this.swingT > 0) this.swingT = Math.max(0, this.swingT - dt);
      if (this.ultiT > 0) this.ultiT = Math.max(0, this.ultiT - dt);
      this.parryT = Math.max(0, this.parryT - dt);
      this.parryFx = Math.max(0, this.parryFx - dt);
      this.stealthT = Math.max(0, this.stealthT - dt);

      // 岩石上方不能停留：冲过岩石却停在岩石上 → 滑到最近的可站立地面（滑落期间不接受操作）
      if (this.slideT > 0) {
        this.slideT = Math.max(0, this.slideT - dt);
        const k = ease(1 - this.slideT / SLIDE_T);
        this.x = this.slideX0 + (this.slideX1 - this.slideX0) * k;
        this.y = this.slideY0 + (this.slideY1 - this.slideY0) * k;
        this.z = this.slideZ0 * (1 - k);
        this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0; this.vz = 0;
        this.walkT = 0;
        this.inv = Math.max(this.inv, 0.05);
        if (this.slideT <= 0) {
          this.z = 0; this.air = false;
          this.safeX = this.x; this.safeY = this.y; this.safeZ = 0;
        }
        return;
      }

      // 推圆石：推石头期间不接受操作，主角朝推的方向滑一格（和圆石同步；圆石本体的滑动在 world.updatePushStones 里推进）
      if (this.pushT > 0) {
        this.pushT = Math.max(0, this.pushT - dt);
        const k = 1 - this.pushT / PUSH_T;
        this.x = this.pushX0 + this.pushDx * 16 * k;
        this.y = this.pushY0 + this.pushDy * 16 * k;
        this.vx = this.pushDx * (16 / PUSH_T); this.vy = this.pushDy * (16 / PUSH_T);
        this.kx = 0; this.ky = 0;
        this.walkT += dt;
        if (this.pushT <= 0) {
          this.x = this.pushX0 + this.pushDx * 16;
          this.y = this.pushY0 + this.pushDy * 16;
          this.vx = 0; this.vy = 0;
          this.walkT = 0;
        }
        return;
      }

      // 掉进洞穴深坑：正在下落的动画（整张精灵往坑里缩下去，不接受操作）；动画播完后扣 1 颗心并回到最近的安全点
      if (this.pitT > 0) {
        this.pitT = Math.max(0, this.pitT - dt);
        this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
        this.walkT = 0;
        if (this.pitT <= 0) this.finishPitFall(game);
        return;
      }

      // 提示刚出现时立即停下：清掉移动惯性 / 残余冲刺，提示期间不能继续滑行
      if (game.tip) {
        this.dashT = 0;
        this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      }
      let mx = inp.axisX(), my = inp.axisY();
      const ml = Math.hypot(mx, my);
      this.updateFallGuard(mx, my, ml);
      // 楼梯：站在楼梯南侧朝北走（爬上去）或北侧朝南走（爬下去）→ 进入楼梯状态（打断挥击 / 冲刺 / 祈祷等）；
      // 之后由玩家按 W/S 手动上下爬（速度同地面行走），楼梯上不能攻击 / 冲刺 / 跳跃
      if (!this.onStairs && this.dashT <= 0 && this.ultiT <= 0 && ml > 0 && Math.abs(mx) < 0.5 && Math.abs(my) > 0.5 && G.world.findClimb) {
        const gz0 = G.world.surface(this);
        if (this.z <= gz0 + 0.01 && this.vz <= 0) {
          const cdir = my < 0 ? -1 : 1;
          const cl = G.world.findClimb(this, cdir);
          if (cl) {
            this.onStairs = true;
            this.stairTx = cl.tx;
            this.stairRun = G.world.stairsBounds(cl.tx, cl.ty);
            this.facing = -Math.PI / 2;   // 背对镜头（朝上）
            this.vx = 0; this.vy = 0;
            this.kx = 0; this.ky = 0; this.vz = 0;
            this.dashT = 0; this.swingT = 0; this.ultiT = 0; this.prayT = 0; this.parryT = 0;
            this.trail.length = 0;
            this.walkT = 0;
            this.air = false;
          }
        }
      }
      if (this.onStairs) {
        // 楼梯上：只响应 W/S（上下爬），速度和地面行走一样（this.speed），x 对齐到楼梯列中心，始终背对镜头（朝上）；
        // 走到楼梯尽头可站立的地面 / 高台（出口）就自然落位结束，尽头被挡住就停在最边上的楼梯格
        const TT = G.TILE;
        const colX = (this.stairTx + 0.5) * TT;
        const dxs = colX - this.x, mxs = 160 * dt;
        this.x += dxs > mxs ? mxs : dxs < -mxs ? -mxs : dxs;
        const R = this.stairRun;
        const upY = R.topExit ? R.topExit.y : (R.top + 0.5) * TT;
        const dnY = R.botExit ? R.botExit.y : (R.bot + 0.5) * TT;
        let ny = this.y;
        if (my < -0.5) ny -= this.speed * dt;
        else if (my > 0.5) ny += this.speed * dt;
        if (ny < upY) ny = upY;
        if (ny > dnY) ny = dnY;
        let done = null;
        if (R.topExit && ny <= R.topExit.y) done = R.topExit;
        else if (R.botExit && ny >= R.botExit.y) done = R.botExit;
        const moved = ny !== this.y;
        this.y = ny;
        this.facing = -Math.PI / 2;
        this.vx = 0; this.vy = moved ? (my < 0 ? -this.speed : this.speed) : 0;
        this.kx = 0; this.ky = 0; this.vz = 0;
        if (moved) this.walkT += dt;
        if (done) {
          this.x = colX; this.y = done.y;
          this.onStairs = false; this.stairRun = null;
          this.vx = 0; this.vy = 0; this.walkT = 0;
          this.z = done.z || 0;
          this.visSurf = this.z;
          this.vz = 0; this.air = false;
          this.safeX = this.x; this.safeY = this.y; this.safeZ = this.z;
        }
        return;
      }
      if (ml > 0) {
        mx /= ml;
        my /= ml;
        this.facing = Math.atan2(my, mx);
        this.lastMoveX = mx; this.lastMoveY = my;
      } else {
        this.lastMoveX = 0; this.lastMoveY = 0;
      }
      // 手柄瞄准：按住 LT/RT 时右摇杆控制朝向（技能 / 攻击方向），左摇杆仍可移动
      const gpAim = inp.gamepadAimAngle();
      if (gpAim !== null) this.facing = gpAim;
      // 鼠标在画布上活动过时，主角平时也朝光标方向；移动不再覆盖这个朝向。
      // 手柄瞄准（上面）和锁定输入期间 aimAngle 返回 null / 手柄角度，不会破坏原有手柄操作。
      const cursorAim = inp.aimAngle(this.x, this.y - 4, G.world.cam);
      if (cursorAim !== null) this.facing = cursorAim;
      if (this.swingT > 0 && this.ultiT <= 0) this.facing = this.aim;   // 挥击期间面向攻击方向

      // 冲刺：朝光标方向（光标未进过画布时退回移动方向），霸体 + 免伤，撞到敌人造成伤害
      // 公主初始不会冲刺，需通过冲刺试炼解锁（canDash）；连续冲刺次数 = dashLeft（初始 1 次，解锁「连续冲刺」能力后 2 次）
      if (inp.dashPressed() && this.canDash && this.dashT <= 0 && this.ultiT <= 0 && this.dashLeft > 0) {
        let ang = inp.dashAngle();   // 手柄右摇杆：朝右摇杆方向冲刺
        if (ang === null) ang = inp.aimAngle(this.x, this.y - 4, G.world.cam);
        if (ang === null) ang = ml > 0 ? Math.atan2(my, mx) : this.facing;
        this.ddx = Math.cos(ang);
        this.ddy = Math.sin(ang);
        this.dashX = this.x;
        this.dashY = this.y;
        this.swingDir = -this.swingDir;
        this.swingT = 0;
        this.dashT = this.dashTime;
        this.dashLeft--;
        this.dashCd = (this.dashLeft <= 0 && this.z <= G.world.surface(this) + 0.01) ? DASH_RECHARGE : 0;   // 地面用完最后一次 → 等冷却；空中用完 → 等落地
        this.inv = Math.max(this.inv, this.dashTime + 0.1);
        this.hitSet.clear();
        this.clearFallGuard();   // 主动冲刺 = 新的操作：解除复位后的防再入保护，落地时仍按正常规则判定落水 / 落坑
        G.audio.dash();
        G.particles.burst(this.x, this.y + 3, 6, { speed: 40, life: 0.3, color: [PAL.e, PAL.E] });
        // 珍珠头冠：冲刺（不管有没有撞到敌人）冒 2 个泡泡
        if (F.bubbles) G.particles.bubbles(this.x + this.ddx * 8, this.y - 5 + this.ddy * 6, BUBBLE_N);
      }

      // 普通攻击（左键）：朝光标方向；伤害与冲刺一致（骑士挥剑弧斩，公主长枪刺击）
      // 钢铁之心：无法使用普通攻击；武士道指环：按下左键后短暂进入格挡窗口；公主没有武器（canAttack=false）时也不能攻击
      if (inp.attackPressed() && this.canAttack !== false && this.swingCd <= 0 && this.dashT <= 0 && this.ultiT <= 0) {
        if (F.steel) {
          G.audio.hit();
        } else {
          let ang = inp.aimAngle(this.x, this.y - 4, G.world.cam);
          if (ang === null) ang = this.facing;
          this.aim = ang;
          this.facing = ang;
          // 单刃枪：公主的普通攻击变为「横劈」，消耗 1 点冲刺能量，攻击力再 +2（能量不足则仍是普通突刺）
          this.sweep = this.tmpl === 'princess' && !!F.sweep && game.energy >= 1;
          if (this.sweep) game.energy -= 1;
          this.swingT = SWING_T;
          this.swingCd = this.tmpl === 'princess' ? SWING_CD_P : SWING_CD;
          this.swingDir = -this.swingDir;
          this.swingHit.clear();
          if (F.bushi) this.parryT = PARRY_T;
          this.prayT = 0;
          G.audio.swing();
          // 珍珠头冠：每次挥击（不论是否命中、空挥也算）都只从身前冒 2 个泡泡（命中 / 击杀不再额外增加）
          if (F.bubbles) G.particles.bubbles(this.x + Math.cos(ang) * 10, this.y - 5 + Math.sin(ang) * 6, BUBBLE_N);
        }
      }

      // 浪人：E「潜行刺杀」→ 消耗 3 点冲刺能量，5 秒内敌人看不到浪人并失去仇恨
      if (inp.skillEPressed() && F.stealth && this.stealthT <= 0 && this.dashT <= 0 && this.ultiT <= 0 && game.energy >= 3) {
        game.energy -= 3;
        this.stealthT = 5;
        for (const e of game.enemies) {
          e.aggro = false;
          if (e.ai === 'brute' || e.ai === 'knight' || e.ai === 'caster' || e.ai === 'lunge' || e.ai === 'bomber' || e.ai === 'shield') e.state = 'chase';
          else if (e.ai === 'wasp' || e.ai === 'eye') e.state = 'hover';
          else if (e.ai === 'octopus') { e.state = 'float'; e.fleeing = false; e.cd = 1.2; }
        }
        G.audio.wave();
        G.particles.burst(this.x, this.y - 4, 16, { speed: 60, life: 0.5, color: [PAL.d, PAL.E, PAL.S], size: 2 });
      }
      if (this.stealthT > 0 && Math.random() < 0.3) {
        G.particles.burst(this.x + (Math.random() * 10 - 5), this.y - 2 - Math.random() * 6, 1, { speed: 10, life: 0.45, color: [PAL.d, PAL.E, PAL.S] });
      }

      // 火焰挂坠：E「火焰弹」向光标方向发射，消耗 1 点冲刺能量；伤害 = 当前攻击力
      // 射程为当前可见区域边缘再向内收一点，抵达边缘后熄灭
      if ((inp.skillEKeyboardPressed() || inp.skillEGamepadReleased()) && F.flame && this.dashT <= 0 && this.ultiT <= 0 && game.energy >= FLAME_COST) {
        let ang = inp.aimAngle(this.x, this.y - 4, G.world.cam);
        if (ang === null) ang = this.facing;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const mx = this.x + dx * FLAME_MUZZLE, my = this.y - 4 + dy * FLAME_MUZZLE;
        const range = flameRange(mx, my, dx, dy);
        if (range > 0) {
          game.energy -= FLAME_COST;
          this.facing = ang;
          game.fireballs.push({
            x: mx, y: my, dx: dx, dy: dy, t: 0, dist: 0,
            range: range, speed: FLAME_SPEED, hitR: FLAME_R,
            dmg: Math.max(0, this.dmg),
            z: G.world.surface(this) + 8
          });
          G.audio.shoot();
          G.particles.burst(mx, my, 6, { speed: 36, life: 0.26, color: [PAL.r, PAL.o, PAL.y, PAL.w] });
        }
      }

      // 按 Q 释放技能（需 5 点冲刺能量）：
      // 终极戒指「终结突刺」= 近身光刃，伤害 = 攻击力 × 2；浪人「螺旋手里剑」= 远程巨型手里剑，伤害 5，穿过整个屏幕
      if (inp.ultimatePressed() && this.ultiT <= 0 && this.dashT <= 0 && game.energy >= 5) {
        if (F.ulti) {
          let ang = inp.aimAngle(this.x, this.y - 4, G.world.cam);
          if (ang === null) ang = this.facing;
          game.energy -= 5;
          this.ultiT = ULT_T;
          this.ultiAim = ang;
          this.facing = ang;
          this.ultiHit.clear();
          this.swingT = 0;
          this.prayT = 0;
          G.audio.dash();
          G.audio.wave();
          game.shake(3);
          // 珍珠头冠：终结突刺（不管有没有命中）冒 2 个泡泡
          if (F.bubbles) G.particles.bubbles(this.x + Math.cos(ang) * 10, this.y - 5 + Math.sin(ang) * 6, BUBBLE_N);
        } else if (F.shuriken) {
          let ang = inp.aimAngle(this.x, this.y - 4, G.world.cam);
          if (ang === null) ang = this.facing;
          game.energy -= 5;
          this.facing = ang;
          this.swingT = 0;
          game.thrown.push({ x: this.x + Math.cos(ang) * SHURIKEN_MUZZLE, y: this.y - 4 + Math.sin(ang) * SHURIKEN_MUZZLE, ang: ang, t: 0, life: SHURIKEN_LIFE, speed: SHURIKEN_SPEED, hit: new Set() });
          G.audio.swing();
          G.audio.dash();
          game.shake(3);
          G.particles.burst(this.x + Math.cos(ang) * 8, this.y - 4 + Math.sin(ang) * 8, 10, { speed: 60, life: 0.35, color: [PAL.s, PAL.w, PAL.S] });
        }
      }

      // 修女长裙「祈祷」：按住 E 蓄力 3 秒，消耗 5 点冲刺能量，回复 1 颗心
      if (F.pray && inp.prayHeld() && this.hp < this.maxHp && game.energy >= PRAY_COST && this.dashT <= 0 && this.ultiT <= 0) {
        this.prayT += dt;
        if (Math.random() < 0.25) {
          G.particles.burst(this.x + (Math.random() * 12 - 6), this.y - 4, 1, { speed: 14, life: 0.55, color: [PAL.y, PAL.w, '#fff3c0'] });
        }
        if (this.prayT >= PRAY_T) {
          this.prayT = 0;
          game.energy -= PRAY_COST;
          this.hp = Math.min(this.maxHp, this.hp + 1);
          G.audio.heal();
          G.particles.burst(this.x, this.y - 6, 18, { speed: 58, life: 0.6, color: [PAL.y, PAL.w, '#fff3c0'], size: 2 });
        }
      } else {
        this.prayT = 0;
      }

      // 钢铁之心：每 15 秒回复 1 颗心
      if (F.steel) {
        this.regenT += dt;
        if (this.regenT >= REGEN_T) {
          this.regenT = 0;
          if (this.hp < this.maxHp) {
            this.hp++;
            G.audio.heal();
            G.particles.burst(this.x, this.y - 6, 14, { speed: 50, life: 0.55, color: ['#ff9a9a', PAL.r, PAL.w], size: 2 });
          }
        }
      } else {
        this.regenT = 0;
      }

      const gz = G.world.surface(this);   // 脚下支撑高度：地面 0、岩石顶或高台高度
      // 视觉台面高度只跟随高台并做平滑过渡：越过高台边缘时不会在一帧内跳 16px
      const dv = G.world.visHeight(this) - this.visSurf, mv = 220 * dt;
      this.visSurf += dv > mv ? mv : dv < -mv ? -mv : dv;
      // 跳跃：站在地面或高台上都能起跳（空格）
      if (inp.jumpPressed() && this.z <= gz + 0.01 && this.dashT <= 0 && this.ultiT <= 0) {
        this.vz = JUMP_V;
        this.clearFallGuard();   // 主动起跳 = 新的操作：解除复位后的防再入保护
        G.audio.jump();
        G.particles.burst(this.x, this.y + 3, 4, { speed: 34, life: 0.25, color: [PAL.e, PAL.S] });
      }

      if (this.dashT > 0) {
        // 地面和空中都能冲；冲刺期间悬停，不受重力影响
        this.facing = Math.atan2(this.ddy, this.ddx);
        this.vx = this.ddx * 240;
        this.vy = this.ddy * 240;
        this.vz = 0;
        // 残影记录按视觉高度偏移，和本体一致
        this.trail.push({ x: this.x, y: this.y, z: this.z - this.visSurf, life: 0.2, dir: this.dirName() });
      } else {
        const k = Math.min(1, (this.z > gz + 0.5 ? 9 : 14) * dt);
        const sp = this.speed * (this.swingT > 0 || this.ultiT > 0 ? 0.55 : this.prayT > 0 ? 0.35 : 1);   // 出招 / 祈祷时移动放慢
        this.vx += (mx * sp - this.vx) * k;
        this.vy += (my * sp - this.vy) * k;
        if (this.z > gz || this.vz > 0) {
          this.vz -= GRAV * dt;
          this.z += this.vz * dt;
          if (this.z <= gz) {
            const hard = this.vz < -130;
            this.z = gz;
            this.vz = 0;
            this.dashLeft = this.maxDash;   // 落地：连续冲刺次数回满
            this.dashCd = 0;
            if (hard) {
              G.audio.land();
              G.particles.burst(this.x, this.y + 3, 5, { speed: 38, life: 0.25, color: [PAL.e, PAL.S] });
            }
          }
        }
      }

      // 推圆石：贴着圆石朝它走过去（上下左右四个正方向），站在地面上且没在冲刺 / 出招 / 跳跃时 → 主角和圆石一起往该方向滑一格（推的动画）
      if (this.dashT <= 0 && this.ultiT <= 0 && this.swingT <= 0 && this.z <= gz + 0.01 && ml > 0 && G.world.tryPushStone) {
        let pdx = 0, pdy = 0;
        if (Math.abs(mx) > 0.6 && Math.abs(my) < 0.4) pdx = mx > 0 ? 1 : -1;
        else if (Math.abs(my) > 0.6 && Math.abs(mx) < 0.4) pdy = my > 0 ? 1 : -1;
        if (pdx || pdy) {
          const st = G.world.tryPushStone(this, pdx, pdy);
          if (st) {
            this.pushT = PUSH_T;
            this.pushDx = pdx; this.pushDy = pdy;
            this.pushX0 = this.x; this.pushY0 = this.y;
            this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
            this.facing = Math.atan2(pdy, pdx);
            this.walkT = 0;
            return;
          }
        }
      }

      G.world.move(this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      const kd = Math.pow(0.0005, dt);
      this.kx *= kd;
      this.ky *= kd;

      this.walkT = Math.hypot(this.vx, this.vy) > 20 ? this.walkT + dt : 0;

      // 离地判定（相对脚下表面）与落水 / 掉坑判定：几乎整个人都进到水里（身体区域 ≥ WATER_SINK 落在水面）且不在冲刺中
      // → 回到离岸边稍远的安全处；不在无敌时间内时扣 1 颗心并获得 WATER_INV_T 秒无敌（三叉戟可涉水）
      // 无敌时间内再次落水只传送回岸边、不扣血也不重置无敌；只在岸边浅水区沾到一点水不会受伤，可以沿着水边走动
      // 冲刺中不会落水；洞穴深坑同理：整个人都在坑上且不在冲刺中 → 掉下去、扣 1 颗心并回到最近的安全点（三叉戟不能涉坑）
      const surf = G.world.surface(this);
      this.air = this.z > surf + 0.5;
      if (Math.abs(this.z - surf) < 0.01) {
        const wf = G.world.waterRatio(this.x, this.y - 2, 10, 12);   // 身体区域落在水面上的比例
        // 掉坑判定：采样区域以脚底（this.y）为中心上下对称（±5px），北 / 南 / 西 / 东四个方向都是踏进坑 5px 时就判定掉落（原来往上偏 2px、北侧要陷进 8px 才触发）
        const pf = G.world.pitRatio(this.x, this.y, 10, 10);
        const onPf = !!(G.world.platformAt && G.world.platformAt(this.x, this.y));   // 脚下是浮动平台贴图（平台移开半格时逻辑格已是坑，但人还站在平台上）
        if (wf >= WATER_SINK && this.dashT <= 0 && !this.canWalkWater && !onPf) {
          this.fallInWater(game);
        } else if (pf >= WATER_SINK && this.dashT <= 0 && !onPf) {
          this.fallInPit(game);
        } else {
          // 从南缘落下/没跳上去落到崖壁格里：脚底滑到墙根
          if (surf === 0) G.world.snapToWallBase(this);
          // 只在整个人都站在实地上（身体采样点没有一个在水里 / 坑上，且不是站在会移动的浮动平台上）时记录安全点，浅水 / 平台上的位置不当作回岸点
          const onPlat = onPf || !!(G.world.T && G.world.tileAt(Math.floor(this.x / G.TILE), Math.floor(this.y / G.TILE)) === G.world.T.PLATFORM);
          if (wf === 0 && pf === 0 && !onPlat) {
            this.safeX = this.x;
            this.safeY = this.y;
            this.safeZ = this.z;
          }
        }
      }
      // 冲刺越过岩石却没能冲出去（停在岩石上）：岩石上不能停留，滑到最近的可站立地面
      if (this.dashT <= 0 && G.world.overlapsRock(this)) this.startSlide();

      // 冲刺撞击：碰到敌人就造成伤害，每个敌人每次冲刺只结算一次
      // 钢铁之心：冲刺不造成伤害；风刃披风：冲刺伤害 +1；银枪：对不死类 +2；忍者鞋：空中冲刺也能命中地面敌人
      if (this.dashT > 0) {
        // 公主（hero 1）长枪突刺：枪尖沿冲刺方向前伸，按枪尖位置额外判定（够得更远）
        const prog = 1 - Math.max(0, this.dashT) / this.dashTime;
        this.thrust = this.tmpl === 'princess' ? Math.min(1, prog * 2.2) : 0;
        const aim = Math.atan2(this.ddy, this.ddx);
        const tipD = 12 + 10 * this.thrust;
        const tipX = this.x + Math.cos(aim) * tipD;
        const tipY = this.y + Math.sin(aim) * tipD;
        for (const e of game.enemies) {
          if (e.dead || this.hitSet.has(e) || F.steel) continue;
          // 空中敌人按「影子 + 浮空本体」两个中心判定，并额外放宽一点受击余量；地面敌人仍只有一个中心
          const airPad = e.t.air ? AIR_HIT_PAD : 0;
          let hit = false;
          for (const pt of enemyHitPoints(e)) {
            const bodyHit = Math.abs(pt.x - this.x) < (e.w + this.w) / 2 + DASH_PAD + airPad &&
                            Math.abs(pt.y - this.y) < (e.h + this.h) / 2 + DASH_PAD + airPad;
            const tipHit = this.tmpl === 'princess' &&
                           Math.abs(pt.x - tipX) < e.w / 2 + 5 + airPad && Math.abs(pt.y - tipY) < e.h / 2 + 5 + airPad;
            if (bodyHit || tipHit) { hit = true; break; }
          }
          if (!hit) continue;
          // 空中敌人不再要求主角离地（影子和本体都能打到）；地面敌人按 z 区间重叠判定（忍者鞋空中冲刺可无视）
          if (!e.t.air && !(F.ninja && this.air) && !(e.z + (e.floor || 0) < this.z + P_HZ + 8 && e.z + (e.floor || 0) + e.hz > this.z - 4)) continue;
          this.hitSet.add(e);
          game.hitEnemy(e, this.x, this.y, this.dashDmg(e), 'dash');
        }
      } else {
        this.thrust = 0;
      }

      // 普通攻击判定（左键）：骑士 = 身前扇形弧斩；公主 = 枪尖圆点刺击（单刃枪横劈时为身前大扇形）；伤害与冲刺一致
      // 公主的普通突刺一次只命中一个敌人（取范围内最近的一个）；横劈、冲刺、十字斩、终结突刺仍可打到多个
      if (this.swingT > 0) {
        const p = 1 - this.swingT / SWING_T;
        const aim = this.aim;
        const isSpear = this.tmpl === 'princess' && !this.sweep;
        const cur = aim + this.swingDir * (-SWING_HALF + 2 * SWING_HALF * ease(p));
        let tipX = 0, tipY = 0;
        if (isSpear) {
          const ext = Math.sin(Math.min(1, p * 1.15) * Math.PI);
          const tipD = 10 + 12 * ext;
          tipX = this.x + Math.cos(aim) * tipD;
          tipY = this.y + Math.sin(aim) * tipD;
        }
        let spearTarget = null, spearDist = 1e9;
        if (!(isSpear && this.swingHit.size > 0)) {
          for (const e of game.enemies) {
            if (e.dead || this.swingHit.has(e)) continue;
            // 空中敌人按「影子 + 浮空本体」两个中心判定，并额外放宽一点受击余量；地面敌人仍只有一个中心
            const airPad = e.t.air ? AIR_HIT_PAD : 0;
            let hit = false;
            for (const pt of enemyHitPoints(e)) {
              let h;
              if (isSpear) {
                h = Math.abs(pt.x - tipX) < e.w / 2 + 5 + airPad && Math.abs(pt.y - tipY) < e.h / 2 + 5 + airPad;
                if (!h) h = Math.abs(pt.x - this.x) < (e.w + this.w) / 2 + 4 + airPad && Math.abs(pt.y - this.y) < (e.h + this.h) / 2 + 4 + airPad;
              } else if (this.sweep) {
                // 横劈：身前大扇形，范围比突刺更宽
                const dx = pt.x - this.x, dy = pt.y - this.y;
                h = Math.hypot(dx, dy) < 34 + e.w / 2 + airPad && Math.abs(angDiff(Math.atan2(dy, dx), cur)) < 0.95;
              } else {
                const dx = pt.x - this.x, dy = pt.y - this.y;
                h = Math.hypot(dx, dy) < REACH + e.w / 2 + airPad && Math.abs(angDiff(Math.atan2(dy, dx), cur)) < 0.9;
              }
              if (h) { hit = true; break; }
            }
            if (!hit) continue;
            // 空中敌人不再要求主角离地（影子和本体都能打到）；地面敌人按 z 区间重叠判定
            if (!e.t.air && !(e.z + (e.floor || 0) < this.z + P_HZ + 8 && e.z + (e.floor || 0) + e.hz > this.z - 4)) continue;
            if (isSpear) {
              // 突刺只命中一个：先记下范围内最近的敌人，循环结束后再结算
              const d2 = Math.hypot(e.x - this.x, e.y - this.y);
              if (d2 < spearDist) { spearDist = d2; spearTarget = e; }
              continue;
            }
            this.swingHit.add(e);
            const dmg = this.atkDmg(e) + (this.sweep ? 2 : 0);
            game.hitEnemy(e, this.x, this.y, dmg, 'swing', this.tmpl === 'princess' ? SWING_KB : 1);
          }
        }
        if (spearTarget) {
          this.swingHit.add(spearTarget);
          game.hitEnemy(spearTarget, this.x, this.y, this.atkDmg(spearTarget), 'swing', SWING_KB);
        }
      }

      // 终结突刺判定：沿突刺方向的一条长方形光刃，每个敌人只结算一次
      // 光刃可斩到空中的敌人（不要求主角离地）；地面敌人仍按 z 区间重叠判定
      if (this.ultiT > 0) {
        const p = 1 - this.ultiT / ULT_T;
        const tipD = 26 + 50 * ease(Math.min(1, p * 1.5));
        const ax = Math.cos(this.ultiAim), ay = Math.sin(this.ultiAim);
        for (const e of game.enemies) {
          if (e.dead || this.ultiHit.has(e)) continue;
          // 空中敌人的光刃沿「影子 + 浮空本体」两个中心都判定，并额外放宽一点受击余量
          const airPad = e.t.air ? AIR_HIT_PAD : 0;
          let hit = false;
          for (const pt of enemyHitPoints(e)) {
            const dx = pt.x - this.x, dy = pt.y - this.y;
            const along = dx * ax + dy * ay, perp = Math.abs(-dx * ay + dy * ax);
            if (along >= -6 && along <= tipD + e.w / 2 + airPad && perp <= e.w / 2 + 8 + airPad) { hit = true; break; }
          }
          if (!hit) continue;
          if (!e.t.air && !(e.z + (e.floor || 0) < this.z + P_HZ + 8 && e.z + (e.floor || 0) + e.hz > this.z - 4)) continue;
          this.ultiHit.add(e);
          game.hitEnemy(e, this.x, this.y, this.dmg * 2, 'ulti');
        }
      }

      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }
    }

    // 冲刺停在岩石上：滑到最近的可站立地面（找不到时退回起冲点；滑落时限免伤）
    startSlide() {
      const tg = G.world.nearestGround ? G.world.nearestGround(this.x, this.y, this.w, this.h) : null;
      this.slideX0 = this.x; this.slideY0 = this.y; this.slideZ0 = Math.max(this.z, G.world.ROCK_H);
      this.slideX1 = tg ? tg.x : this.dashX; this.slideY1 = tg ? tg.y : this.dashY;
      this.slideT = SLIDE_T;
      this.dashT = 0;
      this.thrust = 0;
      this.swingT = 0;
      this.inv = Math.max(this.inv, SLIDE_T + 0.05);
      G.audio.land();
      G.particles.burst(this.x, this.y, 8, { speed: 50, life: 0.3, color: [PAL.s, PAL.S, PAL.d] });
    }

    // 普通攻击伤害：攻击力 + 银枪对不死类的额外 +2
    atkDmg(e) {
      const F = this.f || {};
      let d = this.dmg;
      if (F.silver && e && e.t && e.t.undead) d += 2;
      return Math.max(0, d);
    }
    // 冲刺伤害：普通攻击伤害 + 风刃披风 +1
    dashDmg(e) {
      const F = this.f || {};
      return this.atkDmg(e) + (F.windBlade ? 1 : 0);
    }

    // 落水 / 落坑复位后的防再入保护：记录掉落时按着的移动方向。复位后若还按着同一个方向，
    // 水面 / 深坑暂时当墙挡住（能走到岸边停住，不会立刻又掉进去）；松开、明显转向、起跳或冲刺后解除。
    armFallGuard(dx, dy, hx, hy) {
      const m = Math.hypot(dx, dy);
      if (m < 0.01) { this.clearFallGuard(); return; }
      this.fallGuard = true;
      this.fallGuardX = dx / m; this.fallGuardY = dy / m;
      this.fallGuardHX = hx; this.fallGuardHY = hy;
      this.fallGuardRX = this.x; this.fallGuardRY = this.y;
      // 掉落时的方向是不是指着危险点（朝水里 / 坑里）。朝危险点的方向要一直保护到松开 / 转向 / 跳跃 / 冲刺；
      // 朝岸边 / 侧面的方向只要走出明显距离就自动解除，不会带着保护走遍整张图
      this.fallGuardToward = ((hx - this.x) * dx + (hy - this.y) * dy) > 0;
      this.noHazard = true;
    }
    clearFallGuard() {
      this.fallGuard = false; this.noHazard = false;
      this.fallGuardX = 0; this.fallGuardY = 0;
    }
    updateFallGuard(mx, my, ml) {
      if (!this.fallGuard) return;
      if (this.z > G.world.surface(this) + 0.5) { this.clearFallGuard(); return; }   // 离地（跳起 / 被平台带起）就解除
      if (ml < 0.01) { this.clearFallGuard(); return; }                              // 松开方向键
      // 朝岸边 / 侧面的方向：已经走出了明显距离（例如被敌人撞进水里、复位时却按着朝岸上的方向）就解除保护
      if (!this.fallGuardToward) {
        const dNow = Math.hypot(this.x - this.fallGuardHX, this.y - this.fallGuardHY);
        const dStart = Math.hypot(this.fallGuardRX - this.fallGuardHX, this.fallGuardRY - this.fallGuardHY);
        if (dNow > dStart + WATER_SHORE_MAX) { this.clearFallGuard(); return; }
      }
      const nx = mx / ml, ny = my / ml;
      if (nx * this.fallGuardX + ny * this.fallGuardY < FALL_GUARD_DOT) this.clearFallGuard();   // 明显转向 / 反向
    }

    // 落水 / 落坑的复活点：从最近一次站立的安全点出发，朝远离危险点的方向逐级往内陆挪，
    // 直到身体周围留出一圈干地余量（WATER_SHORE_MARGIN 内没有水面 / 深坑），不会一复活又贴着岸边滑下去；
    // 找不到“周围完全无危险”的位置时，退回向内挪得最远、但仍可站立的位置；一个都没有才退回原安全点。
    respawnSpot(wx, wy) {
      const base = { x: this.safeX, y: this.safeY, z: this.safeZ };
      const len = Math.hypot(base.x - wx, base.y - wy);
      if (len < 0.01) return base;   // 极端情况（落水点与安全点重合）：不挪动
      const ux = (base.x - wx) / len, uy = (base.y - wy) / len;
      const T = G.TILE;
      const wf = (x, y) => G.world.waterRatio(x, y - 2, 10, 12);
      const pf = (x, y) => G.world.pitRatio(x, y, 10, 10);
      const clearShore = (x, y) => {
        const x0 = Math.floor((x - this.w / 2 - WATER_SHORE_MARGIN) / T);
        const x1 = Math.floor((x + this.w / 2 + WATER_SHORE_MARGIN - 0.001) / T);
        const y0 = Math.floor((y - this.h / 2 - WATER_SHORE_MARGIN) / T);
        const y1 = Math.floor((y + this.h / 2 + WATER_SHORE_MARGIN - 0.001) / T);
        for (let ty = y0; ty <= y1; ty++) {
          for (let tx = x0; tx <= x1; tx++) {
            const t = G.world.tileAt(tx, ty);
            if (t === G.world.T.WATER || t === G.world.T.CAVE_PIT) return false;
          }
        }
        return true;
      };
      let fallback = null;
      for (let d = 0; d <= WATER_SHORE_MAX; d += WATER_SHORE_STEP) {
        const x = base.x + ux * d, y = base.y + uy * d;
        const probe = { x: x, y: y, w: this.w, h: this.h, z: base.z, isPlayer: true };
        if (G.world.collides(probe)) continue;
        if (wf(x, y) !== 0 || pf(x, y) !== 0) continue;
        // 必须和原安全点在同一层（高台上复活不能挪到崖边地面），也不落在会移动的浮动平台上
        if (Math.abs(G.world.surface(probe) - base.z) > 0.01) continue;
        const onPlat = !!(G.world.platformAt && G.world.platformAt(x, y))
          || !!(G.world.T && G.world.tileAt(Math.floor(x / T), Math.floor(y / T)) === G.world.T.PLATFORM);
        if (onPlat) continue;
        fallback = { x: x, y: y, z: base.z };   // 窄条陆地等找不到“周围完全无危险”的位置时，退回能站的最远一格
        if (clearShore(x, y)) return fallback;
      }
      return fallback || base;
    }

    fallInWater(game) {
      const wx = this.x, wy = this.y;
      const spot = this.respawnSpot(wx, wy);
      const hurt = this.inv <= 0;   // 无敌时间内连续落水：不扣血
      this.x = spot.x;
      this.y = spot.y;
      this.z = spot.z;
      this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
      this.armFallGuard(this.lastMoveX, this.lastMoveY, wx, wy);
      G.audio.splash();
      G.particles.burst(wx, wy, 16, { speed: 85, life: 0.5, color: [PAL.s, PAL.w, '#3d63b8'], size: 2 });
      if (!hurt) return;   // 无敌时间内再次落水：只传送回岸边，不扣血、不重置 / 延长无敌
      game.hitStop(0.06);
      game.shake(4);
      this.hp--;
      this.inv = Math.max(this.inv, WATER_INV_T);
      G.audio.hurt();
      if (this.hp <= 0) game.die();
    }

    // 掉进洞穴深坑：先开始掉落动画——主角停在坑口、往坑里缩下去（见 update 里 pitT 分支和 draw）；动画播完在 finishPitFall 里扣 1 颗心并回到最近的安全点
    fallInPit(game) {
      if (this.pitT > 0) return;
      this.pitT = PIT_FALL_T;
      this.pitX = this.x; this.pitY = this.y;
      this.pitGuardX = this.lastMoveX; this.pitGuardY = this.lastMoveY;
      this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
      this.swingT = 0; this.ultiT = 0; this.stealthT = 0;
      G.audio.splash();
      G.particles.burst(this.x, this.y + 2, 10, { speed: 55, life: 0.35, color: ['#1a1410', '#4a3324', '#8a6440'], size: 2 });
      game.shake(2);
    }

    // 掉落动画播完：回到离坑边稍远的安全点、扣 1 颗心（粒子换成坑口的暗色尘土）
    finishPitFall(game) {
      const wx = this.pitX, wy = this.pitY;
      const spot = this.respawnSpot(wx, wy);
      this.pitT = 0;
      this.x = spot.x;
      this.y = spot.y;
      this.z = spot.z;
      this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
      this.armFallGuard(this.pitGuardX, this.pitGuardY, wx, wy);
      G.particles.burst(wx, wy, 16, { speed: 70, life: 0.45, color: ['#1a1410', '#4a3324', '#8a6440'], size: 2 });
      game.hitStop(0.06);
      game.shake(4);
      this.hp--;
      this.inv = Math.max(this.inv, 1.0);
      G.audio.hurt();
      if (this.hp <= 0) game.die();
    }

    hurt(game, fx, fy, dmg) {
      // 冲刺中霸体 + 免伤、掉落动画期间也不会被敌人打到
      if (this.inv > 0 || this.dashT > 0 || this.pitT > 0 || game.state !== 'play'
          || game.revealCut || (game.octoNest && (game.octoNest.phase === 'intro' || game.octoNest.phase === 'title'))) return;
      this.clearFallGuard();   // 被击中就不再保留复位后的防再入保护，保证击退能正常把人打退
      const F = this.f || {};
      // 武士道指环：受击瞬间处在格挡窗口内 → 免疫该次伤害，并对周围敌人释放「十字斩」（伤害 = 攻击力 + 2）
      if (F.bushi && this.parryT > 0) {
        this.parryT = 0;
        this.parryFx = PARRY_FX;
        this.inv = Math.max(this.inv, 0.7);
        this.prayT = 0;
        G.audio.swing();
        game.hitStop(0.08);
        game.shake(4);
        game.crossSlash(this, this.dmg + 2);
        return;
      }
      this.hp -= dmg || 1;
      this.inv = 1.0;
      this.prayT = 0;
      const dx = this.x - fx, dy = this.y - fy, d = Math.hypot(dx, dy) || 1;
      this.kx = (dx / d) * 230;
      this.ky = (dy / d) * 230;
      G.audio.hurt();
      G.particles.burst(this.x, this.y - 4, 12, { speed: 90, life: 0.45, color: [PAL.r, PAL.w, PAL.o] });
      game.hitStop(0.09);
      game.shake(5);
      // 荆冠：受击时对周围敌人造成伤害（荆棘戒指让伤害 +3）
      if (this.thornDmg > 0) game.thorns(this);
      if (this.hp <= 0) game.die();
    }

    shadow(cam) {
      // 台面就画在逻辑位置上，影子直接落在脚下；离地才缩小
      const air = Math.max(0, this.z - this.visSurf);
      const k = Math.max(0.45, 1 - air / 60);
      const w = Math.round(10 * k), h = Math.max(1, Math.round(3 * k));
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(Math.round(this.x - w / 2 - cam.x), Math.round(this.y + 1 - cam.y), w, h);
    }

    draw(cam) {
      const dir = this.dirName();
      const moving = Math.hypot(this.vx, this.vy) > 20;
      const fi = this.air || this.dashT > 0 ? 1 : moving ? [1, 0, 2, 0][((this.walkT * 6) | 0) % 4] : 0;
      const ox = Math.round(this.x - cam.x), oy = Math.round(this.y - cam.y);
      // 只按相对视觉台面的离地高度上移：站在高台上与地面一样贴地绘制
      const zo = Math.max(0, Math.round(this.z - this.visSurf));
      const set = this.spr || (this.tmpl === 'princess' ? S.princess : S.ronin);
      if (!set || !set[dir] || !set[dir].length) return;
      const frames = set[dir];
      const fi2 = Math.min(fi, frames.length - 1);

      // 掉进洞穴深坑的掉落动画：整张精灵往坑里缩下去（越掉越小、略微变暗），不画武器和残影
      if (this.pitT > 0) {
        const k = Math.min(1, Math.max(0, 1 - this.pitT / PIT_FALL_T));
        const s = Math.max(0.18, 1 - 0.82 * k * k * (3 - 2 * k));
        const drop = Math.round(9 * k);
        ctx.save();
        ctx.globalAlpha = 1 - 0.45 * k;
        ctx.translate(ox, oy + drop);
        ctx.scale(s, s);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frames[fi2].img, -6, -10);
        ctx.restore();
        ctx.globalAlpha = 1;
        return;
      }

      for (const t of this.trail) {
        ctx.globalAlpha = (t.life / 0.2) * 0.5;
        if (set[t.dir] && set[t.dir][0]) G.draw(set[t.dir][0].white, t.x - 6 - cam.x, t.y - 10 - Math.round(t.z) - cam.y);
      }
      ctx.globalAlpha = 1;

      const blink = this.inv > 0 && this.dashT <= 0 && ((this.inv * 14) | 0) % 2 === 0;
      // 潜行刺杀期间半透明，敌人看不到浪人
      if (this.stealthT > 0) ctx.globalAlpha = 0.42 + 0.08 * Math.sin(this.stealthT * 14);
      if (!blink) G.draw(frames[fi2].img, ox - 6, oy - 10 - zo);

      if (this.tmpl === 'princess') {
        // 公主：长枪（还没拿到武器时不画枪）
        if (this.canAttack === false) {
          // 空手
        } else if (this.ultiT > 0) {
          // 终结突刺：一道贯穿前方的光刃，长枪随枪尖大幅前伸
          const p = 1 - this.ultiT / ULT_T;
          const ext = ease(Math.min(1, p * 1.5));
          const len = 19 + 50 * ext;                 // drawSpear 的枪尖在 len + 7 处
          const dx = Math.cos(this.ultiAim), dy = Math.sin(this.ultiAim);
          const pxx = -dy, pyy = dx;
          const cy = oy - 4 - zo;
          ctx.globalAlpha = Math.max(0, 1 - p * 0.55);
          for (const s of [-6, 6]) pxLine(ox + pxx * s, cy + pyy * s, ox + dx * (len + 4) + pxx * s, cy + dy * (len + 4) + pyy * s, PAL.o);
          for (const s of [-3, 3]) pxLine(ox + pxx * s, cy + pyy * s, ox + dx * (len + 5) + pxx * s, cy + dy * (len + 5) + pyy * s, PAL.y);
          pxLine(ox, cy, ox + dx * (len + 7), cy + dy * (len + 7), PAL.w);
          ctx.globalAlpha = 1;
          drawSpear(ox, cy, this.ultiAim, len);
        } else if (this.dashT > 0) {
          // 突刺：枪尖沿冲刺方向迅速前伸，两侧带速度线
          const aim = Math.atan2(this.ddy, this.ddx);
          const dx = Math.cos(aim), dy = Math.sin(aim);
          const len = 8 + 9 * this.thrust;
          const pxx = -dy, pyy = dx;
          for (const s of [-3, 3]) {
            const sx = ox + dx * (len - 5) + pxx * s, sy = oy - 4 - zo + dy * (len - 5) + pyy * s;
            pxLine(sx, sy, sx + dx * 8, sy + dy * 8, s < 0 ? PAL.s : PAL.w);
          }
          drawSpear(ox, oy - 4 - zo, aim, len);
        } else if (this.swingT > 0 && this.sweep) {
          // 横劈（单刃枪）：长枪横扫出一道月牙
          const p = 1 - this.swingT / SWING_T;
          const cur = this.aim + this.swingDir * (-SWING_HALF + 2 * SWING_HALF * ease(p));
          drawSlash(ox, oy - 4 - zo, this.aim, p, this.swingDir);
          drawSpear(ox, oy - 4 - zo, cur, 12);
        } else if (this.swingT > 0) {
          // 普通攻击：枪尖快速刺出再收回
          const p = 1 - this.swingT / SWING_T;
          const ext = Math.sin(Math.min(1, p * 1.15) * Math.PI);
          const len = 7 + 10 * ext;
          const dx = Math.cos(this.aim), dy = Math.sin(this.aim);
          if (ext > 0.45) {
            const pxx = -dy, pyy = dx;
            for (const s of [-3, 3]) {
              const sx = ox + dx * (len - 4) + pxx * s, sy = oy - 4 - zo + dy * (len - 4) + pyy * s;
              pxLine(sx, sy, sx + dx * 5, sy + dy * 5, s < 0 ? PAL.s : PAL.w);
            }
          }
          drawSpear(ox, oy - 4 - zo, this.aim, len);
        } else {
          drawSpear(ox, oy - 4 - zo, this.facing + 0.5, 7);
        }
      } else if (this.ultiT > 0) {
        const p = 1 - this.ultiT / ULT_T;
        const ext = ease(Math.min(1, p * 1.5));
        const len = 19 + 50 * ext;
        const dx = Math.cos(this.ultiAim), dy = Math.sin(this.ultiAim);
        ctx.globalAlpha = Math.max(0, 1 - p * 0.55);
        pxLine(ox, oy - 4 - zo, ox + dx * (len + 7), oy - 4 - zo + dy * (len + 7), PAL.y);
        ctx.globalAlpha = 1;
        drawSword(ox, oy - 4 - zo, this.ultiAim, len);
      } else if (this.dashT > 0) {
        // 骑士冲刺时挥砍：剑沿冲刺方向横扫出一道月牙
        const p = 1 - Math.max(0, this.dashT) / this.dashTime;
        const aim = Math.atan2(this.ddy, this.ddx);
        const cur = aim + this.swingDir * (-SWING_HALF + 2 * SWING_HALF * ease(p));
        drawSlash(ox, oy - 4 - zo, aim, p, this.swingDir);
        drawSword(ox, oy - 4 - zo, cur, 14);
      } else if (this.swingT > 0) {
        // 骑士普通攻击：挥剑弧斩
        const p = 1 - this.swingT / SWING_T;
        const cur = this.aim + this.swingDir * (-SWING_HALF + 2 * SWING_HALF * ease(p));
        drawSlash(ox, oy - 4 - zo, this.aim, p, this.swingDir);
        drawSword(ox, oy - 4 - zo, cur, 14);
      } else {
        drawSword(ox, oy - 3 - zo, this.facing + 0.5, 10);
      }
      ctx.globalAlpha = 1;

      const cy = oy - 4 - zo;
      // 武士道指环：格挡窗口内环绕身体的架势光点
      if (this.parryT > 0) {
        const r = 11 + Math.sin(this.parryT * 40);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + this.parryT * 8;
          ctx.fillStyle = i % 2 ? PAL.w : PAL.y;
          ctx.fillRect(Math.round(ox + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 2);
        }
      }
      // 十字斩特效：四道光芒向外扩散到作用半径
      if (this.parryFx > 0) {
        const k = this.parryFx / PARRY_FX;
        const R = 16 + (AOE_R - 16) * (1 - k * k);
        ctx.globalAlpha = Math.min(1, k * 1.6);
        const d = Math.SQRT1_2 * R;
        for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pxLine(ox, cy, ox + sx * d, cy + sy * d, PAL.o);
        for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pxLine(ox, cy, ox + sx * d * 0.86, cy + sy * d * 0.86, PAL.w);
        ctx.globalAlpha = 1;
      }
      // 祈祷蓄力条
      if (this.prayT > 0) {
        const k = Math.min(1, this.prayT / PRAY_T);
        const bx = ox - 10, by = oy - 24 - zo;
        G.px(bx - 1, by - 1, 22, 5, PAL.k);
        G.px(bx, by, Math.max(1, Math.round(20 * k)), 3, k >= 1 ? PAL.w : PAL.y);
      }
    }
  }

  // ---------------- 敌人 ----------------
  // 怪物数据来自 js/monsters.js 的 window.MONSTERS（可用 monsterEditor.html 可视化编辑）
  // 行为模板 ai：hop 追击·蹦跳 / brute 追击·蓄力冲撞 / wasp 悬停·蓄力俯冲 / eye 保持距离·远程弹幕 / knight 追击·蓄力挥砍
  // 新增：caster 保持中距离·咏唱环形弹幕 / lunge 追击·蓄力突刺 / bomber 贴近·自爆 / shield 举盾推进·盾击
  // hz = 身体占用的 z 区间高度，zBase = 巡航高度，air = 空中敌人（影子与浮空本体都有受击判定），aggro = 仇恨半径，xp = 击杀掉落的怪物碎片颗粒数
  // essence = 该怪物为「清空营地后掉落怪物精华」贡献的概率（百分比；营地总概率为营地编成里每只怪物的 essence 之和）
  const AI_COLORS = {
    hop: [PAL.n, PAL.g, PAL.w],
    brute: [PAL.r, PAL.s, PAL.w],
    wasp: [PAL.y, PAL.o, PAL.w],
    eye: [PAL.w, PAL.r, PAL.m],
    knight: [PAL.P, PAL.o, PAL.S],
    caster: [PAL.m, PAL.w, PAL.p],
    lunge: [PAL.r, PAL.o, PAL.w],
    bomber: [PAL.o, PAL.y, PAL.r],
    shield: [PAL.s, PAL.b, PAL.w]
  };
  const TYPES = (G.TYPES = {});
  const MON_SPR = (G.SPR.mon = {});
  for (const d of (window.MONSTERS || [])) {
    const p = d.params || {};
    TYPES[d.id] = {
      ai: d.ai || 'hop', name: d.name || d.id,
      w: p.w || 12, h: p.h || 7, hp: p.hp || 2, speed: p.speed || 30, dmg: p.dmg || 1,
      kb: p.kb === undefined ? 1 : p.kb, hz: p.hz || 10, zBase: p.zBase || 0, air: !!p.air,
      aggro: p.aggro || 80, xp: p.xp || 1, undead: !!p.undead,
      essence: p.essence === undefined
        ? Math.min(100, 4 + (p.hp || 2) * 2 + (p.dmg || 1) * 2 + Math.max(0, (p.xp || 1) - 1) * 2)
        : Math.max(0, Math.min(100, +p.essence || 0)),
      colors: AI_COLORS[d.ai] || [PAL.s, PAL.w, PAL.S]
    };
    MON_SPR[d.id] = (d.frames || []).map((rows) => ({ img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length }));
  }
  const FALLBACK_ID = TYPES.slime ? 'slime' : (Object.keys(TYPES)[0] || '');
  const FALLBACK_T = TYPES[FALLBACK_ID] || { ai: 'hop', w: 12, h: 7, hp: 2, speed: 30, dmg: 1, kb: 1, hz: 10, zBase: 0, aggro: 80, xp: 1, colors: [PAL.s, PAL.w] };
  const HOP_HEIGHT = 14, HOP_RATE = 5.5;   // 蹦跳怪：跳跃最高 14px；sin 负半周落在地面，形成「起跳 → 落地 → 停一拍」的节奏

  class Enemy {
    constructor(type, x, y, camp) {
      const id = TYPES[type] ? type : FALLBACK_ID;
      const t = TYPES[id] || FALLBACK_T;
      this.type = id; this.t = t;
      this.ai = t.ai;
      this.waterOnly = this.ai === 'octopus';
      this.spr = MON_SPR[id] || [];
      this.x = x; this.y = y; this.w = t.w; this.h = t.h;
      this.hx = x; this.hy = y;          // 驻守点位，脱战后回到这里
      // 章鱼怪只能在水里生成：若营地落点 / 偏移落在岸上，就近找一格能容纳身体的纯水域
      if (this.waterOnly) {
        const probe = { x: this.x, y: this.y, w: this.w, h: this.h, z: 0, floor: 0, waterOnly: true };
        if (!G.world.isWater(this.x, this.y) || G.world.collides(probe)) {
          const T = G.TILE;
          const cx = Math.floor(this.x / T), cy = Math.floor(this.y / T);
          let bx = 0, by = 0, bd = Infinity;
          for (let r = 0; r <= 8 && bd === Infinity; r++) {
            for (let ty = cy - r; ty <= cy + r; ty++) for (let tx = cx - r; tx <= cx + r; tx++) {
              if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== r) continue;
              const wx = (tx + 0.5) * T, wy = (ty + 0.5) * T;
              if (!G.world.isWater(wx, wy)) continue;
              if (G.world.collides({ x: wx, y: wy, w: this.w, h: this.h, z: 0, floor: 0, waterOnly: true })) continue;
              const dd = (wx - this.x) * (wx - this.x) + (wy - this.y) * (wy - this.y);
              if (dd < bd) { bd = dd; bx = wx; by = wy; }
            }
          }
          if (bd < Infinity) { this.x = this.hx = bx; this.y = this.hy = by; }
        }
      }
      this.camp = camp === undefined ? -1 : camp;
      this.aggro = false;
      this.survive = false;              // 生存模式：全图仇恨，不脱战（潜行期间仍会失去目标）
      this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      this.hp = t.hp; this.maxHp = t.hp; this.flash = 0; this.dead = false;
      this.z = t.zBase; this.zT = t.zBase; this.hz = t.hz;
      // 高台适配：floor = 脚下台面高度（地面 0 / 高台 CLIFF_H）。this.z 始终是「相对脚下地面的离地高度」，
      // 跨层级的判定（碰撞、命中、接触、弹丸）一律用绝对高度 this.z + this.floor；绘制仍只按 this.z 上移（高台顶面就画在逻辑格子里）
      this.floor = G.world.surface(this);
      this.time = Math.random() * 10; this.seed = Math.random() * TAU;
      this.state = (this.ai === 'wasp' || this.ai === 'eye') ? 'hover' : this.ai === 'octopus' ? 'float' : 'chase';
      this.st = 0;
      this.fleeing = false;
      this.cd = (this.ai === 'wasp' || this.ai === 'eye') ? 0.9 + Math.random() * 0.9 : this.ai === 'octopus' ? 1.0 + Math.random() * 0.7 : 1.2;
      this.cdx = 0; this.cdy = 0;
      this.faceX = 0; this.faceY = 1;   // 盾卫的举盾朝向（默认朝下）
    }

    update(dt, game) {
      if (this.dead) return;
      // 被癞蛤蟆大王召唤的小癞蛤蟆：先从高空落下（z 由高到低、加速下落），落地前不行动、不造成接触伤害
      if (this.dropT > 0) {
        this.time += dt;
        this.flash = Math.max(0, this.flash - dt);
        this.dropT = Math.max(0, this.dropT - dt);
        const k = this.dropT / (this.dropDur || 1);
        this.z = (this.dropZ || 0) * k * k;
        this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
        this.walkT = 0;
        if (this.dropT <= 0) {
          this.dropT = 0; this.z = 0; this.aggro = true;
          G.audio.land();
          G.particles.burst(this.x, this.y + 2, 8, { speed: 50, life: 0.3, color: ['#8a6440', '#b5835a', PAL.w], size: 2 });
        }
        return;
      }
      const p = game.player;
      const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      this.time += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.floor = G.world.surface(this);   // 每帧按脚下地块刷新台面高度（走上 / 走下高台时碰撞与判定随之切换）

      // 仇恨：主角靠近才追击，拉远后脱战回巢；浪人潜行期间看不到他、不会产生仇恨
      if (this.survive && !(p.stealthT > 0)) this.aggro = true;   // 生存模式：全图仇恨
      if (!this.aggro) {
        if (!this.survive && d < this.t.aggro && !(p.stealthT > 0)) this.aggro = true;
      } else if (!this.survive && d > this.t.aggro * 2.2) {
        this.aggro = false;
        if (this.ai === 'brute' || this.ai === 'knight' || this.ai === 'caster' || this.ai === 'lunge' || this.ai === 'bomber' || this.ai === 'shield') this.state = 'chase';
        else if (this.ai === 'wasp' || this.ai === 'eye') this.state = 'hover';
        else if (this.ai === 'octopus') { this.state = 'float'; this.fleeing = false; }
        this.cd = 1.2;
      }

      let tvx = 0, tvy = 0, k = 8;
      if (!this.aggro) {
        // 未发现主角：原地待机，被撞开就走回驻守点
        if (this.ai === 'hop') {
          if (this.type === 'toad') {
            // 小癞蛤蟆原地待机也复用追击时的蹦跳曲线：真正落到地面再起跳；
            // 腾空 / 落地帧由 draw 里的 z > 1 判断自动切换。
            this.z = Math.max(0, Math.sin(this.time * HOP_RATE)) * HOP_HEIGHT;
          } else {
            this.z = 3 + Math.sin(this.time * 3) * 3;
          }
        }
        else if (this.ai === 'eye') this.z = this.t.zBase + Math.sin(this.time * 2.5 + this.seed) * 2;
        else if (this.ai === 'wasp') this.z += (this.t.zBase - this.z) * Math.min(1, 6 * dt);
        else if (this.ai === 'octopus') this.z = 1.2 + Math.sin(this.time * 2.8 + this.seed) * 1.2;
        const hx = this.hx - this.x, hy = this.hy - this.y, hd = Math.hypot(hx, hy);
        if (hd > 2) {
          tvx = (hx / hd) * this.t.speed * 1.5;
          tvy = (hy / hd) * this.t.speed * 1.5;
          if (this.ai === 'hop') this.z = 1.5 + 12.5 * Math.abs(Math.sin(this.time * 6));
        }
      } else if (this.ai === 'hop') {
        // 一蹦一蹦地追，蹦起来时离地
        const h = Math.max(0, Math.sin(this.time * HOP_RATE));
        this.z = h * HOP_HEIGHT;
        const hop = 0.45 + 1.1 * h;
        tvx = (dx / d) * this.t.speed * hop;
        tvy = (dy / d) * this.t.speed * hop;
      } else if (this.ai === 'wasp') {
        // 黄蜂：高空环绕 → 蓄力 → 俯冲压低高度 → 拉起
        this.cd -= dt;
        this.st -= dt;
        const ux = dx / d, uy = dy / d;
        const orb = this.seed > Math.PI ? 1 : -1;
        if (this.state === 'hover') {
          const radial = d > 54 ? 1 : d < 32 ? -1 : 0;
          tvx = (ux * radial - uy * orb * 0.9) * this.t.speed;
          tvy = (uy * radial + ux * orb * 0.9) * this.t.speed;
          k = 6;
          this.zT = 26;
          if (this.cd <= 0 && d < 130) {
            this.state = 'windup';
            this.st = 0.45;
            this.zT = 31;
            G.audio.waspDive();
          }
        } else if (this.state === 'windup') {
          k = 18;
          this.zT = 31;
          if (this.st <= 0) {
            this.state = 'dive';
            this.st = 0.42;
            this.cdx = ux;
            this.cdy = uy;
          }
        } else if (this.state === 'dive') {
          tvx = this.cdx * 185;
          tvy = this.cdy * 185;
          k = 26;
          this.zT = 10;   // 俯冲高度：打得着地面上的主角；崖壁会挡住它冲上高台
          if (this.bump) this.st = 0;   // 撞到岩石提前拉起
          if (this.st <= 0) {
            this.state = 'rise';
            this.st = 0.55;
          }
        } else {
          k = 6;
          this.zT = 26;
          if (this.st <= 0) {
            this.state = 'hover';
            this.cd = 1.6 + Math.random() * 0.6;
          }
        }
      } else if (this.ai === 'eye') {
        // 魔眼：保持距离环绕，蓄力后发射贴地弹丸（跳起来能躲）
        this.cd -= dt;
        this.st -= dt;
        this.z = this.t.zBase + Math.sin(this.time * 2.5 + this.seed) * 2;
        const ux = dx / d, uy = dy / d;
        const orb = this.seed > Math.PI ? 1 : -1;
        if (this.state === 'hover') {
          const radial = d > 100 ? 1 : d < 72 ? -1 : 0;
          tvx = (ux * radial - uy * orb * 0.45) * this.t.speed;
          tvy = (uy * radial + ux * orb * 0.45) * this.t.speed;
          k = 5;
          if (this.cd <= 0 && d < 170) {
            this.state = 'charge';
            this.st = 0.45;
            G.audio.charge();
          }
        } else {
          k = 18;
          if (this.st <= 0) {
            game.shots.push({ x: this.x, y: this.y - 2, z: 10 + this.floor, vs: 10, vx: ux * 72, vy: uy * 72, life: 3.4 });
            G.audio.shoot();
            game.shake(1.5);
            this.state = 'hover';
            this.cd = 2.3 + Math.random() * 0.7;
          }
        }
      } else if (this.ai === 'octopus') {
        // 章鱼怪：只在水面活动；主角靠近岸边时游向安全水域，拉开距离后蓄力喷小石头（伤害 1）
        this.cd -= dt;
        this.st -= dt;
        this.z = 1.2 + Math.sin(this.time * 2.8 + this.seed) * 1.2;
        const ux = dx / d, uy = dy / d;
        if (!this.fleeing && d < OCTO_FLEE_DIST) { this.fleeing = true; this.state = 'flee'; }
        else if (this.fleeing && d >= OCTO_SAFE_DIST) { this.fleeing = false; this.state = 'float'; }
        if (this.fleeing) {
          this.state = 'flee';
          const dir = octopusRetreatDir(this, p);
          if (dir) {
            tvx = dir.x * this.t.speed * OCTO_SWIM;
            tvy = dir.y * this.t.speed * OCTO_SWIM;
            k = 14;
          } else {
            // 已经退无可退（小水洼 / 角落）：停下攻击，不能卡在后撤状态里永远不喷石头
            this.fleeing = false;
          }
        }
        if (!this.fleeing) {
          if (this.state === 'flee') this.state = 'float';
          if (this.state === 'spit') {
            k = 18;
            if (this.st <= 0) {
              game.shots.push({ x: this.x, y: this.y - 2, z: 10 + this.floor, vs: 10, vx: ux * OCTO_STONE_SPEED, vy: uy * OCTO_STONE_SPEED, life: OCTO_STONE_LIFE, kind: 'stone' });
              G.audio.shoot();
              this.state = 'float';
              this.cd = 1.5 + Math.random() * 0.7;
            }
          } else if (this.cd <= 0 && d < OCTO_STONE_RANGE - 8) {
            this.state = 'spit';
            this.st = OCTO_SPIT_T;
            G.audio.charge();
          }
        }
      } else if (this.ai === 'knight') {
        // 黑骑士（近战挥砍）：追击 → 贴近后蓄力（头顶出现 !，期间缓慢转向主角）→ 朝锁定方向挥砍出一道弧光（跳起来可躲）→ 收招硬直
        this.cd -= dt;
        this.st -= dt;
        if (this.state === 'chase') {
          tvx = (dx / d) * this.t.speed;
          tvy = (dy / d) * this.t.speed;
          if (this.cd <= 0 && d < 36) {
            this.state = 'windup';
            this.st = KNIGHT_WINDUP;
            this.cdx = dx / d;
            this.cdy = dy / d;
            this.sdir = this.seed > Math.PI ? 1 : -1;
            G.audio.charge();
          }
        } else if (this.state === 'windup') {
          k = 18;
          this.cdx = dx / d;   // 蓄力时缓慢转向主角
          this.cdy = dy / d;
          if (this.st <= 0) {
            this.state = 'slash';
            this.st = KNIGHT_SLASH;
            this.hitDone = false;
            G.audio.swing();
            G.particles.burst(this.x + this.cdx * 10, this.y - 4 + this.cdy * 6, 6, { speed: 60, life: 0.3, color: [PAL.P, PAL.o, PAL.w] });
          }
        } else if (this.state === 'slash') {
          k = 20;
          tvx = this.cdx * 48;   // 挥砍时小步前压
          tvy = this.cdy * 48;
          if (!this.hitDone && this.st <= KNIGHT_SLASH * 0.55) {
            this.hitDone = true;
            const reach = KNIGHT_REACH + p.w / 2;
            const ang = Math.atan2(p.y - this.y, p.x - this.x);
            const facing = Math.atan2(this.cdy, this.cdx);
            if (d < reach && Math.abs(angDiff(ang, facing)) < KNIGHT_HALF
                && (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
              p.hurt(game, this.x, this.y, this.t.dmg + 1);   // 挥砍比接触伤害更痛：dmg + 1
            }
          }
          if (this.st <= 0) { this.state = 'rest'; this.st = KNIGHT_REST; }
        } else {
          k = 16;
          if (this.st <= 0) { this.state = 'chase'; this.cd = 1.1 + Math.random() * 0.5; }
        }
      } else if (this.ai === 'caster') {
        // 咏唱者：保持中距离环绕 → 蓄力（头顶 !，周身聚能光点）→ 向四周放射一圈慢速弹丸（跳起或冲刺无敌可躲）→ 收招
        this.cd -= dt;
        this.st -= dt;
        const ux = dx / d, uy = dy / d;
        const orb = this.seed > Math.PI ? 1 : -1;
        if (this.state === 'chase') {
          const radial = d > 108 ? 1 : d < 76 ? -1 : 0;
          tvx = (ux * radial - uy * orb * 0.6) * this.t.speed;
          tvy = (uy * radial + ux * orb * 0.6) * this.t.speed;
          k = 6;
          if (this.cd <= 0 && d < 170) {
            this.state = 'windup';
            this.st = CAST_WINDUP;
            G.audio.charge();
          }
        } else if (this.state === 'windup') {
          k = 18;
          if (this.st <= 0) {
            const a0 = Math.atan2(dy, dx);
            for (let i = 0; i < CAST_SHOTS; i++) {
              const a = a0 + (i / CAST_SHOTS) * TAU;
              game.shots.push({ x: this.x + Math.cos(a) * 8, y: this.y - 2 + Math.sin(a) * 5, z: 10 + this.floor, vs: 10, vx: Math.cos(a) * CAST_SPEED, vy: Math.sin(a) * CAST_SPEED, life: 2.6 });
            }
            G.audio.shoot();
            game.shake(1.5);
            G.particles.burst(this.x, this.y - 6, 10, { speed: 60, life: 0.35, color: [PAL.w, PAL.r, PAL.m], size: 2 });
            this.state = 'rest';
            this.st = CAST_REST;
          }
        } else {
          k = 16;
          if (this.st <= 0) { this.state = 'chase'; this.cd = 2.4 + Math.random() * 0.6; }
        }
      } else if (this.ai === 'lunge') {
        // 突刺者：追击 → 短蓄力（抖动 + ! + 突刺方向预警线，前半段跟踪、后半段锁死）→ 固定距离高速直线突刺（撞墙自晕）→ 硬直
        this.cd -= dt;
        this.st -= dt;
        if (this.state === 'chase') {
          tvx = (dx / d) * this.t.speed;
          tvy = (dy / d) * this.t.speed;
          if (this.cd <= 0 && d < 130) {
            this.state = 'windup';
            this.st = LUNGE_WINDUP;
            this.cdx = dx / d;
            this.cdy = dy / d;
            G.audio.charge();
          }
        } else if (this.state === 'windup') {
          k = 20;
          if (this.st > LUNGE_WINDUP * 0.35) { this.cdx = dx / d; this.cdy = dy / d; }
          if (this.st <= 0) {
            this.state = 'lunge';
            this.st = LUNGE_DIST / LUNGE_SPEED;
            this.bump = false;
            G.audio.dash();
          }
        } else if (this.state === 'lunge') {
          tvx = this.cdx * LUNGE_SPEED;
          tvy = this.cdy * LUNGE_SPEED;
          k = 44;
          if (Math.random() < 0.6) G.particles.burst(this.x, this.y - 2, 1, { speed: 16, life: 0.22, color: [PAL.w, PAL.s] });
          if (this.bump) {
            // 撞墙：自己撞晕，是输出的好机会
            this.state = 'rest';
            this.st = LUNGE_REST + 0.4;
            this.kx = -this.cdx * 70; this.ky = -this.cdy * 70;
            game.shake(3);
            G.audio.hit();
            G.particles.burst(this.x, this.y, 10, { speed: 70, life: 0.35, color: [PAL.e, PAL.w] });
          } else if (this.st <= 0) {
            this.state = 'rest';
            this.st = LUNGE_REST;
          }
        } else {
          k = 18;
          if (this.st <= 0) { this.state = 'chase'; this.cd = 1.3 + Math.random() * 0.5; }
        }
      } else if (this.ai === 'bomber') {
        // 自爆者：快速贴近 → 停下点引信（闪烁 + ! + 爆炸范围预警圈 0.6s）→ 范围爆炸（跳起 / 冲刺无敌 / 拉开距离可躲），自身走正常死亡结算
        this.st -= dt;
        if (this.state === 'chase') {
          tvx = (dx / d) * this.t.speed;
          tvy = (dy / d) * this.t.speed;
          if (d < 30 && p.z < this.z + this.floor + this.hz + 10) {
            this.state = 'windup';
            this.st = BOMB_FUSE;
            G.audio.charge();
          }
        } else if (this.state === 'windup') {
          k = 24;
          if (this.st <= 0) {
            G.particles.burst(this.x, this.y - 4, 26, { speed: 130, life: 0.5, color: [PAL.o, PAL.y, PAL.r, PAL.w], size: 2 });
            G.audio.roar();
            game.shake(5);
            if (Math.hypot(p.x - this.x, p.y - this.y) < BOMB_R + p.w / 2
                && (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
              p.hurt(game, this.x, this.y, BOMB_DMG);
            }
            // 自身按正常击杀流程结算（击杀数、怪物碎片颗粒、清营地统计都按 camp）
            this.state = 'rest';
            game.hitEnemy(this, this.x, this.y, 999, 'bomb');
          }
        } else {
          k = 18;
        }
      } else if (this.ai === 'shield') {
        // 盾卫：举盾缓慢推进（正面 ±60° 伤害减半）→ 近身蓄力（!）→ 盾击（小步前压 + 弧光）→ 收盾硬直（此时无减伤，是输出时机）
        this.cd -= dt;
        this.st -= dt;
        if (this.state !== 'windup' && this.state !== 'bash') { this.faceX = dx / d; this.faceY = dy / d; }
        if (this.state === 'chase') {
          tvx = (dx / d) * this.t.speed;
          tvy = (dy / d) * this.t.speed;
          if (this.cd <= 0 && d < 34) {
            this.state = 'windup';
            this.st = SHIELD_WINDUP;
            this.cdx = this.faceX; this.cdy = this.faceY;
            G.audio.charge();
          }
        } else if (this.state === 'windup') {
          k = 18;
          if (this.st <= 0) {
            this.state = 'bash';
            this.st = SHIELD_BASH;
            this.hitDone = false;
            G.audio.swing();
          }
        } else if (this.state === 'bash') {
          k = 20;
          tvx = this.cdx * 86;
          tvy = this.cdy * 86;
          if (!this.hitDone && this.st <= SHIELD_BASH * 0.55) {
            this.hitDone = true;
            const reach = SHIELD_REACH + p.w / 2;
            const ang = Math.atan2(p.y - this.y, p.x - this.x);
            const facing = Math.atan2(this.cdy, this.cdx);
            if (d < reach && Math.abs(angDiff(ang, facing)) < SHIELD_HALF
                && (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
              p.hurt(game, this.x, this.y, this.t.dmg + 1);   // 盾击比接触伤害更痛：dmg + 1
            }
          }
          if (this.st <= 0) {
            this.state = 'rest';
            this.st = SHIELD_REST;
            this.kx = -this.cdx * 30; this.ky = -this.cdy * 30;
          }
        } else {
          k = 16;
          if (this.st <= 0) { this.state = 'chase'; this.cd = 1.3 + Math.random() * 0.5; }
        }
      } else {
        // 冲撞型（brute 模板，其余未定义模板也走这里）：追击 → 蓄力（可被打断）→ 冲撞 → 硬直
        this.cd -= dt;
        this.st -= dt;
        if (this.state === 'chase') {
          tvx = (dx / d) * this.t.speed;
          tvy = (dy / d) * this.t.speed;
          if (this.cd <= 0 && d < 120) {
            this.state = 'windup';
            this.st = 0.55;
            G.audio.roar();
          }
        } else if (this.state === 'windup') {
          k = 20;
          if (this.st <= 0) {
            this.state = 'charge';
            this.st = 0.55;
            this.cdx = dx / d;
            this.cdy = dy / d;
          }
        } else if (this.state === 'charge') {
          tvx = this.cdx * 160;
          tvy = this.cdy * 160;
          k = 30;
          if (Math.random() < 0.5) {
            G.particles.burst(this.x, this.y + 4, 1, { speed: 20, life: 0.3, color: PAL.e });
          }
          if (this.st <= 0) {
            this.state = 'rest';
            this.st = 0.7;
          }
        } else {
          k = 20;
          if (this.st <= 0) {
            this.state = 'chase';
            this.cd = 1.8;
          }
        }
      }

      const a = Math.min(1, k * dt);
      this.vx += (tvx - this.vx) * a;
      this.vy += (tvy - this.vy) * a;
      if (this.aggro && this.ai === 'wasp') this.z += (this.zT - this.z) * Math.min(1, 10 * dt);
      G.world.move(this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      if (this.bump && this.ai === 'brute' && this.state === 'charge') {
        // 撞墙：自己晕掉，是输出的好机会
        this.state = 'rest';
        this.st = 1.1;
        this.kx = -this.cdx * 60;
        this.ky = -this.cdy * 60;
        game.shake(3);
        G.audio.hit();
        G.particles.burst(this.x, this.y, 10, { speed: 70, life: 0.35, color: [PAL.e, PAL.w] });
      }
      const kd = Math.pow(0.0008, dt);
      this.kx *= kd;
      this.ky *= kd;

      if (this.ai !== 'octopus' && p.stealthT <= 0 && Math.abs(p.x - this.x) < (p.w + this.w) / 2 && Math.abs(p.y - this.y) < (p.h + this.h) / 2
          && (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
        p.hurt(game, this.x, this.y, this.t.dmg);
      }
    }

    hurt(dmg, fx, fy, kb) {
      // 盾卫：举盾状态（非收盾硬直）下正面 ±60° 的伤害减半
      if (this.ai === 'shield' && this.state !== 'rest') {
        const ang = Math.atan2(fy - this.y, fx - this.x);
        if (Math.abs(angDiff(ang, Math.atan2(this.faceY, this.faceX))) < Math.PI / 3) {
          dmg *= 0.5;
          G.particles.burst(this.x + this.faceX * 8, this.y - 4 + this.faceY * 6, 4, { speed: 50, life: 0.2, color: [PAL.s, PAL.w] });
        }
      }
      this.hp -= dmg;
      this.flash = 0.1;
      const dx = this.x - fx, dy = this.y - fy, d = Math.hypot(dx, dy) || 1;
      const k = kb === undefined ? 1 : kb;   // 击退倍率（默认 1）
      this.kx = (dx / d) * 240 * this.t.kb * k;
      this.ky = (dy / d) * 240 * this.t.kb * k;
      G.particles.burst(this.x, this.y, 6, { speed: 80, life: 0.3, color: this.t.colors });
      if (this.hp <= 0) {
        this.dead = true;
        G.particles.burst(this.x, this.y - 2, 16, { speed: 110, life: 0.5, color: this.t.colors, size: 2 });
      }
    }

    shadow(cam) {
      // 章鱼怪泡在水里：身体下半截被水面盖住，不画脚下影子（否则露出的影子会随浮沉时隐时现）
      if (this.ai === 'octopus') return;
      const k = Math.max(0.45, 1 - this.z / 70);
      const w = Math.max(3, Math.round((this.w + 2) * k)), h = Math.max(1, Math.round(3 * k));
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(Math.round(this.x - w / 2 - cam.x), Math.round(this.y + this.h / 2 - 2 - cam.y), w, h);
    }

    draw(cam) {
      const ox = Math.round(this.x - cam.x), oy = Math.round(this.y - cam.y);
      const fr = this.spr || [];
      if (!fr.length) return;
      // 动画帧选择按行为模板：hop 空中/着地用不同帧；wasp、eye 按时间切换；brute 蓄力/硬直时用静止帧
      let fi;
      if (this.ai === 'hop') fi = this.z > 1 ? 0 : 1;
      else if (this.ai === 'wasp') fi = ((this.time * 18) | 0) % 2;
      else if (this.ai === 'eye') fi = ((this.time * 3.5) | 0) % 2;
      else if (this.ai === 'octopus') fi = ((this.time * (this.state === 'flee' ? 8 : this.aggro ? 4.5 : 2)) | 0) % 2;
      else fi = !this.aggro || this.state === 'rest' || this.state === 'windup' ? 0 : ((this.time * 5) | 0) % 2;
      fi = Math.max(0, Math.min(fi, fr.length - 1));
      const s = fr[fi];
      const windup = (this.ai === 'brute' && this.state === 'windup') ||
        (this.ai === 'wasp' && this.state === 'windup') ||
        (this.ai === 'eye' && this.state === 'charge') ||
        (this.ai === 'octopus' && this.state === 'spit') ||
        (this.ai === 'knight' && this.state === 'windup') ||
        (this.ai === 'caster' && this.state === 'windup') ||
        (this.ai === 'lunge' && this.state === 'windup') ||
        (this.ai === 'bomber' && this.state === 'windup') ||
        (this.ai === 'shield' && this.state === 'windup');
      const jx = windup ? (((this.time * 40) | 0) % 2 ? 1 : -1) : 0;
      const lift = Math.round(this.z);
      G.draw(this.flash > 0 ? s.white : s.img, ox - s.w / 2 + jx, oy + this.h / 2 - s.h - lift);

      // 章鱼怪：把精灵最下面 4 行用身后的水面盖住（从世界底图取同一位置的像素，水纹完全一致），
      // 看起来像泡在水里游；只影响章鱼怪，其他怪物仍完整绘制
      if (this.ai === 'octopus' && G.world.canvas) {
        const wc = G.world.canvas;
        const scx = Math.round(Math.max(0, Math.min(cam.x, wc.width - G.W)));   // 与 G.world.draw 的取景偏移一致（cam 已含震屏）
        const scy = Math.round(Math.max(0, Math.min(cam.y, wc.height - G.H)));
        const dx = Math.round(ox - s.w / 2 + jx), dy = Math.round(oy + this.h / 2 - s.h - lift);
        const coverH = Math.min(4, s.h);   // 底部 4 行被水面遮挡
        ctx.drawImage(wc, scx + dx, scy + dy + s.h - coverH, s.w, coverH, dx, dy + s.h - coverH, s.w, coverH);
      }

      if (this.ai === 'brute') {
        if (this.state === 'windup') G.text('!', ox - 3, oy - 27, PAL.y, { scale: 2, shadow: PAL.k });
      } else if (this.ai === 'wasp' && this.state === 'windup') {
        G.text('!', ox - 3, oy - 50, PAL.y, { scale: 2, shadow: PAL.k });
      } else if (this.ai === 'knight') {
        if (this.state === 'windup') G.text('!', ox - 3, oy - 31, PAL.y, { scale: 2, shadow: PAL.k });
        if (this.state === 'slash') {
          // 挥砍：朝锁定方向扫出一道弧光（与主角挥砍同款）
          const prog = 1 - Math.max(0, this.st) / KNIGHT_SLASH;
          drawSlash(ox, oy - 4 - lift, Math.atan2(this.cdy, this.cdx), Math.min(1, prog), this.sdir || 1);
        }
      } else if (this.ai === 'eye' && this.state === 'charge') {
        // 蓄力闪光，提示即将开火
        const bl = ((this.time * 20) | 0) % 2 === 0;
        const col = bl ? PAL.y : PAL.o;
        const gy = oy - lift - 2;
        G.px(ox - 10, gy, 3, 1, col);
        G.px(ox + 8, gy, 3, 1, col);
        G.px(ox, gy - 11, 1, 3, col);
        G.px(ox - 1, gy - 1, 3, 3, PAL.y);
        G.px(ox, gy, 1, 1, PAL.w);
      } else if (this.ai === 'octopus' && this.state === 'spit') {
        // 喷石头前的短暂蓄力提示
        G.text('!', ox - 3, oy - 22 - lift, PAL.y, { scale: 2, shadow: PAL.k });
      } else if (this.ai === 'caster') {
        // 咏唱蓄力：头顶 ! + 绕身旋转并向内收拢的聚能光点
        if (this.state === 'windup') {
          const cy = oy - s.h / 2 - lift;
          G.text('!', ox - 3, oy - s.h - 10 - lift, PAL.y, { scale: 2, shadow: PAL.k });
          const q = 1 - Math.max(0, this.st) / CAST_WINDUP;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + this.time * 6;
            const r = 14 - q * 7;
            G.px(Math.round(ox + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r * 0.75) - 1, 2, 2, i % 2 ? PAL.w : PAL.m);
          }
        }
      } else if (this.ai === 'lunge') {
        // 突刺蓄力：头顶 ! + 突刺方向闪烁预警虚线（长度约等于突刺距离）
        if (this.state === 'windup') {
          const cy = oy - 4 - lift;
          G.text('!', ox - 3, oy - s.h - 10 - lift, PAL.y, { scale: 2, shadow: PAL.k });
          const fl = ((this.time * 24) | 0) % 2 === 0 ? PAL.r : PAL.w;
          for (let i = 0; i < 5; i++) {
            const r0 = 12 + i * 12, r1 = r0 + 6;
            pxLine(ox + this.cdx * r0, cy + this.cdy * r0 * 0.8, ox + this.cdx * r1, cy + this.cdy * r1 * 0.8, fl);
          }
        }
      } else if (this.ai === 'bomber') {
        // 引信闪烁：头顶 ! + 随引信进度收缩的爆炸范围预警圈
        if (this.state === 'windup') {
          const bl = ((this.time * 24) | 0) % 2 === 0;
          G.text('!', ox - 3, oy - s.h - 10 - lift, PAL.y, { scale: 2, shadow: PAL.k });
          const q = 1 - Math.max(0, this.st) / BOMB_FUSE;
          const r = BOMB_R * (1 - q * 0.35);
          const col = bl ? PAL.o : PAL.y;
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU + this.time * 3;
            G.px(Math.round(ox + Math.cos(a) * r), Math.round(oy - lift + Math.sin(a) * r * 0.75), 2, 2, i % 2 ? col : PAL.r);
          }
        }
      } else if (this.ai === 'shield') {
        // 举盾：朝主角一侧画出盾牌弧面（收盾硬直时不显示）；盾击时扫出弧光
        if (this.aggro && this.state !== 'rest') {
          const fa = Math.atan2(this.faceY, this.faceX);
          const cy = oy - 4 - lift;
          const col = this.state === 'windup' && ((this.time * 24) | 0) % 2 === 0 ? PAL.w : PAL.s;
          for (let i = -3; i <= 3; i++) {
            const a = fa + i * 0.3;
            G.px(Math.round(ox + Math.cos(a) * 9) - 1, Math.round(cy + Math.sin(a) * 8) - 1, 3, 3, (i === 0 || Math.abs(i) === 3) ? PAL.d : col);
          }
          if (this.state === 'windup') G.text('!', ox - 3, oy - s.h - 10 - lift, PAL.y, { scale: 2, shadow: PAL.k });
        }
        if (this.state === 'bash') {
          const prog = 1 - Math.max(0, this.st) / SHIELD_BASH;
          drawSlash(ox, oy - 4 - lift, Math.atan2(this.cdy, this.cdx), Math.min(1, prog), this.seed > Math.PI ? 1 : -1);
        }
      }

      // 所有普通怪物：掉血后头顶显示小血条（沿用巨汉原来的 14×3 样式）。Boss 仍使用底部的大血条。
      if (!this.dead && this.hp > 0 && this.hp < this.maxHp) {
        const by = Math.round(oy + this.h / 2 - s.h - lift) - 5;
        const fw = Math.max(1, Math.min(12, Math.ceil(12 * this.hp / this.maxHp)));
        G.px(ox - 7, by, 14, 3, PAL.k);
        G.px(ox - 6, by + 1, fw, 1, PAL.r);
      }
    }
  }

  // ================= Boss：「盘踞在试炼洞穴的巨型洞穴蛛」 =================
  // 5 倍普通洞穴蛛大小（70×50，两帧走路，独立绘制细节版精灵）；全身都能被打，从任何方向命中都造成同样的伤害。
  // 两种攻击：① 瞄准线蓄力后高速直线冲刺（撞到墙壁 / 不可通行地形会晕倒 5 秒、头上冒星星，伤害 1）；
  //          ② 抬起一只前脚扫荡正前方大扇形区域（伤害 1，跳起来可以躲）。
  const BOSS_CHASE_SPD = 40, BOSS_LUNGE_WIND = 0.75, BOSS_LUNGE_SPD = 230, BOSS_LUNGE_MAX_T = 1.15, BOSS_LUNGE_REST = 0.85;
  const BOSS_STUN_T = 2.5, BOSS_SWEEP_WIND = 0.5, BOSS_SWEEP_T = 0.3, BOSS_SWEEP_R = 112, BOSS_SWEEP_HALF = 1.2;
  // 过场期间锁定主角输入（Boss 击败后镜头去看梯子逐格出现、再移回来时用）
  const LOCKED_INP = {
    axisX: () => 0, axisY: () => 0, jumpPressed: () => false, attackPressed: () => false, prayHeld: () => false,
    skillEPressed: () => false, skillEKeyboardPressed: () => false, skillEGamepadReleased: () => false,
    ultimatePressed: () => false, keyDash: () => false, mouseDash: () => false,
    dashPressed: () => false, dashAngle: () => null, gamepadAimAngle: () => null, aimAngle: () => null
  };
  // Boss 的精灵 / 参数来自 js/monsters.js 里 ai === 'boss' 的怪物条目（怪物编辑器 monsterEditor.html 可直接编辑），
  // 运行时由 MON_SPR 按 id 取烘焙好的帧（两帧走路，或任意帧数，绘制时按帧交替）
  function bossMonDef() {
    const arr = window.MONSTERS || [];
    for (const m of arr) if (m && m.ai === 'boss') return m;
    return null;
  }
  let BOSS_SPR = null;
  function bossSprites() {
    if (BOSS_SPR) return BOSS_SPR;
    const bd = bossMonDef();
    const sp = bd && MON_SPR[bd.id];
    if (sp && sp.length) { BOSS_SPR = sp; return BOSS_SPR; }
    // 兜底：怪物表里没有 boss 条目时，把普通洞穴蛛放大 5 倍
    const src2 = MON_SPR.spider || [];
    const sc = 5;
    BOSS_SPR = src2.map((fr) => {
      const w = fr.w * sc, h = fr.h * sc;
      const scale = (img) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(img, 0, 0, w, h);
        return c;
      };
      return { img: scale(fr.img), white: scale(fr.white), w: w, h: h };
    });
    return BOSS_SPR;
  }
  class Boss {
    constructor(x, y, def) {
      const d = def || {};
      const bd = bossMonDef();
      const P = (bd && bd.params) || {};
      this.isBoss = true; this.type = bd ? bd.id : 'boss';
      this.name = d.name || (bd && bd.name) || '盘踞在试炼洞穴的巨型洞穴蛛';
      this.x = x; this.y = y; this.w = P.w || 60; this.h = P.h || 36;
      this.z = 0; this.floor = 0; this.hz = P.hz || 24;
      this.t = { xp: P.xp || 50, undead: !!P.undead, air: !!P.air, dmg: P.dmg != null ? P.dmg : 1, colors: [PAL.P, PAL.d, PAL.r, PAL.w] };   // 兼容主角攻击 / 掉落结算用的敌人字段；被击败后白烟完喷 xp 个怪物碎片
      this.spd = P.speed != null ? P.speed : BOSS_CHASE_SPD;
      this.maxHp = Math.max(1, d.hp || P.hp || 20); this.hp = this.maxHp;
      this.flash = 0; this.dead = false; this.time = Math.random() * 4;
      this.survive = false;               // 生存模式 Boss：不依赖 game.boss 也能选择攻击
      this.state = 'chase'; this.st = 0; this.cd = 1.1; this.hitDone = false;
      this.lastAtk = ''; this.sameCnt = 0;   // 上一次用的招式 / 连续使用次数：同一招不会连续用 3 次
      this.facing = Math.PI / 2;
      this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      this.cdx = 0; this.cdy = 1;
      this.landY = y; this.dropY0 = y;
    }

    update(dt, game) {
      if (this.dead) return;
      const p = game.player;
      this.time += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.floor = G.world.surface(this);
      const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      let tvx = 0, tvy = 0, k = 8;
      const hidden = p.stealthT > 0;
      if (hidden) {
        // 浪人潜行：Boss 同样失去目标，中止正在进行的攻击并停下；晕眩 / 硬直计时照常推进
        if (this.state === 'lungeWind' || this.state === 'lunge' || this.state === 'sweepWind' || this.state === 'sweep') {
          this.state = 'chase'; this.st = 0; this.hitDone = false;
        }
        if (this.state === 'chase') this.cd = Math.max(this.cd, 0.9);   // 现身后的短暂反应时间
      }
      if (this.state === 'chase') {
        // 缓慢爬向主角；冷却好了按与主角的距离挑攻击（近身多抬脚扫荡、远了多冲刺），带随机性
        this.facing = Math.atan2(dy, dx);
        if (!hidden) {
          const spd = this.spd || BOSS_CHASE_SPD;
          tvx = ux * spd; tvy = uy * spd;
          this.cd -= dt;
          if (this.cd <= 0 && (this.survive || (game.boss && game.boss.phase === 'fight'))) {
            const pSweep = d < 70 ? 0.75 : d < 130 ? 0.45 : 0.15;
            let useSweep = Math.random() < pSweep;
            // 同一招不能连续用 3 次：已经连用 2 次就强制换另一招
            if (this.lastAtk === 'sweep' && this.sameCnt >= 2) useSweep = false;
            else if (this.lastAtk === 'lunge' && this.sameCnt >= 2) useSweep = true;
            const atk = useSweep ? 'sweep' : 'lunge';
            if (this.lastAtk === atk) this.sameCnt++;
            else { this.lastAtk = atk; this.sameCnt = 1; }
            G.audio.charge();
            if (useSweep) {
              this.state = 'sweepWind'; this.st = BOSS_SWEEP_WIND;
            } else {
              this.state = 'lungeWind'; this.st = BOSS_LUNGE_WIND;
              this.cdx = ux; this.cdy = uy;
            }
          }
        }
      } else if (this.state === 'lungeWind') {
        // 冲刺蓄力：前 60% 跟随主角瞄准、后半段锁定方向（画面上显示瞄准线）
        k = 22;
        this.st -= dt;
        if (this.st > BOSS_LUNGE_WIND * 0.4) {
          this.facing = Math.atan2(dy, dx);
          this.cdx = Math.cos(this.facing); this.cdy = Math.sin(this.facing);
        }
        if (this.st <= 0) {
          this.facing = Math.atan2(this.cdy, this.cdx);
          this.state = 'lunge'; this.st = BOSS_LUNGE_MAX_T;
          G.audio.dash(); game.shake(2);
        }
      } else if (this.state === 'lunge') {
        k = 42;
        tvx = this.cdx * BOSS_LUNGE_SPD; tvy = this.cdy * BOSS_LUNGE_SPD;
        this.st -= dt;
        if (Math.random() < 0.6) G.particles.burst(this.x - this.cdx * 14 + (Math.random() * 10 - 5), this.y + 6 + (Math.random() * 4 - 2), 1, { speed: 26, life: 0.3, color: ['#8a6440', '#b5835a'] });
      } else if (this.state === 'sweepWind') {
        // 抬脚蓄力：朝向锁定，正前方大扇形预警
        k = 22;
        this.st -= dt;
        if (this.st <= 0) {
          this.state = 'sweep'; this.st = BOSS_SWEEP_T; this.hitDone = false;
          G.audio.swing(); G.audio.roar();
        }
      } else if (this.state === 'sweep') {
        k = 26;
        const curP = 1 - this.st / BOSS_SWEEP_T;
        this.st -= dt;
        if (!this.hitDone && curP >= 0.35) {
          this.hitDone = true;
          const ang = Math.atan2(p.y - this.y, p.x - this.x);
          const jumpHigh = (p.z - G.world.surface(p)) > 6;   // 跳起来（离地超过 6px）可以躲过扫荡
          if (d < BOSS_SWEEP_R + p.w / 2 && Math.abs(angDiff(ang, this.facing)) <= BOSS_SWEEP_HALF && !jumpHigh) {
            p.hurt(game, this.x, this.y, this.t.dmg || 1);
          }
          game.shake(3);
          const a0 = this.facing - BOSS_SWEEP_HALF, a1 = this.facing + BOSS_SWEEP_HALF;
          for (let i = 0; i < 9; i++) {
            const aa = a0 + (a1 - a0) * (i / 8), rr = BOSS_SWEEP_R * 0.72;
            G.particles.burst(this.x + Math.cos(aa) * rr, this.y + Math.sin(aa) * rr * 0.8 + 4, 1, { speed: 44, life: 0.3, color: ['#8a6440', '#b5835a', PAL.w] });
          }
        }
        if (this.st <= 0) { this.state = 'recover'; this.st = 0.65; }
      } else if (this.state === 'recover') {
        k = 20;
        this.st -= dt;
        if (this.st <= 0) { this.state = 'chase'; this.cd = 1.1; }
      } else if (this.state === 'stun') {
        // 撞墙晕倒 5 秒：不动也不能造成接触伤害，头上冒星星
        this.st -= dt;
        if (this.st <= 0) { this.state = 'chase'; this.cd = 0.9; }
      }
      const a = Math.min(1, k * dt);
      this.vx += (tvx - this.vx) * a;
      this.vy += (tvy - this.vy) * a;
      G.world.move(this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      const kd = Math.pow(0.0008, dt);
      this.kx *= kd; this.ky *= kd;
      if (this.state === 'lunge' && this.bump) {
        if (G.world.bossHitsPillar && G.world.bossHitsPillar(this, this.cdx, this.cdy)) {
          // 撞到柱子：体重太大把自己撞晕 2.5 秒（头上冒星星）
          this.state = 'stun'; this.st = BOSS_STUN_T;
          this.vx = 0; this.vy = 0;
          this.kx = -this.cdx * 130; this.ky = -this.cdy * 130;
          game.shake(6); game.hitStop(0.05);
          G.audio.hit(); G.audio.roar();
          G.particles.burst(this.x + this.cdx * 20, this.y + this.cdy * 12, 16, { speed: 90, life: 0.45, color: ['#8a6440', '#b5835a', PAL.w, PAL.e], size: 2 });
        } else {
          // 撞到普通墙壁 / 其他不可通行地形：只是被挡停（不晕），短暂硬直后继续
          this.state = 'recover'; this.st = 0.55;
          this.vx = 0; this.vy = 0;
          this.kx = -this.cdx * 90; this.ky = -this.cdy * 90;
          game.shake(3); G.audio.hit();
          G.particles.burst(this.x + this.cdx * 18, this.y + this.cdy * 10, 8, { speed: 60, life: 0.3, color: ['#8a6440', '#b5835a', PAL.w], size: 2 });
        }
      } else if (this.state === 'lunge' && this.st <= 0) {
        this.state = 'recover'; this.st = BOSS_LUNGE_REST;
      }
      // 接触伤害（晕倒时没有；玩家无敌帧由 p.hurt 内部处理）
      if (!hidden && this.state !== 'stun' && Math.abs(p.x - this.x) < (p.w + this.w) / 2 && Math.abs(p.y - this.y) < (p.h + this.h) / 2
          && (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
        p.hurt(game, this.x, this.y, this.t.dmg || 1);
      }
    }

    hurt(dmg, fx, fy, kb) {
      if (this.dead) return;
      // 全身都能打：从任何方向命中都造成 dmg
      const ang = Math.atan2(fy - this.y, fx - this.x);
      this.flash = 0.1;
      G.particles.burst(this.x + Math.cos(ang) * 16, this.y + Math.sin(ang) * 10 - 4, 6, { speed: 60, life: 0.25, color: [PAL.r, PAL.w, PAL.d], size: 2 });
      this.hp -= dmg;
      if (this.hp <= 0) {
        this.hp = 0; this.dead = true;
        G.particles.burst(this.x, this.y - 4, 36, { speed: 140, life: 0.7, color: [PAL.P, PAL.d, PAL.r, PAL.w], size: 2 });
      } else if (this.state === 'stun') {
        // 晕倒时被主角打中一下就解除眩晕，立刻醒来继续追
        this.state = 'chase'; this.st = 0; this.cd = 0.5;
        G.particles.burst(this.x, this.y - 30, 8, { speed: 70, life: 0.3, color: [PAL.y, PAL.w], size: 2 });
      }
    }

    shadow(cam) {
      const ox = Math.round(this.x - cam.x), oy = Math.round(this.y - cam.y);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(ox, oy + 12, 34, 12, 0, 0, TAU); ctx.fill();
    }

    draw(cam) {
      const sp = bossSprites();
      const fr = sp[0];
      if (!fr) return;
      const ox = Math.round(this.x - cam.x), oy = Math.round(this.y - cam.y);
      const t = this.time, fa = this.facing;
      let fi = 0;
      if (this.state === 'chase' || this.state === 'lunge') fi = ((t * (this.state === 'lunge' ? 14 : 5)) | 0) % 2;
      const s = sp[fi] || fr;
      const windup = this.state === 'lungeWind' || this.state === 'sweepWind';
      const jx = windup ? (((t * 30) | 0) % 2 ? 1 : -1) : (this.state === 'stun' ? (((t * 16) | 0) % 2 ? 1 : 0) : 0);
      // 扫荡蓄力 / 扫荡时身体抬起一点（像用脚撑起来）
      const lift = (this.state === 'sweepWind' || this.state === 'sweep') ? 2 : 0;
      G.draw(this.flash > 0 ? s.white : s.img, ox - s.w / 2 + jx, oy + this.h / 2 - s.h - lift);

      // 攻击特效（瞄准线 / 扫荡扇形与弧光 / 晕眩星）裁剪在地图内部区域，不画到最外圈黑色边界上（靠近南侧山洞 / 洞顶时不会漏到黑边外）
      ctx.save();
      ctx.beginPath();
      ctx.rect(G.TILE - cam.x, G.TILE - cam.y, (G.MW - 2) * G.TILE, (G.MH - 2) * G.TILE);
      ctx.clip();
      if (this.state === 'lungeWind') {
        // 冲刺瞄准线（闪烁的虚线，从正面延伸出去）
        const fl = ((t * 24) | 0) % 2 === 0 ? PAL.r : PAL.w;
        for (let i = 0; i < 16; i++) {
          const r0 = 22 + i * 14, r1 = r0 + 7;
          pxLine(ox + this.cdx * r0, oy + this.cdy * r0, ox + this.cdx * r1, oy + this.cdy * r1, fl);
        }
      } else if (this.state === 'sweepWind') {
        // 扫荡预警：正前方大扇形（半透明红 + 闪烁边线 + 两条侧边虚线）
        const bl = ((t * 18) | 0) % 2 === 0;
        ctx.save();
        ctx.fillStyle = 'rgba(224,72,90,0.13)';
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.arc(ox, oy, BOSS_SWEEP_R, fa - BOSS_SWEEP_HALF, fa + BOSS_SWEEP_HALF); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = bl ? PAL.r : PAL.y; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ox, oy, BOSS_SWEEP_R, fa - BOSS_SWEEP_HALF, fa + BOSS_SWEEP_HALF); ctx.stroke();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(fa - BOSS_SWEEP_HALF) * BOSS_SWEEP_R, oy + Math.sin(fa - BOSS_SWEEP_HALF) * BOSS_SWEEP_R);
        ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(fa + BOSS_SWEEP_HALF) * BOSS_SWEEP_R, oy + Math.sin(fa + BOSS_SWEEP_HALF) * BOSS_SWEEP_R);
        ctx.stroke();
        ctx.restore();
        // 高高抬起的一只前脚：从身体侧面伸出、膝部前伸、脚尖向上翘起（深色描边 + 紫色脚 + 亮色爪尖）
        const lx0 = ox + Math.cos(fa + 0.7) * 22, ly0 = oy + Math.sin(fa + 0.7) * 14 + 3 - lift;
        const kx2 = ox + Math.cos(fa - 0.2) * 40, ky2 = oy + Math.sin(fa - 0.2) * 24 + 6 - lift;
        const fx2 = ox + Math.cos(fa - 0.05) * 58, fy2 = oy + Math.sin(fa - 0.05) * 32 - 20 - lift;
        for (const [ox2, oy2] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          pxLine(lx0 + ox2, ly0 + oy2, kx2 + ox2, ky2 + oy2, PAL.k);
          pxLine(kx2 + ox2, ky2 + oy2, fx2 + ox2, fy2 + oy2, PAL.k);
        }
        pxLine(lx0, ly0, kx2, ky2, PAL.P);
        pxLine(kx2, ky2, fx2, fy2, PAL.P);
        G.px(Math.round(kx2) - 1, Math.round(ky2) - 1, 3, 3, PAL.w);
        G.px(Math.round(kx2) - 1, Math.round(ky2) - 1, 1, 1, PAL.P);
        G.px(Math.round(fx2) - 2, Math.round(fy2) - 2, 5, 5, PAL.k);
        G.px(Math.round(fx2) - 1, Math.round(fy2) - 1, 3, 3, PAL.y);
        G.px(Math.round(fx2) - 1, Math.round(fy2) - 1, 1, 1, PAL.w);
      } else if (this.state === 'sweep') {
        // 扫荡：一道大弧光从一侧扫到另一侧 + 扫出去的脚
        const pr = 1 - Math.max(0, this.st) / BOSS_SWEEP_T;
        const cur = fa - BOSS_SWEEP_HALF + 2 * BOSS_SWEEP_HALF * (pr * pr * (3 - 2 * pr));
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = PAL.w; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ox, oy, BOSS_SWEEP_R * 0.74, cur - 0.55, cur + 0.04); ctx.stroke();
        ctx.strokeStyle = PAL.y; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ox, oy, BOSS_SWEEP_R * 0.92, cur - 0.4, cur); ctx.stroke();
        ctx.restore();
        const lx0 = ox + Math.cos(cur - 0.5) * 20, ly0 = oy + Math.sin(cur - 0.5) * 12;
        pxLine(lx0, ly0, ox + Math.cos(cur) * 44, oy + Math.sin(cur) * 26, PAL.k);
        pxLine(lx0, ly0 - 1, ox + Math.cos(cur) * 44, oy + Math.sin(cur) * 26 - 1, PAL.P);
        G.px(Math.round(ox + Math.cos(cur) * 44) - 1, Math.round(oy + Math.sin(cur) * 26) - 1, 3, 3, PAL.w);
      } else if (this.state === 'stun') {
        // 晕倒：头顶绕圈的小星星
        for (let i = 0; i < 3; i++) {
          const a = t * 4.5 + i * (TAU / 3);
          const sx = Math.round(ox + Math.cos(a) * 18), sy = Math.round(oy - 42 + Math.sin(a) * 4);
          const c1 = i % 2 ? PAL.y : PAL.w;
          G.px(sx - 2, sy, 5, 1, c1); G.px(sx, sy - 2, 1, 5, c1);
          G.px(sx - 1, sy - 1, 3, 3, PAL.y);
          G.px(sx, sy, 1, 1, PAL.w);
        }
      }
      ctx.restore();
    }
  }

  // ================= Boss：「癞蛤蟆大王」 =================
  // 100×50 三帧巨型癞蛤蟆（待机 / 张嘴抬臂 / 空中收腿；左右各补 15px 透明边，右前脚斜握一把金色三叉戟），血量 30（数值来自 js/monsters.js 里 ai === 'boss_toad' 的怪物条目，可在 monsterEditor.html 编辑）。
  // 招式：
  //   1) 岸上一蹦一蹦地跳向主角，靠近后蓄力吐舌（直线长舌，侧移或跳起可以躲）；
  //   2) 原地蓄力下蹲 → 明显向上起飞 → 升到最高后主体看不见，只有落点影子由小变大；落地范围伤害，跑出影子可躲；
  //   3) 血量低于 10：先跳到水里（下半身被水面遮住），停稳后再向主角喷更大的石头，并在主角附近召唤 3 只普通癞蛤蟆（从天上落下）；
  //      小癞蛤蟆全部被消灭后约 10 秒，会再次在主角附近召唤 3 只。
  const TK_HOP_T = 0.62, TK_HOP_H = 22;
  const TK_TONGUE_WIND = 0.55, TK_TONGUE_T = 0.62, TK_TONGUE_RANGE = 98, TK_TONGUE_R = 6;
  const TK_SLAM_WIND = 0.65, TK_SLAM_RISE = 0.32, TK_SLAM_AIR = 1.05, TK_SLAM_R = 46, TK_SLAM_RY = 22;
  const TK_WATER_WIND = 0.4, TK_WATER_AIR = 0.85, TK_WATER_COVER = 0.34;
  const TK_WATER_HP = 10, TK_RESUMMON_T = 10, TK_MINIONS = 3;
  const TK_STONE_SPEED = 92, TK_STONE_LIFE = 2.7, TK_STONE_RANGE = TK_STONE_SPEED * TK_STONE_LIFE;
  const TK_SUMMON_DELAY = 0.9;                 // 入水停稳后，过约 0.9 秒才开始召唤小癞蛤蟆
  const TK_MINION_DROP_H = 150, TK_MINION_DROP_T = 0.7;   // 小癞蛤蟆从 150px 高空加速落下

  function toadKingMonDef() {
    const arr = window.MONSTERS || [];
    for (const m of arr) if (m && m.ai === 'boss_toad') return m;
    return null;
  }
  let TOAD_KING_SPR = null;
  function toadKingSprites() {
    if (TOAD_KING_SPR) return TOAD_KING_SPR;
    const bd = toadKingMonDef();
    const sp = bd && MON_SPR[bd.id];
    if (sp && sp.length) { TOAD_KING_SPR = sp; return TOAD_KING_SPR; }
    // 兜底：怪物表被删掉时把普通癞蛤蟆放大 4 倍
    const src = MON_SPR.toad || [];
    TOAD_KING_SPR = src.map((fr) => {
      const w = fr.w * 4, h = fr.h * 4;
      const scale = (img) => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, w, h);
        return c;
      };
      return { img: scale(fr.img), white: scale(fr.white), w: w, h: h };
    });
    return TOAD_KING_SPR;
  }

  // 找一个能容纳 (w × h) 的平地（Boss 落点 / 小癞蛤蟆出生点用）
  function tkStandable(x, y, w, h) {
    const wd = G.world, T = G.TILE, TW = wd.T;
    if (!wd.canvas) return false;
    const MW = Math.floor(wd.canvas.width / T), MH = Math.floor(wd.canvas.height / T);
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) return false;
    const t = wd.tileAt(tx, ty);
    if (t === TW.WATER || t === TW.CAVE_PIT) return false;
    const probe = { x: x, y: y, w: w, h: h, z: 0, floor: 0, isPlayer: false, dashT: 0, air: false };
    if (wd.collides(probe)) return false;
    if (wd.surface(probe) !== 0) return false;
    return true;
  }
  // 从 (x, y) 向外按格找最近的可站立点（先试原位置，再逐圈找格心）
  function tkFindLandNear(x, y, w, h, maxRing) {
    if (tkStandable(x, y, w, h)) return { x: x, y: y };
    const wd = G.world, T = G.TILE;
    if (!wd.canvas) return null;
    const MW = Math.floor(wd.canvas.width / T), MH = Math.floor(wd.canvas.height / T);
    const cx = Math.floor(x / T), cy = Math.floor(y / T);
    const R = maxRing || 8;
    for (let r = 1; r <= R; r++) {
      let best = null, bd = Infinity;
      for (let ty = cy - r; ty <= cy + r; ty++) {
        for (let tx = cx - r; tx <= cx + r; tx++) {
          if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== r) continue;
          if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
          const px = (tx + 0.5) * T, py = (ty + 0.5) * T;
          if (!tkStandable(px, py, w, h)) continue;
          const dd = (px - x) * (px - x) + (py - y) * (py - y);
          if (dd < bd) { bd = dd; best = { x: px, y: py }; }
        }
      }
      if (best) return best;
    }
    return null;
  }
  // 在主角附近找 count 个可站立的格子中心（尽量离主角约 targetD 像素，并彼此分开）
  function tkFindSpawnPoints(px, py, count, targetD, minD, maxD) {
    const wd = G.world, T = G.TILE;
    if (!wd.canvas) return [];
    const tt = (G.TYPES && G.TYPES.toad) || { w: 13, h: 8 };
    const MW = Math.floor(wd.canvas.width / T), MH = Math.floor(wd.canvas.height / T);
    const cx = Math.floor(px / T), cy = Math.floor(py / T);
    const R = Math.ceil(maxD / T) + 1;
    const cand = [];
    for (let ty = cy - R; ty <= cy + R; ty++) {
      for (let tx = cx - R; tx <= cx + R; tx++) {
        if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
        const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
        const dd = Math.hypot(x - px, y - py);
        if (dd < minD || dd > maxD) continue;
        if (!tkStandable(x, y, tt.w, tt.h)) continue;
        cand.push({ x: x, y: y, dd: dd, score: Math.abs(dd - targetD) + Math.random() * 6 });
      }
    }
    cand.sort((a, b) => a.score - b.score);
    const out = [];
    for (const c of cand) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 26)) continue;
      out.push({ x: c.x, y: c.y });
    }
    return out;
  }
  // 检查精灵整个覆盖范围（可见部分 + 被水面遮住的下半身）落点都是水
  function tkWaterRect(x, y, spriteW, spriteH, h) {
    const wd = G.world;
    const halfW = spriteW / 2;
    const bottom = y + h / 2;
    const top = bottom - spriteH;
    for (let sy = top + 2; sy < bottom - 1; sy += 6) {
      for (let sx = x - halfW + 2; sx <= x + halfW - 2; sx += 6) {
        if (sy < 0 || !wd.isWater(sx, sy)) return false;
      }
    }
    return true;
  }
  // 找一处能把整只 Boss 放进水里的位置：优先最南侧、够宽的水面；y 让精灵底边落在南岸上方 2px，
  // 这样下半身（底部约 1/3）被水面盖住，头和上半身露在水面上
  function tkFindWaterSpot(nearX, spriteW, spriteH, h) {
    const wd = G.world, T = G.TILE, TW = wd.T;
    if (!wd.canvas) return null;
    const MW = Math.floor(wd.canvas.width / T), MH = Math.floor(wd.canvas.height / T);
    const halfW = spriteW / 2;
    for (let ty = MH - 2; ty >= 1; ty--) {
      let runStart = -1;
      for (let tx = 1; tx <= MW; tx++) {
        const isW = tx < MW && wd.tileAt(tx, ty) === TW.WATER;
        if (isW) { if (runStart < 0) runStart = tx; continue; }
        if (runStart >= 0) {
          const runEnd = tx;   // 开区间
          const lo = runStart * T + halfW + 2, hi = runEnd * T - halfW - 2;
          if (lo <= hi) {
            const y = (ty + 1) * T - 2 - h / 2;
            const x = Math.max(lo, Math.min(hi, nearX));
            if (tkWaterRect(x, y, spriteW, spriteH, h)) return { x: x, y: y };
          }
          runStart = -1;
        }
      }
    }
    return null;
  }

  class ToadKing {
    constructor(x, y, def) {
      const d = def || {};
      const bd = toadKingMonDef();
      const P = (bd && bd.params) || {};
      this.isBoss = true; this.kind = 'toadking';
      this.type = bd ? bd.id : 'boss_toad';
      this.name = d.name || (bd && bd.name) || '癞蛤蟆大王';
      this.x = x; this.y = y; this.w = P.w || 64; this.h = P.h || 36;
      this.z = 0; this.floor = 0; this.hz = P.hz || 30;
      this.t = { xp: P.xp || 50, undead: !!P.undead, air: false, dmg: P.dmg != null ? P.dmg : 1, colors: [PAL.g, PAL.G, PAL.n, PAL.w] };
      this.spd = P.speed != null ? P.speed : 64;
      this.maxHp = Math.max(1, d.hp || P.hp || 30); this.hp = this.maxHp;
      this.flash = 0; this.dead = false; this.time = Math.random() * 4;
      this.survive = false;
      this.state = 'chase'; this.st = 0; this.cd = 1.2; this.hitDone = false;
      this.lastAtk = ''; this.sameCnt = 0;
      this.facing = Math.PI / 2;
      this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      this.cdx = 0; this.cdy = 1;
      this.landY = y; this.dropY0 = y;
      this.hopT = 0; this.tongueLen = 0;
      this.slamX = x; this.slamY = y; this.slamFromX = x; this.slamFromY = y;
      this.wantWater = false; this.inWater = false;
      this.waterX = 0; this.waterY = 0; this.waterFromX = 0; this.waterFromY = 0; this.waterTarget = null;
      this.minions = []; this.resummonT = -1; this.summonDelay = 0;
    }

    update(dt, game) {
      if (this.dead) return;
      const p = game.player;
      this.time += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.floor = G.world.surface(this);
      const hidden = p.stealthT > 0;
      const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      let tvx = 0, tvy = 0, k = 8;
      const inFight = !!(this.survive || (game.boss && game.boss.phase === 'fight'));

      // 血量低于 10：准备跳进水里（高空下落途中先落完地，再跳进水）
      if (this.wantWater && !this.inWater && this.hp > 0 && this.state !== 'slamAir' && this.state !== 'slamRise' &&
          this.state !== 'toWaterWind' && this.state !== 'toWaterAir') {
        this.beginWaterJump(game);
      }

      if (this.state === 'chase') {
        // 岸上：一蹦一蹦地跳向主角；冷却好了按距离选招式（近身多吐舌，远一点多高跳砸地）
        this.facing = Math.atan2(dy, dx);
        if (!hidden) {
          this.hopT += dt;
          if (this.hopT >= TK_HOP_T) this.hopT -= TK_HOP_T;
          this.z = Math.sin(Math.PI * (this.hopT / TK_HOP_T)) * TK_HOP_H;
          const spd = this.spd || 64;
          tvx = ux * spd; tvy = uy * spd; k = 10;
          this.cd -= dt;
          if (this.cd <= 0 && inFight) {
            const inTongueRange = d <= TK_TONGUE_RANGE + 8;
            let atk = inTongueRange ? (Math.random() < 0.72 ? 'tongue' : 'slam') : (Math.random() < 0.42 ? 'slam' : null);
            if (atk === 'tongue' && this.lastAtk === 'tongue' && this.sameCnt >= 2) atk = 'slam';
            else if (atk === 'slam' && this.lastAtk === 'slam' && this.sameCnt >= 2) atk = inTongueRange ? 'tongue' : null;
            if (atk) {
              if (atk === this.lastAtk) this.sameCnt++;
              else { this.lastAtk = atk; this.sameCnt = 1; }
              this.hopT = 0; this.z = 0; this.vx = 0; this.vy = 0;
              this.hitDone = false; this.tongueLen = 0;
              if (atk === 'tongue') {
                this.state = 'tongueWind'; this.st = TK_TONGUE_WIND;
                this.cdx = ux; this.cdy = uy;
              } else {
                this.state = 'slamWind'; this.st = TK_SLAM_WIND;
              }
              G.audio.charge();
            } else {
              this.cd = 0.22 + Math.random() * 0.22;
            }
          }
        } else {
          // 浪人潜行：失去目标，停下不攻击
          this.hopT = 0; this.z = 0;
          this.cd = Math.max(this.cd, 0.7);
        }
      } else if (this.state === 'tongueWind') {
        // 吐舌蓄力：前段跟着主角瞄准，后段锁定方向（画面上显示瞄准虚线）
        this.st -= dt; k = 18; this.z = 0;
        if (!hidden && this.st > TK_TONGUE_WIND * 0.45) {
          this.cdx = ux; this.cdy = uy; this.facing = Math.atan2(dy, dx);
        }
        if (hidden) { this.state = 'chase'; this.cd = 0.8; }
        else if (this.st <= 0) {
          this.state = 'tongue'; this.st = TK_TONGUE_T; this.hitDone = false; this.tongueLen = 0;
          G.audio.swing();
        }
      } else if (this.state === 'tongue') {
        k = 22; this.z = 0;
        this.st -= dt;
        const pr = 1 - Math.max(0, this.st) / TK_TONGUE_T;
        const ext = pr < 0.32 ? pr / 0.32 : pr < 0.68 ? 1 : Math.max(0, 1 - (pr - 0.68) / 0.32);
        this.tongueLen = TK_TONGUE_RANGE * ext;
        if (!hidden && !this.hitDone && this.tongueLen > 4) {
          const sv = toadKingSprites()[0];
          const oy0 = this.y + this.h / 2 - (sv ? sv.h : 50) * 0.465;   // 嘴的世界 y
          const ax = this.cdx, ay = this.cdy;
          const along = (p.x - this.x) * ax + (p.y - oy0) * ay;
          const t2 = Math.max(0, Math.min(this.tongueLen, along));
          const qx = this.x + ax * t2, qy = oy0 + ay * t2;
          const airH = p.z - G.world.surface(p);
          if (Math.abs(p.x - qx) < TK_TONGUE_R + p.w / 2 && Math.abs(p.y - qy) < TK_TONGUE_R + p.h / 2 && airH < 9) {
            this.hitDone = true;
            p.hurt(game, this.x, this.y, this.t.dmg || 1);
            G.particles.burst(qx, qy, 6, { speed: 60, life: 0.3, color: [PAL.m, PAL.r, PAL.w], size: 2 });
          }
        }
        if (this.st <= 0) { this.state = 'recover'; this.st = 0.45; this.tongueLen = 0; }
      } else if (this.state === 'slamWind') {
        // 高空砸地蓄力：原地蹲下抖动（面前会有 ! 提示），蓄力完才开始起飞
        this.st -= dt; k = 20; this.z = 0;
        if (!hidden) this.facing = Math.atan2(dy, dx);
        if (hidden) { this.state = 'chase'; this.cd = 0.8; }
        else if (this.st <= 0) this.beginSlam(game);
      } else if (this.state === 'slamRise') {
        // 起飞：从蓄力位置沿弧线明显升上高空（这一段主体仍然看得见，之后才隐入高空）
        this.st -= dt;
        const pr = Math.max(0, Math.min(1, 1 - this.st / TK_SLAM_RISE));
        this.x = this.slamFromX + (this.slamX - this.slamFromX) * pr;
        this.y = this.slamFromY + (this.slamY - this.slamFromY) * pr;
        this.z = 220 * pr * pr;
        if (this.st <= 0) {
          this.x = this.slamX; this.y = this.slamY; this.z = 999;
          this.state = 'slamAir'; this.st = TK_SLAM_AIR;
        }
      } else if (this.state === 'slamAir') {
        // 已经跳到高空：主体不绘制（draw 直接返回），只显示落点影子；落地由 landSlam 处理
        this.st -= dt;
        if (this.st <= 0) this.landSlam(game);
      } else if (this.state === 'recover') {
        this.st -= dt; k = 18; this.z = 0;
        if (this.st <= 0) { this.state = 'chase'; this.cd = 1.0 + Math.random() * 0.3; }
      } else if (this.state === 'toWaterWind') {
        this.st -= dt; k = 18; this.z = 0;
        if (this.st <= 0) this.beginWaterAir(game);
      } else if (this.state === 'toWaterAir') {
        // 跳向水面的抛物线（可以看到整只癞蛤蟆飞过去）
        this.st -= dt;
        const pr = Math.max(0, Math.min(1, 1 - this.st / TK_WATER_AIR));
        this.x = this.waterFromX + (this.waterX - this.waterFromX) * pr;
        this.y = this.waterFromY + (this.waterY - this.waterFromY) * pr;
        this.z = Math.sin(Math.PI * pr) * 34;
        if (this.st <= 0) this.landWater(game);
      } else if (this.state === 'water' || this.state === 'waterSpit') {
        // 水里：上下浮沉；蓄力喷出大石头；同时处理小癞蛤蟆的全灭重召
        k = 16;
        this.z = 1.2 + Math.sin(this.time * 2.6) * 1.3;
        this.facing = Math.atan2(dy, dx);
        if (this.state === 'waterSpit') {
          this.st -= dt;
          if (this.st <= 0) {
            this.fireStone(game, ux, uy);
            this.state = 'water'; this.cd = 1.25 + Math.random() * 0.45;
          }
        } else {
          this.cd -= dt;
          if (!hidden && this.cd <= 0 && d < TK_STONE_RANGE - 10) {
            this.state = 'waterSpit'; this.st = 0.38;
            G.audio.charge();
          }
        }
        // 入水停稳后先等约 0.9 秒才第一次召唤；之后才进入「全部被消灭 → 约 10 秒重召」的计时
        if (this.summonDelay > 0) {
          this.summonDelay -= dt;
          if (this.summonDelay <= 0) { this.summonDelay = 0; this.summonMinions(game); }
        } else {
          this.updateMinions(dt, game);
        }
      }

      // 岸上的移动 / 惯性；空中和水中由各自的状态直接设置位置
      if (this.state !== 'slamRise' && this.state !== 'slamAir' && this.state !== 'toWaterAir' && !this.inWater) {
        const a = Math.min(1, k * dt);
        this.vx += (tvx - this.vx) * a;
        this.vy += (tvy - this.vy) * a;
        G.world.move(this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
        const kd = Math.pow(0.0008, dt);
        this.kx *= kd; this.ky *= kd;
      } else {
        this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      }

      // 接触伤害（岸上，且不在高空 / 入水飞行 / 潜行时）
      if (!hidden && !this.inWater && this.state !== 'slamRise' && this.state !== 'slamAir' && this.state !== 'toWaterAir' &&
          Math.abs(p.x - this.x) < (p.w + this.w) / 2 && Math.abs(p.y - this.y) < (p.h + this.h) / 2 &&
          (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
        p.hurt(game, this.x, this.y, this.t.dmg || 1);
      }
    }

    beginSlam(game) {
      const p = game.player;
      const tgt = tkFindLandNear(p.x, p.y, this.w, this.h, 8) || { x: this.x, y: this.y };
      this.slamFromX = this.x; this.slamFromY = this.y;
      this.slamX = tgt.x; this.slamY = tgt.y;
      // 蓄力结束：先进入可见的起飞阶段（沿弧线升空），升到最高后才隐入高空
      this.state = 'slamRise'; this.st = TK_SLAM_RISE; this.z = 0;
      this.facing = Math.atan2(tgt.y - this.slamFromY, tgt.x - this.slamFromX);
      G.audio.jump();
      game.shake(2);
      G.particles.burst(this.slamFromX, this.slamFromY + 10, 10, { speed: 55, life: 0.35, color: ['#8a6440', '#b5835a', '#e3b081'], size: 2 });
    }

    landSlam(game) {
      const p = game.player;
      this.z = 0; this.state = 'recover'; this.st = 0.9; this.cd = 1.1;
      const ex = (p.x - this.x) / TK_SLAM_R, ey = (p.y - this.y) / TK_SLAM_RY;
      const airH = p.z - G.world.surface(p);
      if (airH < 14 && ex * ex + ey * ey <= 1) p.hurt(game, this.x, this.y, this.t.dmg || 1);
      game.shake(7); game.hitStop(0.05); G.audio.land(); G.audio.roar();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        G.particles.burst(this.x + Math.cos(a) * 26, this.y + Math.sin(a) * 12, 1, { speed: 70, life: 0.4, color: ['#8a6440', '#b5835a', '#e3b081', PAL.w], size: 2 });
      }
    }

    beginWaterJump(game) {
      const sv = toadKingSprites()[0];
      // 入水判定仍按身体宽度 70（画布加宽到 100 只是给斜握的三叉戟留位置，不影响原来能跳的水面）
      const spot = tkFindWaterSpot(game.player.x, 70, sv ? sv.h : 50, this.h);
      if (!spot) { this.wantWater = false; this.state = 'chase'; this.cd = 0.8; return; }   // 没水可跳：继续在岸上打
      this.state = 'toWaterWind'; this.st = TK_WATER_WIND;
      this.tongueLen = 0; this.hitDone = true; this.z = 0;
      this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      this.waterTarget = spot;
      this.facing = Math.atan2(spot.y - this.y, spot.x - this.x);
      G.audio.charge();
    }

    beginWaterAir(game) {
      const spot = this.waterTarget || tkFindWaterSpot(game.player.x, 70, 50, this.h);
      if (!spot) { this.wantWater = false; this.state = 'chase'; this.cd = 0.8; return; }
      this.waterTarget = null;
      this.waterFromX = this.x; this.waterFromY = this.y;
      this.waterX = spot.x; this.waterY = spot.y;
      this.state = 'toWaterAir'; this.st = TK_WATER_AIR;
      this.facing = Math.atan2(spot.y - this.y, spot.x - this.x);
      G.audio.jump();
    }

    landWater(game) {
      this.x = this.waterX; this.y = this.waterY; this.z = 0;
      this.inWater = true; this.state = 'water'; this.cd = 1.0;
      this.hopT = 0; this.tongueLen = 0; this.resummonT = -1;
      this.summonDelay = TK_SUMMON_DELAY;   // 先在水里停稳（飞走），过一会儿才召唤小癞蛤蟆
      game.shake(4); game.hitStop(0.04); G.audio.splash();
      G.particles.burst(this.x, this.y + 6, 30, { speed: 105, life: 0.6, color: [PAL.s, PAL.w, '#8fa8e0', '#3d63b8'], size: 2 });
    }

    fireStone(game, ux, uy) {
      game.shots.push({
        x: this.x, y: this.y - 2, z: 10 + this.floor, vs: 10,
        vx: ux * TK_STONE_SPEED, vy: uy * TK_STONE_SPEED,
        life: TK_STONE_LIFE, kind: 'stone', big: true, bossShot: true
      });
      G.audio.shoot();
      G.particles.burst(this.x + ux * 12, this.y - 6 + uy * 12, 8, { speed: 55, life: 0.3, color: [PAL.S, PAL.s, PAL.k], size: 2 });
    }

    summonMinions(game) {
      const p = game.player;
      const pts = tkFindSpawnPoints(p.x, p.y, TK_MINIONS, 64, 34, 100);
      for (const pt of pts) {
        const e = new G.Enemy('toad', pt.x, pt.y, -1);
        // 小癞蛤蟆从天上落下来：先在 150px 高空（落下期间不行动、不造成接触伤害），落地后才开始追主角
        e.aggro = false;
        e.z = TK_MINION_DROP_H;
        e.dropT = TK_MINION_DROP_T; e.dropDur = TK_MINION_DROP_T; e.dropZ = TK_MINION_DROP_H;
        game.enemies.push(e);
        this.minions.push(e);
        G.particles.burst(pt.x, pt.y, 6, { speed: 40, life: 0.3, color: [PAL.p, PAL.m, PAL.w], size: 2 });
      }
      this.resummonT = -1;
      if (pts.length) G.audio.talk();
    }

    updateMinions(dt, game) {
      let alive = 0;
      for (const m of this.minions) if (m && !m.dead) alive++;
      if (alive > 0) { this.resummonT = -1; return; }   // 还有活的小癞蛤蟆：不开始倒数
      if (this.resummonT < 0) this.resummonT = TK_RESUMMON_T;   // 全部被消灭：约 10 秒后再召唤 3 只
      this.resummonT -= dt;
      if (this.resummonT <= 0) this.summonMinions(game);
    }

    hurt(dmg, fx, fy, kb) {
      if (this.dead) return;
      const ang = Math.atan2(fy - this.y, fx - this.x);
      this.flash = 0.1;
      G.particles.burst(this.x + Math.cos(ang) * 22, this.y + Math.sin(ang) * 12 - 6, 7, { speed: 70, life: 0.3, color: [PAL.g, PAL.n, PAL.w, PAL.G], size: 2 });
      this.hp -= dmg;
      if (this.hp <= 0) {
        this.hp = 0; this.dead = true;
        // Boss 死了，在场的小癞蛤蟆一并消灭
        for (const m of this.minions) {
          if (m && !m.dead) {
            m.hp = 0; m.dead = true;
            G.particles.burst(m.x, m.y - 2, 12, { speed: 90, life: 0.4, color: [PAL.g, PAL.n, PAL.w], size: 2 });
          }
        }
        G.particles.burst(this.x, this.y - 6, 40, { speed: 150, life: 0.75, color: [PAL.g, PAL.G, PAL.n, PAL.w], size: 2 });
      } else if (this.hp < TK_WATER_HP && !this.inWater) {
        this.wantWater = true;   // 血量低于 10：下一帧开始跳进水里
      }
    }

    shadow(cam) {
      const ox = Math.round(this.x - cam.x), oy = Math.round(this.y - cam.y);
      if (this.state === 'slamRise' || this.state === 'slamAir') {
        // 高空砸地：落点影子在起飞 + 高空阶段持续由小变大（给玩家躲避的时间）；影子画在落点 slamX/slamY 上
        const total = TK_SLAM_RISE + TK_SLAM_AIR;
        const elapsed = this.state === 'slamRise' ? (TK_SLAM_RISE - this.st) : (TK_SLAM_RISE + (TK_SLAM_AIR - this.st));
        const k = Math.max(0, Math.min(1, elapsed / total));
        const e = k * k * (3 - 2 * k);
        ctx.fillStyle = 'rgba(0,0,0,' + (0.22 + 0.24 * e).toFixed(3) + ')';
        ctx.beginPath();
        ctx.ellipse(Math.round(this.slamX - cam.x), Math.round(this.slamY - cam.y) + 2,
          7 + (TK_SLAM_R - 7) * e, 3 + (TK_SLAM_RY - 3) * e, 0, 0, TAU);
        ctx.fill();
        return;
      }
      if (this.inWater) return;   // 在水里不画地面影子
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(ox, oy + 12, 34, 12, 0, 0, TAU); ctx.fill();
    }

    draw(cam) {
      const sp = toadKingSprites();
      if (!sp || !sp.length) return;
      if (this.state === 'slamAir') return;   // 跳得太高：主体看不见（只剩 shadow() 画的落点影子）
      const ox = Math.round(this.x - cam.x), oy = Math.round(this.y - cam.y);
      const lift = Math.round(this.z);
      // 帧顺序：0 待机（闭嘴、四肢撑地） / 1 张嘴抬臂（吐舌、喷石、蓄力时） / 2 空中收腿（起跳、跳向水面、跳跃途中）
      let fi = 0;
      if (this.state === 'slamRise' || this.state === 'toWaterAir' || (this.state === 'chase' && this.z > 4)) fi = 2;
      else if (this.state === 'tongueWind' || this.state === 'tongue' || this.state === 'slamWind' ||
          this.state === 'waterSpit' || this.state === 'toWaterWind' || (this.state === 'water' && this.summonDelay > 0)) fi = 1;
      const s = sp[Math.min(fi, sp.length - 1)];
      const windup = this.state === 'tongueWind' || this.state === 'slamWind' || this.state === 'toWaterWind';
      const jx = windup ? (((this.time * 30) | 0) % 2 ? 1 : -1) : 0;
      const crouch = this.state === 'slamWind' ? 2 : 0;   // 蓄力时整个身体压低 2px
      const dx = Math.round(ox - s.w / 2 + jx), dy = Math.round(oy + this.h / 2 - s.h - lift + crouch);
      G.draw(this.flash > 0 ? s.white : s.img, dx, dy);

      // 在水里：用身后的水面盖住精灵下半身（从世界底图取同一位置像素，水纹完全一致）
      if (this.inWater && G.world.canvas) {
        const wc = G.world.canvas;
        const scx = Math.round(Math.max(0, Math.min(cam.x, wc.width - G.W)));
        const scy = Math.round(Math.max(0, Math.min(cam.y, wc.height - G.H)));
        const coverH = Math.max(1, Math.round(s.h * TK_WATER_COVER));
        ctx.drawImage(wc, scx + dx, scy + dy + s.h - coverH, s.w, coverH, dx, dy + s.h - coverH, s.w, coverH);
      }

      // 攻击特效（裁在地图内部，避免漏到外圈黑边）
      ctx.save();
      ctx.beginPath();
      ctx.rect(G.TILE - cam.x, G.TILE - cam.y, (G.MW - 2) * G.TILE, (G.MH - 2) * G.TILE);
      ctx.clip();
      const mx = dx + s.w / 2, my = dy + s.h * 0.535;   // 嘴的位置
      if (this.state === 'tongueWind') {
        // 吐舌瞄准虚线：从嘴沿锁定方向延伸到最大射程
        const fl = ((this.time * 24) | 0) % 2 === 0 ? PAL.r : PAL.y;
        for (let i = 0; i < 14; i++) {
          const r0 = 16 + i * 7, r1 = r0 + 4;
          pxLine(mx + this.cdx * r0, my + this.cdy * r0, mx + this.cdx * r1, my + this.cdy * r1, fl);
        }
      } else if (this.state === 'tongue' && this.tongueLen > 1) {
        // 伸出的长舌：深色描边 + 粉红舌身 + 舌尖；沿着方向微微摆动
        const len = this.tongueLen;
        const steps = Math.max(2, Math.ceil(len / 3));
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i <= steps; i++) {
            const d0 = (i / steps) * len;
            const wob = Math.sin(d0 * 0.28 - this.time * 28) * Math.min(2.4, d0 * 0.045);
            const qx = mx + this.cdx * d0 - this.cdy * wob, qy = my + this.cdy * d0 + this.cdx * wob;
            if (pass === 0) G.px(qx - 3, qy - 3, 7, 7, PAL.k);
            else G.px(qx - 2, qy - 2, 5, 5, PAL.m);
          }
        }
        const tx2 = mx + this.cdx * len, ty2 = my + this.cdy * len;
        G.px(tx2 - 5, ty2 - 5, 11, 11, PAL.k);
        G.px(tx2 - 4, ty2 - 4, 9, 9, PAL.m);
        G.px(tx2 - 2, ty2 - 2, 5, 5, PAL.r);
        G.px(tx2 - 1, ty2 - 1, 2, 2, PAL.w);
      } else if (this.state === 'waterSpit' || this.state === 'slamWind') {
        // 喷石头 / 高空砸地蓄力提示（头顶 ! ；砸地时还伴有下蹲抖动）
        G.text('!', ox - 3, dy - 12, PAL.y, { scale: 2, shadow: PAL.k });
      }
      ctx.restore();
    }
  }

  G.Player = Player;
  G.Enemy = Enemy;
  G.Boss = Boss;
  G.ToadKing = ToadKing;
  G.DASH_TIME = DASH_TIME;
  G.DASH_DMG = DASH_DMG;
  G.drawSpear = drawSpear;
  G.P_HZ = P_HZ;
  G.enemyHitPoints = enemyHitPoints;
  G.AIR_HIT_PAD = AIR_HIT_PAD;
  // 手柄/键盘技能瞄准线的长度：与主角实际出招距离一致（ang 为瞄准角度）
  //   flame    火焰弹：从枪口 8px 处出发，飞到自己射程边缘（flameRange），从主角算起 = 8 + range
  //   ulti     终结突刺：完全伸出时枪尖到主角 76px（和判定 / 绘制共用同一数值）
  //   shuriken 螺旋手里剑：最多飞 330px/s × 1.8s，但在屏幕内只画到可见区域边缘
  G.skillAimReach = function (p, kind, ang) {
    if (!p) return 0;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const oy = p.y - 4;
    if (kind === 'flame') {
      const mx = p.x + dx * FLAME_MUZZLE, my = oy + dy * FLAME_MUZZLE;
      const range = flameRange(mx, my, dx, dy);
      return range > 0 ? FLAME_MUZZLE + range : 0;
    }
    if (kind === 'ulti') return ULT_REACH;
    if (kind === 'shuriken') {
      const mx = p.x + dx * SHURIKEN_MUZZLE, my = oy + dy * SHURIKEN_MUZZLE;
      return SHURIKEN_MUZZLE + Math.min(SHURIKEN_SPEED * SHURIKEN_LIFE, viewEdgeRange(mx, my, dx, dy));
    }
    return 0;
  };
})();
