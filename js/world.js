// 场景：瓦片地图（草地 / 岩石 / 河流 / 高台）、一次性烘焙底图、分高度碰撞、跟随相机
(function () {
  const G = window.G;
  const T = (G.TILE = 16);
  // 地图数据来自 js/map1.1.js、js/map1.2.js 等文件里的 window.MAPS（可用 mapEditor.html 可视化编辑）
  const MAPS = window.MAPS || [];
  let MW = (G.MW = 68), MH = (G.MH = 40), W = MW * T, H = MH * T;
  const CLIFF_H = 16;        // 高台（二层山地）相对地面的抬升高度
  const ROCK_H = 12;         // 普通岩石顶面高度（仅用作冲刺停在岩石上时滑落的起始高度；岩石顶不能站立）
  const T_GRASS = 0, T_ROCK = 1, T_WATER = 2, T_HIGH = 3, T_SAND = 4, T_TREE = 5, T_BOULDER = 6, T_DOCK = 7;
  // 放在高台上的地面地标（篝火 B / 出生点 S / 商人 M / 铁匠 F / 铁砧 a / 铁块 i / 试炼碑 T / 宝箱 c / 怪物营地 0-9）：
  // 上下左右至少有 2 格是 '^' 时，地标脚下那格仍算高台顶面（不在高台中间留出一个坑）；放在平地上就保持普通地面
  const HIGH_MARKS = 'BSMFaicT0123456789';
  function onHighGrid(grid, tx, ty) {
    const r = grid[ty] || '', up = grid[ty - 1] || '', dn = grid[ty + 1] || '';
    let n = (r[tx + 1] === '^') + (r[tx - 1] === '^') + (up[tx] === '^') + (dn[tx] === '^');
    return n >= 2;
  }

  const world = (G.world = {
    tiles: null, canvas: null, cam: { x: 0, y: 0 },
    CLIFF_H: CLIFF_H, ROCK_H: ROCK_H,
    T: { GRASS: T_GRASS, ROCK: T_ROCK, WATER: T_WATER, HIGH: T_HIGH, SAND: T_SAND, TREE: T_TREE, BOULDER: T_BOULDER, DOCK: T_DOCK },
    start: null, camps: [], saves: [], portals: [], npcs: [], trials: [], boats: [], trees: [], boulders: [], rocks: [], pickups: [], houses: [],
    castles: [], spear: null, chests: [],
    mapIndex: 0, name: '', tag: ''
  });
  world.mapCount = () => MAPS.length;

  function tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return T_ROCK;
    return world.tiles[ty * MW + tx];
  }
  world.tileAt = tileAt;

  // 载入第 i 张地图并烘焙底图：. 草地  # 岩石  ~ 水（河/海）  ^ 高台  b 沙滩  t 树  R 巨岩  W 破船  E 路口  S 出生点  B 篝火  c 宝箱  1-9、0 营地（编成取 campTypes[N-1]，0 = 第 10 号营地）
  // 另有：D 木码头（可走过）  C 城堡（底边中格标记，占 19×9、整块阻挡）  w 断枪（交互拾取物，序章后第一章用）
  function load(i) {
    const n = MAPS.length || 1;
    i = ((i % n) + n) % n;
    const M = MAPS[i] || {};
    world.mapIndex = i;
    world.name = M.name || ('地图 ' + (i + 1));
    world.tag = M.tag || ('CHAPTER ' + (i + 1));
    MW = G.MW = M.width || 68;
    MH = G.MH = M.height || 40;
    W = MW * T;
    H = MH * T;
    world.tiles = new Uint8Array(MW * MH);
    world.start = null;
    world.camps = [];
    world.saves = [];
    world.portals = [];
    world.npcs = [];
    world.trials = [];
    world.boats = [];
    world.trees = [];
    world.boulders = [];
    world.rocks = [];
    world.pickups = [];
    world.houses = [];
    world.castles = [];
    world.spear = null;
    world.chests = [];
    world.chestTiles = new Set();   // 宝箱所在的格子（挡住主角/敌人，不能站上去把宝箱挡住；走上去贴着它即打开）
    const grid = M.grid || [];
    const types = M.campTypes || [];
    const eCells = [];
    for (let ty = 0; ty < MH; ty++) {
      const row = grid[ty] || '';
      for (let tx = 0; tx < MW; tx++) {
        const ch = row[tx] || '.';
        let t = T_GRASS;
        if (ch === '#') {
          t = T_ROCK;
          // 普通岩石：不烘焙进底图，按 y 排序动态绘制（宽岩石，冲刺可越过、跳跃不能越过）
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) {
            world.rocks.push({
              x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
              shadow() {},
              draw(cam) { world.drawRock(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y)); }
            });
          }
        }
        else if (ch === '~') t = T_WATER;
        else if (ch === '^') t = T_HIGH;
        else if (ch === 'E') eCells.push({ tx: tx, ty: ty });
        else if (ch === 'M') {
          // 商人 NPC（merchant 模板）：脚下地形不在这里处理——循环末尾统一按「是否在高台上」决定（见 HIGH_MARKS）
          world.npcs.push({ tmpl: 'merchant', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'F') {
          // 铁匠 NPC（blacksmith 模板）：站在普通地面上
          world.npcs.push({ tmpl: 'blacksmith', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'a') {
          // 铁匠任务道具：铁砧（走过去拾取）
          world.pickups.push({ kind: 'anvil', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty });
        }
        else if (ch === 'i') {
          // 铁匠任务道具：铁块
          world.pickups.push({ kind: 'block', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty });
        }
        else if (ch === 'T') {
          // 冲刺试炼石碑
          world.trials.push({ x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'b') t = T_SAND;
        else if (ch === 't') {
          t = T_TREE;
          // 树不烘焙进底图，而是每帧和角色/敌人一起按 y 排序绘制：排序基准取树干根部，角色在树北侧时会被树冠挡住
          world.trees.push({
            x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
            shadow() {},
            draw(cam) { world.drawTree(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y), tx * 3 + ty * 7 + 1); }
          });
        }
        else if (ch === 'R') {
          t = T_BOULDER;
          // 巨岩：同样不烘焙进底图，按 y 排序动态绘制（比普通岩石高，跳跃过不去）
          world.boulders.push({
            x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
            shadow() {},
            draw(cam) { world.drawBoulder(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y)); }
          });
        }
        else if (ch === 'W') {
          // 沙滩上的破船（可走过的装饰）
          world.boats.push({ x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty });
          t = T_SAND;
        }
        else if (ch === 'H') {
          // 小屋：标记格是屋子底边中间那格（门），实际占地 3×3（左一格、右一格、向上两格），整块阻挡并参与 y 排序
          world.houses.push({
            tx: tx, ty: ty, tx0: tx - 1, tx1: tx + 1, ty0: ty - 2, ty1: ty,
            x: (tx + 0.5) * T, y: (ty + 1) * T - 3,
            shadow() {},
            draw(cam) { world.drawHouse(G.ctx, Math.round((tx - 1) * T - cam.x), Math.round((ty - 2) * T - cam.y)); }
          });
        }
        else if (ch === 'S') world.start = { x: (tx + 0.5) * T, y: (ty + 0.5) * T };
        else if (ch === 'B') world.saves.push({ x: (tx + 0.5) * T, y: (ty + 0.5) * T });
        else if (ch === 'D') t = T_DOCK;
        else if (ch === 'C') {
          // 城堡：标记格是城门（底边中间那格），实际占地 19×9（左右各 9 格、向上 8 格），整块阻挡并参与 y 排序
          world.castles.push({
            tx: tx, ty: ty, tx0: tx - 9, tx1: tx + 9, ty0: ty - 8, ty1: ty,
            x: (tx + 0.5) * T, y: (ty + 1) * T - 2,
            shadow() {},
            draw(cam) { world.drawCastle(G.ctx, Math.round((tx - 9) * T - cam.x), Math.round((ty - 8) * T - cam.y), (G.game && G.game.time) || 0); }
          });
        }
        else if (ch === 'w') {
          // 断枪（公主的「破损的铁枪」）：躺在沙滩上的交互拾取物
          world.spear = { x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty };
        }
        else if (ch === 'c') {
          // 宝箱：内容按地图上宝箱出现的顺序（从左到右、从上到下）取 M.chestItems[N] —— 装备 id（js/items.js）或道具 id（js/props.js）
          const chestItems = Array.isArray(M.chestItems) ? M.chestItems : [];
          world.chests.push({ x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, id: String(chestItems[world.chests.length] || '') });
          world.chestTiles.add(ty * MW + tx);
        }
        else if ((ch >= '1' && ch <= '9') || ch === '0') {
          // 1-9 号营地 + 0 = 第 10 号营地（campTypes[9]，排序时 digit=10 排到最后 → game.camps[9]）
          const ci = ch === '0' ? 9 : +ch - 1;
          world.camps.push({
            digit: ci + 1, x: (tx + 0.5) * T, y: (ty + 0.5) * T,
            types: (types[ci] && types[ci].length) ? types[ci] : ['slime']
          });
        }
        // 放在高台上的地面地标（篝火 / 出生点 / 商人 / 铁匠 / 铁砧 / 试炼碑等）：脚下仍铺高台顶面，不会凹下去
        if (t !== T_HIGH && HIGH_MARKS.indexOf(ch) >= 0 && onHighGrid(grid, tx, ty)) t = T_HIGH;
        if (tx === 0 || ty === 0 || tx === MW - 1 || ty === MH - 1) t = T_ROCK;   // 外圈永远是边界墙
        world.tiles[ty * MW + tx] = t;
      }
    }
    // 路口分组：上下左右连成一片的 E 格算同一个路口，整体作为一个连接单位。
    // 每组按「先按 x 再按 y」排序，多格路口与目标路口按格序号（第 1 格对第 1 格…）对应落脚点；目标路口必须与它长度相同。
    {
      const cellMap = new Map();
      for (const c of eCells) cellMap.set(c.ty * MW + c.tx, c);
      const seen = new Set();
      for (const c0 of eCells) {
        const k0 = c0.ty * MW + c0.tx;
        if (seen.has(k0)) continue;
        const q = [k0];
        seen.add(k0);
        const cells = [];
        while (q.length) {
          const k = q.shift();
          const cc = cellMap.get(k);
          cells.push({ tx: cc.tx, ty: cc.ty, x: (cc.tx + 0.5) * T, y: (cc.ty + 0.5) * T, cool: false });
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cc.tx + dx, ny = cc.ty + dy;
            if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
            const nk = ny * MW + nx;
            if (cellMap.has(nk) && !seen.has(nk)) { seen.add(nk); q.push(nk); }
          }
        }
        cells.sort((a, b) => a.tx - b.tx || a.ty - b.ty);
        world.portals.push({ cells: cells, len: cells.length, tx: cells[0].tx, ty: cells[0].ty, x: cells[0].x, y: cells[0].y, cool: false });
      }
    }
    // 站在沙滩上的地标（出生点 / 石碑 / 篝火 / 路口 / NPC / 任务道具）脚下也铺成沙滩，避免沙滩中间出现一块草地
    const sandPts = [world.start, world.spear].concat(world.trials, world.saves, world.npcs, world.pickups);
    for (const pt of world.portals) for (const c of pt.cells) sandPts.push(c);
    for (const pt of sandPts) {
      if (!pt) continue;
      const tx = Math.floor(pt.x / T), ty = Math.floor(pt.y / T);
      if (world.tiles[ty * MW + tx] !== T_GRASS) continue;
      let sand = false;
      for (let dy = -1; dy <= 1 && !sand; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (tileAt(tx + dx, ty + dy) === T_SAND) { sand = true; break; }
      }
      if (sand) world.tiles[ty * MW + tx] = T_SAND;
    }
    // 路口连接：links[i] = { map: 目标地图下标, portal: 目标地图上的第几个路口(从 0 起) }；缺省为 null（旧规则：下一张地图的同序号路口）
    // 一个路口 = 一组相连的 E 格。也兼容旧地图「每个 E 格一条 link」的写法：取每组第一格的 link，并把目标的「第几个 E 格」换算成「第几个路口」。
    const linkDefs = Array.isArray(M.links) ? M.links : [];
    const rawPortalGroups = (MM) => {
      const w = MM.width || 68, h = MM.height || 40, grid2 = MM.grid || [];
      const order = [], set = new Set();
      for (let y = 0; y < h; y++) { const row = grid2[y] || ''; for (let x = 0; x < w; x++) if (row[x] === 'E') { set.add(y * w + x); order.push(y * w + x); } }
      const seen2 = new Set(), groups = [];
      for (const k0 of order) {
        if (seen2.has(k0)) continue;
        const q = [k0];
        seen2.add(k0);
        const cells = [];
        while (q.length) {
          const k = q.shift();
          cells.push(k);
          const cx = k % w, cy = (k / w) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const nk = ny * w + nx;
            if (set.has(nk) && !seen2.has(nk)) { seen2.add(nk); q.push(nk); }
          }
        }
        groups.push(cells);
      }
      return { order: order, groups: groups };
    };
    const totalCells = world.portals.reduce((s, pt) => s + pt.len, 0);
    const legacyLinks = linkDefs.length !== world.portals.length && linkDefs.length === totalCells;
    let legacyOrder = null;
    if (legacyLinks) legacyOrder = rawPortalGroups(M).order.map((k) => (k % MW) + ',' + ((k / MW) | 0));
    world.portals.forEach((pt, i) => {
      let lk = linkDefs[i];
      if (legacyLinks) {
        const ci = legacyOrder.indexOf(pt.tx + ',' + pt.ty);
        lk = ci >= 0 ? linkDefs[ci] : linkDefs[0];
      }
      if (!lk || typeof lk !== 'object') { pt.link = null; return; }
      let tm = lk.map | 0, tp = lk.portal | 0;
      if (legacyLinks) {
        const TM = MAPS[tm];
        if (TM) {
          const rp2 = rawPortalGroups(TM);
          const tkey = rp2.order[tp];
          const gi = rp2.groups.findIndex((cells) => cells.indexOf(tkey) >= 0);
          tp = gi >= 0 ? gi : 0;
        }
      }
      pt.link = { map: tm, portal: tp };
    });
    // 底土地形 world.ground：岩石 / 巨岩 / 树 不显示自己的地面，按周围 8 格传递推断它们踩在哪种地形上
    // （草地 / 沙滩 / 水 / 高台），这样放在沙滩上的岩石底下露出来的就是沙子颜色
    const isBlocker = (t) => t === T_ROCK || t === T_BOULDER || t === T_TREE;
    const borderCell = (tx, ty) => tx === 0 || ty === 0 || tx === MW - 1 || ty === MH - 1;
    const ground = new Int8Array(MW * MH).fill(-1);
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        const i = ty * MW + tx;
        if (borderCell(tx, ty)) continue;   // 外圈边界格不参与推断（最后统一涂黑）
        const t = world.tiles[i];
        if (!isBlocker(t)) ground[i] = t;
      }
    }
    // 平票时的优先级：沙滩 > 高台 > 草地 > 水（贴着海水的沙滩岩石底下优先按沙滩算）
    const PRIO = { [T_SAND]: 4, [T_HIGH]: 3, [T_DOCK]: 3, [T_GRASS]: 2, [T_WATER]: 1 };
    for (let pass = 0; pass < 24; pass++) {
      let changed = false;
      for (let ty = 0; ty < MH; ty++) {
        for (let tx = 0; tx < MW; tx++) {
          if (borderCell(tx, ty)) continue;
          const i = ty * MW + tx;
          if (ground[i] !== -1) continue;
          const sc = {};
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              const nx = tx + dx, ny = ty + dy;
              if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || borderCell(nx, ny)) continue;
              const gt = ground[ny * MW + nx];
              if (gt >= 0) sc[gt] = (sc[gt] || 0) + ((dx && dy) ? 1 : 2);   // 正交邻居权重 2，对角 1
            }
          }
          let best = -1, bs = 0;
          for (const k in sc) {
            const v = +k;
            if (sc[v] > bs || (sc[v] === bs && PRIO[v] > PRIO[best])) { bs = sc[v]; best = v; }
          }
          if (best >= 0) { ground[i] = best; changed = true; }
        }
      }
      if (!changed) break;
    }
    for (let i = 0; i < MW * MH; i++) if (ground[i] === -1) ground[i] = T_GRASS;
    world.ground = ground;
    if (!world.start) world.start = { x: (MW / 2) * T, y: (MH / 2) * T };
    if (!world.saves.length) world.saves.push({ x: world.start.x, y: world.start.y });
    world.camps.sort((a, b) => a.digit - b.digit);
    world.cam.x = 0;
    world.cam.y = 0;
    bake();
  }
  world.load = load;

  function bake() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d');
    // 外圈边界格不绘制地形，最后整圈涂黑；阻挡靠「不能走出地图」+ 放在边缘的巨岩/树（由地图数据摆放）
    // 底图按 world.ground（底土地形）绘制：岩石/巨岩/树脚下的格子也按它们所在地形铺底色
    const gr = (tx, ty) => world.ground[ty * MW + tx];
    const isInner = (tx, ty) => tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1;
    const innerNotWater = (tx, ty) => isInner(tx, ty) && gr(tx, ty) !== T_WATER;
    const innerWater = (tx, ty) => isInner(tx, ty) && gr(tx, ty) === T_WATER;

    // 1) 草地底 + 噪点 + 草丛小花
    x.fillStyle = '#2f5d4a';
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < (W * H) / 20; i++) {
      x.fillStyle = Math.random() < 0.5 ? '#35684f' : '#285040';
      x.fillRect((Math.random() * W) | 0, (Math.random() * H) | 0, 1 + ((Math.random() * 3) | 0), 1);
    }
    for (let i = 0; i < 650; i++) {
      const px = 4 + ((Math.random() * (W - 8)) | 0);
      const py = 4 + ((Math.random() * (H - 8)) | 0);
      x.fillStyle = '#4f8f5f';
      x.fillRect(px, py, 1, 2);
      x.fillRect(px + 2, py + 1, 1, 1);
      if (Math.random() < 0.3) {
        x.fillStyle = Math.random() < 0.5 ? '#ffcd75' : '#b55088';
        x.fillRect(px + 1, py - 1, 1, 1);
      }
    }

    // 2) 河流 / 海：深蓝水面 + 波纹 + 岸边浪花
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_WATER) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#27407e';
        x.fillRect(px, py, T, T);
        for (let i = 0; i < 3; i++) {
          x.fillStyle = Math.random() < 0.65 ? '#3d63b8' : '#1e3160';
          x.fillRect(px + ((Math.random() * 10) | 0), py + 1 + ((Math.random() * 13) | 0), 4 + ((Math.random() * 4) | 0), 1);
        }
        x.fillStyle = '#8fa8e0';
        if (innerNotWater(tx - 1, ty)) x.fillRect(px, py, 1, T);
        if (innerNotWater(tx + 1, ty)) x.fillRect(px + T - 1, py, 1, T);
        if (innerNotWater(tx, ty - 1)) x.fillRect(px, py, T, 1);
        if (innerNotWater(tx, ty + 1)) x.fillRect(px, py + T - 1, T, 1);
      }
    }

    // 2.5) 沙滩：暖色沙地 + 颗粒 + 靠水一侧的湿沙与浪花
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_SAND) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#d9c18c';
        x.fillRect(px, py, T, T);
        for (let i = 0; i < 6; i++) {
          x.fillStyle = Math.random() < 0.5 ? '#c9ad76' : '#e8d6a6';
          x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 2) | 0), 1);
        }
        if (innerWater(tx, ty - 1)) {
          x.fillStyle = '#b99d6c'; x.fillRect(px, py, T, 2);
          x.fillStyle = '#f0f6fa';
          for (let i = 0; i < T; i += 3) if (Math.random() < 0.7) x.fillRect(px + i, py, 2, 1);
        }
        if (innerWater(tx - 1, ty)) { x.fillStyle = '#b99d6c'; x.fillRect(px, py, 2, T); }
        if (innerWater(tx + 1, ty)) { x.fillStyle = '#b99d6c'; x.fillRect(px + T - 2, py, 2, T); }
        if (innerWater(tx, ty + 1)) { x.fillStyle = '#b99d6c'; x.fillRect(px, py + T - 2, T, 2); }
      }
    }

    // 2.6) 木码头：横向木板 + 两侧边梁与木桩 + 投在水面上的阴影（可走过）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (world.tiles[ty * MW + tx] !== T_DOCK) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = 'rgba(8,14,34,0.38)'; x.fillRect(px, py + 2, T, T);
        x.fillStyle = '#8a5a3c'; x.fillRect(px, py, T, T);
        for (let r = 0; r < T; r += 4) {
          x.fillStyle = (r / 4) % 2 ? '#9a6844' : '#8a5a3c';
          x.fillRect(px, py + r, T, 3);
          x.fillStyle = '#5c3c28'; x.fillRect(px, py + r + 3, T, 1);
          x.fillStyle = '#b5835a'; x.fillRect(px + ((r * 5 + tx * 3) % 9), py + r, 5, 1);
          x.fillStyle = '#3a2418'; x.fillRect(px + 2, py + r + 1, 1, 1); x.fillRect(px + T - 3, py + r + 1, 1, 1);
        }
        if (tileAt(tx - 1, ty) !== T_DOCK) {
          x.fillStyle = '#5c3c28'; x.fillRect(px, py, 3, T);
          x.fillStyle = '#3a2418'; x.fillRect(px, py, 1, T);
          x.fillStyle = '#a56b45'; x.fillRect(px + 1, py, 1, T);
          x.fillStyle = '#3a2418'; x.fillRect(px - 2, py + 3, 5, 6);
          x.fillStyle = '#6b4630'; x.fillRect(px - 1, py + 4, 3, 4);
          x.fillStyle = '#c28569'; x.fillRect(px - 1, py + 4, 1, 1);
        }
        if (tileAt(tx + 1, ty) !== T_DOCK) {
          x.fillStyle = '#5c3c28'; x.fillRect(px + T - 3, py, 3, T);
          x.fillStyle = '#3a2418'; x.fillRect(px + T - 1, py, 1, T);
          x.fillStyle = '#a56b45'; x.fillRect(px + T - 2, py, 1, T);
          x.fillStyle = '#3a2418'; x.fillRect(px + T - 3, py + 3, 5, 6);
          x.fillStyle = '#6b4630'; x.fillRect(px + T - 2, py + 4, 3, 4);
          x.fillStyle = '#c28569'; x.fillRect(px + T - 2, py + 4, 1, 1);
        }
        if (tileAt(tx, ty + 1) !== T_DOCK) {
          x.fillStyle = '#5c3c28'; x.fillRect(px, py + T - 4, T, 4);
          x.fillStyle = '#3a2418'; x.fillRect(px, py + T - 1, T, 1);
          x.fillStyle = '#a56b45'; x.fillRect(px, py + T - 4, T, 1);
        }
      }
    }

    // 2.8) 岩石 / 巨岩 / 树 踩在高台上时，脚下先铺高台顶面（高台本体在下一段绘制）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_HIGH || world.tiles[ty * MW + tx] === T_HIGH) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#446b3f'; x.fillRect(px, py, T, T);
        for (let i = 0; i < 6; i++) {
          x.fillStyle = Math.random() < 0.5 ? '#4c7a45' : '#3b5c37';
          x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 2) | 0), 1);
        }
      }
    }

    // 3) 高台顶面（画在自身格内，保证视觉与逻辑格子一致）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (world.tiles[ty * MW + tx] !== T_HIGH) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#446b3f';
        x.fillRect(px, py, T, T);
        for (let i = 0; i < 6; i++) {
          x.fillStyle = Math.random() < 0.5 ? '#4c7a45' : '#3b5c37';
          x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 2) | 0), 1);
        }
        if (Math.random() < 0.35) {
          x.fillStyle = '#6e9a55';
          const gx = px + 2 + ((Math.random() * 11) | 0), gy = py + 3 + ((Math.random() * 10) | 0);
          x.fillRect(gx, gy, 1, 2);
          x.fillRect(gx + 2, gy + 1, 1, 1);
        }
      }
    }
    // 4) 高台边缘：北/西/东描边，南侧画崖壁
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (world.tiles[ty * MW + tx] !== T_HIGH) continue;
        const px = tx * T, py = ty * T;
        // 北/西/东三侧：3px 棕色侧壁（像有厚度的立体块）
        if (tileAt(tx, ty - 1) !== T_HIGH) {
          x.fillStyle = '#b5835a'; x.fillRect(px, py, T, 1);
          x.fillStyle = '#8a5c3c'; x.fillRect(px, py + 1, T, 1);
          x.fillStyle = '#5c3c28'; x.fillRect(px, py + 2, T, 1);
          x.fillStyle = '#c99565';
          for (let i = 0; i < 3; i++) x.fillRect(px + ((Math.random() * (T - 2)) | 0), py + 1, 2, 1);
        }
        if (tileAt(tx - 1, ty) !== T_HIGH) {
          x.fillStyle = '#5c3c28'; x.fillRect(px, py, 1, T);
          x.fillStyle = '#8a5c3c'; x.fillRect(px + 1, py, 1, T);
          x.fillStyle = '#b5835a'; x.fillRect(px + 2, py, 1, T);
          x.fillStyle = '#c99565';
          for (let i = 0; i < 3; i++) x.fillRect(px + 1, py + ((Math.random() * T) | 0), 1, 2);
        }
        if (tileAt(tx + 1, ty) !== T_HIGH) {
          x.fillStyle = '#b5835a'; x.fillRect(px + T - 3, py, 1, T);
          x.fillStyle = '#8a5c3c'; x.fillRect(px + T - 2, py, 1, T);
          x.fillStyle = '#5c3c28'; x.fillRect(px + T - 1, py, 1, T);
          x.fillStyle = '#c99565';
          for (let i = 0; i < 3; i++) x.fillRect(px + T - 2, py + ((Math.random() * T) | 0), 1, 2);
        }
        if (tileAt(tx, ty + 1) !== T_HIGH) {
          const fy = ty * T + T;   // 崖壁向下伸进南侧相邻格，营造落差
          // 台面下沿倒角
          x.fillStyle = '#3b5c37'; x.fillRect(px, fy - 2, T, 2);
          // 棕色岩壁：顶缘高光 → 崖沿暗线 → 岩体（不规则块面明暗 + 裂缝）→ 底部阴影
          x.fillStyle = '#e3b081'; x.fillRect(px, fy, T, 1);
          x.fillStyle = '#6b4630'; x.fillRect(px, fy + 1, T, 1);
          x.fillStyle = '#9a6844'; x.fillRect(px, fy + 2, T, CLIFF_H - 6);
          x.fillStyle = '#7a5033';
          for (let i = 0; i < 3; i++) {
            const bw = 3 + ((Math.random() * 4) | 0), bh = 3 + ((Math.random() * 4) | 0);
            x.fillRect(px + ((Math.random() * (T - bw + 1)) | 0), fy + 3 + ((Math.random() * (CLIFF_H - 10)) | 0), bw, bh);
          }
          x.fillStyle = '#b5835a';
          for (let i = 0; i < 3; i++) {
            x.fillRect(px + ((Math.random() * (T - 2)) | 0), fy + 2 + ((Math.random() * 4) | 0), 2, 1 + ((Math.random() * 2) | 0));
          }
          x.fillStyle = '#553524';
          for (let i = 0; i < 2; i++) {
            x.fillRect(px + 1 + ((Math.random() * (T - 3)) | 0), fy + 3 + ((Math.random() * 5) | 0), 1, 4 + ((Math.random() * 4) | 0));
          }
          x.fillStyle = '#5c3c28'; x.fillRect(px, fy + CLIFF_H - 4, T, 2);
          x.fillStyle = '#3a2418'; x.fillRect(px, fy + CLIFF_H - 2, T, 2);
          // 崖脚投在地面上的阴影，强化高度感
          if (tileAt(tx, ty + 2) !== T_WATER && tileAt(tx, ty + 2) !== T_HIGH) {
            x.fillStyle = 'rgba(0,0,0,0.30)'; x.fillRect(px, fy + CLIFF_H, T, 3);
            x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(px, fy + CLIFF_H + 3, T, 3);
          }
        }
      }
    }

    // 5) 路口格：土路（游戏里不画箭头，只在编辑器里显示方向）
    for (const pt of world.portals) {
      for (const c of pt.cells) {
        const px = c.tx * T, py = c.ty * T;
        x.fillStyle = '#7d6a4c'; x.fillRect(px, py, T, T);
        x.fillStyle = '#6a5940';
        for (let i = 0; i < 8; i++) x.fillRect(px + ((Math.random() * 14) | 0), py + ((Math.random() * 14) | 0), 2, 1);
        x.fillStyle = '#a58d63';
        for (let i = 0; i < 4; i++) x.fillRect(px + ((Math.random() * 14) | 0), py + ((Math.random() * 14) | 0), 1, 1);
      }
    }
    // 6) 外圈边界格：不绘制任何地形，整圈涂黑
    x.fillStyle = '#000000';
    x.fillRect(0, 0, W, T);
    x.fillRect(0, H - T, W, T);
    x.fillRect(0, 0, T, H);
    x.fillRect(W - T, 0, T, H);
    world.canvas = c;
  }

  // 树不烘焙进底图，而是每帧按 y 排序和角色/敌人一起绘制：站在树北侧时会被树冠挡住，南侧时在树前
  function blob(ctx, cx, cy, r, col) {
    ctx.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
    }
  }
  // px, py：树所在格的左上角（屏幕坐标）
  world.drawTree = function (ctx, px, py, seed) {
    const cx = px + 8, cy = py + 3;
    const rnd = (i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    // 地面阴影
    ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.fillRect(px + 2, py + 12, 13, 3); ctx.fillRect(px + 4, py + 11, 9, 5);
    // 树干
    ctx.fillStyle = '#3a2418'; ctx.fillRect(px + 6, py + 8, 4, 8);
    ctx.fillStyle = '#5c3c28'; ctx.fillRect(px + 6, py + 8, 2, 8);
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(px + 4, py + 12, 2, 3); ctx.fillRect(px + 10, py + 12, 2, 3);
    // 树冠：多个圆叠成浓密的一团（深色描边 → 中绿 → 亮绿 → 高光）
    const R = [[0, 0, 8], [-5, 2, 5], [5, 2, 5], [-4, -4, 5], [4, -4, 6], [0, -6, 5]];
    for (const b of R) blob(ctx, cx + b[0], cy + b[1], b[2] + 1, '#12291f');
    for (const b of R) blob(ctx, cx + b[0], cy + b[1], b[2], '#2e6b4f');
    for (const b of R) blob(ctx, cx + b[0] - 1, cy + b[1] - 1, b[2] - 2, '#3f8a5f');
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#5fb07a' : '#6fc48a';
      ctx.fillRect(px + 3 + ((rnd(i) * 10) | 0), py - 5 + ((rnd(i + 20) * 9) | 0), 2, 1);
    }
  };

  // 巨岩：px, py 为所在格左上角的屏幕坐标（精灵 16x24，底边与格子底边对齐，向上高出 8px）
  world.drawBoulder = function (ctx, px, py) {
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(px + 1, py + 12, 14, 3);
    ctx.fillRect(px + 3, py + 11, 10, 5);
    ctx.drawImage(G.SPR.boulder.img, px, py - 8);
  };

  // 普通岩石：px, py 为所在格左上角的屏幕坐标（精灵 20x13，比格子宽 4px、居中，底边与格子底边对齐）
  world.drawRock = function (ctx, px, py) {
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(px, py + 12, T, 3);
    ctx.drawImage(G.SPR.rock.img, px - 2, py + 3);
  };

  // 城堡：px, py 为 19×9 占地区域左上角的屏幕坐标（精灵 304×144，程序化绘制：主楼尖顶 + 两座侧塔 + 角楼 + 城墙垛口 + 城门楼；部分窗户燃着大火）
  world.drawCastle = function (ctx, px, py, t) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
    const stone = (x, y, w, h, base, hi, lo) => {
      R(x, y, w, h, base);
      R(x, y, 2, h, hi);
      R(x + w - 3, y, 3, h, lo);
      R(x, y, w, 1, hi);
      ctx.fillStyle = lo;
      for (let yy = y + 5; yy < y + h; yy += 6) ctx.fillRect(px + x + 2, py + yy, w - 5, 1);
      for (let yy = y; yy < y + h; yy += 6) {
        for (let xx = x + 6 + (((yy / 6) | 0) % 2) * 6; xx < x + w - 4; xx += 13) ctx.fillRect(px + xx, py + yy, 1, 5);
      }
    };
    const roof = (cx, yTop, yBot, hwTop, hwBot, base, hi, lo) => {
      const n = Math.max(1, yBot - yTop);
      for (let y = yTop; y <= yBot; y++) {
        const k = (y - yTop) / n;
        const hw = Math.round(hwTop + (hwBot - hwTop) * k);
        ctx.fillStyle = base; ctx.fillRect(px + cx - hw, py + y, hw * 2 + 1, 1);
        ctx.fillStyle = lo; ctx.fillRect(px + cx - hw, py + y, 1, 1); ctx.fillRect(px + cx + hw, py + y, 1, 1);
        ctx.fillStyle = hi; ctx.fillRect(px + cx - hw + 1, py + y, Math.max(1, Math.round(hw * 0.55)), 1);
        ctx.fillStyle = lo; ctx.fillRect(px + cx + Math.round(hw * 0.45), py + y, Math.max(1, Math.round(hw * 0.55)), 1);
        if ((y - yTop) % 4 === 2) { ctx.fillStyle = 'rgba(18,8,26,0.42)'; ctx.fillRect(px + cx - hw, py + y, hw * 2 + 1, 1); }
      }
      R(cx - hwBot - 1, yBot + 1, hwBot * 2 + 3, 2, '#1c1026');
    };
    // 地面阴影
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(px + 8, py + 139, 288, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(px + 2, py + 142, 300, 3);

    // 1) 中央主楼
    stone(108, 24, 88, 102, '#2f3450', '#3d4466', '#232741');
    roof(152, 2, 23, 6, 52, '#3b2447', '#5a3466', '#2a1836');
    // 主楼顶旗帜（随风飘动）
    R(151, 2, 2, 16, '#3a2418');
    for (let i = 0; i < 12; i++) {
      const wv = Math.round(Math.sin(t * 4 + i * 0.6) * 1.6);
      R(153 + i, 3 + Math.round(i * 0.22) + wv, 1, 5 - Math.round(i * 0.28), i % 3 === 0 ? '#ef7d57' : '#b13e53');
    }

    // 2) 两侧塔楼
    for (const tc of [82, 222]) {
      stone(tc - 26, 48, 52, 94, '#2f3450', '#3d4466', '#232741');
      roof(tc, 26, 47, 4, 32, '#3b2447', '#5a3466', '#2a1836');
      // 塔身腰线
      R(tc - 26, 76, 52, 2, '#1f2337'); R(tc - 26, 75, 52, 1, '#46507a');
      R(tc - 26, 108, 52, 2, '#1f2337'); R(tc - 26, 107, 52, 1, '#46507a');
    }

    // 3) 城墙（带垛口）
    stone(18, 102, 268, 40, '#2a2f49', '#3a4166', '#1f2337');
    for (let xx = 18; xx <= 278; xx += 14) {
      if (xx > 118 && xx < 178) continue;   // 城门楼占位
      R(xx, 93, 8, 9, '#2f3450');
      R(xx, 93, 8, 1, '#3d4466');
      R(xx + 7, 93, 1, 9, '#232741');
    }
    // 城墙基部深色石带
    R(18, 136, 268, 6, '#1f2337');
    for (let xx = 22; xx < 284; xx += 12) R(xx, 136, 6, 1, '#2f3450');

    // 4) 两座角楼
    for (const tc of [30, 274]) {
      stone(tc - 22, 84, 44, 58, '#343a58', '#46507a', '#232741');
      roof(tc, 64, 83, 4, 26, '#43294f', '#623a70', '#2a1836');
      R(tc - 22, 104, 44, 2, '#1f2337'); R(tc - 22, 103, 44, 1, '#4d5886');
    }

    // 5) 城门楼
    stone(122, 88, 60, 56, '#343a58', '#46507a', '#232741');
    for (let xx = 122; xx <= 174; xx += 14) {
      R(xx, 79, 8, 9, '#343a58');
      R(xx, 79, 8, 1, '#46507a');
      R(xx + 7, 79, 1, 9, '#232741');
    }
    R(122, 78, 60, 2, '#1c1026');
    R(122, 104, 60, 2, '#1f2337'); R(122, 103, 60, 1, '#4d5886');
    // 城门洞（拱形）
    const gx = 152;
    for (let y = 112; y <= 144; y++) {
      const k = Math.min(1, (y - 112) / 9);
      const hw = Math.round(15 * Math.sqrt(k));
      ctx.fillStyle = y < 114 ? '#4d5886' : '#0b0d18';
      const m = y < 114 ? 3 : 0;
      ctx.fillRect(px + gx - hw - m, py + y, hw * 2 + 1 + m * 2, 1);
    }
    // 半开的木门 + 铁栅
    R(137, 126, 5, 18, '#3a2418'); R(137, 126, 1, 18, '#5c3c28'); R(137, 131, 5, 1, '#566c86'); R(137, 138, 5, 1, '#566c86');
    R(163, 126, 5, 18, '#3a2418'); R(167, 126, 1, 18, '#5c3c28'); R(163, 131, 5, 1, '#566c86'); R(163, 138, 5, 1, '#566c86');
    for (let bx = 143; bx <= 161; bx += 6) R(bx, 116, 1, 14, '#3a3f52');
    R(142, 122, 21, 1, '#3a3f52');
    // 门槛与石阶
    R(134, 140, 37, 4, '#4a2f22'); R(134, 140, 37, 1, '#7a5033'); R(134, 143, 37, 1, '#2a1a14');
    // 城门两侧火把
    for (const tx2 of [132, 172]) {
      R(tx2 - 1, 116, 3, 5, '#3a2418');
      const f = ((t * 7 + tx2) | 0) % 3;
      R(tx2 - 1, 113 - (f === 1 ? 1 : 0), 3, 3, '#ef7d57');
      R(tx2, 112 - (f === 1 ? 1 : 0), 1, 2, f === 2 ? '#ffcd75' : '#fff3c0');
    }

    // 6) 窗户（部分燃烧着火焰）
    // [x, y, 是否着火]
    const WINS = [
      [124, 34, 1], [144, 34, 1], [164, 34, 0],
      [124, 58, 0], [144, 58, 1], [164, 58, 0],
      [68, 58, 1], [86, 58, 0], [68, 84, 0], [86, 84, 1],
      [206, 58, 1], [224, 58, 0], [206, 84, 0], [224, 84, 1],
      [27, 96, 0], [270, 96, 1],
      [129, 96, 0], [167, 96, 0]
    ];
    for (let wi = 0; wi < WINS.length; wi++) {
      const w = WINS[wi], wx = w[0], wy = w[1];
      // 窗框（拱顶）
      R(wx - 1, wy + 2, 11, 14, '#181c30');
      R(wx + 1, wy, 7, 2, '#181c30');
      R(wx - 1, wy + 1, 11, 1, '#2a3050');
      if (!w[2]) {
        R(wx, wy + 2, 9, 13, '#131726');
        R(wx + 1, wy + 3, 2, 4, '#232a45');
        R(wx + 5, wy + 6, 3, 2, '#1c2238');
        R(wx + 4, wy + 2, 1, 13, '#181c30');   // 窗棂
        R(wx, wy + 8, 9, 1, '#181c30');
      } else {
        const ix = wi * 7 + 3;
        R(wx, wy + 2, 9, 13, '#6e1c1a');
        // 火舌（两层：暗红橙 → 亮黄，随时间跳动）
        for (let i = 0; i < 4; i++) {
          const ph = t * (7.5 + i * 1.3) + ix * 1.7 + i * 2.1;
          const fh = 6 + Math.round(Math.sin(ph) * 2 + Math.sin(ph * 2.3) * 1.5);
          const fx = wx + i * 2 + (i === 3 ? 1 : 0);
          const fw = i === 3 ? 1 : 2;
          R(fx, wy + 15 - fh, fw, fh, i % 2 ? '#ef7d57' : '#ff9a4d');
          R(fx, wy + 15 - Math.max(2, fh - 4), 1, Math.max(2, fh - 4), '#ffcd75');
          if (i === 1 || i === 2) R(fx, wy + 15 - Math.max(1, fh - 7), 1, Math.max(1, fh - 7), '#fff3c0');
        }
        R(wx, wy + 2, 9, 1, '#3a0f12');
        // 飘出的火星
        for (let i = 0; i < 3; i++) {
          const e = (t * (0.8 + i * 0.17) + i * 0.37 + ix * 0.13) % 1;
          const ex = wx + 1 + i * 3 + Math.round(Math.sin(e * 9 + i + ix) * 2.2);
          const ey = wy - 1 - Math.round(e * 22);
          ctx.fillStyle = 'rgba(255,' + (150 + i * 35) + ',80,' + (0.9 * (1 - e)).toFixed(2) + ')';
          ctx.fillRect(px + ex, py + ey, 1, i === 1 ? 2 : 1);
        }
        // 火光光晕
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(px + wx + 4, py + wy + 8, 0, px + wx + 4, py + wy + 8, 26);
        g.addColorStop(0, 'rgba(255,150,60,' + (0.34 + 0.09 * Math.sin(t * 9 + ix)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g;
        ctx.fillRect(px + wx - 24, py + wy - 20, 56, 56);
        ctx.restore();
      }
    }
    // 7) 从两处火窗飘起的浓烟
    for (const s of [[144, 58], [86, 84], [224, 84]]) {
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.22 + i / 6 + s[0] * 0.01) % 1;
        const sx = s[0] + 4 + Math.round(Math.sin(ph * 7 + i * 1.9) * 4 + ph * 16);
        const sy = s[1] - 8 - Math.round(ph * 58);
        const sz = 2 + Math.round(ph * 5);
        ctx.fillStyle = 'rgba(34,36,50,' + (0.34 * (1 - ph)).toFixed(3) + ')';
        ctx.fillRect(px + sx - (sz >> 1), py + sy - (sz >> 1), sz, sz);
      }
    }
  };

  // 小屋：px, py 为 3×3 占地区域左上角的屏幕坐标（精灵 48×48，黏土瓦屋顶 + 木筋灰泥墙 + 拱顶木门 + 花窗 + 冒烟的烟囱）
  world.drawHouse = function (ctx, px, py) {
    const rect = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(px + x, py + y, w, h); };
    // 地面阴影
    rect(2, 46, 44, 3, 'rgba(0,0,0,0.28)');
    rect(0, 47, 48, 2, 'rgba(0,0,0,0.18)');
    // 屋顶：上窄下宽的黏土瓦梯形（y 6..28）
    for (let y = 6; y <= 28; y++) {
      const k = (y - 6) / 22;
      const xl = Math.round(8 - 8 * k), xr = Math.round(39 + 8 * k);
      rect(xl, y, xr - xl + 1, 1, y < 9 ? '#c14b58' : '#b13e53');
      rect(xl, y, 1, 1, '#4a1a26');
      rect(xr, y, 1, 1, '#4a1a26');
    }
    // 屋脊：亮色脊瓦 + 暗线
    rect(9, 5, 30, 1, '#ef7d57');
    rect(10, 4, 28, 1, '#ffcd75');
    rect(8, 6, 32, 1, '#73172d');
    // 瓦片纹理：横向瓦缝 + 交错竖缝 + 每排上沿高光
    for (let y = 10; y <= 27; y += 3) {
      const k = (y - 6) / 22;
      const xl = Math.round(8 - 8 * k) + 1, xr = Math.round(39 + 8 * k) - 1;
      rect(xl, y, xr - xl + 1, 1, '#8f2f3c');
      const off = ((y - 10) / 3) % 2 ? 3 : 0;
      for (let x = xl + 2 + off; x < xr - 2; x += 5) rect(x, y, 1, 2, '#8f2f3c');
      rect(xl + 2, y - 1, 3, 1, '#c95a62');
    }
    // 檐口暗边
    rect(0, 28, 48, 1, '#5a1d29');
    rect(0, 29, 48, 1, '#3a141e');
    // 烟囱（石砌，右上）
    rect(34, 1, 9, 2, '#333c57');
    rect(35, 2, 7, 2, '#c0cbdc');
    rect(35, 4, 7, 9, '#566c86');
    rect(36, 4, 5, 9, '#8b9bb4');
    rect(36, 6, 2, 1, '#566c86');
    rect(38, 9, 2, 1, '#566c86');
    rect(37, 11, 2, 1, '#566c86');
    rect(35, 12, 7, 1, '#333c57');
    // 炊烟（随游戏时间慢慢向上飘散）
    const tm = (G.game && G.game.time) || 0;
    for (let i = 0; i < 3; i++) {
      const ph = (tm * 0.45 + i / 3) % 1;
      ctx.fillStyle = 'rgba(224,228,236,' + (0.42 * (1 - ph)).toFixed(3) + ')';
      const sx = px + 39 + Math.round(Math.sin(tm * 1.8 + i * 2.1) * 3);
      const sy = py - 1 - Math.round(ph * 16);
      const sz = 3 + Math.round(ph * 3);
      ctx.fillRect(sx - (sz >> 1), sy - (sz >> 1), sz, sz);
    }
    // 墙体：外框 + 灰泥 + 檐下阴影 + 斑点
    rect(4, 29, 40, 19, '#3a2418');
    rect(5, 29, 38, 16, '#e0c896');
    rect(5, 29, 38, 3, '#b99f78');
    rect(5, 32, 38, 1, '#c9ad76');
    for (const [sx, sy] of [[8, 37], [17, 44], [31, 36], [38, 44], [14, 39], [29, 39], [37, 38]]) rect(sx, sy, 1, 1, '#c9ad76');
    // 木立柱
    rect(5, 29, 2, 16, '#5c3c28');
    rect(6, 30, 1, 14, '#8a5a3c');
    rect(41, 29, 2, 16, '#5c3c28');
    rect(41, 30, 1, 14, '#6b4630');
    // 石砌墙基
    rect(4, 45, 40, 3, '#566c86');
    rect(4, 45, 40, 1, '#8b9bb4');
    rect(4, 47, 40, 1, '#333c57');
    for (let x = 8; x < 44; x += 6) rect(x, 46, 1, 1, '#333c57');
    // 拱顶木门（深色门框 + 竖木板 + 铜把手）
    rect(20, 31, 9, 1, '#3a2418');
    rect(19, 32, 11, 16, '#3a2418');
    rect(22, 33, 5, 1, '#8a5a3c');
    rect(21, 34, 7, 13, '#8a5a3c');
    rect(23, 34, 1, 13, '#6b4630');
    rect(25, 34, 1, 13, '#6b4630');
    rect(21, 34, 1, 13, '#a56b45');
    rect(27, 34, 1, 13, '#6b4630');
    rect(24, 33, 1, 1, '#a56b45');
    rect(26, 40, 1, 2, '#ffcd75');
    rect(26, 40, 1, 1, '#fff6d6');
    // 左右花窗（蓝玻璃 + 木窗格 + 窗台花箱）
    for (const wx of [9, 32]) {
      rect(wx - 1, 33, 9, 10, '#3a2418');
      rect(wx, 34, 7, 8, '#29366f');
      rect(wx + 1, 35, 2, 1, '#3b5dc9');
      rect(wx + 1, 36, 1, 1, '#8fd8ff');
      rect(wx + 4, 37, 2, 1, '#3b5dc9');
      rect(wx + 3, 34, 1, 8, '#5c3c28');
      rect(wx, 37, 7, 1, '#5c3c28');
      rect(wx - 1, 42, 9, 1, '#8a5a3c');
      rect(wx - 1, 43, 9, 1, '#5c3c28');
      // 花箱：绿叶 + 小花
      rect(wx, 42, 1, 1, '#38b764');
      rect(wx + 2, 42, 1, 1, '#257179');
      rect(wx + 4, 42, 1, 1, '#38b764');
      rect(wx + 6, 42, 1, 1, '#257179');
      rect(wx + 1, 41, 1, 1, '#ffcd75');
      rect(wx + 3, 41, 1, 1, '#ef7d57');
      rect(wx + 5, 41, 1, 1, '#ffcd75');
    }
    // 门前石阶
    rect(18, 46, 13, 2, '#8b9bb4');
    rect(18, 46, 13, 1, '#c0cbdc');
    rect(18, 47, 13, 1, '#566c86');
  };

  // 实体脚下是否压着岩石格（冲刺在岩石上结束时会触发滑落）
  world.overlapsRock = function (e) {
    const x0 = Math.floor((e.x - e.w / 2) / T), x1 = Math.floor((e.x + e.w / 2 - 0.01) / T);
    const y0 = Math.floor((e.y - e.h / 2) / T), y1 = Math.floor((e.y + e.h / 2 - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) if (tileAt(tx, ty) === T_ROCK) return true;
    }
    return false;
  };

  // 按实体当前高度判定碰撞：普通岩石走路/跳跃都挡，只有冲刺（dashT > 0）能越过去，且岩石顶不能站立；
  // 树和巨岩任何高度都挡；高台在 z 不够高时挡；河水只挡地面单位；
  // 地图外圈始终是边界墙；高台南侧的崖壁格（北邻是高台）：脚底越过墙根（该格底边）就挡住，脚底正好到墙根即可停下
  world.collides = function (e) {
    // z 用绝对高度：玩家 z 本身就是绝对高度（0 / CLIFF_H + 跳跃）；敌人 z 是相对脚下地面的离地高度，还要加上 floor（脚下台面高度）
    const z = (e.z || 0) + (e.floor || 0), bottom = e.y + e.h / 2;
    if (e.x - e.w / 2 < T || e.y - e.h / 2 < T || e.x + e.w / 2 > (MW - 1) * T || e.y + e.h / 2 > (MH - 1) * T) return true;
    const x0 = Math.floor((e.x - e.w / 2) / T), x1 = Math.floor((e.x + e.w / 2 - 0.01) / T);
    const y0 = Math.floor((e.y - e.h / 2) / T), y1 = Math.floor((e.y + e.h / 2 - 0.01) / T);
    for (const hs of world.houses) {
      if (x1 >= hs.tx0 && x0 <= hs.tx1 && y1 >= hs.ty0 && y0 <= hs.ty1) return true;   // 小屋：3×3 整块阻挡（跳跃 / 冲刺也过不去）
    }
    for (const cs of world.castles) {
      if (x1 >= cs.tx0 && x0 <= cs.tx1 && y1 >= cs.ty0 && y0 <= cs.ty1) return true;   // 城堡：19×9 整块阻挡
    }
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = tileAt(tx, ty);
        if (t === T_TREE || t === T_BOULDER) return true;   // 树 / 巨岩：任何高度都挡（跳/空中冲刺也过不去）
        if (world.chestTiles && world.chestTiles.has(ty * MW + tx)) return true;   // 宝箱：实心（主角贴着它就能打开，不会站上去把宝箱挡在身后）
        if (t === T_ROCK && !(e.dashT > 0)) return true;    // 普通岩石：只有冲刺能越过（跳跃也过不去）
        if (t === T_HIGH && z < CLIFF_H - 2) return true;
        if (t === T_WATER && !(e.isPlayer || (e.t && e.t.air))) return true;
        if (t !== T_HIGH && tileAt(tx, ty - 1) === T_HIGH && z < CLIFF_H - 2 && bottom < (ty + 1) * T - 0.01) return true;
      }
    }
    return false;
  };

  // 从高台南缘落下/没跳上去时，若脚底还悬在崖壁格里，就让脚底贴着墙根落地
  world.snapToWallBase = function (e) {
    const bottom = e.y + e.h / 2;
    const x0 = Math.floor((e.x - e.w / 2) / T), x1 = Math.floor((e.x + e.w / 2 - 0.01) / T);
    const y0 = Math.floor((e.y - e.h / 2) / T), y1 = Math.floor((e.y + e.h / 2 - 0.01) / T);
    let base = -1;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tileAt(tx, ty) !== T_HIGH && tileAt(tx, ty - 1) === T_HIGH) {
          const b = (ty + 1) * T;
          if (bottom < b && b > base) base = b;
        }
      }
    }
    if (base > 0) { e.y = base - e.h / 2; return true; }
    return false;
  };

  // 脚下的支撑高度：碰到高台地块算站在高台上（CLIFF_H），否则地面 0（普通岩石顶不能站立，不算支撑面）
  world.surface = function (e) {
    let s = 0;
    const x0 = Math.floor((e.x - e.w / 2) / T), x1 = Math.floor((e.x + e.w / 2) / T);
    const y0 = Math.floor((e.y - e.h / 2) / T), y1 = Math.floor((e.y + e.h / 2) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tileAt(tx, ty) === T_HIGH) return CLIFF_H;
      }
    }
    return s;
  };

  // 需要做绘制高度平滑的台面高度：只算高台（岩石画在地面格内，站上岩石时角色按 z 自然抬起）
  world.visHeight = function (e) {
    const x0 = Math.floor((e.x - e.w / 2) / T), x1 = Math.floor((e.x + e.w / 2) / T);
    const y0 = Math.floor((e.y - e.h / 2) / T), y1 = Math.floor((e.y + e.h / 2) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tileAt(tx, ty) === T_HIGH) return CLIFF_H;
      }
    }
    return 0;
  };

  world.isWater = function (x, y) {
    return tileAt(Math.floor(x / T), Math.floor(y / T)) === T_WATER;
  };
  // 矩形 [x-w/2, x+w/2] × [y-h/2, y+h/2] 中落在水面上的比例（3×3 采样：四角、四边中点、中心）
  world.waterRatio = function (x, y, w, h) {
    const hw = Math.max(0.5, w / 2 - 0.01), hh = Math.max(0.5, h / 2 - 0.01);
    let n = 0;
    for (let iy = -1; iy <= 1; iy++) for (let ix = -1; ix <= 1; ix++) {
      if (world.isWater(x + ix * hw, y + iy * hh)) n++;
    }
    return n / 9;
  };
  // 弹丸可越过水面；岩石、巨岩、树和小屋永远挡，高台在弹丸高度低于崖顶时挡（崖壁挡住）
  world.blocksShot = function (x, y, z) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    for (const hs of world.houses) if (tx >= hs.tx0 && tx <= hs.tx1 && ty >= hs.ty0 && ty <= hs.ty1) return true;
    for (const cs of world.castles) if (tx >= cs.tx0 && tx <= cs.tx1 && ty >= cs.ty0 && ty <= cs.ty1) return true;
    const t = tileAt(tx, ty);
    if (t === T_ROCK || t === T_TREE || t === T_BOULDER) return true;
    return t === T_HIGH && (z || 0) < CLIFF_H;
  };

  // ---------- 主角的「边角滑过」：与岩石 / 树 / 巨岩 / 小屋 / 城堡只有很小的接触（侧面重叠 ≤ SLIP_PX 像素）时，
  // 自动沿垂直方向侧移一点让过去，而不是被边角卡住（高台 / 崖壁 / 河水不走这套，保持原有碰撞） ----------
  const SLIP_PX = 4;
  function solidRects(tx0, ty0, tx1, ty1) {
    const rects = [];
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = tileAt(tx, ty);
        if (t === T_ROCK || t === T_TREE || t === T_BOULDER) rects.push([tx * T, ty * T, tx * T + T, ty * T + T]);
      }
    }
    for (const hs of world.houses) {
      if (tx1 >= hs.tx0 && tx0 <= hs.tx1 && ty1 >= hs.ty0 && ty0 <= hs.ty1) rects.push([hs.tx0 * T, hs.ty0 * T, (hs.tx1 + 1) * T, (hs.ty1 + 1) * T]);
    }
    for (const cs of world.castles) {
      if (tx1 >= cs.tx0 && tx0 <= cs.tx1 && ty1 >= cs.ty0 && ty0 <= cs.ty1) rects.push([cs.tx0 * T, cs.ty0 * T, (cs.tx1 + 1) * T, (cs.ty1 + 1) * T]);
    }
    return rects;
  }
  // 当前位置发生碰撞时，尝试沿垂直轴让开（alongX = true 表示横向移动被挡，需要上下让）；成功返回 true（已改好 e.x / e.y）
  function trySlip(e, alongX, maxPx) {
    const hw = e.w / 2, hh = e.h / 2;
    const bx0 = e.x - hw, bx1 = e.x + hw, by0 = e.y - hh, by1 = e.y + hh;
    const tx0 = Math.floor(bx0 / T), tx1 = Math.floor((bx1 - 0.01) / T);
    const ty0 = Math.floor(by0 / T), ty1 = Math.floor((by1 - 0.01) / T);
    const rects = solidRects(tx0, ty0, tx1, ty1);
    if (!rects.length) return false;
    let neg = 0, pos = 0;   // 负方向（上 / 左）与正方向（下 / 右）各需让开多少
    for (const r of rects) {
      if (alongX) {
        neg = Math.max(neg, by1 - r[1]);
        pos = Math.max(pos, r[3] - by0);
      } else {
        neg = Math.max(neg, bx1 - r[0]);
        pos = Math.max(pos, r[2] - bx0);
      }
    }
    const cand = [];
    if (neg > 0 && neg <= maxPx) cand.push(alongX ? [0, -(neg + 0.01), neg] : [-(neg + 0.01), 0, neg]);
    if (pos > 0 && pos <= maxPx) cand.push(alongX ? [0, pos + 0.01, pos] : [pos + 0.01, 0, pos]);
    cand.sort((a, b) => a[2] - b[2]);
    for (const c of cand) {
      const px = e.x, py = e.y;
      e.x = px + c[0]; e.y = py + c[1];
      if (!world.collides(e)) return true;
      e.x = px; e.y = py;
    }
    return false;
  }

  // 分轴移动，撞到挡路物就回退该轴位移，并打上 bump 标记；主角只有很小的接触时会自动侧移让过去（边角滑过）
  world.move = function (e, dx, dy) {
    e.bump = false;
    const slip = e.isPlayer ? SLIP_PX : 0;
    if (dx) {
      e.x += dx;
      if (world.collides(e)) {
        if (!(slip && trySlip(e, true, slip))) { e.x -= dx; e.bump = true; }
      }
    }
    if (dy) {
      e.y += dy;
      if (world.collides(e)) {
        if (!(slip && trySlip(e, false, slip))) { e.y -= dy; e.bump = true; }
      }
    }
  };

  world.isFree = function (x, y, w, h) {
    return !world.collides({ x: x, y: y, w: w, h: h });
  };

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  world.snapCam = function (tx, ty) {
    world.cam.x = clamp(tx - G.W / 2, 0, W - G.W);
    world.cam.y = clamp(ty - G.H / 2, 0, H - G.H);
  };

  world.updateCam = function (tx, ty, dt) {
    const c = world.cam;
    const k = Math.min(1, 9 * dt);
    c.x += (clamp(tx - G.W / 2, 0, W - G.W) - c.x) * k;
    c.y += (clamp(ty - G.H / 2, 0, H - G.H) - c.y) * k;
  };

  world.draw = function (ox, oy) {
    const sx = Math.round(clamp(world.cam.x + ox, 0, W - G.W));
    const sy = Math.round(clamp(world.cam.y + oy, 0, H - G.H));
    G.ctx.drawImage(world.canvas, sx, sy, G.W, G.H, 0, 0, G.W, G.H);
  };
})();
