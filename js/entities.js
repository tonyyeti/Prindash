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
  // NPC 精灵来自 js/npcs.js 的 window.NPCS（可用 npcEditor.html 可视化编辑）
  const NPC_SPR = (G.SPR.npcs = {});
  for (const d of (window.NPCS || [])) {
    NPC_SPR[d.id] = (d.frames || []).map((rows) => ({ img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length }));
  }
  if (NPC_SPR.merchant && NPC_SPR.merchant[0]) S.npc = NPC_SPR.merchant[0];
  // NPC 立绘来自 js/npcs.js 的 portrait 字段（48×60 字符网格，可用 npcEditor.html 编辑）：G.SPR.portraitNpc[id] = { img, white, w, h }
  S.portraitNpc = {};
  for (const d of (window.NPCS || [])) {
    const pr = d.portrait;
    if (Array.isArray(pr) && pr.length && pr[0]) S.portraitNpc[d.id] = { img: G.bake(pr, false), white: G.bake(pr, true), w: pr[0].length, h: pr.length };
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
  const P_HZ = 13;           // 主角身体占用的 z 区间高度
  const ULT_T = 0.28;        // 终结突刺（Q）时长
  const SLIDE_T = 0.18;      // 冲过岩石却停在岩石上时，滑回起冲一侧的时长
  const PIT_FALL_T = 0.55;   // 掉进洞穴深坑的掉落动画时长（播完再扣 1 颗心并回到安全点）
  const PUSH_T = (G.world && G.world.PUSH_T) || 0.3;   // 推圆石移动一格的时长（和 world.js 的 PUSH_T 一致）
  const PARRY_T = 0.22;      // 武士道指环：按下左键后的格挡窗口
  const PARRY_FX = 0.28;     // 十字斩特效时长
  const PRAY_T = 3;          // 祈祷蓄力时长（秒）
  const PRAY_COST = 5;       // 祈祷消耗的冲刺能量
  const REGEN_T = 15;        // 钢铁之心回血间隔（秒）
  const AOE_R = 46;          // 十字斩 / 荆棘的作用半径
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
  const WATER_SINK = 0.75;   // 身体区域落在水面上的比例达到这个值才算“落水”（只在岸边沾到一点水不算）
  const BUBBLE_N = 2;        // 珍珠头冠：每次攻击（普攻 / 冲刺 / 终结突刺，空挥或命中）都只冒 2 个泡泡

  function angDiff(a, b) {
    let d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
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
      this.safeX = x; this.safeY = y; this.safeZ = 0;   // 最近一次站立的安全点（落水后回到这里）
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
      const inp = game.playerLocked ? LOCKED_INP : G.input;
      const F = this.f || {};
      this.inv = Math.max(0, this.inv - dt);
      // 冲刺没有冷却：上一轮冲刺一结束，再按一次就能再冲（右键一次只冲一轮，要继续需重新按下）
      if (this.dashT > 0) this.dashT = Math.max(0, this.dashT - dt);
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

      let mx = inp.axisX(), my = inp.axisY();
      const ml = Math.hypot(mx, my);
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
      }
      if (this.swingT > 0 && this.ultiT <= 0) this.facing = this.aim;   // 挥击期间面向攻击方向

      // 冲刺：朝光标方向（光标未进过画布时退回移动方向），霸体 + 免伤，撞到敌人造成伤害
      // 公主初始不会冲刺，需通过冲刺试炼解锁（canDash）
      if ((inp.keyDash() || inp.mouseDash()) && this.canDash && this.dashT <= 0 && this.ultiT <= 0) {
        let ang = inp.aimAngle(this.x, this.y - 4, G.world.cam);
        if (ang === null) ang = ml > 0 ? Math.atan2(my, mx) : this.facing;
        this.ddx = Math.cos(ang);
        this.ddy = Math.sin(ang);
        this.dashX = this.x;
        this.dashY = this.y;
        this.swingDir = -this.swingDir;
        this.swingT = 0;
        this.dashT = this.dashTime;
        this.inv = Math.max(this.inv, this.dashTime + 0.1);
        this.hitSet.clear();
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
        }
        G.audio.wave();
        G.particles.burst(this.x, this.y - 4, 16, { speed: 60, life: 0.5, color: [PAL.d, PAL.E, PAL.S], size: 2 });
      }
      if (this.stealthT > 0 && Math.random() < 0.3) {
        G.particles.burst(this.x + (Math.random() * 10 - 5), this.y - 2 - Math.random() * 6, 1, { speed: 10, life: 0.45, color: [PAL.d, PAL.E, PAL.S] });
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
          game.thrown.push({ x: this.x + Math.cos(ang) * 8, y: this.y - 4 + Math.sin(ang) * 8, ang: ang, t: 0, life: 1.8, hit: new Set() });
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
      // → 扣血并回到岸边（三叉戟可涉水）；只在岸边浅水区沾到一点水不会受伤，可以沿着水边走动
      // 洞穴深坑同理：整个人都在坑上且不在冲刺中 → 掉下去、扣 1 颗心并回到最近的安全点（三叉戟不能涉坑）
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
          const bodyHit = Math.abs(e.x - this.x) < (e.w + this.w) / 2 + DASH_PAD &&
                          Math.abs(e.y - this.y) < (e.h + this.h) / 2 + DASH_PAD;
          const tipHit = this.tmpl === 'princess' &&
                         Math.abs(e.x - tipX) < e.w / 2 + 5 && Math.abs(e.y - tipY) < e.h / 2 + 5;
          if (!bodyHit && !tipHit) continue;
          // 空中敌人只能在空中冲刺时命中；地面敌人按 z 区间重叠判定（忍者鞋空中冲刺可无视）
          if (e.t.air) {
            if (!this.air) continue;
          } else if (!(F.ninja && this.air) && !(e.z + (e.floor || 0) < this.z + P_HZ + 8 && e.z + (e.floor || 0) + e.hz > this.z - 4)) continue;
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
            let hit;
            if (isSpear) {
              hit = Math.abs(e.x - tipX) < e.w / 2 + 5 && Math.abs(e.y - tipY) < e.h / 2 + 5;
              if (!hit) hit = Math.abs(e.x - this.x) < (e.w + this.w) / 2 + 4 && Math.abs(e.y - this.y) < (e.h + this.h) / 2 + 4;
            } else if (this.sweep) {
              // 横劈：身前大扇形，范围比突刺更宽
              const dx = e.x - this.x, dy = e.y - this.y;
              hit = Math.hypot(dx, dy) < 34 + e.w / 2 && Math.abs(angDiff(Math.atan2(dy, dx), cur)) < 0.95;
            } else {
              const dx = e.x - this.x, dy = e.y - this.y;
              hit = Math.hypot(dx, dy) < REACH + e.w / 2 && Math.abs(angDiff(Math.atan2(dy, dx), cur)) < 0.9;
            }
            if (!hit) continue;
            // 空中敌人只能在空中命中；地面敌人按 z 区间重叠判定
            if (e.t.air) {
              if (!this.air) continue;
            } else if (!(e.z + (e.floor || 0) < this.z + P_HZ + 8 && e.z + (e.floor || 0) + e.hz > this.z - 4)) continue;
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
          const dx = e.x - this.x, dy = e.y - this.y;
          const along = dx * ax + dy * ay, perp = Math.abs(-dx * ay + dy * ax);
          if (along < -6 || along > tipD + e.w / 2 || perp > e.w / 2 + 8) continue;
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

    fallInWater(game) {
      const wx = this.x, wy = this.y;
      this.x = this.safeX;
      this.y = this.safeY;
      this.z = this.safeZ;
      this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
      G.audio.splash();
      G.particles.burst(wx, wy, 16, { speed: 85, life: 0.5, color: [PAL.s, PAL.w, '#3d63b8'], size: 2 });
      game.hitStop(0.06);
      game.shake(4);
      if (this.inv <= 0) {
        this.hp--;
        this.inv = 1.0;
        G.audio.hurt();
        if (this.hp <= 0) game.die();
      }
    }

    // 掉进洞穴深坑：先开始掉落动画——主角停在坑口、往坑里缩下去（见 update 里 pitT 分支和 draw）；动画播完在 finishPitFall 里扣 1 颗心并回到最近的安全点
    fallInPit(game) {
      if (this.pitT > 0) return;
      this.pitT = PIT_FALL_T;
      this.pitX = this.x; this.pitY = this.y;
      this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
      this.swingT = 0; this.ultiT = 0; this.stealthT = 0;
      G.audio.splash();
      G.particles.burst(this.x, this.y + 2, 10, { speed: 55, life: 0.35, color: ['#1a1410', '#4a3324', '#8a6440'], size: 2 });
      game.shake(2);
    }

    // 掉落动画播完：回到最近的安全点、扣 1 颗心（粒子换成坑口的暗色尘土）
    finishPitFall(game) {
      const wx = this.pitX, wy = this.pitY;
      this.pitT = 0;
      this.x = this.safeX;
      this.y = this.safeY;
      this.z = this.safeZ;
      this.vx = 0; this.vy = 0; this.vz = 0; this.kx = 0; this.ky = 0; this.dashT = 0;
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
      if (this.inv > 0 || this.dashT > 0 || this.pitT > 0 || game.state !== 'play') return;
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
  // hz = 身体占用的 z 区间高度，zBase = 巡航高度，air = 空中敌人（只能在空中冲刺命中），aggro = 仇恨半径，xp = 击杀掉落的怪物碎片颗粒数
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
      colors: AI_COLORS[d.ai] || [PAL.s, PAL.w, PAL.S]
    };
    MON_SPR[d.id] = (d.frames || []).map((rows) => ({ img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length }));
  }
  const FALLBACK_ID = TYPES.slime ? 'slime' : (Object.keys(TYPES)[0] || '');
  const FALLBACK_T = TYPES[FALLBACK_ID] || { ai: 'hop', w: 12, h: 7, hp: 2, speed: 30, dmg: 1, kb: 1, hz: 10, zBase: 0, aggro: 80, xp: 1, colors: [PAL.s, PAL.w] };

  class Enemy {
    constructor(type, x, y, camp) {
      const id = TYPES[type] ? type : FALLBACK_ID;
      const t = TYPES[id] || FALLBACK_T;
      this.type = id; this.t = t;
      this.ai = t.ai;
      this.spr = MON_SPR[id] || [];
      this.x = x; this.y = y; this.w = t.w; this.h = t.h;
      this.hx = x; this.hy = y;          // 驻守点位，脱战后回到这里
      this.camp = camp === undefined ? -1 : camp;
      this.aggro = false;
      this.vx = 0; this.vy = 0; this.kx = 0; this.ky = 0;
      this.hp = t.hp; this.flash = 0; this.dead = false;
      this.z = t.zBase; this.zT = t.zBase; this.hz = t.hz;
      // 高台适配：floor = 脚下台面高度（地面 0 / 高台 CLIFF_H）。this.z 始终是「相对脚下地面的离地高度」，
      // 跨层级的判定（碰撞、命中、接触、弹丸）一律用绝对高度 this.z + this.floor；绘制仍只按 this.z 上移（高台顶面就画在逻辑格子里）
      this.floor = G.world.surface(this);
      this.time = Math.random() * 10; this.seed = Math.random() * TAU;
      this.state = (this.ai === 'wasp' || this.ai === 'eye') ? 'hover' : 'chase';
      this.st = 0;
      this.cd = (this.ai === 'wasp' || this.ai === 'eye') ? 0.9 + Math.random() * 0.9 : 1.2;
      this.cdx = 0; this.cdy = 0;
      this.faceX = 0; this.faceY = 1;   // 盾卫的举盾朝向（默认朝下）
    }

    update(dt, game) {
      const p = game.player;
      const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      this.time += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.floor = G.world.surface(this);   // 每帧按脚下地块刷新台面高度（走上 / 走下高台时碰撞与判定随之切换）

      // 仇恨：主角靠近才追击，拉远后脱战回巢；浪人潜行期间看不到他、不会产生仇恨
      if (!this.aggro) {
        if (d < this.t.aggro && !(p.stealthT > 0)) this.aggro = true;
      } else if (d > this.t.aggro * 2.2) {
        this.aggro = false;
        if (this.ai === 'brute' || this.ai === 'knight' || this.ai === 'caster' || this.ai === 'lunge' || this.ai === 'bomber' || this.ai === 'shield') this.state = 'chase';
        else if (this.ai === 'wasp' || this.ai === 'eye') this.state = 'hover';
        this.cd = 1.2;
      }

      let tvx = 0, tvy = 0, k = 8;
      if (!this.aggro) {
        // 未发现主角：原地待机，被撞开就走回驻守点
        if (this.ai === 'hop') this.z = 1.5 + Math.sin(this.time * 3) * 1.5;
        else if (this.ai === 'eye') this.z = this.t.zBase + Math.sin(this.time * 2.5 + this.seed) * 2;
        else if (this.ai === 'wasp') this.z += (this.t.zBase - this.z) * Math.min(1, 6 * dt);
        const hx = this.hx - this.x, hy = this.hy - this.y, hd = Math.hypot(hx, hy);
        if (hd > 2) {
          tvx = (hx / hd) * this.t.speed * 1.5;
          tvy = (hy / hd) * this.t.speed * 1.5;
          if (this.ai === 'hop') this.z = 1.5 + 5.5 * Math.abs(Math.sin(this.time * 6));
        }
      } else if (this.ai === 'hop') {
        // 一蹦一蹦地追，蹦起来时离地
        const h = Math.max(0, Math.sin(this.time * 5.5));
        this.z = h * 7;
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

      if (Math.abs(p.x - this.x) < (p.w + this.w) / 2 && Math.abs(p.y - this.y) < (p.h + this.h) / 2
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
      else fi = !this.aggro || this.state === 'rest' || this.state === 'windup' ? 0 : ((this.time * 5) | 0) % 2;
      fi = Math.max(0, Math.min(fi, fr.length - 1));
      const s = fr[fi];
      const windup = (this.ai === 'brute' && this.state === 'windup') ||
        (this.ai === 'wasp' && this.state === 'windup') ||
        (this.ai === 'eye' && this.state === 'charge') ||
        (this.ai === 'knight' && this.state === 'windup') ||
        (this.ai === 'caster' && this.state === 'windup') ||
        (this.ai === 'lunge' && this.state === 'windup') ||
        (this.ai === 'bomber' && this.state === 'windup') ||
        (this.ai === 'shield' && this.state === 'windup');
      const jx = windup ? (((this.time * 40) | 0) % 2 ? 1 : -1) : 0;
      const lift = Math.round(this.z);
      G.draw(this.flash > 0 ? s.white : s.img, ox - s.w / 2 + jx, oy + this.h / 2 - s.h - lift);

      if (this.ai === 'brute') {
        if (this.state === 'windup') G.text('!', ox - 3, oy - 27, PAL.y, { scale: 2, shadow: PAL.k });
        if (this.hp < this.t.hp) {
          G.px(ox - 7, oy - 16, 14, 3, PAL.k);
          G.px(ox - 6, oy - 15, Math.ceil(12 * this.hp / this.t.hp), 1, PAL.r);
        }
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
    skillEPressed: () => false, ultimatePressed: () => false, keyDash: () => false, mouseDash: () => false, aimAngle: () => null
  };
  // 巨型洞穴蛛的精灵（70×50，两帧走路）：以小蜘蛛的精灵（14×10，两帧）为基础 5 倍放大，保留原来的轮廓 / 配色 / 白色十字纹与红色中心，再加适量细节：
  // 身体左上加紫色受光内缘 + 少量洋红亮点、白色纹样与红色中心右下加 1px 阴影/左上亮点、腿沿原路径画成圆头粗线（黑描边 + 暗紫芯 + 关节亮紫小点）
  const BOSS_FRAMES = [
    [
      '......kkk....................................................kkk......',
      '.....kkkkkk................................................kkkkkk.....',
      '.....kkpkkkk..............................................kkkkPkk.....',
      '.....kkkPkkkk............................................kkkkPkkk.....',
      '......kkkPkkkk..........................................kkkkPkkk......',
      '......kkkkPkkkk...............pppppppppp...............kkkkPkkkk......',
      '.......kkkkPkkkk..............pppppppppp..............kkkkPkkkk.......',
      '........kkkkPkkkk.............pppppppppp.............kkkkpkkkk........',
      '.........kkkPPPkkk............pppppppppp............kkkPPPkkk.........',
      '.........kkkPPPPkkk...........pppppppppp...........kkkPPPPkkk.........',
      '.........kkPPPPPPkkk.....kkkkkPPPPPPPPPPkkkkk.....kkkPPPPPPkk.........',
      '.........kkPPPPPPPkkk....kkkkkPPPPPPPPPPkkkkk....kkkPPPPPPPkk.........',
      '.........kkPPPPPPPPkkk...kkkkkPPPPPPPPPPkkkkk....kkPpPPPPPPkk.........',
      '.........kkkPPPPPPPPkkk..kkkkkPPPPPPPPPPkkkkk....kkPPPPPPPkkk.........',
      '..........kkkPPPPPPPPkkk.kkkkkPPPPPPPPPPkkkkk....kkPPPkkkkkk..........',
      '...........kkkPPPPPPPPkkkPPPPPPPPPPPPPPPPPPPPkkkkkkPPPkkkkk...........',
      '............kkkPPPPkPPPkkkPPPPPPPPPPPPPPPPPPPkkkkkkPPPkk..............',
      '.............kkkPPPkkPPPkkPPPPPPPPPPPPPPPPPPPkkkkkkPPPkk..............',
      '..............kkkPkkkkPkkkPPPPPPPPPPPPPPPPPPPkkkkkkkPkkk..............',
      '......kkkkkkkk.kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk......kkk......',
      '.....kkkkkkkkkkPkkkPPkkkPPPPPPwwwwwwwwwePPPPPPPPPPPkkkPkkkkkkkkkk.....',
      '....kkkPPPPPPkkkPPPPPPPPPPPPPPwwwwwwwwwePPPPPPPPPPPPPPPkkkkkkkPkkk....',
      '...kkkPPPPPPPPkkPPPPPPPPPPPPPPwwwwwwwwwePPPPPPPPPPPPPPPkkkkkkPpPkkk...',
      '..kkkkPPPPPPPkkkPPPPPPPPPPPPPPwwwwwwwwwePPPPPPPPPPPPPPPkkkkkkkPPkkkk..',
      '.kkkkPkkPPPkkkkPPPPPPPPPPPPPPPssssssssssPPPPPPPPPPPPPPPkkkkkkkkkPkkkk.',
      '.kkkPkkkkPPPkkkPPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkk.kkkkPkkk.',
      'kkkPkkkkkkPPPkkkPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkk..kkkkPkkk',
      'kkPkkkk.kkkPPPkkPPPPPPPPPwwwwerrsmrrrrrRwwwwePPPPPPPPPPkkkkk...kkkkPkk',
      'kkkPkkkkkkPPPkkkPPPPPPPPPwwwwerrmmrrrrrRwwwwePPPPPPPPPPkkkkk..kkkkPkkk',
      '.kkkPkkkkPPPkkkPPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkk.kkkkPkkk.',
      '.kkkkPkkPPPkkkkPPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkkkkkkPkkkk.',
      '..kkkkPPPPPPPkkkPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkkkkPPkkkk..',
      '...kkkPpPPPPPPkkPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkkkPPPkkk...',
      '..kkkkPPPPPPPkkkPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkkkkPPkkkk..',
      '.kkkkPkkkkkkkkkPkkkPPPPPPsssssRRRRRRRRRRsssssPPPPPPPPPPkkkkkkkkkPkkkk.',
      '.kkkPkkkkkkkkk.kkkkkPPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk......kkkkPkkk.',
      'kkkPkkkk......kkkPkkkPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk.......kkkkPkkk',
      'kkPkkkk......kkkPPPkkPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk........kkkkpkk',
      'kkkkkk......kkkPPPkkkPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk.........kkkkkk',
      '.kkk.......kkkPPPkkkPPPPPPPPPPssssssssssPPPPPPPPPPkkkkk.kkk.......kkk.',
      '..........kkkPPPkkk.kkkkkPPPPPPPPPPPPPPPPPPPPkkkkk.....kkkkk..........',
      '.........kkkPPPkkk..kkkkkPPPPPPPPPPPPPPPPPPPPkkkkk....kkkPkkk.........',
      '........kkkPPPkkk...kkkkkPPPPPPPPPPPPPPPPPPPPkkkkk....kkPPPkkk........',
      '.......kkkkPPkkk....kkkkkPPPPPPPPPPPPPPPPPPPPkkkkk....kkkPPkkkk.......',
      '......kkkkPkkkk.....kkkkkPPPPPPPPPPPPPPPPPPPPkkkkk.....kkkkPkkkk......',
      '......kkkPkkkk...........kkkkkkkkkkkkkkkkkkkk...........kkkkPkkk......',
      '.....kkkPkkkk............kkkkkkkkkkkkkkkkkkkk............kkkkPkkk.....',
      '.....kkpkkkk.............kkkkkkkkkkkkkkkkkkkk.............kkkkPkk.....',
      '.....kkkkkk..............kkkkkkkkkkkkkkkkkkkk..............kkkkkk.....',
      '......kkk................kkkkkkkkkkkkkkkkkkkk................kkk......',
    ],
    [
      '......................................................................',
      '......................................................................',
      '......................................................................',
      '......................................................................',
      '......................................................................',
      '......kkk....................................................kkk......',
      '.....kkkkkk................................................kkkkkk.....',
      '.....kkpkkkk..............................................kkkkPkk.....',
      '.....kkkPkkkk............................................kkkkPkkk.....',
      '......kkkPkkkk..........................................kkkkPkkk......',
      '......kkkkPkkkk...............pppppppppp...............kkkkPkkkk......',
      '.......kkkkPkkkk..............pppppppppp..............kkkkPkkkk.......',
      '........kkkkPkkkk.............pppppppppp.............kkkkpkkkk........',
      '.........kkkPPPkkk............pppppppppp............kkkPPPkkk.........',
      '.........kkkPPPPkkk...........pppppppppp...........kkkPPPPkkk.........',
      '.........kkPPPPPPkkk.....kkkkkPPPPPPPPPPkkkkk.....kkkPPPPPPkk.........',
      '.........kkPPPPPPPkkk....kkkkkPPPPPPPPPPkkkkk....kkkPPPPPPPkk.........',
      '.........kkPPPPPPPPkkk...kkkkkPPPPPPPPPPkkkkk....kkPpPPPPPPkk.........',
      '.........kkkPPPPPPPPkkk..kkkkkPPPPPPPPPPkkkkk....kkPPPPPPPkkk.........',
      '..........kkkPPPPPPPPkkk.kkkkkPPPPPPPPPPkkkkk....kkPPPkkkkkk..........',
      '...........kkkPPPPPPPPkkkPPPPPPPPPPPPPPPPPPPPkkkkkkPPPkkkkk...........',
      '............kkkPPPPkPPPkkkPPPPPPPPPPPPPPPPPPPkkkkkkPPPkk..............',
      '.............kkkPPPkkPPPkkPPPPPPPPPPPPPPPPPPPkkkkkkPPPkk..............',
      '..............kkkPkkkkPkkkPPPPPPPPPPPPPPPPPPPkkkkkkkPkkk..............',
      '...............kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk...............',
      '..........kkkkkPkkkPPkkkPwwwwwwwwwwwwwwwwwwwePPPPPPkkkPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwwwwwwwwwwwwwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwwwwwwwwwwwwwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwwwwwwwwwwwwwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwwsssssssssswwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwerrrrrrrrrRwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwerrsmrrrrrRwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPwwwwerrmmrrrrrRwwwwePPPPPPPPPPkkkkk..........',
      '..........kkkkkPPPPPPPPPPsssssRRRRRRRRRRsssssPPPPPPPPPPkkkkk..........',
      '...............kkkkkPPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk...............',
      '...............kkkkkPPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk...............',
      '...............kkkkkPPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk...............',
      '...............kkkkkPPPPPPPPPPwwwwwwwwwePPPPPPPPPPkkkkk...............',
      '...............kkkkkPPPPPPPPPPssssssssssPPPPPPPPPPkkkkk...............',
      '...............kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk...............',
      '...............kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk...............',
      '...............kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk...............',
      '...............kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk...............',
      '...............kkkkkkkkkkPPPPPPPPPPPPPPPPPPPPkkkkkkkkkk...............',
      '....................kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....................',
      '....................kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....................',
      '....................kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....................',
      '....................kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....................',
      '....................kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....................',
    ]
  ];
  let BOSS_SPR = null;
  function bossSprites() {
    if (BOSS_SPR) return BOSS_SPR;
    BOSS_SPR = BOSS_FRAMES.map((rows) => ({ img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length }));
    return BOSS_SPR;
  }
  class Boss {
    constructor(x, y, def) {
      const d = def || {};
      this.isBoss = true; this.type = 'boss';
      this.name = d.name || '盘踞在试炼洞穴的巨型洞穴蛛';
      this.x = x; this.y = y; this.w = 60; this.h = 36;
      this.z = 0; this.floor = 0; this.hz = 24;
      this.t = { xp: 50, undead: false, air: false, dmg: 1, colors: [PAL.P, PAL.d, PAL.r, PAL.w] };   // 兼容主角攻击 / 掉落结算用的敌人字段；被击败后爆炸完喷 50 个怪物碎片
      this.maxHp = d.hp || 20; this.hp = this.maxHp;
      this.flash = 0; this.dead = false; this.time = Math.random() * 4;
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
      if (this.state === 'chase') {
        // 缓慢爬向主角；冷却好了按与主角的距离挑攻击（近身多抬脚扫荡、远了多冲刺），带随机性
        this.facing = Math.atan2(dy, dx);
        tvx = ux * BOSS_CHASE_SPD; tvy = uy * BOSS_CHASE_SPD;
        this.cd -= dt;
        if (this.cd <= 0 && game.boss && game.boss.phase === 'fight') {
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
            p.hurt(game, this.x, this.y, 1);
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
      if (this.state !== 'stun' && Math.abs(p.x - this.x) < (p.w + this.w) / 2 && Math.abs(p.y - this.y) < (p.h + this.h) / 2
          && (this.z + this.floor) < p.z + P_HZ && p.z < (this.z + this.floor) + this.hz) {
        p.hurt(game, this.x, this.y, 1);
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
    }
  }

  G.Player = Player;
  G.Enemy = Enemy;
  G.Boss = Boss;
  G.DASH_TIME = DASH_TIME;
  G.DASH_DMG = DASH_DMG;
  G.drawSpear = drawSpear;
  G.P_HZ = P_HZ;
})();
