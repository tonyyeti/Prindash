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
  // 新地形（编号追加在 7 之后，不改动已有 0-7）：密林 / 山洞 / 地牢 / 高山
  const T_ANCIENT_TREE = 8;    // f 密林古树（阻挡，动态 y 排序）
  const T_MOSS = 9;            // m 苔藓地（密林地面，可走，烘焙）
  const T_CAVE_WALL = 10;      // k 洞穴岩壁（阻挡，烘焙）
  const T_CAVE_FLOOR = 11;     // o 洞穴地面（可走，烘焙）
  const T_DUNGEON_WALL = 12;   // U 地牢石墙（阻挡，烘焙）
  const T_DUNGEON_FLOOR = 13;  // Y 地牢石砖（可走，烘焙）
  const T_SNOW_PEAK = 14;      // V 雪峰（阻挡，动态 y 排序）
  const T_SNOW = 15;           // z 雪地（高山地面，可走，烘焙）
  const T_MOUNTAIN = 16;       // N 山地（高台式崖壁方块 + 山顶山峰；任何高度都阻挡：跳跃 / 冲刺都过不去）
  const T_CAVE_CEIL = 17;      // d 洞穴顶部（黑色主体 + 洞穴岩壁色边缘；任何高度都阻挡，按 y 排序前景绘制，北侧屋檐会遮住站在它北侧的角色下半身）
  const T_CAVE_PIT = 18;       // p 洞穴深坑（深灰坑体 + 深棕色坑沿 / 北侧山崖；只有深灰坑体会让主角掉下去，棕色边缘可踩）
  const CAVE_PIT_RIM = 2;      // 深坑四周深棕色坑沿的宽度（像素）：这部分可踩，和烘焙时画出的坑沿一致
  const CAVE_PIT_CLIFF = Math.round((T * 2) / 3);   // 深坑北侧朝南山崖（深棕色）的高度：这一条也可踩
  const T_STATUE = 19;         // O 鸟人石像（阻挡，动态 y 排序；鸟人族精灵的棕色石像版）
  const T_STATUE_BROKEN = 20;  // Q 破损鸟人石像（阻挡，动态 y 排序；破了一只翅膀和头部）
  const T_PUSHROCK = 21;       // r 圆石（可推动的圆石，阻挡，动态 y 排序；主角从上下左右推它移动一格，推进洞穴深坑 / 水里会掉下去）
  const T_PLATFORM = 22;       // 浮动平台当前占的格子（可走；平台沿设定路线来回移动，离开后还原成脚下地形，u 格的脚下默认是洞穴深坑）
  const T_STAIRS = 23;         // s 楼梯（画在洞穴岩壁 / 山地 / 高台等上的台阶：阻挡，主角从南侧朝北走就爬上去、从北侧朝南走就爬下去，攀爬时背对镜头、不能攻击/冲刺/跳跃）
  const T_SUMMIT_SKY = 24;     // 山顶远景（map1.11 的留空格 '.'：不画草地，改成晴朗天空 + 海面 + 海岛沙滩的俯瞰远景；阻挡，角色站在山顶上俯瞰）
  const T_DEAD_TREE = 25;      // v 枯树（占一格、阻挡；被火焰弹烧掉后恢复脚下地面，可以通行）
  // 放在高台上的地面地标（篝火 B / 出生点 S / 商人 M / 铁匠 F / 铁砧 a / 铁块 i / 试炼碑 T / 宝箱 c / 怪物营地 0-9）：
  // 上下左右至少有 2 格是 '^' 时，地标脚下那格仍算高台顶面（不在高台中间留出一个坑）；放在平地上就保持普通地面
  const HIGH_MARKS = 'BSMFaicTnjyPZxg0123456789';
  function onHighGrid(grid, tx, ty) {
    const r = grid[ty] || '', up = grid[ty - 1] || '', dn = grid[ty + 1] || '';
    let n = (r[tx + 1] === '^') + (r[tx - 1] === '^') + (up[tx] === '^') + (dn[tx] === '^');
    return n >= 2;
  }
  // 放在新地面（苔藓 m / 洞穴地面 o / 地牢石砖 Y / 雪地 z）上的地标与建筑标记：
  // 上下左右至少有 2 格是同一种新地面时，脚下也铺成该地面（不在石板地 / 洞穴 / 雪地里留一块草地）
  const FLOOR_FOR = { m: T_MOSS, o: T_CAVE_FLOOR, Y: T_DUNGEON_FLOOR, z: T_SNOW };
  const FLOOR_MARKS = 'SBZ0123456789aiTcMFwAKXCHEGnjyPxg';
  function floorAt(grid, tx, ty) {
    const r = grid[ty] || '', up = grid[ty - 1] || '', dn = grid[ty + 1] || '';
    const nb = [r[tx + 1], r[tx - 1], up[tx], dn[tx]];
    for (const ch in FLOOR_FOR) {
      let n = 0;
      for (let i = 0; i < 4; i++) if (nb[i] === ch) n++;
      if (n >= 2) return FLOOR_FOR[ch];
    }
    // 上下左右都被挡住（例：宝箱夹在石像、圆石与岩壁之间）时看四个斜角：至少 3 个是同一种新地面就跟着铺
    const dg = [up[tx - 1], up[tx + 1], dn[tx - 1], dn[tx + 1]];
    for (const ch in FLOOR_FOR) {
      let n = 0;
      for (let i = 0; i < 4; i++) if (dg[i] === ch) n++;
      if (n >= 3) return FLOOR_FOR[ch];
    }
    return T_GRASS;
  }

  const world = (G.world = {
    tiles: null, canvas: null, cam: { x: 0, y: 0 },
    CLIFF_H: CLIFF_H, ROCK_H: ROCK_H,
    T: {
      GRASS: T_GRASS, ROCK: T_ROCK, WATER: T_WATER, HIGH: T_HIGH, SAND: T_SAND, TREE: T_TREE, BOULDER: T_BOULDER, DOCK: T_DOCK,
      ANCIENT_TREE: T_ANCIENT_TREE, MOSS: T_MOSS, CAVE_WALL: T_CAVE_WALL, CAVE_FLOOR: T_CAVE_FLOOR,
      DUNGEON_WALL: T_DUNGEON_WALL, DUNGEON_FLOOR: T_DUNGEON_FLOOR, SNOW_PEAK: T_SNOW_PEAK, SNOW: T_SNOW,
      MOUNTAIN: T_MOUNTAIN, CAVE_CEIL: T_CAVE_CEIL, CAVE_PIT: T_CAVE_PIT, STATUE: T_STATUE, STATUE_BROKEN: T_STATUE_BROKEN, PUSHROCK: T_PUSHROCK, PLATFORM: T_PLATFORM, STAIRS: T_STAIRS, SUMMIT_SKY: T_SUMMIT_SKY,
      DEAD_TREE: T_DEAD_TREE
    },
    start: null, camps: [], saves: [], portals: [], npcs: [], trials: [], boats: [], trees: [], boulders: [], rocks: [], pickups: [], houses: [],
    castles: [], ancientTrees: [], deadTrees: [], peaks: [], abbeys: [], fortresses: [], darkCastles: [], spear: null, chests: [], hiddenChests: [], clearChests: [], necklaces: [], torches: [], puzzleTorches: [], ceilings: [], caveOpenCells: new Set(), lockedCaves: [], statues: [], pushStones: [], platforms: [],
    hiddenPaths: [], hiddenRevealed: false,
    hiddenStairs: new Set(), stairCells: [], pillars: new Set(),   // 楼梯格列表；hiddenStairs 里的梯子（Boss 战前隐藏）烘焙成岩壁、不能爬，revealStair 才一格一格露出来；pillars = 地图里的独立小柱子格（Boss 冲刺撞到才会晕）
    mapIndex: 0, name: '', tag: '', template: '',
    summit: false, dashStatue: null,   // 山顶远景地图（map1.11）：. 留空格画成天空下俯瞰海岛；dashStatue = 山顶带光球的鸟人石像（接触后授予冲刺）
  });
  world.mapCount = () => MAPS.length;

  function tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return T_ROCK;
    return world.tiles[ty * MW + tx];
  }
  world.tileAt = tileAt;

  // 载入第 i 张地图并烘焙底图：. 草地  # 岩石  ~ 水（河/海）  ^ 高台  b 沙滩  t 树  R 巨岩  W 破船  E 路口  S 出生点  B 篝火  c 宝箱  1-9、0 营地（编成取 campTypes[N-1]，0 = 第 10 号营地）
  // 另有：D 木码头（可走过）  C 城堡（底边中格标记，占 19×9、整块阻挡）  w 断枪（交互拾取物，序章后第一章用）  n 皇家项链（交互拾取物，拾取后获得装备「皇家项链」）
  // 新地形：f 密林古树（阻挡）  m 苔藓地（可走）  k 洞穴岩壁（阻挡）  o 洞穴地面（可走）  U 地牢石墙（阻挡）  Y 地牢石砖（可走）
  //         V 雪峰（阻挡）  z 雪地（可走）  A 修道院（底边中格标记，占 13×9、整块阻挡）  K 钢铁堡垒（底边中格标记，占 15×9、整块阻挡）
  //         X 黑暗城堡（底边中格标记，占 17×9、整块阻挡）
  //         N 山地（侧面同高台、顶部是山峰；任何高度都阻挡，跳跃 / 冲刺都过不去）  G 山洞（放在高台 / 山峰下缘的洞口，和 E 路口一样切换地图）
  //         h 火炬（固定在洞穴岩壁上的火把，照亮周围，所在格仍是洞穴岩壁）  d 洞穴顶部（黑色主体 + 洞穴岩壁色边缘，阻挡；北侧屋檐会遮住站在它北侧的角色下半身）  p 洞穴深坑（深灰坑体 + 深棕色坑沿；四周棕色坑沿和北侧朝南山崖可以踩，只有深灰坑体会掉落：走上去有掉落动画，然后扣 1 颗心）
  //         L 上锁的山洞（和山洞 G 一样的切图路口；锁着时是一扇带锁的木门、不能通过，背包里有对应的钥匙道具时靠近交互解锁——普通山洞要小钥匙 small_key、2×2 等带牛角的大门要大钥匙 big_key——之后和山洞一样可通行）
  //         j 鸟人族 NPC（只有对话）  y 人鱼族 NPC（只有对话）  q 癞蛤蟆大王 NPC（只有对话；精灵/立绘在 js/npcs.js 的 toadking 条目）
  //         O 鸟人石像（站一格的棕色石像，不可通过，按 y 排序动态绘制）  Q 破损鸟人石像（在 O 的基础上破了一只翅膀和头部）
  //         P 石碑（棕色石碑地形：2×1 宽——本格 + 右边一格，可走过但靠近即触发对话，当作 NPC 处理——解析成 tmpl 'stele' 的 NPC，精灵/台词在 js/npcs.js）
  //         r 圆石（可推动的圆石：占一格、阻挡；主角从上下左右贴着推它移动一格，推的动画；推进阻挡地形无效，推进洞穴深坑 / 水里会掉下去消失）
  //         u 浮动平台（初始平台格：连成一片的一组是一块平台；平台表面是洞穴地面、最南侧一行是朝南山崖贴图；离开后脚下是洞穴深坑；路线在 map.platRoutes 里配置，来回移动并带着站在上面的主角）
  //         v 枯树（占一格、阻挡，火焰弹可以烧掉，恢复脚下地面）；e 熄灭的火把（固定在洞穴岩壁，火焰弹可以点燃，点燃后与 h 相同）
  //         x 隐藏宝箱（同一张地图的全部 e 火把点燃后出现，出现前不显示、不阻挡）；? 隐藏路径（出现前是一块巨岩，全部 e 点燃后巨岩消失）
  //         g 清怪宝箱（同一张地图的怪物全部清空后出现，出现前不显示、不阻挡；与火把机关的 x 独立）
  // 嵌在阻挡地形（洞穴岩壁 / 洞穴顶部 / 岩石 / 山地等）里、只有北侧朝可走地面的普通山洞（「山洞在可走地面南侧」）的判定
  const solidForCave = (t) => t === T_ROCK || t === T_TREE || t === T_BOULDER || t === T_ANCIENT_TREE || t === T_DEAD_TREE || t === T_CAVE_WALL || t === T_CAVE_CEIL || t === T_DUNGEON_WALL || t === T_SNOW_PEAK || t === T_MOUNTAIN || t === T_STATUE || t === T_STATUE_BROKEN || t === T_PUSHROCK || t === T_STAIRS;
  // 返回顶行（北侧没有同组山洞格的格子）的连续横段 [{ ty, x0, n }]；不符合「嵌在墙里、唯一朝北开口朝可走地面」时返回 null
  function caveOpeningRuns(cells) {
    const set = new Set();
    for (const c of cells) { if (c.embed) return null; set.add(c.ty * MW + c.tx); }
    for (const c of cells) {
      if (!set.has((c.ty - 1) * MW + c.tx) && (c.ty <= 0 || solidForCave(tileAt(c.tx, c.ty - 1)))) return null;   // 顶行北侧必须是可走地面
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]]) {
        const nx = c.tx + dx, ny = c.ty + dy;
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || set.has(ny * MW + nx)) continue;
        if (!solidForCave(tileAt(nx, ny))) return null;   // 左右下三侧必须挨着阻挡地形（嵌在墙里）
      }
    }
    const tops = cells.filter((c) => !set.has((c.ty - 1) * MW + c.tx)).sort((a, b) => a.ty - b.ty || a.tx - b.tx);
    const runs = [];
    let i = 0;
    while (i < tops.length) {
      let j = i;
      while (j + 1 < tops.length && tops[j + 1].ty === tops[i].ty && tops[j + 1].tx === tops[j].tx + 1) j++;
      runs.push({ ty: tops[i].ty, x0: tops[i].tx, n: j - i + 1 });
      i = j + 1;
    }
    return runs;
  }

  function load(i, opts) {
    const n = MAPS.length || 1;
    i = ((i % n) + n) % n;
    const M = MAPS[i] || {};
    world.mapIndex = i;
    world.name = M.name || ('地图 ' + (i + 1));
    world.tag = M.tag || ('CHAPTER ' + (i + 1));
    world.template = M.template || '';   // 用哪个地图模板生成的（'cave' 山洞模板的地图整体压暗一点）
    world.summit = String(M.id) === '1.11';   // 山顶俯瞰海岛（map1.11）：. 留空格渲染成天空 / 海 / 海岛沙滩远景，且不套山洞压暗
    world.dashStatue = null;
    MW = G.MW = M.width || 68;
    MH = G.MH = M.height || 40;
    W = MW * T;
    H = MH * T;
    world.tiles = new Uint8Array(MW * MH);
    world.start = null;
    world.bossSpawn = null;   // Boss 出生点（地图上的 Z 标记）：进图后 Boss 从这里上方掉落到这一格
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
    world.ancientTrees = [];
    world.deadTrees = [];
    world.statues = [];
    world.peaks = [];
    world.abbeys = [];
    world.fortresses = [];
    world.darkCastles = [];
    world.spear = null;
    world.chests = [];
    world.hiddenChests = [];
    world.clearChests = [];
    world.necklaces = [];
    world.torches = [];
    world.puzzleTorches = [];
    world.hiddenPaths = [];
    world.hiddenRevealed = false;
    world.deadTreeByCell = new Map();
    world.torchByCell = new Map();
    world.ceilings = [];
    world.caveOpenCells = new Set();   // 在可走地面南侧、嵌在岩壁里的山洞格（渲染成洞穴顶部，和 d 洞顶连成一片）
    world.caveOpenGates = [];          // 带北侧光的山洞洞口（G）快照：{ cx, cy, closed: 去掉光的图, open: 开着（带光）的图, shut }，Boss 战锁门 / 开门时切换
    world.lockedCaves = [];            // 上锁的山洞（L）各组：{ c0, c1, r0, r1, horn, portal }，游戏里动态画木门 / 解锁后的洞口
    world.pushStones = [];             // 圆石（r）：{ tx, ty, x, y(中心), pushT, fallT, ... }，主角贴着推会滑到相邻一格
    world.platRawCells = [];           // 浮动平台（u）的初始格，解析完后按连通块分组成为 world.platforms
    world.platforms = [];
    world.chestTiles = new Set();   // 宝箱所在的格子（挡住主角/敌人，不能站上去把宝箱挡住；走上去贴着它即打开）
    const grid = M.grid || [];
    const types = M.campTypes || [];
    const eCells = [];
    const stairCells = [];   // 本图的楼梯格（s）：opts.hideStairs 时先隐藏，之后由 revealStair 一格一格画出来
    // 路口（E）在高台顶面边缘上的判定：上下紧挨高台（或连着已判定在高台上的路口格），
    // 或自身周围 ≥2 格是高台 / 已判定在高台上的路口格 → 这一格仍算高台顶面（土路画在高台顶上，和平台连成一体；从别的地图落到这里也直接站在高台上）
    const eHigh = new Set();
    {
      const gch = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? '' : ((grid[y] || '')[x] || '');
      let changed = true;
      while (changed) {
        changed = false;
        for (let ty = 1; ty < MH - 1; ty++) {
          for (let tx = 1; tx < MW - 1; tx++) {
            if (gch(tx, ty) !== 'E') continue;
            const k = ty * MW + tx;
            if (eHigh.has(k)) continue;
            const southHigh = gch(tx, ty + 1) === '^' || (gch(tx, ty + 1) === 'E' && eHigh.has((ty + 1) * MW + tx));
            const northHigh = gch(tx, ty - 1) === '^' || (gch(tx, ty - 1) === 'E' && eHigh.has((ty - 1) * MW + tx));
            let n = 0;
            if (gch(tx - 1, ty) === '^' || eHigh.has(ty * MW + tx - 1)) n++;
            if (gch(tx + 1, ty) === '^' || eHigh.has(ty * MW + tx + 1)) n++;
            if (northHigh) n++;
            if (southHigh) n++;
            if (southHigh || northHigh || n >= 2) { eHigh.add(k); changed = true; }
          }
        }
      }
    }
    for (let ty = 0; ty < MH; ty++) {
      const row = grid[ty] || '';
      for (let tx = 0; tx < MW; tx++) {
        const ch = row[tx] || '.';
        let t = T_GRASS;
        if (ch === '#' || ch === '?') {
          // 普通岩石（#）/ 隐藏路径（?）：不烘焙进底图，按 y 排序动态绘制。
          // 隐藏路径在全部火把点亮前是一块巨岩（和 R 一样，跳跃 / 冲刺都过不去）；显现时移走巨岩并把这一格还原成脚下地面。
          const hiddenPath = ch === '?';
          t = hiddenPath ? T_BOULDER : T_ROCK;
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) {
            if (hiddenPath) {
              const boulder = {
                x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
                shadow() {},
                draw(cam) { world.drawBoulder(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y)); }
              };
              world.boulders.push(boulder);
              world.hiddenPaths.push({ tx: tx, ty: ty, boulder: boulder, revealed: false });
            } else {
              const rock = {
                x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
                shadow() {},
                draw(cam) { world.drawRock(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y)); }
              };
              world.rocks.push(rock);
            }
          }
        }
        else if (ch === '~') t = T_WATER;
        else if (ch === '^') t = T_HIGH;
        else if (ch === 'E') eCells.push({ tx: tx, ty: ty, kind: 'E' });   // E 路口：切换到另一张地图
        else if (ch === 'G') {
          // 山洞（和 E 路口一样按路口分组切换地图）：
          //   画在高台 / 山地 / 雪峰的最下面一行 → 嵌在山体里的洞口：这一格仍算高台 / 山峰（不挖掉一块），洞口拱门开在它下面的崖壁（或山脚地面）上，走到洞口前就触发
          //   画在其它地面（北边不是高台 / 山峰）→ 普通可走进的洞口，拱门画在自身这格
          const northT = ty > 0 ? world.tiles[(ty - 1) * MW + tx] : 0;
          const southCh = (grid[ty + 1] || '')[tx];
          const southSolid = southCh === 'N' || southCh === 'V' || southCh === '^';
          if ((northT === T_HIGH || northT === T_MOUNTAIN || northT === T_SNOW_PEAK) && !southSolid) {
            t = northT;
            eCells.push({ tx: tx, ty: ty, kind: 'G', embed: true });
          } else {
            eCells.push({ tx: tx, ty: ty, kind: 'G' });
          }
        }
        else if (ch === 'L') {
          // 上锁的山洞：和山洞（G）一样是按路口分组的切图入口（在 links 里连接）；锁着时所在格是洞穴岩壁（任何高度都阻挡），
          // 游戏里在格子上动态画一扇带锁的木门（2×2 等成片叠放时锁上多两只牛角）；背包里有对应的钥匙（普通门：小钥匙 small_key；带牛角的大门：大钥匙 big_key）时靠近交互解锁，
          // 解锁后画成打开的山洞洞口，和山洞一样走到洞口前就切换地图（解锁状态记在 game.unlockedCaves，随存档保存）
          eCells.push({ tx: tx, ty: ty, kind: 'L' });
          t = T_CAVE_WALL;
        }
        else if (ch === 'M') {
          // 商人 NPC（merchant 模板）：脚下地形不在这里处理——循环末尾统一按「是否在高台上」决定（见 HIGH_MARKS）
          world.npcs.push({ tmpl: 'merchant', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'F') {
          // 铁匠 NPC（blacksmith 模板）：站在普通地面上
          world.npcs.push({ tmpl: 'blacksmith', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'j') {
          // 鸟人族 NPC（birdman 模板，只有对话）
          world.npcs.push({ tmpl: 'birdman', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'y') {
          // 人鱼族 NPC（merfolk 模板，只有对话）
          world.npcs.push({ tmpl: 'merfolk', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'q') {
          // 癞蛤蟆大王 NPC（toadking 模板，只有对话）：用去掉三叉戟的 70×50 待机帧与 96×60 精灵头部立绘（1px 描边、对称王冠），不参与 Boss 战
          world.npcs.push({ tmpl: 'toadking', x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, cool: false });
        }
        else if (ch === 'P') {
          // 石碑（新地形，2×1 宽）：棕色石碑横跨两格（本格 + 右边一格），照样按 NPC 处理——靠近即弹出对话框（stele 模板，精灵/台词在 js/npcs.js）
          // 中心放在两格交界处；连着画了相邻的 P 时只按最左边那格算一座石碑
          if (tx > 0 && row[tx - 1] === 'P') { /* 由左边那格的石碑覆盖 */ }
          else world.npcs.push({ tmpl: 'stele', x: (tx + 1) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, wide: 2, cool: false });
        }
        else if (ch === 'r') {
          // 圆石（可推动的圆石）：占一格、阻挡（跳跃 / 冲刺也过不去）；主角贴着从上下左右推它，会滑到相邻一格（推的动画见 entities.js / world.tryPushStone）
          t = T_PUSHROCK;
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) {
            const stone = { tx: tx, ty: ty, x: (tx + 0.5) * T, y: (ty + 0.5) * T, pushT: 0, fallT: 0, pushDx: 0, pushDy: 0, pushFromX: (tx + 0.5) * T, pushFromY: (ty + 0.5) * T, sink: false, sinkWater: false, underTile: T_GRASS };
            stone.shadow = function () {};
            stone.draw = function (cam) { world.drawPushStone(G.ctx, stone, cam); };
            world.pushStones.push(stone);
          }
        }
        else if (ch === 's') {
          t = T_STAIRS;   // 楼梯（梯子）：画在洞穴岩壁 / 山地 / 高台等上（阻挡；主角可从南侧朝北爬上去 / 从北侧朝南爬下去）
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) stairCells.push({ tx: tx, ty: ty });
        }
        else if (ch === 'u') {
          // 浮动平台（初始格）：烘焙时先按洞穴深坑画（平台离开后露出的就是坑），烘焙完后由 initWorldDynamics 按连通块建成浮动平台并把当前占的格换成 T_PLATFORM
          t = T_CAVE_PIT;
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) world.platRawCells.push({ tx: tx, ty: ty });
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
        else if (ch === 'v') {
          // 枯树：占一格、不可通过（跳跃 / 冲刺也过不去）；火焰弹命中后烧掉并恢复脚下的可通行地面
          t = T_DEAD_TREE;
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) {
            const tree = {
              x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
              shadow() {},
              draw(cam) { world.drawDeadTree(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y), tx * 3 + ty * 7 + 9); }
            };
            world.deadTrees.push(tree);
            world.deadTreeByCell.set(ty * MW + tx, tree);
          }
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
        else if (ch === 'f') {
          // 密林古树：比普通树更大更深的树冠 + 藤蔓，阻挡且不烘焙，按 y 排序动态绘制
          t = T_ANCIENT_TREE;
          world.ancientTrees.push({
            x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
            shadow() {},
            draw(cam) { world.drawAncientTree(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y), tx * 3 + ty * 7 + 5); }
          });
        }
        else if (ch === 'O' || ch === 'Q') {
          // 鸟人石像（O）/ 破损鸟人石像（Q）：鸟人族精灵的棕色石像，站一格、不可通过（跳跃 / 冲刺也过不去），
          // 不烘焙进底图，和树 / 巨岩一样按 y 排序动态绘制（站在它北侧的角色会被石像挡住）
          t = ch === 'Q' ? T_STATUE_BROKEN : T_STATUE;
          if (tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1) {
            const broken = ch === 'Q';
            world.statues.push({
              x: (tx + 0.5) * T, y: (ty + 1) * T - 3, tx: tx, ty: ty,
              shadow() {},
              draw(cam) { world.drawStatue(G.ctx, Math.round(tx * T - cam.x), Math.round(ty * T - cam.y), broken); }
            });
            // 山顶（map1.11）的鸟人石像（14,12）：头顶浮着光球，公主接触后授予冲刺（光球 / 授予演出在 game.js）
            if (world.summit && !broken && tx === 14 && ty === 12) world.dashStatue = world.statues[world.statues.length - 1];
          }
        }
        else if (ch === 'm') t = T_MOSS;
        else if (ch === 'k') t = T_CAVE_WALL;
        else if (ch === 'o') t = T_CAVE_FLOOR;
        else if (ch === 'U') t = T_DUNGEON_WALL;
        else if (ch === 'Y') t = T_DUNGEON_FLOOR;
        else if (ch === 'z') t = T_SNOW;
        else if (ch === 'V') t = T_SNOW_PEAK;   // 雪峰：阻挡；整片山峰在解析完后按连通块合并成一座山绘制（见 world.peaks）
        else if (ch === 'N') t = T_MOUNTAIN;    // 山地：高台式崖壁方块 + 山顶山峰，阻挡（跳跃 / 冲刺都过不去）；整片山峰同样按连通块合成一座山
        else if (ch === 'A') {
          // 修道院：标记格是正门（底边中间那格），实际占地 13×9（左右各 6 格、向上 8 格），整块阻挡并参与 y 排序
          world.abbeys.push({
            tx: tx, ty: ty, tx0: tx - 6, tx1: tx + 6, ty0: ty - 8, ty1: ty,
            x: (tx + 0.5) * T, y: (ty + 1) * T - 2,
            shadow() {},
            draw(cam) { world.drawAbbey(G.ctx, Math.round((tx - 6) * T - cam.x), Math.round((ty - 8) * T - cam.y), (G.game && G.game.time) || 0); }
          });
        }
        else if (ch === 'K') {
          // 钢铁堡垒：标记格是铁门（底边中间那格），实际占地 15×9（左右各 7 格、向上 8 格），整块阻挡并参与 y 排序
          world.fortresses.push({
            tx: tx, ty: ty, tx0: tx - 7, tx1: tx + 7, ty0: ty - 8, ty1: ty,
            x: (tx + 0.5) * T, y: (ty + 1) * T - 2,
            shadow() {},
            draw(cam) { world.drawFortress(G.ctx, Math.round((tx - 7) * T - cam.x), Math.round((ty - 8) * T - cam.y), (G.game && G.game.time) || 0); }
          });
        }
        else if (ch === 'X') {
          // 黑暗城堡：标记格是城门（底边中间那格），实际占地 17×9（左右各 8 格、向上 8 格），整块阻挡并参与 y 排序
          world.darkCastles.push({
            tx: tx, ty: ty, tx0: tx - 8, tx1: tx + 8, ty0: ty - 8, ty1: ty,
            x: (tx + 0.5) * T, y: (ty + 1) * T - 2,
            shadow() {},
            draw(cam) { world.drawDarkCastle(G.ctx, Math.round((tx - 8) * T - cam.x), Math.round((ty - 8) * T - cam.y), (G.game && G.game.time) || 0); }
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
        else if (ch === 'Z') world.bossSpawn = { tx: tx, ty: ty, x: (tx + 0.5) * T, y: (ty + 0.5) * T };   // Boss 出生点（Boss 战标记）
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
        else if (ch === 'n') {
          // 皇家项链：地上的特殊交互物品，走上去拾取后获得装备「皇家项链」
          world.necklaces.push({ x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty });
        }
        else if (ch === 'h' || ch === 'e') {
          // 火炬：固定在洞穴岩壁上——所在格仍是洞穴岩壁（阻挡），墙面上插着火把，游戏里动态绘制火焰并照亮周围。
          // h = 普通火把（一开始就点着）；e = 熄灭的火把（火焰弹可以点燃，点燃后和 h 完全一样）。
          t = T_CAVE_WALL;
          const torch = { x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty, lit: ch === 'h', puzzle: ch === 'e' };
          world.torches.push(torch);
          if (ch === 'e') {
            world.puzzleTorches.push(torch);
            world.torchByCell.set(ty * MW + tx, torch);
          }
        }
        else if (ch === 'd') t = T_CAVE_CEIL;
        else if (ch === 'p') t = T_CAVE_PIT;
        else if (ch === 'c' || ch === 'x' || ch === 'g') {
          // 宝箱 / 隐藏宝箱（x：全部火把点亮后出现 / g：地图怪物全清后出现）：内容按地图上宝箱出现的顺序
          // （从左到右、从上到下，c、x、g 都计入）取 M.chestItems[N] —— 装备 id（js/items.js）或道具 id（js/props.js）。
          // 两种隐藏宝箱一开始都不阻挡、不绘制；x 和 g 各自独立触发。
          const chestItems = Array.isArray(M.chestItems) ? M.chestItems : [];
          const hidden = ch === 'x' || ch === 'g';
          const trigger = ch === 'x' ? 'fire' : ch === 'g' ? 'clear' : '';
          const chest = {
            x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx: tx, ty: ty,
            id: String(chestItems[world.chests.length] || ''), hidden: hidden, trigger: trigger
          };
          world.chests.push(chest);
          if (hidden) {
            world.hiddenChests.push(chest);
            if (trigger === 'clear') world.clearChests.push(chest);
          } else world.chestTiles.add(ty * MW + tx);
        }
        else if ((ch >= '1' && ch <= '9') || ch === '0') {
          // 1-9 号营地 + 0 = 第 10 号营地（campTypes[9]，排序时 digit=10 排到最后 → game.camps[9]）
          const ci = ch === '0' ? 9 : +ch - 1;
          const ids = (types[ci] && types[ci].length) ? types[ci] : ['slime'];
          world.camps.push({
            digit: ci + 1, x: (tx + 0.5) * T, y: (ty + 0.5) * T,
            types: ids
          });
          // 章鱼怪营地放在水面时，营地数字会占掉地图原来的 '~'；若编成里有章鱼怪 AI 且周围是水，把脚下这格恢复成水面
          const hasOctopus = ids.some((id) => {
            if (id === 'octopus') return true;
            const md = (window.MONSTERS || []).find((m) => m && m.id === id);
            return !!(md && md.ai === 'octopus');
          });
          if (hasOctopus) {
            const r = grid[ty] || '', up = grid[ty - 1] || '', dn = grid[ty + 1] || '';
            const wn = (r[tx - 1] === '~') + (r[tx + 1] === '~') + (up[tx] === '~') + (dn[tx] === '~');
            if (wn >= 2) t = T_WATER;
          }
        }
        // 山顶地图（map1.11）的留空格（.）：不画草地，烘焙时替换成晴朗天空下俯瞰海岛 / 沙滩的远景（阻挡，走不过去）
        if (ch === '.' && world.summit) t = T_SUMMIT_SKY;
        // 放在高台上的地面地标（篝火 / 出生点 / 商人 / 铁匠 / 铁砧 / 试炼碑等）：脚下仍铺高台顶面，不会凹下去
        if (t !== T_HIGH && HIGH_MARKS.indexOf(ch) >= 0 && onHighGrid(grid, tx, ty)) t = T_HIGH;
        // 高台顶面边缘上的路口格也算高台顶面（土路画在高台顶上）
        if (ch === 'E' && eHigh.has(ty * MW + tx)) t = T_HIGH;
        // 放在苔藓 / 洞穴地面 / 地牢石砖 / 雪地上的地标与建筑标记：脚下跟随周围的新地面，不留一块草地
        if (t === T_GRASS && FLOOR_MARKS.indexOf(ch) >= 0) t = floorAt(grid, tx, ty);
        if (tx === 0 || ty === 0 || tx === MW - 1 || ty === MH - 1) t = T_ROCK;   // 外圈永远是边界墙
        world.tiles[ty * MW + tx] = t;
      }
    }
    // 石碑（P）横跨两格：右边那格如果画的是普通草地（.），脚下跟着石碑本格的地形（高台 / 苔藓 / 洞穴地面 / 地牢石砖 / 雪地），不在石碑底下留一块草地
    for (let ty = 1; ty < MH - 1; ty++) {
      const rowP = grid[ty] || '';
      for (let tx = 1; tx < MW - 2; tx++) {
        if (rowP[tx] !== 'P' || rowP[tx + 1] !== '.') continue;
        world.tiles[ty * MW + tx + 1] = world.tiles[ty * MW + tx];
      }
    }
    // 普通山洞（G）脚下跟随相邻的新地面（苔藓 / 洞穴地面 / 地牢石砖 / 雪地），并沿相连的山洞格传递：
    // 例：洞穴地图里嵌在岩壁南侧、北边紧挨洞穴地面的山洞，整组都算洞穴地面（不留一块草地）
    {
      const NF = [T_MOSS, T_CAVE_FLOOR, T_DUNGEON_FLOOR, T_SNOW];
      const pending = [];
      for (let ty = 1; ty < MH - 1; ty++) {
        for (let tx = 1; tx < MW - 1; tx++) {
          if ((grid[ty] || '')[tx] !== 'G') continue;
          const k = ty * MW + tx;
          if (world.tiles[k] !== T_GRASS) continue;
          const nb = [((grid[ty - 1] || '')[tx] || ''), ((grid[ty + 1] || '')[tx] || ''), (grid[ty][tx - 1] || ''), (grid[ty][tx + 1] || '')];
          for (const c2 of nb) if (FLOOR_FOR[c2]) { world.tiles[k] = FLOOR_FOR[c2]; break; }
          if (world.tiles[k] === T_GRASS) pending.push(k);
        }
      }
      let ch2 = true;
      while (ch2 && pending.length) {
        ch2 = false;
        for (let i = pending.length - 1; i >= 0; i--) {
          const k = pending[i], tx = k % MW, ty = (k / MW) | 0;
          for (const [dk, dx, dy] of [[-MW, 0, -1], [MW, 0, 1], [-1, -1, 0], [1, 1, 0]]) {
            if ((grid[ty + dy] || '')[tx + dx] !== 'G') continue;
            const t2 = world.tiles[k + dk];
            if (NF.indexOf(t2) >= 0) { world.tiles[k] = t2; pending.splice(i, 1); ch2 = true; break; }
          }
        }
      }
    }
    // 山峰连通块：上下左右相邻的雪峰 V / 山地 N 格都合成同一座山（前后左右都连起来，最多可到 9×9 等大块），整座山按包围框绘制
    {
      const isPk = (t) => t === T_SNOW_PEAK || t === T_MOUNTAIN;
      const seen = new Set();
      for (let ty = 1; ty < MH - 1; ty++) {
        for (let tx = 1; tx < MW - 1; tx++) {
          const k0 = ty * MW + tx;
          if (seen.has(k0) || !isPk(world.tiles[k0])) continue;
          const q = [k0];
          seen.add(k0);
          let c0 = tx, c1 = tx, r0 = ty, r1 = ty;
          while (q.length) {
            const k = q.shift();
            const cx = k % MW, cy = (k / MW) | 0;
            if (cx < c0) c0 = cx;
            if (cx > c1) c1 = cx;
            if (cy < r0) r0 = cy;
            if (cy > r1) r1 = cy;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = cx + dx, ny = cy + dy;
              if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
              const nk = ny * MW + nx;
              if (!seen.has(nk) && isPk(world.tiles[nk])) { seen.add(nk); q.push(nk); }
            }
          }
          // 底部有没有山地格（山地南侧烘焙了崖壁，山脚就不用再画地面阴影）；山体里的嵌山洞（任意行，可竖直叠放变高）要在 sprite 上重画（盖住烘焙的那份）
          let cliffBase = false;
          for (let x2 = c0; x2 <= c1; x2++) if (world.tiles[r1 * MW + x2] === T_MOUNTAIN) { cliffBase = true; break; }
          const caves = [];
          for (const ec of eCells) {
            if (ec.embed && ec.kind === 'G' && ec.tx >= c0 && ec.tx <= c1 && ec.ty >= r0 && ec.ty <= r1 && isPk(world.tiles[ec.ty * MW + ec.tx])) {
              caves.push({ x: (ec.tx - c0) * T, y: (ec.ty + 1 - r0) * T });   // 洞口拱门画在 G 格下面那一行（崖壁 / 山脚）
            }
          }
          // 山体包围框里的楼梯格（s）：整座山按包围框绘制，会盖住嵌在山体里 / 山脚崖壁上的楼梯 → 画山时把这些格抠掉
          const holes = [];
          for (let yy = r0; yy <= r1 + (cliffBase ? 1 : 0); yy++) for (let xx = c0; xx <= c1; xx++) if (world.tiles[yy * MW + xx] === T_STAIRS) holes.push({ x: xx - c0, y: yy - r0 });
          const comp = { c0: c0, c1: c1, r0: r0, r1: r1, cliffBase: cliffBase, caves: caves, holes: holes, seed: (c0 * 7 + r0 * 13 + (c1 - c0) * 5 + (r1 - r0) * 3) | 0 };
          world.peaks.push({
            x: ((c0 + c1 + 1) / 2) * T, y: (r1 + 1) * T - 3,
            shadow() {},
            draw(cam) { world.drawPeakCluster(G.ctx, Math.round(c0 * T - cam.x), Math.round(r0 * T - cam.y), comp); }
          });
        }
      }
    }
    // 路口分组：上下左右连成一片的同种标记（E 路口 / G 山洞）算同一个路口，整体作为一个连接单位。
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
        const rawCells = [];
        while (q.length) {
          const k = q.shift();
          const cc = cellMap.get(k);
          rawCells.push(cc);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cc.tx + dx, ny = cc.ty + dy;
            if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
            const nk = ny * MW + nx;
            const nc = cellMap.get(nk);
            if (nc && nc.kind === cc.kind && !seen.has(nk)) { seen.add(nk); q.push(nk); }
          }
        }
        // 嵌在山体里的山洞（G 画在山峰格上）：触发/落脚点在洞口脚下的崖壁格底边（山地南侧那格崖壁前），整格仍算山体；
        // 一组里竖直叠放多行时按整组最下面一行算落脚点（否则踩到上排格子会落在山体里 → 看不见也走不动）
        let maxTy = 0, minTy = MH;
        for (const cc of rawCells) { if (cc.ty > maxTy) maxTy = cc.ty; if (cc.ty < minTy) minTy = cc.ty; }
        // 在可走地面南侧、嵌在岩壁/洞顶里的山洞：这些格本身算洞穴顶部（阻挡，角色走不进去、不会穿进黑色洞顶里），
        // 触发/落脚点在洞口北侧（最小行那一行的上沿往上一格底边，即门前的地面上）
        const kind = rawCells[0].kind;
        const openRuns = kind === 'G' ? caveOpeningRuns(rawCells) : null;
        // 上锁的山洞（L）：所在格已是洞穴岩壁（阻挡）；触发/落脚点在木门南侧门前的地面上（最下面一行往下一格顶边 +3）
        const isLock = kind === 'L';
        let lc0 = MW, lc1 = 0, lr0 = MH, lr1 = 0;
        if (isLock) {
          for (const cc of rawCells) {
            if (cc.tx < lc0) lc0 = cc.tx; if (cc.tx > lc1) lc1 = cc.tx;
            if (cc.ty < lr0) lr0 = cc.ty; if (cc.ty > lr1) lr1 = cc.ty;
            world.caveOpenCells.add(cc.ty * MW + cc.tx);   // 旁边的 d 洞顶不朝它描边
          }
        }
        const cells = rawCells.map((cc) => {
          const emb = !!cc.embed;
          const cellX = (cc.tx + 0.5) * T;
          const cellY = emb ? (maxTy + 2) * T - 3 : isLock ? (lr1 + 1) * T + 3 : (openRuns ? minTy * T - 3 : (cc.ty + 0.5) * T);
          return { tx: cc.tx, ty: cc.ty, x: cellX, y: cellY, ly: cellY, kind: cc.kind, embed: emb, cool: false };
        });
        if (openRuns) for (const cc of rawCells) world.tiles[cc.ty * MW + cc.tx] = T_CAVE_CEIL;
        cells.sort((a, b) => a.tx - b.tx || a.ty - b.ty);
        const pt = { cells: cells, len: cells.length, tx: cells[0].tx, ty: cells[0].ty, x: cells[0].x, y: cells[0].y, cave: kind === 'G' || isLock, lock: isLock, unlocked: false, lcIdx: -1, cool: false };
        if (isLock) {
          pt.lcIdx = world.lockedCaves.length;
          world.lockedCaves.push({ c0: lc0, c1: lc1, r0: lr0, r1: lr1, horn: (lc1 - lc0 + 1) >= 2 && (lr1 - lr0 + 1) >= 2, portal: pt });
        }
        world.portals.push(pt);
      }
    }
    // 洞穴顶部（d）连通块（在路口分组之后收集：嵌在洞顶里、带北侧光的山洞 G 格此时也已被改成 T_CAVE_CEIL，一起并进洞顶前景层，
    // 这样 Boss 等画在实体层的特效不会从洞口格/边界条里漏出来）：整块按 y 排序动态绘制（前景层，和树一样）——不可通过；角色站在洞顶北侧（紧贴其上沿）时，北侧屋檐会遮住角色下半身
    {
      const seen = new Set();
      for (let ty = 1; ty < MH - 1; ty++) {
        for (let tx = 1; tx < MW - 1; tx++) {
          const k0 = ty * MW + tx;
          if (seen.has(k0) || world.tiles[k0] !== T_CAVE_CEIL) continue;
          const q = [k0];
          seen.add(k0);
          const cells = [];
          let c0 = tx, c1 = tx, r0 = ty, r1 = ty;
          while (q.length) {
            const k = q.shift();
            const cx = k % MW, cy = (k / MW) | 0;
            cells.push({ tx: cx, ty: cy });
            if (cx < c0) c0 = cx;
            if (cx > c1) c1 = cx;
            if (cy < r0) r0 = cy;
            if (cy > r1) r1 = cy;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = cx + dx, ny = cy + dy;
              if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
              const nk = ny * MW + nx;
              if (!seen.has(nk) && world.tiles[nk] === T_CAVE_CEIL) { seen.add(nk); q.push(nk); }
            }
          }
          const comp = { c0: c0, c1: c1, r0: r0, r1: r1, cells: cells };
          world.ceilings.push({
            x: ((c0 + c1 + 1) / 2) * T, y: (r1 + 1) * T - 3,
            shadow() {},
            draw(cam) { world.drawCaveCeiling(G.ctx, Math.round(c0 * T - cam.x), Math.round(r0 * T - cam.y), comp); }
          });
        }
      }
    }
    // 站在沙滩上的地标（出生点 / 石碑 / 篝火 / 路口 / NPC / 任务道具）脚下也铺成沙滩，避免沙滩中间出现一块草地
    const sandPts = [world.start, world.spear].concat(world.trials, world.saves, world.npcs, world.pickups, world.necklaces);
    if (world.bossSpawn) sandPts.push(world.bossSpawn);
    for (const pt of world.portals) for (const c of pt.cells) sandPts.push(c);
    for (const pt of sandPts) {
      if (!pt) continue;
      const wide = pt.wide === 2;   // 2×1 宽的石碑：两格都铺
      const ty = wide ? pt.ty : Math.floor(pt.y / T);
      const txs = wide ? [pt.tx, pt.tx + 1] : [Math.floor(pt.x / T)];
      for (const tx of txs) {
        if (tx < 1 || tx >= MW - 1 || ty < 0 || ty >= MH) continue;
        if (world.tiles[ty * MW + tx] !== T_GRASS) continue;
        let sand = false;
        for (let dy = -1; dy <= 1 && !sand; dy++) {
          for (let dx = -1; dx <= 1; dx++) if (tileAt(tx + dx, ty + dy) === T_SAND) { sand = true; break; }
        }
        if (sand) world.tiles[ty * MW + tx] = T_SAND;
      }
    }
    // 路口连接：links[i] = { map: 目标地图下标, portal: 目标地图上的第几个路口(从 0 起) }；缺省为 null（旧规则：下一张地图的同序号路口）
    // 一个路口 = 一组相连的 E 格。也兼容旧地图「每个 E 格一条 link」的写法：取每组第一格的 link，并把目标的「第几个 E 格」换算成「第几个路口」。
    const linkDefs = Array.isArray(M.links) ? M.links : [];
    const rawPortalGroups = (MM) => {
      const w = MM.width || 68, h = MM.height || 40, grid2 = MM.grid || [];
      const order = [], set = new Set();
      for (let y = 0; y < h; y++) { const row = grid2[y] || ''; for (let x = 0; x < w; x++) if (row[x] === 'E' || row[x] === 'G') { set.add(y * w + x); order.push(y * w + x); } }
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
    // 底土地形 world.ground：岩石 / 巨岩 / 树 / 古树 / 洞穴岩壁 / 地牢石墙 / 雪峰 不显示自己的地面，按周围 8 格传递推断它们踩在哪种地形上
    // （草地 / 沙滩 / 水 / 高台 / 苔藓地 / 洞穴地面 / 地牢石砖 / 雪地），这样放在沙滩上的岩石底下露出来的就是沙子颜色
    // 洞穴顶部 d / 洞穴深坑 p 也不贡献底土：按周围地面推断（坑底下 / 洞顶下的底土和周围一致，再由它们自己盖在上面）
    const isBlocker = (t) => t === T_ROCK || t === T_BOULDER || t === T_TREE || t === T_ANCIENT_TREE || t === T_DEAD_TREE ||
      t === T_CAVE_WALL || t === T_DUNGEON_WALL || t === T_SNOW_PEAK || t === T_CAVE_CEIL || t === T_CAVE_PIT ||
      t === T_STATUE || t === T_STATUE_BROKEN || t === T_PUSHROCK || t === T_STAIRS || t === T_SUMMIT_SKY;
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
    // 平票时的优先级：沙滩 > 雪地 / 苔藓地 / 洞穴地面 / 地牢石砖 > 高台 = 码头 > 草地 > 水（旧有地形的相对次序保持不变）
    const PRIO = {
      [T_SAND]: 7, [T_SNOW]: 6, [T_MOSS]: 6, [T_CAVE_FLOOR]: 6, [T_DUNGEON_FLOOR]: 6,
      [T_HIGH]: 4, [T_MOUNTAIN]: 4, [T_DOCK]: 4, [T_GRASS]: 2, [T_WATER]: 1
    };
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
    // 篝火 / 存档点只来自地图上的 B 标记；没有 B 的地图就没有篝火，不再把出生点（S）当成默认篝火
    world.camps.sort((a, b) => a.digit - b.digit);
    world.cam.x = 0;
    world.cam.y = 0;
    // 柱子（地图里独立的阻挡小块）：洞穴岩壁 k / 洞穴顶部 d / 地牢墙 U 连成的连通块里，面积 ≤ 16 格且不和外围大墙连在一起的就是柱子。
    // Boss 冲刺只有撞到柱子（world.pillars 里的格子）才会晕；撞到普通墙壁 / 其他阻挡地形只是停下硬直
    world.pillars = new Set();
    {
      const PB = (t) => t === T_CAVE_WALL || t === T_CAVE_CEIL || t === T_DUNGEON_WALL;
      const seen = new Set();
      for (let ty = 1; ty < MH - 1; ty++) {
        for (let tx = 1; tx < MW - 1; tx++) {
          const k0 = ty * MW + tx;
          if (seen.has(k0) || !PB(world.tiles[k0])) continue;
          const q = [k0];
          seen.add(k0);
          const comp = [];
          while (q.length) {
            const k = q.shift();
            comp.push(k);
            const cx = k % MW, cy = (k / MW) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = cx + dx, ny = cy + dy;
              if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
              const nk = ny * MW + nx;
              if (!seen.has(nk) && PB(world.tiles[nk])) { seen.add(nk); q.push(nk); }
            }
          }
          if (comp.length <= 16) for (const k of comp) world.pillars.add(k);
        }
      }
    }
    // Boss 朝 (cdx,cdy) 冲刺撞墙时：把 Boss 的碰撞框往冲刺方向前探 5px，看是否碰到了柱子格
    world.bossHitsPillar = function (e, cdx, cdy) {
      if (!world.pillars || !world.pillars.size) return false;
      const bx = e.x + cdx * 5, by = e.y + cdy * 5;
      const x0 = Math.floor((bx - e.w / 2) / T), x1 = Math.floor((bx + e.w / 2 - 0.01) / T);
      const y0 = Math.floor((by - e.h / 2) / T), y1 = Math.floor((by + e.h / 2 - 0.01) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (world.pillars.has(ty * MW + tx)) return true;
      return false;
    };
    // Boss 战地图：进图时先隐藏梯子（烘焙成洞穴岩壁，逻辑上仍是 T_STAIRS 但 hiddenStairs 里的一律当墙、不能爬），
    // 击败 Boss 后由 game 调 revealStair 一格一格把梯子画出来并恢复可爬
    world.hiddenStairs = new Set();
    world.stairCells = stairCells.map((c) => ({ tx: c.tx, ty: c.ty }));
    const hideKeys = [];
    if (opts && opts.hideStairs) {
      // 只隐藏离 Boss 出生点（Z）最近的那一组楼梯（Boss 背后藏起来、击败后才出现的梯子）；地图里其它楼梯一直可见、不播出现动画。没有 Z 的老地图退回隐藏全部楼梯
      const groups = [];
      const seenS = new Set();
      for (const c of stairCells) {
        const k0 = c.ty * MW + c.tx;
        if (seenS.has(k0)) continue;
        const q = [k0];
        seenS.add(k0);
        const g = [];
        while (q.length) {
          const k = q.shift();
          const cx = k % MW, cy = (k / MW) | 0;
          g.push({ tx: cx, ty: cy });
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
            const nk = ny * MW + nx;
            if (!seenS.has(nk) && tileAt(nx, ny) === T_STAIRS) { seenS.add(nk); q.push(nk); }
          }
        }
        groups.push(g);
      }
      let pick = stairCells;
      if (world.bossSpawn && groups.length) {
        let best = 0, bd = Infinity;
        for (let gi = 0; gi < groups.length; gi++) {
          for (const c of groups[gi]) {
            const dx = (c.tx + 0.5) * T - world.bossSpawn.x, dy = (c.ty + 0.5) * T - world.bossSpawn.y;
            const d = dx * dx + dy * dy;
            if (d < bd) { bd = d; best = gi; }
          }
        }
        pick = groups[best];
      }
      for (const c of pick) hideKeys.push(c.ty * MW + c.tx);
    }
    if (hideKeys.length) {
      for (const kk of hideKeys) { world.tiles[kk] = T_CAVE_WALL; world.hiddenStairs.add(kk); }
      bake();
      for (const kk of hideKeys) world.tiles[kk] = T_STAIRS;
    } else {
      bake();
    }
    initWorldDynamics(M);   // 圆石脚下地形 + 浮动平台分组 / 路线 / 初始占格（在烘焙之后：烘焙时 u 格先按洞穴深坑画）
    world.prewarmTreeSprites();   // 提前烘焙本图树木的 sprite，避免探索时新树进入镜头才临时烘焙造成卡顿
  }
  world.load = load;

  // 山洞拱门（连续的多个洞口格合并画成一个大洞口：横向连成更宽，竖向叠放变高）：x0, y0 为洞口左上角像素，width / height 为合并后的总宽高
  // 拱顶是圆弧（越宽拱越高），岩石外框 + 深色洞内 + 两侧门槛碎石；烘焙（普通洞口）和山体 sprite（山地崖壁嵌洞）共用
  function paintCaveMouth(c, x0, y0, width, height) {
    const PH = height || T;
    const rows = Math.max(1, Math.round(PH / T));
    const halfW = Math.round(width / 2);
    const halfIn = Math.max(4, halfW - 2);
    const rise = 5 + Math.round(width / 16) + (rows - 1) * 4;
    for (let y = 1; y < PH - 2; y++) {
      const tt = Math.min(1, (y - 1) / rise);
      const hwIn = Math.round(halfIn * Math.sqrt(Math.max(0, 1 - (1 - tt) * (1 - tt))));
      const hwOut = Math.min(halfW, hwIn + 2);
      c.fillStyle = '#4b556c'; c.fillRect(x0 + halfW - hwOut, y0 + y, hwOut * 2, 1);
      c.fillStyle = '#394154'; c.fillRect(x0 + halfW + hwOut - 2, y0 + y, 2, 1);
      if (y <= 1 + Math.round(rise * 0.5)) { c.fillStyle = '#6a7690'; c.fillRect(x0 + halfW - hwOut + 1, y0 + y, Math.max(1, hwOut * 2 - 3), 1); }
      if (hwIn > 0) {
        c.fillStyle = '#0b0d16'; c.fillRect(x0 + halfW - hwIn, y0 + y, hwIn * 2, 1);
        c.fillStyle = '#161b2c'; c.fillRect(x0 + halfW - hwIn, y0 + y, 2, 1);
        c.fillStyle = '#0f1320'; c.fillRect(x0 + halfW + hwIn - 2, y0 + y, 2, 1);
      }
    }
    c.fillStyle = '#5a6580'; c.fillRect(x0 + 1, y0 + PH - 5, 2, 4); c.fillRect(x0 + width - 3, y0 + PH - 5, 2, 4);
    c.fillStyle = '#2a3040'; c.fillRect(x0 + halfW - halfIn, y0 + PH - 4, halfIn * 2, 1);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(x0 + halfW - halfIn + 1, y0 + PH - 1, Math.max(1, halfIn * 2 - 2), 1);
  }

  // 山顶俯瞰海岛远景（map1.11 的留空格 T_SUMMIT_SKY）：晴朗天空 + 太阳 / 云 / 飞鸟 + 海平线与波光 + 海面上的海岛与沙滩（按整张地图尺寸画一次，烘焙时按格贴到留空格上，跨格无缝）
  function summitVista() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const v = c.getContext('2d');
    const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    const HZ = 10 * T;   // 海平线（第 10 行顶）
    // 1) 天空 / 海面底色（逐行渐变：顶部深蓝 → 海平线浅蓝；海面靠近海平线亮、越往下越深）
    for (let y = 0; y < H; y++) {
      let r, g, b;
      if (y < HZ) {
        const k = Math.pow(y / HZ, 1.45);
        r = Math.round(56 + (170 - 56) * k); g = Math.round(136 + (221 - 136) * k); b = Math.round(220 + (247 - 220) * k);
      } else {
        const k = Math.min(1, (y - HZ) / 170);
        r = Math.round(118 + (24 - 118) * k); g = Math.round(202 + (84 - 202) * k); b = Math.round(236 + (152 - 236) * k);
      }
      v.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      v.fillRect(0, y, W, 1);
    }
    // 2) 太阳 + 光晕（右上，落在山顶北侧看出去的天空带里）与海面上的日光倒影
    const sunX = 344, sunY = 112;
    const halo = v.createRadialGradient(sunX, sunY, 8, sunX, sunY, 52);
    halo.addColorStop(0, 'rgba(255,246,200,0.9)');
    halo.addColorStop(0.4, 'rgba(255,232,150,0.32)');
    halo.addColorStop(1, 'rgba(255,232,150,0)');
    v.fillStyle = halo; v.fillRect(sunX - 54, sunY - 54, 108, 108);
    const disc = (cx, cy, rad, col) => {
      v.fillStyle = col;
      for (let dy = -rad; dy <= rad; dy++) {
        const w = Math.floor(Math.sqrt(rad * rad - dy * dy));
        v.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
      }
    };
    disc(sunX, sunY, 15, '#ffe7a0');
    disc(sunX, sunY, 11, '#fff3c4');
    disc(sunX, sunY, 7, '#fffdf0');
    for (let i = 0; i < 16; i++) {
      const yy = HZ + 2 + i * 4;
      const w = Math.max(2, 10 - Math.floor(i * 0.6));
      const ox = Math.round((rnd(i * 5 + 1) - 0.5) * 8);
      v.fillStyle = 'rgba(255,248,214,' + Math.max(0.12, 0.62 - i * 0.035).toFixed(3) + ')';
      v.fillRect(sunX - w + ox, yy, w * 2, 1);
    }
    // 3) 云朵（白色积云 + 底部淡蓝阴影）与飞鸟
    const cloud = (cx, cy, sc, al) => {
      const blobs = [[-16, 1, 10, 4], [-5, -3, 12, 6], [8, 0, 11, 5], [19, 2, 7, 3], [1, 4, 24, 4]];
      v.fillStyle = 'rgba(255,255,255,' + (0.95 * al).toFixed(3) + ')';
      for (const bl of blobs) v.fillRect(Math.round(cx + (bl[0] - bl[2]) * sc), Math.round(cy + (bl[1] - bl[3]) * sc), Math.round(bl[2] * 2 * sc), Math.round(bl[3] * 2 * sc));
      v.fillStyle = 'rgba(176,214,240,' + (0.85 * al).toFixed(3) + ')';
      v.fillRect(Math.round(cx - 26 * sc), Math.round(cy + 7 * sc), Math.round(52 * sc), Math.max(1, Math.round(2 * sc)));
    };
    cloud(64, 104, 1.15, 1); cloud(190, 114, 0.85, 0.92); cloud(296, 132, 1.0, 0.95); cloud(448, 136, 0.8, 0.9); cloud(22, 140, 0.7, 0.85);
    v.fillStyle = '#35597a';
    for (const b of [[148, 126], [160, 118], [238, 100], [330, 106], [342, 100]]) { v.fillRect(b[0], b[1], 1, 1); v.fillRect(b[0] - 1, b[1] - 1, 1, 1); v.fillRect(b[0] + 1, b[1] - 1, 1, 1); }
    // 4) 海平线亮边 + 海面波纹
    v.fillStyle = 'rgba(240,253,255,0.85)'; v.fillRect(0, HZ, W, 1);
    v.fillStyle = 'rgba(214,245,255,0.5)'; v.fillRect(0, HZ + 1, W, 1);
    for (let i = 0; i < 300; i++) {
      const yy = HZ + 4 + Math.floor(rnd(i * 3 + 1) * (H - HZ - 6));
      const xx = Math.floor(rnd(i * 3 + 2) * W);
      const len = 3 + Math.floor(rnd(i * 3 + 3) * 9);
      const dk = (yy - HZ) / (H - HZ);
      v.fillStyle = dk < 0.22 ? 'rgba(232,251,255,0.7)' : (dk < 0.55 ? 'rgba(170,228,248,0.5)' : 'rgba(128,204,240,0.38)');
      v.fillRect(xx, yy, len, 1);
      if (rnd(i * 7 + 5) < 0.3) v.fillRect(xx + 1, yy + 1, Math.max(1, len - 2), 1);
    }
    // 5) 海岛 + 沙滩 + 椰子树
    const ell = (ex, ey, erx, ery, col) => {
      v.fillStyle = col;
      for (let dy = -ery; dy <= ery; dy++) {
        const w = Math.floor(erx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ery * ery))));
        v.fillRect(ex - w, ey + dy, w * 2 + 1, 1);
      }
    };
    const palm = (px, py, ph, lean) => {
      for (let i = 0; i < ph; i++) {
        v.fillStyle = i % 3 === 2 ? '#5c3c28' : '#7a4e33';
        v.fillRect(px + Math.round((lean * i) / ph), py - i, 2, 1);
      }
      const tx = px + lean, ty = py - ph;
      v.fillStyle = '#2f9e57';
      for (const [dx, dy, w] of [[-7, 0, 7], [2, 0, 6], [-5, 2, 4], [3, 2, 4], [-4, -2, 4], [1, -2, 4]]) v.fillRect(tx + dx, ty + dy, w, 1);
      v.fillStyle = '#1e6e3e';
      for (const [dx, dy, w] of [[-8, 1, 3], [6, 1, 3], [-3, -3, 3], [2, -3, 3]]) v.fillRect(tx + dx, ty + dy, w, 1);
      v.fillStyle = '#6fd46f'; v.fillRect(tx - 1, ty - 1, 2, 1);
    };
    const island = (cx, cy, rx, ry, palms, seed) => {
      ell(cx, cy + 2, rx + 4, Math.max(2, ry + 2), 'rgba(232,251,255,0.62)');   // 浪花圈
      ell(cx, cy + 1, rx, ry, '#c9a869');                                        // 湿沙
      ell(cx, cy - 1, rx, ry, '#efd9a2');                                        // 沙滩
      ell(cx - Math.round(rx * 0.22), cy - Math.max(1, Math.round(ry * 0.35)), Math.max(2, Math.round(rx * 0.5)), Math.max(1, Math.round(ry * 0.4)), '#f8e8bc');
      ell(cx + Math.round(rx * 0.06), cy - Math.max(2, Math.round(ry * 0.62)), Math.max(2, Math.round(rx * 0.6)), Math.max(2, Math.round(ry * 0.72)), '#3f9b52');
      ell(cx - Math.round(rx * 0.08), cy - Math.max(3, Math.round(ry * 0.85)), Math.max(1, Math.round(rx * 0.38)), Math.max(1, Math.round(ry * 0.42)), '#67c46a');
      for (let j = 0; j < palms; j++) {
        const ox = Math.round((rnd(seed + j * 3 + 1) - 0.5) * rx * 0.9);
        const oy = Math.round(cy - ry * 0.55 + (rnd(seed + j * 3 + 2) - 0.5) * ry * 0.4);
        palm(Math.round(cx + ox), oy, 6 + Math.round(rnd(seed + j * 3 + 3) * 4), Math.round((rnd(seed + j * 7 + 4) - 0.5) * 4));
      }
    };
    // 小岛只在最北侧（海平线附近、山顶北侧缺口正对着的地方）放一个；其它地方不再画岛
    island(150, HZ + 4, 34, 9, 2, 11);
    // 南侧：海岸线收成浅滩 + 浪花线 + 沙滩 + 沙滩上的树（中间被山体挡住，主要露在西侧、东侧山崖下；放在山顶南缘能看到的范围内）
    const shoreY = (px) => 356 + Math.round(Math.sin(px * 0.045) * 6 + Math.sin(px * 0.11 + 1.3) * 3);
    for (let px = 0; px < W; px++) {
      const sy0 = shoreY(px);
      for (let i = 0; i < 9; i++) {
        const k = i / 9;
        v.fillStyle = 'rgba(' + Math.round(150 + 90 * k) + ',' + Math.round(226 + 20 * k) + ',' + Math.round(246 + 6 * k) + ',' + (0.25 + 0.55 * k).toFixed(3) + ')';
        v.fillRect(px, sy0 - 9 + i, 1, 1);
      }
      v.fillStyle = '#f2fbff'; v.fillRect(px, sy0 - 1, 1, 2);       // 浪花线
      v.fillStyle = '#c9a869'; v.fillRect(px, sy0 + 1, 1, 3);       // 湿沙
      v.fillStyle = '#efd9a2'; v.fillRect(px, sy0 + 4, 1, H - sy0 - 4);   // 干沙
    }
    for (let i = 0; i < 260; i++) {   // 沙滩颗粒 / 高光
      const px = Math.floor(rnd(i * 3 + 501) * W);
      const py = shoreY(px) + 6 + Math.floor(rnd(i * 3 + 502) * Math.max(1, H - shoreY(px) - 8));
      if (py >= H) continue;
      v.fillStyle = rnd(i * 7 + 503) < 0.5 ? '#e3c88c' : '#f8e8bc';
      v.fillRect(px, py, 1 + Math.floor(rnd(i * 5 + 504) * 2), 1);
    }
    const leafTree = (px, py) => {   // 圆冠小树
      v.fillStyle = '#5c3c28'; v.fillRect(px, py - 4, 2, 5);
      ell(px + 1, py - 9, 7, 6, '#2f7f45');
      ell(px, py - 10, 5, 4, '#3f9b52');
      ell(px - 1, py - 11, 3, 2, '#67c46a');
    };
    // 沙滩上的椰子树 + 圆冠树 + 灌木 / 草丛
    palm(30, 398, 14, 2); palm(48, 410, 12, -2); palm(22, 414, 10, 1);
    palm(436, 404, 15, -3); palm(456, 392, 12, 2); palm(444, 418, 11, 1);
    leafTree(38, 400); leafTree(450, 408);
    for (const [bx, by, br] of [[24, 376, 4], [54, 372, 3], [44, 386, 3], [430, 378, 4], [460, 384, 4], [446, 392, 3], [456, 416, 4], [34, 408, 4]]) {
      ell(bx, by, br, Math.max(2, br - 1), '#3f9b52');
      ell(bx - 1, by - 1, Math.max(1, br - 2), 1, '#67c46a');
    }
    return c;
  }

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

    // 2.65) 苔藓地（密林地面，可走）：深色林下苔藓 + 草叶 + 落叶 + 偶尔的发光小蘑菇
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_MOSS) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#22382b';
        x.fillRect(px, py, T, T);
        for (let i = 0; i < 7; i++) {
          x.fillStyle = Math.random() < 0.5 ? '#2b4a34' : '#1a2c22';
          x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 3) | 0), 1);
        }
        for (let i = 0; i < 3; i++) {
          x.fillStyle = Math.random() < 0.6 ? '#3a6238' : '#345a3e';
          const mx = px + 1 + ((Math.random() * 13) | 0), my = py + 1 + ((Math.random() * 13) | 0);
          x.fillRect(mx, my, 2, 1); x.fillRect(mx, my - 1, 1, 1);
        }
        if (Math.random() < 0.14) {
          x.fillStyle = '#4a3a22';
          x.fillRect(px + 4 + ((Math.random() * 8) | 0), py + 5 + ((Math.random() * 8) | 0), 2, 1);   // 落叶
        }
        if (Math.random() < 0.07) {
          const sx2 = px + 3 + ((Math.random() * 10) | 0), sy2 = py + 4 + ((Math.random() * 9) | 0);
          x.fillStyle = '#c0cbdc'; x.fillRect(sx2, sy2, 1, 2);   // 菌柄
          x.fillStyle = Math.random() < 0.5 ? '#8fd8ff' : '#d05df0'; x.fillRect(sx2 - 1, sy2 - 1, 3, 1);   // 发光菌帽
        }
      }
    }

    // 2.66) 洞穴地面（可走）：棕色石地 + 碎石 + 裂缝，靠洞壁的北/西/东侧压暗
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_CAVE_FLOOR) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#5e4331';
        x.fillRect(px, py, T, T);
        for (let i = 0; i < 7; i++) {
          x.fillStyle = Math.random() < 0.5 ? '#6d4f3a' : '#4c3627';
          x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 3) | 0), 1);
        }
        for (let i = 0; i < 3; i++) {
          const sx2 = px + 1 + ((Math.random() * 12) | 0), sy2 = py + 2 + ((Math.random() * 11) | 0);
          x.fillStyle = '#7d5c42'; x.fillRect(sx2, sy2, 2, 1);
          x.fillStyle = '#3a281d'; x.fillRect(sx2, sy2 + 1, 2, 1);
        }
        if (Math.random() < 0.35) {
          let cx2 = px + 2 + ((Math.random() * 12) | 0), cy2 = py + 1 + ((Math.random() * 3) | 0);
          x.fillStyle = '#3b2a1f';
          for (let k = 0; k < 4; k++) {
            x.fillRect(cx2, cy2, 1, 2);
            cy2 += 2 + ((Math.random() * 2) | 0);
            cx2 += Math.random() < 0.5 ? 1 : -1;
            if (cx2 < px + 1 || cx2 > px + T - 2) cx2 = px + 8;
          }
        }
        if (tileAt(tx, ty - 1) === T_CAVE_WALL) { x.fillStyle = 'rgba(0,0,0,0.30)'; x.fillRect(px, py, T, 3); }
        if (tileAt(tx - 1, ty) === T_CAVE_WALL) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px, py, 2, T); }
        if (tileAt(tx + 1, ty) === T_CAVE_WALL) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px + T - 2, py, 2, T); }
      }
    }

    // 2.66b) 洞穴深坑（可走上去但会掉下去）：坑体是深灰（比之前洞顶的深灰更暗，和纯黑的洞穴顶部区分开）；四周坑沿统一用同一种棕色（2px）；
    //        最北侧一排仍然算深坑（能踩、会掉下去），画面把这一格画成一面朝南的棕色山崖（和高台 / 山地的南侧崖壁同一套画法），
    //        山崖比这一排深坑的总宽度窄一些（整段最左 / 最右两端各缩进 6px，只有一格宽时居中留 8px），两侧露出深灰坑体和同款棕色坑沿
    const PIT_COL = '#1e2028', PIT_RIM = '#6b4d37';
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (tileAt(tx, ty) !== T_CAVE_PIT) continue;
        const px = tx * T, py = ty * T;
        const upN = tileAt(tx, ty - 1), dnN = tileAt(tx, ty + 1), lfN = tileAt(tx - 1, ty), rtN = tileAt(tx + 1, ty);
        x.fillStyle = PIT_COL;
        x.fillRect(px, py, T, T);
        // 四周坑沿：统一的棕色 2px（挨着非深坑的每一条边都画：南 / 北 / 西 / 东）
        x.fillStyle = PIT_RIM;
        if (upN !== T_CAVE_PIT) x.fillRect(px, py, T, CAVE_PIT_RIM);
        if (dnN !== T_CAVE_PIT) x.fillRect(px, py + T - CAVE_PIT_RIM, T, CAVE_PIT_RIM);
        if (lfN !== T_CAVE_PIT) x.fillRect(px, py, CAVE_PIT_RIM, T);
        if (rtN !== T_CAVE_PIT) x.fillRect(px + T - CAVE_PIT_RIM, py, CAVE_PIT_RIM, T);
        if (upN !== T_CAVE_PIT) {
          // 最北侧的深坑格：画一面朝南的棕色山崖（顶缘高光 → 崖沿暗线 → 岩体块面明暗 + 裂纹；高度为原来的 2/3 = 减少 1/3，崖底以下露出深灰坑体）；
          // 山崖紧挨两侧坑沿（缩进 2px，正好是坑沿的厚度），所以比整排深坑窄一点、和坑沿之间不留黑缝（不是把缝填成棕色，而是山崖本身加宽到坑沿内侧）
          const CH = CAVE_PIT_CLIFF;
          let x0 = px + (lfN !== T_CAVE_PIT ? CAVE_PIT_RIM : 0), x1 = px + T - (rtN !== T_CAVE_PIT ? CAVE_PIT_RIM : 0);
          if (x1 - x0 < 8) { x0 = px + CAVE_PIT_RIM; x1 = px + T - CAVE_PIT_RIM; }
          const cw = x1 - x0;
          x.fillStyle = '#9a6844'; x.fillRect(x0, py, cw, CH);
          x.fillStyle = '#e3b081'; x.fillRect(x0, py, cw, 1);
          x.fillStyle = '#6b4630'; x.fillRect(x0, py + 1, cw, 1);
          x.fillStyle = '#7a5033';
          for (let i = 0; i < 3; i++) {
            const bw2 = 3 + ((Math.random() * 4) | 0), bh2 = 2 + ((Math.random() * 2) | 0);
            if (cw > bw2 + 2) x.fillRect(x0 + ((Math.random() * (cw - bw2 + 1)) | 0), py + 3 + ((Math.random() * Math.max(1, CH - 4 - bh2)) | 0), bw2, bh2);
          }
          x.fillStyle = '#b5835a';
          const nHi = Math.max(1, Math.round(cw / 18));
          for (let i = 0; i < nHi; i++) x.fillRect(x0 + ((Math.random() * Math.max(1, cw - 2)) | 0), py + 2 + ((Math.random() * 3) | 0), 2, 1 + ((Math.random() * 1) | 0));
          x.fillStyle = '#553524';
          for (let i = 0; i < 2; i++) if (cw > 6) x.fillRect(x0 + 1 + ((Math.random() * Math.max(1, cw - 3)) | 0), py + 2 + ((Math.random() * 3) | 0), 1, 3 + ((Math.random() * 2) | 0));
        }
      }
    }

    // 2.67) 地牢石砖（可走）：错缝砌筑的石砖（每格 2 排，砖缝分明）+ 少量裂纹 / 青苔
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_DUNGEON_FLOOR) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#22263a';
        x.fillRect(px, py, T, T);
        for (let row = 0; row < 2; row++) {
          const ry = py + row * 8, off = row ? 4 : 0;
          for (let k = -1; k < 3; k++) {
            const bx = px + off + k * 8;
            const x0 = Math.max(px, bx), x1 = Math.min(px + T, bx + 8);
            if (x1 <= x0) continue;
            const shade = (tx * 7 + ty * 13 + row * 5 + k * 3) & 3;
            x.fillStyle = shade === 0 ? '#525874' : shade === 1 ? '#454a60' : shade === 2 ? '#4d5370' : '#484d68';
            x.fillRect(x0, ry + 1, x1 - x0, 7);
            x.fillStyle = '#646b8c'; x.fillRect(x0, ry + 1, x1 - x0, 1);   // 上沿高光
            x.fillStyle = '#33374a'; x.fillRect(x0, ry + 7, x1 - x0, 1);   // 下沿阴影
          }
        }
        if ((tx * 5 + ty * 11) % 7 === 0) {
          x.fillStyle = '#2a2e42';
          x.fillRect(px + 3, py + 3, 1, 2); x.fillRect(px + 4, py + 5, 1, 2); x.fillRect(px + 5, py + 7, 1, 2);
        }
        if ((tx * 3 + ty * 7) % 11 === 0) {
          x.fillStyle = '#3f6b4a';
          x.fillRect(px + 10, py + 11, 3, 1); x.fillRect(px + 11, py + 12, 2, 1);
        }
      }
    }

    // 2.68) 雪地（可走）：冷白积雪 + 淡蓝阴影 + 雪堆起伏 + 冰晶亮点；紧挨着非雪地的一侧压一道蓝灰阴影
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        if (gr(tx, ty) !== T_SNOW) continue;
        const px = tx * T, py = ty * T;
        x.fillStyle = '#e4ecf5';
        x.fillRect(px, py, T, T);
        for (let i = 0; i < 6; i++) {
          x.fillStyle = Math.random() < 0.5 ? '#d3deea' : '#f6faff';
          x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 2 + ((Math.random() * 3) | 0), 1);
        }
        if (Math.random() < 0.4) {
          const sx2 = px + 2 + ((Math.random() * 10) | 0), sy2 = py + 3 + ((Math.random() * 9) | 0);
          x.fillStyle = '#c3d2e2'; x.fillRect(sx2, sy2, 4, 1); x.fillRect(sx2 + 1, sy2 + 1, 2, 1);
        }
        if (Math.random() < 0.14) { x.fillStyle = '#8fd8ff'; x.fillRect(px + 3 + ((Math.random() * 10) | 0), py + 3 + ((Math.random() * 10) | 0), 1, 1); }
        if (isInner(tx, ty + 1) && gr(tx, ty + 1) !== T_SNOW && gr(tx, ty + 1) !== T_SNOW_PEAK) { x.fillStyle = 'rgba(90,120,160,0.28)'; x.fillRect(px, py + T - 3, T, 3); }
        if (isInner(tx - 1, ty) && gr(tx - 1, ty) !== T_SNOW && gr(tx - 1, ty) !== T_SNOW_PEAK) { x.fillStyle = 'rgba(90,120,160,0.2)'; x.fillRect(px, py, 2, T); }
        if (isInner(tx + 1, ty) && gr(tx + 1, ty) !== T_SNOW && gr(tx + 1, ty) !== T_SNOW_PEAK) { x.fillStyle = 'rgba(90,120,160,0.2)'; x.fillRect(px + T - 2, py, 2, T); }
      }
    }

    // 2.8) 岩石 / 巨岩 / 树 踩在高台或山地上时，脚下先铺台面（高台 / 山地本体在下一段绘制）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        const gTop = gr(tx, ty);
        if (gTop !== T_HIGH && gTop !== T_MOUNTAIN) continue;
        const tt = world.tiles[ty * MW + tx];
        if (tt === T_HIGH || tt === T_MOUNTAIN) continue;
        const px = tx * T, py = ty * T;
        if (gTop === T_HIGH) {
          x.fillStyle = '#446b3f'; x.fillRect(px, py, T, T);
          for (let i = 0; i < 6; i++) {
            x.fillStyle = Math.random() < 0.5 ? '#4c7a45' : '#3b5c37';
            x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 2) | 0), 1);
          }
        } else {
          x.fillStyle = '#4e5870'; x.fillRect(px, py, T, T);
          for (let i = 0; i < 6; i++) {
            x.fillStyle = Math.random() < 0.5 ? '#59647e' : '#434c61';
            x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 2) | 0), 1);
          }
        }
      }
    }

    // 3) 高台 / 山地顶面（画在自身格内，保证视觉与逻辑格子一致）：高台是草地顶面，山地是岩石顶面（上面再叠山峰）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        const mt = world.tiles[ty * MW + tx];
        if (mt !== T_HIGH && mt !== T_MOUNTAIN) continue;
        const px = tx * T, py = ty * T;
        if (mt === T_HIGH) {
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
        } else {
          x.fillStyle = '#4e5870';
          x.fillRect(px, py, T, T);
          for (let i = 0; i < 6; i++) {
            x.fillStyle = Math.random() < 0.5 ? '#59647e' : '#434c61';
            x.fillRect(px + ((Math.random() * T) | 0), py + ((Math.random() * T) | 0), 1 + ((Math.random() * 2) | 0), 1);
          }
        }
      }
    }
    // 高台 / 山地顶面边缘：北/西/东三侧的 3px 棕色侧壁 + 南侧台面下沿倒角（崖壁本体在下面 4) 里另画）
    // bevelOnly=true：只画南侧倒角（高台顶面上的路口格用：路口格不画北/西/东侧壁，土路一直铺到高台边缘）
    function paintHighEdges(tx, ty, myT, bevelOnly) {
      const px = tx * T, py = ty * T;
      // 北/西/东三侧：3px 棕色侧壁（像有厚度的立体块）
      if (!bevelOnly && tileAt(tx, ty - 1) !== myT) {
        x.fillStyle = '#b5835a'; x.fillRect(px, py, T, 1);
        x.fillStyle = '#8a5c3c'; x.fillRect(px, py + 1, T, 1);
        x.fillStyle = '#5c3c28'; x.fillRect(px, py + 2, T, 1);
        x.fillStyle = '#c99565';
        for (let i = 0; i < 3; i++) x.fillRect(px + ((Math.random() * (T - 2)) | 0), py + 1, 2, 1);
      }
      if (!bevelOnly && tileAt(tx - 1, ty) !== myT) {
        x.fillStyle = '#5c3c28'; x.fillRect(px, py, 1, T);
        x.fillStyle = '#8a5c3c'; x.fillRect(px + 1, py, 1, T);
        x.fillStyle = '#b5835a'; x.fillRect(px + 2, py, 1, T);
        x.fillStyle = '#c99565';
        for (let i = 0; i < 3; i++) x.fillRect(px + 1, py + ((Math.random() * T) | 0), 1, 2);
      }
      if (!bevelOnly && tileAt(tx + 1, ty) !== myT) {
        x.fillStyle = '#b5835a'; x.fillRect(px + T - 3, py, 1, T);
        x.fillStyle = '#8a5c3c'; x.fillRect(px + T - 2, py, 1, T);
        x.fillStyle = '#5c3c28'; x.fillRect(px + T - 1, py, 1, T);
        x.fillStyle = '#c99565';
        for (let i = 0; i < 3; i++) x.fillRect(px + T - 2, py + ((Math.random() * T) | 0), 1, 2);
      }
      // 台面下沿倒角
      if (tileAt(tx, ty + 1) !== myT) {
        x.fillStyle = myT === T_MOUNTAIN ? '#3f475b' : '#3b5c37'; x.fillRect(px, py + T - 2, T, 2);
      }
    }
    // 4) 高台 / 山地边缘：北/西/东描边，南侧画崖壁（山地与高台用同一套棕色崖壁）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        const myT = world.tiles[ty * MW + tx];
        if (myT !== T_HIGH && myT !== T_MOUNTAIN) continue;
        const px = tx * T;
        paintHighEdges(tx, ty, myT);
        if (tileAt(tx, ty + 1) !== myT) {
          const fy = ty * T + T;   // 崖壁向下伸进南侧相邻格，营造落差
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
          if (tileAt(tx, ty + 2) !== T_WATER && tileAt(tx, ty + 2) !== T_HIGH && tileAt(tx, ty + 2) !== T_MOUNTAIN) {
            x.fillStyle = 'rgba(0,0,0,0.30)'; x.fillRect(px, fy + CLIFF_H, T, 3);
            x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(px, fy + CLIFF_H + 3, T, 3);
          }
        }
      }
    }

    // 4.5) 洞穴岩壁（k）/ 地牢石墙（U）：烘焙进底图（整块阻挡，不参与 y 排序）
    for (let ty = 0; ty < MH; ty++) {
      for (let tx = 0; tx < MW; tx++) {
        const t = tileAt(tx, ty);
        if (t === T_CAVE_WALL) {
          const px = tx * T, py = ty * T;
          const upW = tileAt(tx, ty - 1) === T_CAVE_WALL;
          // 岩体底色 + 不规则块面明暗（棕色岩壁，和高台 / 山地的棕色岩体同一色系）
          x.fillStyle = '#4a3324'; x.fillRect(px, py, T, T);
          x.fillStyle = '#573e2c';
          for (let i = 0; i < 4; i++) x.fillRect(px + ((Math.random() * 11) | 0), py + 3 + ((Math.random() * 12) | 0), 3 + ((Math.random() * 4) | 0), 2 + ((Math.random() * 3) | 0));
          x.fillStyle = '#3a291c';
          for (let i = 0; i < 3; i++) x.fillRect(px + ((Math.random() * 11) | 0), py + 4 + ((Math.random() * 11) | 0), 3 + ((Math.random() * 3) | 0), 2);
          // 顶面：北侧不是岩壁时画一条受光的岩顶（纯棕色线，不加浅色高光虚线）
          if (!upW) {
            x.fillStyle = '#573e2c'; x.fillRect(px, py, T, 2);
            x.fillStyle = '#2c1f16'; x.fillRect(px, py + 2, T, 1);
          }
          // 裂缝
          let cx2 = px + 2 + ((Math.random() * 11) | 0), cy2 = py + 2 + ((Math.random() * 4) | 0);
          x.fillStyle = '#22170f';
          for (let k = 0; k < 4; k++) {
            x.fillRect(cx2, cy2, 1, 2);
            cy2 += 2 + ((Math.random() * 2) | 0);
            cx2 += Math.random() < 0.5 ? 1 : -1;
            if (cx2 < px + 1 || cx2 > px + T - 2) cx2 = px + 8;
          }
          // 苔藓
          if (Math.random() < 0.35) {
            x.fillStyle = Math.random() < 0.5 ? '#5c6b38' : '#4a5730';
            x.fillRect(px + ((Math.random() * 12) | 0), py + ((Math.random() * 13) | 0), 2 + ((Math.random() * 2) | 0), 1);
          }
          // 侧面 / 底部暗线，南侧非岩壁时往下投一点阴影
          if (tileAt(tx - 1, ty) !== T_CAVE_WALL) { x.fillStyle = '#2a1c13'; x.fillRect(px, py, 1, T); }
          if (tileAt(tx + 1, ty) !== T_CAVE_WALL) { x.fillStyle = '#2a1c13'; x.fillRect(px + T - 1, py, 1, T); }
          if (tileAt(tx, ty + 1) !== T_CAVE_WALL) {
            x.fillStyle = '#1e140d'; x.fillRect(px, py + T - 2, T, 2);
            if (isInner(tx, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px, py + T, T, 2); }
          }
        } else if (t === T_DUNGEON_WALL) {
          const px = tx * T, py = ty * T;
          const upW = tileAt(tx, ty - 1) === T_DUNGEON_WALL;
          // 石砖墙：每格 4 排 4px 高的小砖，错缝砌筑
          x.fillStyle = '#343950'; x.fillRect(px, py, T, T);
          for (let r = 0; r < 4; r++) {
            const ry = py + r * 4, off = r % 2 ? 4 : 0;
            x.fillStyle = r === 0 && !upW ? '#4d5573' : (r % 2 ? '#3c4259' : '#373c53');
            x.fillRect(px, ry + 1, T, 3);
            x.fillStyle = '#232739'; x.fillRect(px, ry, T, 1);
            x.fillStyle = '#2a2f42'; x.fillRect(px + off, ry, 1, 4); x.fillRect(px + ((off + 8) % T), ry, 1, 4);
            x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(px, ry + 1, T, 1);
          }
          // 顶沿压顶石
          if (!upW) {
            x.fillStyle = '#59618a'; x.fillRect(px, py, T, 2);
            x.fillStyle = '#7b86b0';
            for (let i = 0; i < 4; i++) x.fillRect(px + i * 4 + (Math.random() < 0.5 ? 1 : 0), py, 2, 1);
            x.fillStyle = '#1d2131'; x.fillRect(px, py + 2, T, 1);
          }
          // 侧面 / 底部暗线
          if (tileAt(tx - 1, ty) !== T_DUNGEON_WALL) { x.fillStyle = '#1a1d2b'; x.fillRect(px, py, 1, T); }
          if (tileAt(tx + 1, ty) !== T_DUNGEON_WALL) { x.fillStyle = '#1a1d2b'; x.fillRect(px + T - 1, py, 1, T); }
          if (tileAt(tx, ty + 1) !== T_DUNGEON_WALL) { x.fillStyle = '#151824'; x.fillRect(px, py + T - 2, T, 2); }
        }
      }
    }

    // （洞穴顶部 d 不烘焙：整块作为前景层按 y 排序动态绘制，见 world.drawCaveCeiling —— 角色走到它下面时会被遮住）
    // 山洞在可走地面南侧（嵌在岩壁里、只朝北开口）：山洞格本身渲染成洞穴顶部（黑色主体 + 洞壁色边缘，北侧只一道棕色线），不画拱门，只在北侧画亮光
    function paintCaveOpening(pt, runs, afterBody) {
      const set = new Set();
      for (const cc of pt.cells) set.add(cc.ty * MW + cc.tx);
      const ceilLike = (tx, ty) => (tx <= 0 || ty <= 0 || tx >= MW - 1 || ty >= MH - 1) || tileAt(tx, ty) === T_CAVE_CEIL || set.has(ty * MW + tx);
      // 1) 山洞格画成洞穴顶部（纯黑主体；北侧朝可走地面时：主体向北伸出 5px + 最外面一道 2px 棕色线，左右各多描 3px 盖住旁边洞顶边线的尾巴）
      for (const cc of pt.cells) {
        const px = cc.tx * T, py = cc.ty * T;
        x.fillStyle = '#07070b'; x.fillRect(px, py, T, T);
        if (!ceilLike(cc.tx, cc.ty - 1)) {
          const exL = ceilLike(cc.tx - 1, cc.ty) ? 3 : 0, exR = ceilLike(cc.tx + 1, cc.ty) ? 3 : 0;
          x.fillStyle = '#07070b'; x.fillRect(px - exL, py - 5, T + exL + exR, 5);
          x.fillStyle = '#573e2c'; x.fillRect(px - exL, py - 7, T + exL + exR, 2);
        }
      }
      if (afterBody) afterBody();   // 拍快照用：洞口主体画好、北侧光还没画
      // 2) 北侧的亮光：从洞顶棕色线的北侧（py-8）开始渲染
      for (const r of runs) {
        const ox = r.x0 * T, oy = r.ty * T, ow = r.n * T;
        const ly = oy - 8;
        // 洒在北侧可走地面上的光斑：离洞口越远越淡，并沿可走地面向两侧稍稍扩散
        for (let d = 0; d < 30; d++) {
          const yy = ly - d;
          if (yy < 0) break;
          const a = 0.5 * Math.pow(1 - d / 30, 1.7);
          if (a <= 0.012) break;
          const tyy = Math.floor(yy / T);
          let xa = ox, xb = ox + ow;
          const want = Math.round(5 * (1 - d / 30));
          for (let e = 0; e < want && xa > 0 && !solidForCave(tileAt(Math.floor((xa - 1) / T), tyy)); e++) xa--;
          for (let e = 0; e < want && xb < W && !solidForCave(tileAt(Math.floor(xb / T), tyy)); e++) xb++;
          x.fillStyle = 'rgba(255,236,160,' + a.toFixed(3) + ')';
          x.fillRect(xa, yy, xb - xa, 1);
        }
        // 几道向北上方散开的斜光柱
        const nRay = Math.max(2, r.n * 2);
        for (let k = 0; k < nRay; k++) {
          const sx = ox + Math.round(ow * ((k + 0.5) / nRay)) + (k % 2 ? 2 : -2);
          const tilt = (k - (nRay - 1) / 2) * 2.2;
          for (let d = 0; d < 26; d++) {
            const a = 0.20 * (1 - d / 26);
            if (a <= 0.01) break;
            const rx = Math.round(sx + tilt * ((d + 1) / 26) * 2);
            const ry = ly - d;
            if (ry < 0 || solidForCave(tileAt(Math.floor(rx / T), Math.floor(ry / T)))) continue;
            x.fillStyle = 'rgba(255,246,210,' + a.toFixed(3) + ')';
            x.fillRect(rx, ry, 2, 1);
          }
        }
        // 光尘颗粒
        for (let k = 0; k < 6; k++) {
          const dx = ox + 3 + ((k * 7 + r.x0 * 5) % Math.max(1, ow - 6));
          const dy = ((k * 11 + r.x0 * 3) % 20) + 1;
          const ry = ly - dy;
          if (ry >= 0 && !solidForCave(tileAt(Math.floor(dx / T), Math.floor(ry / T)))) {
            x.fillStyle = 'rgba(255,250,220,0.75)';
            x.fillRect(dx, ry, 1, 1);
          }
        }
        // 紧贴棕色线北侧的亮边（光从这里透出来）
        x.fillStyle = '#fff6d0'; x.fillRect(ox + 1, ly, Math.max(1, ow - 2), 1);
        x.fillStyle = '#ffe08a'; x.fillRect(ox + 1, ly - 1, Math.max(1, ow - 2), 1);
      }
    }

    // 4.8) 山洞（G）：放在高台 / 山峰下缘的洞口——岩石拱框 + 深色洞内 + 门口碎石；同一行连续的多个洞口格合并成一个大洞口，竖直叠放的洞口格拼成更高的洞口
    for (const pt of world.portals) {
      if (!pt.cave || pt.lock) continue;
      const opRuns = caveOpeningRuns(pt.cells);
      if (opRuns) {
        for (const cc of pt.cells) world.caveOpenCells.add(cc.ty * MW + cc.tx);   // 这些格按洞顶渲染，邻近洞顶不再朝它们描边
        // 拍两张快照：洞口主体画好、北侧光还没画（关着 / 门锁上） & 画完北侧光（开着 / 门打开）
        let minTx = MW, maxTx = 0, minTy = MH, maxTy = 0;
        for (const cc of pt.cells) { if (cc.tx < minTx) minTx = cc.tx; if (cc.tx > maxTx) maxTx = cc.tx; if (cc.ty < minTy) minTy = cc.ty; if (cc.ty > maxTy) maxTy = cc.ty; }
        // 只拍地图内部区域（不含最外圈边界：边界是烘焙最后才涂黑的，连边界拍进去会把未涂黑的绿色草地贴到最南 / 最边缘）
        const rx0 = Math.max(T, minTx * T - 12), rx1 = Math.min(W - T, (maxTx + 1) * T + 12);
        const ry0 = Math.max(T, minTy * T - 42), ry1 = Math.min(H - T, (maxTy + 1) * T + 2);
        const grab = () => {
          const cv = document.createElement('canvas');
          cv.width = rx1 - rx0; cv.height = ry1 - ry0;
          cv.getContext('2d').drawImage(c, rx0, ry0, rx1 - rx0, ry1 - ry0, 0, 0, rx1 - rx0, ry1 - ry0);
          return { x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0, img: cv };
        };
        let closedSnap = null;
        paintCaveOpening(pt, opRuns, () => { closedSnap = grab(); });
        const openSnap = grab();
        world.caveOpenGates.push({ cx: ((minTx + maxTx + 1) / 2) * T, cy: minTy * T - 6, closed: closedSnap, open: openSnap, shut: false });
        continue;
      }
      const byRow = new Map();
      for (const c of pt.cells) {
        // 嵌在山体里的山洞（G 画在山峰格上）画在它下面那一格（山脚崖壁 / 地面）；普通山洞就画在自己这格
        const ry = c.ty + (c.embed ? 1 : 0);
        if (!byRow.has(ry)) byRow.set(ry, []);
        byRow.get(ry).push(c.tx);
      }
      const runs = [];
      for (const [ry, xs] of byRow) {
        xs.sort((a, b) => a - b);
        let s = 0;
        while (s < xs.length) {
          let e2 = s;
          while (e2 + 1 < xs.length && xs[e2 + 1] === xs[e2] + 1) e2++;
          runs.push({ r0: ry, r1: ry, x0: xs[s], n: e2 - s + 1 });
          s = e2 + 1;
        }
      }
      runs.sort((a, b) => a.r0 - b.r0 || a.x0 - b.x0);
      const merged = [];
      for (const r of runs) {
        const prev = merged.find((d) => d.x0 === r.x0 && d.n === r.n && d.r1 === r.r0 - 1);
        if (prev) prev.r1 = r.r1; else merged.push(r);
      }
      for (const r of merged) paintCaveMouth(x, r.x0 * T, r.r0 * T, r.n * T, (r.r1 - r.r0 + 1) * T);
    }

    // 4.9) 楼梯（s）：画在洞穴岩壁 / 山地 / 高台 / 地牢墙等上的木梯（手脚并用那种）。底色按四周宿主地形取，中间是两侧立柱 + 4 根横档（见 paintStairsTile）
    for (let ty = 1; ty < MH - 1; ty++) {
      for (let tx = 1; tx < MW - 1; tx++) {
        if (tileAt(tx, ty) !== T_STAIRS) continue;
        paintStairsTile(x, tx * T, ty * T, tx, ty);
      }
    }

    // 5) 路口格：土路（游戏里不画箭头，只在编辑器里显示方向）；山洞格不铺土路
    //    在高台顶面上的路口（所在格仍算高台顶面）：土路铺在高台顶上，只补回南侧台面倒角、不画北/西/东侧壁（土路直接铺到高台边缘）
    for (const pt of world.portals) {
      if (pt.cave) continue;
      for (const c of pt.cells) {
        const px = c.tx * T, py = c.ty * T;
        x.fillStyle = '#7d6a4c'; x.fillRect(px, py, T, T);
        x.fillStyle = '#6a5940';
        for (let i = 0; i < 8; i++) x.fillRect(px + ((Math.random() * 14) | 0), py + ((Math.random() * 14) | 0), 2, 1);
        x.fillStyle = '#a58d63';
        for (let i = 0; i < 4; i++) x.fillRect(px + ((Math.random() * 14) | 0), py + ((Math.random() * 14) | 0), 1, 1);
        if (world.tiles[c.ty * MW + c.tx] === T_HIGH) paintHighEdges(c.tx, c.ty, T_HIGH, true);
      }
    }
    // 5.5) 山顶远景（map1.11）：. 留空格不画草地，改贴一整张「晴朗天空 + 海面 + 海岛沙滩」的俯瞰远景（按整图坐标生成，跨格无缝；被山顶 / 崖壁盖住的部分自然看不到）
    if (world.summit) {
      const vc = summitVista();
      for (let ty = 0; ty < MH; ty++) {
        for (let tx = 0; tx < MW; tx++) {
          if (world.tiles[ty * MW + tx] !== T_SUMMIT_SKY) continue;
          x.drawImage(vc, tx * T, ty * T, T, T, tx * T, ty * T, T, T);
        }
      }
    }
    // 6) 外圈边界格：不绘制任何地形，整圈涂黑
    x.fillStyle = '#000000';
    x.fillRect(0, 0, W, T);
    x.fillRect(0, H - T, W, T);
    x.fillRect(0, 0, T, H);
    x.fillRect(W - T, 0, T, H);
    // 山洞模板生成的地图（M.template === 'cave'）：整体亮度压暗一点（只压烘焙的底图，火把 / 洞口的光和角色保持原亮度，在暗处更突出）
    // 山顶远景地图（map1.11）是户外晴天，不压暗
    if (world.template === 'cave' && !world.summit) {
      x.fillStyle = 'rgba(8,6,14,0.30)';
      x.fillRect(0, 0, W, H);
      // 洞口快照是在压暗之前拍的，这里补上同样的压暗，之后贴回地图画布时与周围一致
      for (const g of world.caveOpenGates) {
        for (const s of [g.closed, g.open]) {
          const sx = s.img.getContext('2d');
          sx.fillStyle = 'rgba(8,6,14,0.30)'; sx.fillRect(0, 0, s.w, s.h);
        }
      }
    }
    world.canvas = c;
  }
  // Boss 战锁门效果：把带北侧光的山洞洞口（嵌在洞顶里的 G）切换成「关着」（去掉北侧光）/「打开」（恢复原样含光）
  world.setCaveGateClosed = function (closed) {
    if (!world.caveOpenGates || !world.caveOpenGates.length || !world.canvas) return;
    const x2 = world.canvas.getContext('2d');
    for (const g of world.caveOpenGates) {
      if (g.shut === !!closed) continue;
      g.shut = !!closed;
      const s = closed ? g.closed : g.open;
      x2.drawImage(s.img, s.x, s.y);
    }
  };
  // 锁门演出时镜头看的目标点（第一个带光的洞口中心）
  world.caveGateFocus = function () {
    const g = world.caveOpenGates && world.caveOpenGates[0];
    return g ? { x: g.cx, y: g.cy } : null;
  };

  // 树不烘焙进底图，而是每帧按 y 排序和角色/敌人一起绘制：站在树北侧时会被树冠挡住，南侧时在树前
  function blob(ctx, cx, cy, r, col) {
    ctx.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
    }
  }
  // px, py：树所在格的左上角（屏幕坐标）
  function paintTree(ctx, px, py, seed) {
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
  }

  // 每棵树的外形只由 seed 决定：首次画到时烘焙成小画布，之后每帧只 drawImage，
  // 避免密林里成百上千棵树每帧重复执行上百次 fillRect。
  const treeSpriteCache = new Map();
  world.drawTree = function (ctx, px, py, seed) {
    let c = treeSpriteCache.get(seed);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 26; c.height = 27;
      paintTree(c.getContext('2d'), 4, 10, seed);
      treeSpriteCache.set(seed, c);
    }
    ctx.drawImage(c, px - 4, py - 10);
  };

  // 密林古树：比普通树更大更深的树冠 + 垂下的藤蔓 + 树洞（不烘焙，按 y 排序动态绘制）；px, py：所在格左上角（屏幕坐标）
  function paintAncientTree(ctx, px, py, seed) {
    const cx = px + 8, cy = py - 4;
    const rnd = (i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    // 地面阴影
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(px + 1, py + 13, 15, 3); ctx.fillRect(px + 3, py + 11, 11, 6);
    // 粗壮树干 + 盘根
    ctx.fillStyle = '#1c120d'; ctx.fillRect(px + 4, py + 5, 8, 11);
    ctx.fillStyle = '#3a281c'; ctx.fillRect(px + 5, py + 5, 6, 11);
    ctx.fillStyle = '#553a26'; ctx.fillRect(px + 5, py + 5, 2, 10);
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(px + 9, py + 6, 1, 9); ctx.fillRect(px + 6, py + 9, 1, 3);
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(px + 2, py + 13, 4, 3); ctx.fillRect(px + 10, py + 13, 4, 3);
    ctx.fillStyle = '#3a281c'; ctx.fillRect(px + 3, py + 13, 2, 2); ctx.fillRect(px + 11, py + 13, 2, 2);
    ctx.fillStyle = '#1c120d'; ctx.fillRect(px + 1, py + 15, 2, 1); ctx.fillRect(px + 13, py + 15, 2, 1);
    // 树洞
    ctx.fillStyle = '#0b0d12'; ctx.fillRect(px + 7, py + 10, 3, 4); ctx.fillRect(px + 8, py + 9, 1, 1);
    // 浓密树冠：深色外轮廓 → 墨绿 → 青绿 → 高光
    const R = [[0, 0, 10], [-5, 3, 6], [5, 3, 6], [-5, -5, 6], [5, -5, 6], [0, -8, 6], [0, 4, 7]];
    for (const b of R) blob(ctx, cx + b[0], cy + b[1], b[2] + 1, '#0a1c18');
    for (const b of R) blob(ctx, cx + b[0], cy + b[1], b[2], '#15382d');
    for (const b of R) blob(ctx, cx + b[0] - 1, cy + b[1] - 1, b[2] - 3, '#20503f');
    for (const b of R) blob(ctx, cx + b[0] - 2, cy + b[1] - 2, b[2] - 6, '#2c6a52');
    // 叶簇亮点 + 林间荧光
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#3f8a68' : '#57a77c';
      ctx.fillRect(px + 1 + ((rnd(i) * 14) | 0), py - 12 + ((rnd(i + 20) * 15) | 0), 2, 1);
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#8fd8ff' : '#a7f070';
      ctx.fillRect(px + 3 + ((rnd(i + 50) * 10) | 0), py - 9 + ((rnd(i + 60) * 10) | 0), 1, 1);
    }
    // 垂下的藤蔓
    for (const v of [[2, 2, 8], [13, 1, 7], [5, 3, 5]]) {
      const vx = px + v[0], vy = py + v[1];
      for (let k = 0; k < v[2]; k++) {
        ctx.fillStyle = k % 3 === 0 ? '#2f6a4a' : '#3f7f58';
        ctx.fillRect(vx + (k % 4 === 2 ? 1 : 0), vy + k, 1, 1);
        if (k % 3 === 1) { ctx.fillStyle = '#5fae7c'; ctx.fillRect(vx - 1, vy + k, 1, 1); }
      }
    }
  }

  const ancientTreeSpriteCache = new Map();
  world.drawAncientTree = function (ctx, px, py, seed) {
    let c = ancientTreeSpriteCache.get(seed);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 28; c.height = 38;
      paintAncientTree(c.getContext('2d'), 5, 20, seed);
      ancientTreeSpriteCache.set(seed, c);
    }
    ctx.drawImage(c, px - 5, py - 20);
  };

  // 枯树：没有树叶、只有扭曲树干和枯枝（不烘焙，按 y 排序动态绘制；烘焙成 sprite 后与普通树一样只需 drawImage）
  function paintDeadTree(ctx, px, py, seed) {
    const rnd = (i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    // 地面阴影 + 盘根
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(px + 1, py + 13, 14, 3); ctx.fillRect(px + 3, py + 11, 10, 5);
    ctx.fillStyle = '#1a120f';
    ctx.fillRect(px + 1, py + 13, 5, 3); ctx.fillRect(px + 10, py + 13, 5, 3); ctx.fillRect(px + 4, py + 14, 8, 2);
    ctx.fillStyle = '#4a3427';
    ctx.fillRect(px + 2, py + 13, 4, 2); ctx.fillRect(px + 10, py + 13, 4, 2);
    // 枯枝：先画深色轮廓，再画树皮，最后加受光面和裂纹
    const limbs = [
      [5, 3, 3, 2], [3, 1, 3, 2], [1, -2, 3, 3], [0, -6, 2, 4], [-1, -10, 1, 5], [2, -8, 1, 4], [4, -4, 1, 3],
      [10, 3, 3, 2], [12, 1, 3, 2], [14, -2, 2, 3], [15, -7, 1, 5], [13, -9, 1, 4], [11, -5, 1, 3],
      [8, 0, 2, 2], [7, -3, 3, 2], [6, -7, 2, 4], [6, -10, 1, 4], [9, -6, 2, 3]
    ];
    ctx.fillStyle = '#1a120f';
    for (const b of limbs) ctx.fillRect(px + b[0] - 1, py + b[1] - 1, b[2] + 2, b[3] + 2);
    ctx.fillStyle = '#49372d';
    for (const b of limbs) ctx.fillRect(px + b[0], py + b[1], b[2], b[3]);
    // 主干
    ctx.fillStyle = '#1a120f'; ctx.fillRect(px + 5, py + 3, 6, 12); ctx.fillRect(px + 4, py + 12, 8, 3);
    ctx.fillStyle = '#3e2c22'; ctx.fillRect(px + 6, py + 4, 4, 10); ctx.fillRect(px + 5, py + 13, 6, 1);
    ctx.fillStyle = '#6a5040'; ctx.fillRect(px + 6, py + 4, 1, 9); ctx.fillRect(px + 7, py + 12, 3, 1);
    ctx.fillStyle = '#241711'; ctx.fillRect(px + 9, py + 5, 1, 8);
    // 树洞 / 朽痕
    ctx.fillStyle = '#0d0908'; ctx.fillRect(px + 7, py + 8, 2, 3); ctx.fillRect(px + 8, py + 7, 1, 1);
    ctx.fillStyle = '#806451'; ctx.fillRect(px + 7, py + 8, 1, 1);
    // 枯枝受光面
    ctx.fillStyle = '#705846';
    for (const b of limbs) {
      if (b[3] >= b[2]) ctx.fillRect(px + b[0], py + b[1], 1, Math.max(1, b[3] - 1));
      else ctx.fillRect(px + b[0], py + b[1], Math.max(1, b[2] - 1), 1);
    }
    // 几处断枝 / 枯裂纹，让每棵枯树略有差别
    ctx.fillStyle = '#8a6c55';
    ctx.fillRect(px + 5 + ((rnd(1) * 4) | 0), py + 6 + ((rnd(2) * 5) | 0), 1, 2);
    ctx.fillRect(px + 1 + ((rnd(3) * 12) | 0), py - 8 + ((rnd(4) * 14) | 0), 1, 1);
    ctx.fillStyle = '#21150f';
    ctx.fillRect(px + 9 + ((rnd(5) * 4) | 0), py + 10 + ((rnd(6) * 4) | 0), 1, 2);
  }
  const deadTreeSpriteCache = new Map();
  world.drawDeadTree = function (ctx, px, py, seed) {
    let c = deadTreeSpriteCache.get(seed);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 30; c.height = 34;
      paintDeadTree(c.getContext('2d'), 8, 14, seed);
      deadTreeSpriteCache.set(seed, c);
    }
    ctx.drawImage(c, px - 8, py - 14);
  };

  // 地图载入时把所有树先烘焙好（绘制函数只读取地图数据，不需要等第一次进入镜头）
  world.prewarmTreeSprites = function () {
    const scratch = document.createElement('canvas');
    scratch.width = 1; scratch.height = 1;
    const sctx = scratch.getContext('2d');
    for (const tr of world.trees) world.drawTree(sctx, 0, 0, tr.tx * 3 + tr.ty * 7 + 1);
    for (const tr of world.ancientTrees) world.drawAncientTree(sctx, 0, 0, tr.tx * 3 + tr.ty * 7 + 5);
    for (const tr of world.deadTrees) world.drawDeadTree(sctx, 0, 0, tr.tx * 3 + tr.ty * 7 + 9);
  };

  // ================= 火焰机关：枯树 / 熄灭的火把 / 隐藏奖励 =================
  // 同一张地图是一个机关区域：本图所有 e 熄灭火把点燃后，本图的隐藏宝箱（x）和隐藏路径（?）一起出现。
  // 存档键带上地图下标与坐标，烧掉的树和点亮的火把在读档 / 进出地图后仍保持。
  world.fireStateKey = function (mapIndex, tx, ty) {
    return mapIndex + ':' + tx + ':' + ty;
  };
  world.firePuzzleSolved = function () {
    return world.puzzleTorches.length > 0 && world.puzzleTorches.every((t) => t.lit);
  };
  world.burnDeadTree = function (tree) {
    if (!tree) return false;
    const k = tree.ty * MW + tree.tx;
    if (world.tiles[k] === T_DEAD_TREE) {
      const g = world.ground && world.ground[k];
      world.tiles[k] = (g != null && g >= 0) ? g : T_GRASS;
    }
    if (world.deadTreeByCell) world.deadTreeByCell.delete(k);
    const i = world.deadTrees.indexOf(tree);
    if (i >= 0) world.deadTrees.splice(i, 1);
    return true;
  };
  function revealFireRewards() {
    if (world.hiddenRevealed) return { any: false, chests: 0, paths: 0, cells: [] };
    let chests = 0, paths = 0;
    const cells = [];
    for (const c of world.hiddenChests) {
      if (c.trigger !== 'fire' || !c.hidden) continue;
      c.hidden = false;
      world.chestTiles.add(c.ty * MW + c.tx);
      chests++;
      cells.push({ kind: 'chest', x: c.x, y: c.y });
    }
    for (const p of world.hiddenPaths) {
      if (p.revealed) continue;
      const k = p.ty * MW + p.tx;
      const g = world.ground && world.ground[k];
      if (world.tiles[k] === T_BOULDER) world.tiles[k] = (g != null && g >= 0) ? g : T_GRASS;
      const bi = world.boulders.indexOf(p.boulder);
      if (bi >= 0) world.boulders.splice(bi, 1);
      p.revealed = true;
      paths++;
      cells.push({ kind: 'path', x: (p.tx + 0.5) * T, y: (p.ty + 0.5) * T });
    }
    world.hiddenRevealed = true;
    return { any: chests + paths > 0, chests: chests, paths: paths, cells: cells };
  }
  world.revealFireRewards = revealFireRewards;   // 供 game.js 的揭晓镜头演出在镜头到位后再真正显现
  // 清怪宝箱：只显示本图由 g 标记、且尚未出现的宝箱（和火把机关 x 互不干扰）
  world.revealClearChests = function () {
    let chests = 0;
    const cells = [];
    for (const c of world.clearChests) {
      if (!c.hidden) continue;
      c.hidden = false;
      world.chestTiles.add(c.ty * MW + c.tx);
      chests++;
      cells.push({ kind: 'chest', x: c.x, y: c.y });
    }
    return { any: chests > 0, chests: chests, cells: cells };
  };
  // opts.deferReveal：最后一个火把点燃时先不立刻显现隐藏奖励，让 game.js 先把镜头切过去、再调用 world.revealFireRewards()
  world.igniteTorch = function (torch, opts) {
    const total = world.puzzleTorches.length;
    if (!torch || !torch.puzzle) return { kind: 'torch', solved: false, rewards: null, lit: 0, total: total };
    if (!torch.lit) torch.lit = true;
    const lit = world.puzzleTorches.reduce((n, t) => n + (t.lit ? 1 : 0), 0);
    const solved = total > 0 && lit === total;
    const deferred = solved && !!(opts && opts.deferReveal);
    const rewards = (solved && !deferred) ? revealFireRewards() : null;
    return { kind: 'torch', tx: torch.tx, ty: torch.ty, lit: lit, total: total, solved: solved, rewards: rewards, deferred: deferred };
  };
  // 火球命中检测：枯树先烧掉；熄灭的火把点燃。普通火把、已经烧掉的树和其它地形返回 null，交给普通挡弹判定。
  world.hitFlammable = function (x, y, opts) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    const k = ty * MW + tx;
    if (tileAt(tx, ty) === T_DEAD_TREE) {
      const tree = world.deadTreeByCell && world.deadTreeByCell.get(k);
      if (tree) {
        world.burnDeadTree(tree);
        return { kind: 'tree', tx: tx, ty: ty };
      }
    }
    const tr = world.torchByCell && world.torchByCell.get(k);
    if (tr && !tr.lit) return world.igniteTorch(tr, opts);
    return null;
  };
  world.restoreFireState = function (burned, lit, mapIndex) {
    const b = burned || {}, l = lit || {};
    for (const tr of world.deadTrees.slice()) {
      if (b[world.fireStateKey(mapIndex, tr.tx, tr.ty)]) world.burnDeadTree(tr);
    }
    for (const tr of world.puzzleTorches) {
      if (l[world.fireStateKey(mapIndex, tr.tx, tr.ty)]) tr.lit = true;
    }
    if (world.firePuzzleSolved()) revealFireRewards();
  };

  // ================= 圆石（r）+ 浮动平台（u）：动态地形 =================
  const PUSH_T = 0.3;          // 推圆石移动一格用时（秒，主角和圆石同步滑动）
  world.PUSH_T = PUSH_T;
  const PLAT_SPEED = 1.35;     // 浮动平台移动速度（格 / 秒）
  const PLAT_WAIT = 0.35;      // 浮动平台到达两端后的停顿（秒）
  const PLAT_DIRS = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
  const PLAT_DIR_KEYS = ['right', 'left', 'up', 'down'];
  world.PLAT_DIR_KEYS = PLAT_DIR_KEYS;

  // 载入地图的收尾（在 bake() 之后调用：烘焙时 u 格先按洞穴深坑画）：
  //   1) 圆石脚下地形（以后圆石被推走时旧格还原成这个地形）
  //   2) 浮动平台：u 格按四邻接连通块分组（和编辑器一致，按行优先扫到的第一格排序），读 M.platRoutes[组号] 的路线（方向 + 格数）建 world.platforms，并把初始格换成可走的 T_PLATFORM
  function initWorldDynamics(M) {
    for (const st of world.pushStones) {
      const k = st.ty * MW + st.tx;
      const g = world.ground && world.ground[k];
      st.underTile = (g != null && g >= 0) ? g : T_GRASS;
    }
    const raw = world.platRawCells.slice().sort((a, b) => a.ty - b.ty || a.tx - b.tx);
    const byKey = new Map();
    for (const c of raw) byKey.set(c.ty * MW + c.tx, c);
    const seen = new Set();
    const groups = [];
    for (const c of raw) {
      const k0 = c.ty * MW + c.tx;
      if (seen.has(k0)) continue;
      seen.add(k0);
      const q = [c];
      const cells = [];
      while (q.length) {
        const cur = q.shift();
        cells.push(cur);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cur.tx + dx, ny = cur.ty + dy, nk = ny * MW + nx;
          const nc = byKey.get(nk);
          if (nc && !seen.has(nk)) { seen.add(nk); q.push(nc); }
        }
      }
      cells.sort((a, b) => a.tx - b.tx || a.ty - b.ty);
      groups.push(cells);
    }
    const routes = Array.isArray(M && M.platRoutes) ? M.platRoutes : [];
    world.platforms = [];
    groups.forEach((cells, gi) => {
      const rt = routes[gi] || {};
      const key = PLAT_DIR_KEYS.indexOf(rt.dir) >= 0 ? rt.dir : 'right';
      const d = PLAT_DIRS[key];
      let dist = Math.max(0, Math.min(12, rt.dist == null ? 2 : (rt.dist | 0)));
      // 路线不能超出地图内部，也不能撞进阻挡地形 / 高台 / 别的平台：按第一处阻挡缩减距离
      let maxD = dist;
      for (const c of cells) {
        if (d[0] > 0) maxD = Math.min(maxD, (MW - 2) - c.tx);
        else if (d[0] < 0) maxD = Math.min(maxD, c.tx - 1);
        else if (d[1] > 0) maxD = Math.min(maxD, (MH - 2) - c.ty);
        else if (d[1] < 0) maxD = Math.min(maxD, c.ty - 1);
      }
      for (let st = 1; st <= maxD; st++) {
        let blocked = false;
        for (const c of cells) {
          const t = tileAt(c.tx + d[0] * st, c.ty + d[1] * st);
          if (solidForCave(t) || t === T_HIGH || t === T_PLATFORM) { blocked = true; break; }
        }
        if (blocked) { maxD = st - 1; break; }
      }
      dist = Math.max(0, maxD);
      // 路线经过的每一格的「脚下地形」：初始 u 格离开平台后是洞穴深坑，其它格是原本的地形
      const under = {};
      for (let st = 0; st <= dist; st++) {
        for (const c of cells) {
          const tx = c.tx + d[0] * st, ty = c.ty + d[1] * st;
          const k = ty * MW + tx;
          if (under[k] != null) continue;
          const ch = ((M && M.grid && M.grid[ty]) || '')[tx];
          under[k] = (ch === 'u') ? T_CAVE_PIT : world.tiles[k];
        }
      }
      for (const c of cells) world.tiles[c.ty * MW + c.tx] = T_PLATFORM;
      world.platforms.push({ cells: cells, dx: d[0], dy: d[1], dist: dist, o: 0, v: 1, wait: 0, shift: 0, under: under });
    });
    world.platRawCells = [];
  }

  // ---- 圆石：精灵（16×16 圆滚滚的灰蓝色石头）、绘制、推、动画 ----
  let PUSH_STONE_SPR = null;
  function pushStoneSprite() {
    if (!PUSH_STONE_SPR) {
      // 棕色圆石（和灰蓝色的普通岩石区分开）：k 轮廓 / s 亮面 / S 边缘 / e 纹路 / E 暗面
      const rows = [
        '................',
        '.....kkkkkk.....',
        '...kkSSSSSSkk...',
        '..kSssssssSSSk..',
        '.kSsseessssSSEk.',
        '.kSseessssssSEk.',
        'kSseesssssssSEEk',
        'kSsssssssssSSEEk',
        'kSsssssssssSEEEk',
        'kESssssssssSEEEk',
        'kEESsssssssSEEEk',
        'kEEESSSSSSSEEEEk',
        '.kEEEEEEEEEEEEk.',
        '..kkEEEEEEEEkk..',
        '....kkkkkkkk....',
        '................'
      ];
      const col = { k: '#2a1810', S: '#a06a44', s: '#c48e5e', e: '#96613c', E: '#6b4530' };
      const c = document.createElement('canvas');
      c.width = 16; c.height = 16;
      const x = c.getContext('2d');
      for (let j = 0; j < 16; j++) {
        for (let i = 0; i < 16; i++) {
          const ch = rows[j][i];
          if (ch === '.') continue;
          x.fillStyle = col[ch];
          x.fillRect(i, j, 1, 1);
        }
      }
      PUSH_STONE_SPR = c;
    }
    return PUSH_STONE_SPR;
  }
  const STONE_FALL_T = 0.28;   // 圆石掉进深坑 / 水里后下沉消失的动画时长（秒）
  // st.x / st.y 为圆石中心的屏幕坐标（st 由解析时创建，见 load()）
  world.drawPushStone = function (ctx, st, cam) {
    const px = Math.round(st.x - cam.x), py = Math.round(st.y - cam.y);
    if (st.fallT > 0) {
      // 掉进深坑 / 水里：往下一沉、缩小变淡
      const k = Math.max(0, Math.min(1, 1 - st.fallT / STONE_FALL_T));
      const s = Math.max(0.15, 1 - 0.82 * k);
      ctx.save();
      ctx.globalAlpha = 1 - 0.55 * k;
      ctx.translate(px, py + Math.round(6 * k));
      ctx.scale(s, s);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pushStoneSprite(), -8, -8);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(px - 6, py + 5, 12, 3);
    ctx.drawImage(pushStoneSprite(), px - 8, py - 8);
  };
  // 圆石能不能被推到 (tx,ty)：按「主角能不能通过」判断——可走地面可以；洞穴深坑 / 水可以推进去（然后掉下去）；
  // 阻挡地形（岩石 / 树 / 巨岩 / 古树 / 洞壁 / 洞顶 / 地牢墙 / 雪峰 / 山地 / 石像）、宝箱、大建筑、高台（除非圆石本来就在高台上）、浮动平台、别的圆石都不行
  world.stoneCanEnter = function (tx, ty, stone) {
    if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) return false;
    const t = tileAt(tx, ty);
    if (t === T_CAVE_PIT || t === T_WATER) return true;
    if (t === T_HIGH) return !!(stone && tileAt(stone.tx, stone.ty) === T_HIGH);
    if (t !== T_GRASS && t !== T_SAND && t !== T_DOCK && t !== T_MOSS && t !== T_CAVE_FLOOR && t !== T_DUNGEON_FLOOR && t !== T_SNOW) return false;
    if (world.chestTiles && world.chestTiles.has(ty * MW + tx)) return false;
    for (const hs of world.houses) if (tx >= hs.tx0 && tx <= hs.tx1 && ty >= hs.ty0 && ty <= hs.ty1) return false;
    for (const cs of world.castles) if (tx >= cs.tx0 && tx <= cs.tx1 && ty >= cs.ty0 && ty <= cs.ty1) return false;
    for (const ab of world.abbeys) if (tx >= ab.tx0 && tx <= ab.tx1 && ty >= ab.ty0 && ty <= ab.ty1) return false;
    for (const fo of world.fortresses) if (tx >= fo.tx0 && tx <= fo.tx1 && ty >= fo.ty0 && ty <= fo.ty1) return false;
    for (const dc of world.darkCastles) if (tx >= dc.tx0 && tx <= dc.tx1 && ty >= dc.ty0 && ty <= dc.ty1) return false;
    return true;
  };
  // 主角朝 (dx,dy)（四方向单位向量）贴着圆石推：确认正前方贴着一块空闲的圆石且目标格能进 → 圆石开始滑一格（旧格还原脚下地形，新格变成 T_PUSHROCK；推进深坑 / 水里的不占格，到终点后下沉消失），返回圆石对象；推不动返回 null
  world.tryPushStone = function (p, dx, dy) {
    if (!world.pushStones.length) return null;
    let stone = null;
    for (const st of world.pushStones) {
      if (st.pushT > 0 || st.fallT > 0) continue;
      const cx = (st.tx + 0.5) * T, cy = (st.ty + 0.5) * T;
      if (dx) {
        if (Math.abs(cy - p.y) >= 9.5) continue;
        const front = p.x + dx * (p.w / 2 + 2);
        if (dx > 0) {
          const edge = st.tx * T;
          if (front >= edge - 0.5 && front <= edge + 3) { stone = st; break; }
        } else {
          const edge = (st.tx + 1) * T;
          if (front <= edge + 0.5 && front >= edge - 3) { stone = st; break; }
        }
      } else {
        if (Math.abs(cx - p.x) >= 9.5) continue;
        const front = p.y + dy * (p.h / 2 + 2);
        if (dy > 0) {
          const edge = st.ty * T;
          if (front >= edge - 0.5 && front <= edge + 3) { stone = st; break; }
        } else {
          const edge = (st.ty + 1) * T;
          if (front <= edge + 0.5 && front >= edge - 3) { stone = st; break; }
        }
      }
    }
    if (!stone) return null;
    if (!G.world.collides({ x: p.x + dx * 3, y: p.y + dy * 3, w: p.w, h: p.h, z: p.z, isPlayer: true })) return null;   // 还没贴住（只是朝这个方向走）
    const tx2 = stone.tx + dx, ty2 = stone.ty + dy;
    if (!world.stoneCanEnter(tx2, ty2, stone)) return null;
    const targetTile = tileAt(tx2, ty2);
    const sink = targetTile === T_CAVE_PIT || targetTile === T_WATER;
    const oldK = stone.ty * MW + stone.tx, newK = ty2 * MW + tx2;
    world.tiles[oldK] = stone.underTile;   // 旧格还原成圆石脚下的地形
    if (!sink) {
      stone.underTile = world.tiles[newK];   // 记下新格原本的地形（以后圆石离开时还原）
      world.tiles[newK] = T_PUSHROCK;
    }
    stone.tx = tx2; stone.ty = ty2;
    stone.pushFromX = stone.x; stone.pushFromY = stone.y;
    stone.pushDx = dx; stone.pushDy = dy;
    stone.pushT = PUSH_T;
    stone.sink = sink;
    stone.sinkWater = targetTile === T_WATER;
    return stone;
  };
  // 圆石动画：推的时候从一格滑到下一格（和主角的推的动画同速同步）；推进深坑 / 水里的到终点后往下一沉再消失
  world.updatePushStones = function (dt) {
    for (let i = world.pushStones.length - 1; i >= 0; i--) {
      const st = world.pushStones[i];
      if (st.pushT > 0) {
        st.pushT = Math.max(0, st.pushT - dt);
        const k = 1 - st.pushT / PUSH_T;
        st.x = st.pushFromX + st.pushDx * T * k;
        st.y = st.pushFromY + st.pushDy * T * k;
        if (st.pushT <= 0) {
          st.x = st.pushFromX + st.pushDx * T;
          st.y = st.pushFromY + st.pushDy * T;
          if (st.sink) {
            st.fallT = STONE_FALL_T;
            if (G.particles && G.particles.burst) {
              G.particles.burst(st.x, st.y + 2, 14, { speed: 65, life: 0.4, color: st.sinkWater ? ['#94b0c2', '#ffffff', '#3d63b8'] : ['#1a1410', '#4a3324', '#8a6440'], size: 2 });
            }
            if (G.audio && st.sinkWater && G.audio.splash) G.audio.splash();
          }
        }
      } else if (st.fallT > 0) {
        st.fallT = Math.max(0, st.fallT - dt);
        if (st.fallT <= 0) world.pushStones.splice(i, 1);
      }
    }
  };

  // ---- 浮动平台：贴图（洞穴地面 + 朝南山崖，和烘焙的洞穴地面 / 深坑北侧山崖同款）、绘制、来回移动 ----
  let PLAT_TILES = null;
  function platTiles() {
    if (PLAT_TILES) return PLAT_TILES;
    const mk = (fn, hh) => { const c = document.createElement('canvas'); c.width = T; c.height = hh || T; fn(c.getContext('2d')); return c; };
    const floor = mk((x) => {
      x.fillStyle = '#5e4331'; x.fillRect(0, 0, T, T);
      for (let i = 0; i < 7; i++) {
        x.fillStyle = Math.random() < 0.5 ? '#6d4f3a' : '#4c3627';
        x.fillRect((Math.random() * T) | 0, (Math.random() * T) | 0, 1 + ((Math.random() * 3) | 0), 1);
      }
      for (let i = 0; i < 3; i++) {
        const sx = 1 + ((Math.random() * 12) | 0), sy = 2 + ((Math.random() * 11) | 0);
        x.fillStyle = '#7d5c42'; x.fillRect(sx, sy, 2, 1);
        x.fillStyle = '#3a281d'; x.fillRect(sx, sy + 1, 2, 1);
      }
      if (Math.random() < 0.35) {
        let cx = 2 + ((Math.random() * 12) | 0), cy = 1 + ((Math.random() * 3) | 0);
        x.fillStyle = '#3b2a1f';
        for (let k = 0; k < 4; k++) {
          x.fillRect(cx, cy, 1, 2);
          cy += 2 + ((Math.random() * 2) | 0);
          cx += Math.random() < 0.5 ? 1 : -1;
          if (cx < 1 || cx > T - 2) cx = 8;
        }
      }
    });
    // 朝南山崖贴图：高度为原来的 2/3（减少 1/3），贴在平台最南一排正下方（崖顶高光紧贴平台底边，崖底以下露出深坑坑体）
    const CH = Math.round((T * 2) / 3);
    const cliff = mk((x) => {
      x.fillStyle = '#9a6844'; x.fillRect(0, 0, T, CH);
      x.fillStyle = '#e3b081'; x.fillRect(0, 0, T, 1);
      x.fillStyle = '#6b4630'; x.fillRect(0, 1, T, 1);
      x.fillStyle = '#7a5033';
      for (let i = 0; i < 3; i++) {
        const bw = 3 + ((Math.random() * 4) | 0), bh = 2 + ((Math.random() * 2) | 0);
        x.fillRect((Math.random() * (T - bw + 1)) | 0, 3 + ((Math.random() * Math.max(1, CH - 4 - bh)) | 0), bw, bh);
      }
      x.fillStyle = '#b5835a';
      for (let i = 0; i < 2; i++) x.fillRect((Math.random() * (T - 2)) | 0, 2 + ((Math.random() * 3) | 0), 2, 1 + ((Math.random() * 1) | 0));
      x.fillStyle = '#553524';
      for (let i = 0; i < 2; i++) x.fillRect(1 + ((Math.random() * (T - 3)) | 0), 2 + ((Math.random() * 3) | 0), 1, 3 + ((Math.random() * 2) | 0));
    }, CH);
    PLAT_TILES = { floor: floor, cliff: cliff };
    return PLAT_TILES;
  }
  // 画一块浮动平台（pf.o 为当前已移动的格数，可为小数）：平台格全部画洞穴地面；最南一排的再往南一排（往南伸出一格）画朝南山崖贴图；
  // 平台四周（没有相邻平台格的一侧）描一圈 2px 棕色边（和深坑坑沿同色 #6b4d37）
  world.drawPlatform = function (ctx, pf, cam) {
    const tiles = platTiles();
    const RIM = '#6b4d37';
    const set = new Set();
    for (const c of pf.cells) set.add(c.tx + ',' + c.ty);
    const occ = pf.cells.map((c) => ({
      x: c.tx + pf.dx * pf.o, y: c.ty + pf.dy * pf.o,
      up: !set.has(c.tx + ',' + (c.ty - 1)), dn: !set.has(c.tx + ',' + (c.ty + 1)),
      lf: !set.has((c.tx - 1) + ',' + c.ty), rt: !set.has((c.tx + 1) + ',' + c.ty)
    }));
    // 先画往南伸出的山崖（最南一排的下一排，贴图高度是原来的 2/3）：只在「山崖下面那格是洞穴深坑」的地方露出来——
    // 底下是洞穴地面等其它地形时被它挡住（不画）；遮挡按像素算，随平台的连续位置变化，平台移动时山崖一点一点被挡住 / 露出来，而不是整格突然消失
    // 注意：平台自己的逻辑占格（T_PLATFORM，按 Math.round(o) 一格一格跳）要是脚下本来就是深坑，也算深坑——
    // 否则竖直移动时逻辑占格比贴图先跳半格，山崖压在平台自己刚占的那格上会被误遮掉，看起来一闪一闪
    const pitOwn = new Set();
    for (const c of pf.cells) {
      const k = (c.ty + pf.dy * pf.shift) * MW + (c.tx + pf.dx * pf.shift);
      if ((pf.under[k] != null ? pf.under[k] : T_CAVE_PIT) === T_CAVE_PIT) pitOwn.add(k);
    }
    const pitAt = (tx, ty) => {
      const t = tileAt(tx, ty);
      return t === T_CAVE_PIT || (t === T_PLATFORM && pitOwn.has(ty * MW + tx));
    };
    // 深坑格挨着非深坑（洞穴地面等）的那一侧烘焙了一条 2px 棕色坑沿——视觉上就是洞穴地面最外圈的棕色描边：
    // 山崖贴图压到这些坑沿像素上也要被挡住（坑沿描边始终在平台山崖前面），和洞穴地面一起遮挡平台
    const cliffVis = (wx2, wy2) => {
      const tx2 = Math.floor(wx2 / T), ty2 = Math.floor(wy2 / T);
      if (!pitAt(tx2, ty2)) return false;
      const lx = wx2 - tx2 * T, ly = wy2 - ty2 * T;
      if (ly < 2 && !pitAt(tx2, ty2 - 1)) return false;
      if (ly >= T - 2 && !pitAt(tx2, ty2 + 1)) return false;
      if (lx < 2 && !pitAt(tx2 - 1, ty2)) return false;
      if (lx >= T - 2 && !pitAt(tx2 + 1, ty2)) return false;
      return true;
    };
    for (const c of occ) {
      if (!c.dn) continue;
      const wx = c.x * T, wy = (c.y + 1) * T;
      const sx = Math.round(wx - cam.x), sy = Math.round(wy - cam.y);
      const img = tiles.cliff, ch = img.height;
      for (let iy = 0; iy < ch; iy++) {
        let run = -1;
        for (let ix = 0; ix <= T; ix++) {
          const vis = ix < T && cliffVis(wx + ix, wy + iy);
          if (vis && run < 0) run = ix;
          else if (!vis && run >= 0) {
            ctx.drawImage(img, run, iy, ix - run, 1, sx + run, sy + iy, ix - run, 1);
            run = -1;
          }
        }
      }
    }
    occ.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const c of occ) {
      const sx = Math.round(c.x * T - cam.x), sy = Math.round(c.y * T - cam.y);
      ctx.drawImage(tiles.floor, sx, sy);
      ctx.fillStyle = RIM;
      if (c.up) ctx.fillRect(sx, sy, T, 2);
      if (c.dn) ctx.fillRect(sx, sy + T - 2, T, 2);
      if (c.lf) ctx.fillRect(sx, sy, 2, T);
      if (c.rt) ctx.fillRect(sx + T - 2, sy, 2, T);
    }
  };
  // 点 (x,y) 是否落在某块浮动平台的贴图范围内（按当前移动进度 pf.o 的连续位置算：平台刚移开半格时，
  // 逻辑占格已跳到下一格，但站在平台后沿的角色脚下还是平台贴图，用它避免把角色判成掉坑）
  world.platformAt = function (x, y) {
    for (const pf of world.platforms) {
      for (const c of pf.cells) {
        const sx = (c.tx + pf.dx * pf.o) * T, sy = (c.ty + pf.dy * pf.o) * T;
        if (x >= sx && x < sx + T && y >= sy && y < sy + T) return pf;
      }
    }
    return null;
  };
  // 浮动平台每帧推进：沿路线来回移动（两端停顿一下）；逻辑占格按四舍五入的整格走（换格时旧格还原脚下地形、新格变成平台 T_PLATFORM）；
  // 站在平台上的主角跟着平台一起移动（在主角 update 之前调用，之后主角自己的移动 / 掉坑判定照常）
  world.updatePlatforms = function (dt, p) {
    if (!world.platforms.length) return;
    for (const pf of world.platforms) {
      if (!pf.dist) continue;
      if (pf.wait > 0) { pf.wait = Math.max(0, pf.wait - dt); continue; }
      const prevO = pf.o;
      let no = pf.o + pf.v * PLAT_SPEED * dt;
      if (no >= pf.dist) { no = pf.dist; pf.v = -1; pf.wait = PLAT_WAIT; }
      else if (no <= 0) { no = 0; pf.v = 1; pf.wait = PLAT_WAIT; }
      pf.o = no;
      const dO = pf.o - prevO;
      if (dO && p && p.pitT <= 0 && world.platformAt(p.x, p.y) === pf) {
        p.x += pf.dx * dO * T; p.y += pf.dy * dO * T;
      }
      const ns = Math.round(pf.o);
      if (ns !== pf.shift) {
        const oldSet = new Set(), newSet = new Set();
        for (const c of pf.cells) {
          oldSet.add((c.ty + pf.dy * pf.shift) * MW + (c.tx + pf.dx * pf.shift));
          newSet.add((c.ty + pf.dy * ns) * MW + (c.tx + pf.dx * ns));
        }
        for (const k of oldSet) if (!newSet.has(k)) world.tiles[k] = (pf.under[k] != null ? pf.under[k] : T_CAVE_PIT);
        for (const k of newSet) if (!oldSet.has(k)) world.tiles[k] = T_PLATFORM;
        pf.shift = ns;
      }
    }
  };

  // ================= 楼梯（s）：上下爬 =================
  // 楼梯格本身阻挡（和其他墙一样），但主角可以从南侧朝北走（爬上去）或从北侧朝南走（爬下去）进入楼梯状态：
  // 之后由玩家按 W/S 手动上下爬（背对镜头，不能攻击 / 冲刺 / 跳跃），走到楼梯尽头的地面 / 高台就落位结束
  const STAIRS_PAL = {
    cliff: { base: '#9a6844', blob: '#7a5033', rail: '#3a2418', light: '#f0c28e', mid: '#c99565', dark: '#553524' },
    cave: { base: '#4a3324', blob: '#573e2c', rail: '#22170f', light: '#d0a070', mid: '#8a6440', dark: '#3a2418' },
    dungeon: { base: '#343950', blob: '#3c4259', rail: '#1a1d2b', light: '#b6c2dd', mid: '#6f7aa3', dark: '#2a2f42' },
    rock: { base: '#4e5870', blob: '#59647e', rail: '#232838', light: '#c9d4e6', mid: '#8b9bb4', dark: '#3f475b' },
    high: { base: '#446b3f', blob: '#4c7a45', rail: '#2a3d2a', light: '#e3b081', mid: '#b5835a', dark: '#6b4630' }
  };
  // 楼梯格的宿主配色：北侧紧挨高台 / 山地 / 雪峰时按崖壁色，否则看邻居（洞穴岩壁 / 地牢墙 / 山地 / 高台），默认洞穴
  function stairsHost(tx, ty) {
    const up = tileAt(tx, ty - 1), dn = tileAt(tx, ty + 1), lf = tileAt(tx - 1, ty), rt = tileAt(tx + 1, ty);
    const nb = [up, lf, rt, dn];
    if (up === T_HIGH || up === T_MOUNTAIN || up === T_SNOW_PEAK) return 'cliff';
    if (nb.indexOf(T_CAVE_WALL) >= 0) return 'cave';
    if (nb.indexOf(T_DUNGEON_WALL) >= 0) return 'dungeon';
    if (nb.indexOf(T_MOUNTAIN) >= 0 || nb.indexOf(T_SNOW_PEAK) >= 0) return 'rock';
    if (nb.indexOf(T_HIGH) >= 0) return 'high';
    return 'cave';
  }
  // 画一格木梯（烘焙、以及 Boss 击败后 revealStair 逐格画出来共用）：宿主底色 + 两侧立柱（外侧深描边、左列受光）+ 4 根横档
  function paintStairsTile(x, px, py, tx, ty) {
    const P = STAIRS_PAL[stairsHost(tx, ty)];
    x.fillStyle = P.base; x.fillRect(px, py, T, T);
    x.fillStyle = P.blob;
    for (let i = 0; i < 3; i++) x.fillRect(px + ((Math.random() * 12) | 0), py + 2 + ((Math.random() * 12) | 0), 3 + ((Math.random() * 3) | 0), 2);
    // 两侧立柱：外侧 1px 深描边 + 2px 木柱（左列受光、右列背光）
    x.fillStyle = '#22170f'; x.fillRect(px + 2, py, 1, T); x.fillRect(px + T - 3, py, 1, T);
    x.fillStyle = '#8a5c3c'; x.fillRect(px + 3, py, 2, T); x.fillRect(px + T - 5, py, 2, T);
    x.fillStyle = '#c99565'; x.fillRect(px + 3, py, 1, T); x.fillRect(px + T - 5, py, 1, T);
    // 4 根横档：每 4px 一根，顶面受光 / 档身 / 下方阴影；两端压在立柱上
    for (let i = 0; i < 4; i++) {
      const ry = py + 1 + i * 4;
      x.fillStyle = '#e3b081'; x.fillRect(px + 2, ry, T - 4, 1);
      x.fillStyle = '#b5835a'; x.fillRect(px + 2, ry + 1, T - 4, 1);
      x.fillStyle = '#3a2418'; x.fillRect(px + 2, ry + 2, T - 4, 1);
      x.fillStyle = '#553524'; x.fillRect(px + 4, ry + 1, 1, 1); x.fillRect(px + T - 5, ry + 1, 1, 1);   // 铆钉
    }
  }
  // 某格是不是「可见、可爬」的楼梯（隐藏中的梯子（Boss 战前）当墙用）
  function isStairAt(tx, ty) {
    return tileAt(tx, ty) === T_STAIRS && !(world.hiddenStairs && world.hiddenStairs.has(ty * MW + tx));
  }
  // Boss 击败后：把一格隐藏的梯子露出来（从 hiddenStairs 移除 → 可以爬；并把这格梯子画进烘焙好的地图画布）
  world.revealStair = function (tx, ty) {
    const k = ty * MW + tx;
    if (tileAt(tx, ty) !== T_STAIRS) return false;
    if (world.hiddenStairs) world.hiddenStairs.delete(k);
    if (world.canvas) {
      const x = world.canvas.getContext('2d');
      paintStairsTile(x, tx * T, ty * T, tx, ty);
      if (world.template === 'cave') { x.fillStyle = 'rgba(8,6,14,0.30)'; x.fillRect(tx * T, ty * T, T, T); }   // 和 cave 模板整图压暗一致
    }
    return true;
  };
  // 楼梯出口能不能站人（和圆石 stoneCanEnter 同一套判断：可走地面 / 高台；宝箱、大建筑不行）
  world.stairsExitOK = function (tx, ty) {
    if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) return false;
    const t = tileAt(tx, ty);
    if (t !== T_GRASS && t !== T_SAND && t !== T_DOCK && t !== T_MOSS && t !== T_CAVE_FLOOR && t !== T_DUNGEON_FLOOR && t !== T_SNOW && t !== T_HIGH) return false;
    if (world.chestTiles && world.chestTiles.has(ty * MW + tx)) return false;
    for (const hs of world.houses) if (tx >= hs.tx0 && tx <= hs.tx1 && ty >= hs.ty0 && ty <= hs.ty1) return false;
    for (const cs of world.castles) if (tx >= cs.tx0 && tx <= cs.tx1 && ty >= cs.ty0 && ty <= cs.ty1) return false;
    for (const ab of world.abbeys) if (tx >= ab.tx0 && tx <= ab.tx1 && ty >= ab.ty0 && ty <= ab.ty1) return false;
    for (const fo of world.fortresses) if (tx >= fo.tx0 && tx <= fo.tx1 && ty >= fo.ty0 && ty <= fo.ty1) return false;
    for (const dc of world.darkCastles) if (tx >= dc.tx0 && tx <= dc.tx1 && ty >= dc.ty0 && ty <= dc.ty1) return false;
    return true;
  };
  // 楼梯列的范围：从楼梯格 (tx,ty) 沿这一列上下找出连续的整段楼梯（top..bot），以及上下两端的出口（可站立地面 / 高台，没有就是 null）
  // 出口 { ty, y(出口格中心), z(落脚台面高度：高台 CLIFF_H / 地面 0) }
  world.stairsBounds = function (tx, ty) {
    let top = ty, bot = ty;
    while (top - 1 >= 1 && isStairAt(tx, top - 1)) top--;
    while (bot + 1 <= MH - 2 && isStairAt(tx, bot + 1)) bot++;
    const mkExit = (ety) => {
      if (ety < 1 || ety >= MH - 1 || !world.stairsExitOK(tx, ety)) return null;
      const t = tileAt(tx, ety);
      return { ty: ety, y: (ety + 0.5) * T, z: t === T_HIGH ? CLIFF_H : 0 };
    };
    return { top: top, bot: bot, topExit: mkExit(top - 1), botExit: mkExit(bot + 1) };
  };
  // 主角贴着楼梯准备进入楼梯状态：只查主角中心所在的这一列，朝 dir 方向紧挨着的那一行（主角所在格的上一行 / 下一行）是楼梯格，
  // 主角前缘已经贴到楼梯格边上（碰撞是按整步移动判定的，停住时离边最多差 1.6px）；主角站的那格本身要能站人（保证能原路走回去）
  world.findClimb = function (p, dir) {
    const tx = Math.floor(p.x / T);
    if (tx < 1 || tx >= MW - 1) return null;
    const cy = Math.floor(p.y / T);
    if (!world.stairsExitOK(tx, cy)) return null;
    const ty = cy + dir;
    if (ty < 1 || ty >= MH - 1 || !isStairAt(tx, ty)) return null;
    const edge = dir < 0 ? (ty + 1) * T : ty * T;   // 楼梯格朝向主角的那条边
    const front = dir < 0 ? (p.y - p.h / 2) : (p.y + p.h / 2);
    const gap = dir < 0 ? front - edge : edge - front;
    if (gap < -0.6 || gap > 4.5) return null;
    return { tx: tx, ty: ty };
  };

  // 洞穴顶部（d）：一整块连通区域画成纯黑岩顶 + 洞穴岩壁色的岩边（只描在不挨着洞穴顶部的边上）
  // 作为前景层参与 y 排序（和树一样）：北侧边缘向上多伸出一截屋檐，站在洞顶北侧的角色下半身会被它遮住。px, py 为包围框左上角屏幕坐标
  world.drawCaveCeiling = function (ctx, px, py, comp) {
    // 洞顶格：洞穴顶部 d，以及在可走地面南侧、渲染成洞顶的山洞格（两者连成一片，中间不描边）；
    // 地图外圈边界格（第 0 行 / 第 0 列 / 最后一行 / 最后一列）也当作洞顶：洞顶挨着地图边缘时不描边，直接和边缘的黑色连成一片
    const isCeil = (tx, ty) => {
      if (tx <= 0 || ty <= 0 || tx >= MW - 1 || ty >= MH - 1) return true;
      const t = tileAt(tx, ty);
      return t === T_CAVE_CEIL || (world.caveOpenCells && world.caveOpenCells.has(ty * MW + tx));
    };
    const cellXY = (c) => [px + (c.tx - comp.c0) * T, py + (c.ty - comp.r0) * T];
    const lipOf = (c) => !isCeil(c.tx, c.ty - 1);
    const rimL = (c) => !isCeil(c.tx - 1, c.ty);
    const rimR = (c) => !isCeil(c.tx + 1, c.ty);
    const rimD = (c) => !isCeil(c.tx, c.ty + 1);
    // 1) 黑体 + 南/西/东的岩边（西/东竖边从北侧伸出的黑体顶端开始，向上接到北侧棕色线）
    for (const c of comp.cells) {
      const [ox, oy] = cellXY(c);
      ctx.fillStyle = '#07070b';
      ctx.fillRect(ox, oy, T, T);
      // 带北侧光的山洞洞口格（openRuns G）在烘焙里已经画过黑体 + 北侧棕色线，这里只补黑体盖住下方特效，不再描侧/底边（保持原来烘焙的外观）
      const openG = world.caveOpenCells && world.caveOpenCells.has(c.ty * MW + c.tx);
      const rimTop = lipOf(c) ? oy - 5 : oy;
      if (!openG && rimD(c)) { ctx.fillStyle = '#4a3324'; ctx.fillRect(ox, oy + T - 2, T, 2); ctx.fillStyle = '#3a291c'; ctx.fillRect(ox, oy + T - 3, T, 1); }
      if (!openG && rimL(c)) { ctx.fillStyle = '#4a3324'; ctx.fillRect(ox, rimTop, 2, oy + T - rimTop); ctx.fillStyle = '#3a291c'; ctx.fillRect(ox + 2, rimTop, 1, oy + T - rimTop); }
      if (!openG && rimR(c)) { ctx.fillStyle = '#4a3324'; ctx.fillRect(ox + T - 2, rimTop, 2, oy + T - rimTop); ctx.fillStyle = '#3a291c'; ctx.fillRect(ox + T - 3, rimTop, 1, oy + T - rimTop); }
    }
    // 2) 北侧：黑色主体向北多伸出 5px（像树冠一样能遮住紧贴在洞顶北侧的角色下半身）+ 最外面一道 2px 棕色线（在所有洞顶/边线之后统一画，保证盖住下面相邻洞顶竖边伸到底线以下的尾巴）
    for (const c of comp.cells) {
      if (!lipOf(c)) continue;
      const [ox, oy] = cellXY(c);
      const exL = isCeil(c.tx - 1, c.ty) ? 3 : 0, exR = isCeil(c.tx + 1, c.ty) ? 3 : 0;
      ctx.fillStyle = '#07070b'; ctx.fillRect(ox - exL, oy - 5, T + exL + exR, 5);
      ctx.fillStyle = '#573e2c'; ctx.fillRect(ox - exL, oy - 7, T + exL + exR, 2);
    }
    // 3) 拐角接合：北侧有伸出的格子的西/东竖边在伸出那 5px 里再补一遍棕色，和北侧棕色线接成一体（拐角不留黑色缺口）
    for (const c of comp.cells) {
      if (!lipOf(c)) continue;
      if (world.caveOpenCells && world.caveOpenCells.has(c.ty * MW + c.tx)) continue;
      const [ox, oy] = cellXY(c);
      if (rimL(c)) { ctx.fillStyle = '#4a3324'; ctx.fillRect(ox, oy - 5, 2, 5); ctx.fillStyle = '#3a291c'; ctx.fillRect(ox + 2, oy - 5, 1, 5); }
      if (rimR(c)) { ctx.fillStyle = '#4a3324'; ctx.fillRect(ox + T - 2, oy - 5, 2, 5); ctx.fillStyle = '#3a291c'; ctx.fillRect(ox + T - 3, oy - 5, 1, 5); }
    }
  };

  // 上锁山洞开门动画时长（秒）：解锁后两扇木门向两侧滑开，播完才变成打开的山洞洞口
  const LOCK_OPEN_T = 0.6;
  world.LOCK_OPEN_T = LOCK_OPEN_T;
  // 上锁的山洞（L）：
  //   锁着：整块画成一扇木门（深色门框 + 竖木板 + 木板缝/木纹 + 上下铁箍铆钉），门正中一把锁（锁梁 + 金色锁体 + 钥匙孔）；
  //         宽高都 ≥2 格（2×2 叠放）时锁上多长两只牛角，暗示后面是 boss 房
  //   开门动画（animT 为已播时长 0..LOCK_OPEN_T）：门扇从中间分成左右两半，向两侧滑进门框后面（锁和牛角各随一半门扇移开），露出里面的洞口
  //   解锁后：画成打开的山洞洞口（木门框 + 靠在左门柱里的敞开门板 + 纯黑洞内 + 深色门槛），不再往南侧投射光线
  // px, py 为整块左上角屏幕坐标；comp: { c0, c1, r0, r1, horn }；unlocked: 是否已解锁；animT: 开门动画已播时长（秒；没在播动画时为 null/undefined）
  world.drawLockedCave = function (ctx, px, py, comp, unlocked, animT) {
    const W = (comp.c1 - comp.c0 + 1) * T, H = (comp.r1 - comp.r0 + 1) * T;
    const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
    const bx = 2, by = 2, bw = W - 4, bh = H - 4;
    const cx = Math.round(W / 2), cy = Math.round(H / 2);
    // ---- 木门门扇（门板 + 木板缝/木纹 + 铁箍铆钉 + 正中锁 / 牛角）：关着和开门动画共用 ----
    const drawDoorBody = () => {
      P(bx, by, bw, bh, '#8a5a3c');                   // 门板底色
      P(bx, by, bw, 1, '#a56b45');                    // 门板上沿受光
      for (let x = bx + 5; x < bx + bw; x += 6) P(x, by, 1, bh, '#6b4630');   // 竖向木板缝
      for (let i = 0; i < bw; i += 9) {               // 木纹
        const gx = bx + 2 + ((i * 7 + 3) % Math.max(1, bw - 4));
        const gy = by + 3 + ((i * 5 + 1) % Math.max(1, Math.round(bh * 0.3)));
        P(gx, gy, 1, Math.min(4, Math.round(bh * 0.25)), '#7a4e33');
      }
      // 上下两道铁箍 + 铆钉
      const bandOff = Math.max(2, Math.round(bh * 0.16));
      for (const byy of [by + bandOff, by + bh - 2 - bandOff]) {
        P(bx, byy, bw, 2, '#4a556c');
        P(bx, byy, bw, 1, '#8a97b0');
        for (let x = bx + 2; x < bx + bw - 1; x += 6) P(x, byy + 1, 1, 1, '#c9d4e6');
      }
      // ---- 锁（门正中）----
      const lx = cx - 5, ly = cy - 5;
      if (comp.horn) {
        // 牛角：从锁的左右上角向上外侧翘起（骨白色 + 深色描边）
        const hornArt = ['kk....', 'kHk...', '.kHk..', '.kHHk.', '..kHHk', '..kkkk'];
        for (let r = 0; r < hornArt.length; r++) {
          for (let c = 0; c < hornArt[r].length; c++) {
            const ch = hornArt[r][c];
            if (ch === '.') continue;
            const col = ch === 'k' ? '#2a1c13' : '#efe3c8';
            P(lx - 2 + c, ly - 2 + r, 1, 1, col);
            P(lx + 11 - c, ly - 2 + r, 1, 1, col);
          }
        }
      }
      // 锁梁（倒 U 形钢环）
      P(lx + 3, ly, 4, 1, '#2a1c13');
      P(lx + 2, ly + 1, 1, 3, '#2a1c13');
      P(lx + 7, ly + 1, 1, 3, '#2a1c13');
      P(lx + 2, ly + 1, 1, 1, '#c9d4e6');
      P(lx + 3, ly + 1, 4, 1, '#8a97b0');
      P(lx + 3, ly + 2, 1, 2, '#8a97b0');
      P(lx + 6, ly + 2, 1, 2, '#8a97b0');
      P(lx + 7, ly + 1, 1, 1, '#8a97b0');
      // 锁体（金色：左上受光、右下压暗）+ 钥匙孔
      P(lx + 1, ly + 3, 8, 7, '#2a1c13');
      P(lx + 2, ly + 4, 6, 5, '#e8c24a');
      P(lx + 2, ly + 4, 6, 1, '#ffcd75');
      P(lx + 2, ly + 8, 6, 1, '#a87f2a');
      P(lx + 7, ly + 5, 1, 3, '#a87f2a');
      P(lx + 4, ly + 6, 2, 3, '#2a1c13');
    };
    // ---- 打开的山洞洞口：木门框 + 靠在左侧门柱里的敞开门板 + 洞内纯黑 + 深色门槛（不再往南侧投射光线）----
    const drawOpenCave = () => {
      P(0, 0, W, H, '#07070b');                         // 洞内纯黑
      P(0, 0, 2, H, '#5c3c28'); P(0, 0, 1, H, '#8a5a3c');           // 左门柱
      P(W - 2, 0, 2, H, '#5c3c28'); P(W - 1, 0, 1, H, '#4a2f1f');   // 右门柱
      P(0, 0, W, 2, '#5c3c28'); P(0, 0, W, 1, '#8a5a3c');           // 门楣
      P(2, 2, 3, H - 2, '#7a4e33'); P(2, 2, 3, 1, '#a56b45'); P(4, 2, 1, H - 2, '#5c3c28');   // 敞开的门板（贴在左侧门柱内）
      P(1, H - 2, W - 2, 2, '#3a2418');                 // 深色门槛
    };
    if (!unlocked) {
      if (animT == null) {
        // ---- 木门（锁着，静止）----
        P(0, 0, W, H, '#3a2418');                       // 外框（深棕）
        P(1, 1, W - 2, H - 2, '#5c3c28');               // 内框
        drawDoorBody();
        return;
      }
      // ---- 开门动画：门扇分成左右两半向两侧滑进门框后面（先快后慢），锁和牛角各随一半门扇移开 ----
      const t = Math.max(0, Math.min(1, animT / LOCK_OPEN_T));
      const e = 1 - (1 - t) * (1 - t);
      const d = Math.round(e * (bw / 2 + 2));
      drawOpenCave();
      ctx.save();   // 左半扇：只画门板左半截的内容，向左滑出左半格（右边缘往左收，露出后面的黑洞）
      ctx.beginPath(); ctx.rect(px + bx, py + by, cx - bx, bh); ctx.clip();
      ctx.translate(-d, 0);
      ctx.beginPath(); ctx.rect(px + bx, py + by, cx - bx, bh); ctx.clip();
      drawDoorBody();
      ctx.restore();
      ctx.save();   // 右半扇：只画门板右半截的内容，向右滑出右半格（左边缘往右收）
      ctx.beginPath(); ctx.rect(px + cx, py + by, bx + bw - cx, bh); ctx.clip();
      ctx.translate(d, 0);
      ctx.beginPath(); ctx.rect(px + cx, py + by, bx + bw - cx, bh); ctx.clip();
      drawDoorBody();
      ctx.restore();
      return;
    }
    // ---- 解锁后：打开的山洞洞口（不往南侧投射光线）----
    drawOpenCave();
  };

  // ---------------- 山峰（雪峰 V / 山地 N）：4 邻接相连的山峰格（前后左右都算）合成一整座山 ----------------
  // world.peaks 里每个元素是一个连通块（包围框 c0..c1 × r0..r1，最多可到 9×9 等大块），整块一起绘制：
  // 整个包围框是一堵「高台侧壁同色」的棕色岩壁，顶部是圆润起伏的山脊（无积雪）；靠受光 / 背光 + 离山脊远近的明暗层次做出体积感。
  world.drawPeakCluster = function (ctx, px, py, comp) {
    const W = (comp.c1 - comp.c0 + 1) * T, H = (comp.r1 - comp.r0 + 1) * T;
    // 山地：整座山连同最下面一格的崖壁一起画（岩体同色调、同纹理一路接到底），不依赖烘焙崖壁 → 山峰与底部没有断层
    const SKIRT = comp.cliffBase ? T : 0;
    const HH = H + SKIRT;
    // 山体包围框里 / 山脚崖壁上嵌着楼梯（s）：抠掉这些格子，让底图上烘焙的楼梯露出来
    const holes = comp.holes || [];
    let clipped = false;
    if (holes.length) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px - 20, py - 110, W + 40, HH + 130);
      for (const h of holes) ctx.rect(px + h.x * T, py + h.y * T, T, T);
      ctx.clip('evenodd');
      clipped = true;
    }
    const seed = ((comp.seed || 1) * 2654435761) >>> 0;
    // 山顶高出最上行的像素：单格 18，越宽越高（上限 72）；不在北边缘时最高不超出地图上边界
    // 贴着地图北边缘（第 0 行是不可编辑的边界墙，放在第 1 行就算贴北边）：不画山顶，山体（山顶→山腰整段）直接向上延伸到地图上边界外
    const Afull = Math.max(14, Math.min(72, 18 + Math.round((W - T) * 0.42)));
    const NA = comp.r0 <= 1;
    const TOPEXT = NA ? comp.r0 * T : 0;
    const A = NA ? Afull : Math.max(14, Math.min(Afull, comp.r0 * T - 2));
    const rnd = (i) => { const v = Math.sin(seed * 0.0001 + i * 12.9898) * 43758.5453; return v - Math.floor(v); };
    // 圆顶山包形状（smoothstep：顶部斜率为 0，顶是圆的不是尖的）
    const pshape = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    // 山顶峰：窄的（单格 / 两格）是一个圆顶山包；宽的（≥3 格）是 2~3 个高低不同的圆顶连成一道山脊（鞍部相连，仍是同一座山）
    // 每个峰 [中心 x, 高度, 左坡半径, 右坡半径]（左右坡不等长 → 山形不对称、有陡有缓，更像真山）
    const peaks = [];
    if (W <= 24) {
      const rr = Math.max(1, (W - 1) / 2);
      peaks.push([(W - 1) / 2, A, rr, rr]);
    } else {
      const npk = W >= 104 ? 3 : 2;
      const fr = npk === 3 ? [0.24, 0.52, 0.79] : [0.33, 0.68];
      const hf = npk === 3 ? [0.72, 1, 0.82] : [0.85, 1];
      for (let i = 0; i < npk; i++) {
        const pxx = W * (fr[i] + (rnd(i + 1) - 0.5) * 0.05);
        const hgt = Math.min(A, A * (hf[i] + (rnd(i + 11) - 0.5) * 0.08));
        peaks.push([pxx, hgt, W * 0.54 * (0.84 + rnd(i + 21) * 0.3), W * 0.54 * (0.84 + rnd(i + 31) * 0.3)]);
      }
    }
    // 山脊上的岩尖 / 副峰（参考图那种嶙峋的岩石轮廓）：从山坡上支起的小石刺
    const spires = [];
    const nsp = W <= 24 ? 1 : Math.max(2, Math.round(W / 32));
    for (let k = 0; k < nsp; k++) {
      const sx = W * ((k + 0.5) / nsp + (rnd(k + 41) - 0.5) * 0.2);
      spires.push([sx, A * (0.36 + rnd(k + 51) * 0.26), 2.6 + rnd(k + 61) * 2.6]);
    }
    const tops = new Array(W), domPeak = new Array(W);
    for (let x = 0; x < W; x++) {
      let h = 0, bi = 0;
      for (let i = 0; i < peaks.length; i++) {
        const pk = peaks[i];
        const rad = x < pk[0] ? pk[2] : pk[3];
        const v = 1 - Math.abs(x - pk[0]) / rad;
        const hh = pk[1] * pshape(v);
        if (hh > h + 0.001) { h = hh; bi = i; }
      }
      for (const sp of spires) {
        const v = 1 - Math.abs(x - sp[0]) / sp[2];
        if (v > 0) h = Math.max(h, sp[1] * Math.pow(v, 0.85));
      }
      domPeak[x] = bi;
      if (W > 24) {
        h *= Math.min(1, x / 7, (W - 1 - x) / 7);                                   // 两端 7px 内斜落到台面角上
        if (x > 1 && x < W - 2) {
          const hsh = (((x * 73856093) ^ ((seed + 17) * 19349663)) >>> 0) % 100;
          h += (hsh / 100 - 0.42) * 2.4;                                            // 锯齿状岩石起伏
        }
      }
      tops[x] = -Math.round(Math.max(0, h));
    }
    if (NA) for (let x = 0; x < W; x++) tops[x] = -TOPEXT;   // 贴北边：没有山脊轮廓，整宽岩体一直顶到地图上沿（上方越界部分被画布裁掉）
    // 东西两侧轮廓：按岩层做台阶式内收 / 岩石突起，但相邻两行最多移动 1px；山脚最后 4 行逐渐收回格内，
    // 避免岩层分段交界处一次跳 2~3px、或者山脚突然归零，导致山体侧边看起来缺了一块 / 不连续。
    const inL = new Array(H).fill(0), inR = new Array(H).fill(0);
    if (W > 24) {
      let y0 = NA ? 3 : Math.max(5, Math.round(A * 0.35)), iL = 0, iR = 0, kk = 0;
      while (y0 < H - 3) {
        const seg = 4 + Math.floor(rnd(kk + 100) * 8);
        iL = Math.max(-3, Math.min(4, iL + Math.round((rnd(kk + 110) - 0.5) * 4)));
        iR = Math.max(-3, Math.min(4, iR + Math.round((rnd(kk + 120) - 0.5) * 4)));
        for (let y = y0; y < Math.min(H - 3, y0 + seg); y++) { inL[y] = iL; inR[y] = iR; }
        y0 += seg;
        kk++;
      }
      // 分段目标改为逐行限制移动量：交界处不再整块横向错位
      for (let y = 1; y < H; y++) {
        inL[y] = Math.max(inL[y - 1] - 1, Math.min(inL[y - 1] + 1, inL[y]));
        inR[y] = Math.max(inR[y - 1] - 1, Math.min(inR[y - 1] + 1, inR[y]));
      }
      // 最下面 4 行从上一个轮廓值平滑收回到格内（0），崖壁与山体连成一体
      const taper = 4;
      const baseL = inL[H - taper - 1], baseR = inR[H - taper - 1];
      for (let j = 1; j <= taper; j++) {
        const y = H - taper - 1 + j;
        const t = (taper - j) / taper;
        inL[y] = Math.round(baseL * t);
        inR[y] = Math.round(baseR * t);
      }
    }
    const rowL = new Array(HH), rowR = new Array(HH);
    for (let y = 0; y < HH; y++) {
      const yy = Math.min(y, H - 1);
      rowL[y] = inL[yy];
      rowR[y] = W - 1 - inR[yy];
    }
    // 每列山脊下方留出多少像素不做岩块斑块（保持脊线干净）+ 起伏
    const rimD = new Array(W);
    for (let x = 0; x < W; x++) rimD[x] = 7 + ((x * 3 + seed) & 3);
    // 明暗分界：按该列所属山峰的中轴分左右（迎光左亮、背光右暗），交界随高度左右抖动，做成岩石折线（不出现一条笔直的中缝）
    const litAt = (x, y) => {
      const xc = Math.max(0, Math.min(W - 1, x));
      const pkx = peaks[domPeak[xc]][0];
      const wob = ((y * 7 + (seed & 63)) % 5 - 2) * 0.7;
      return x < pkx + wob;
    };
    const inside = (x, y) => {
      if (y >= HH) return false;
      if (y < 0) return x >= 0 && x <= W - 1;      // 山脊高出包围框上沿的部分（y<0）：不做两侧台阶
      return x >= rowL[y] && x <= rowR[y];
    };
    // 1) 岩体底色：无积雪；立体感来自「受光 / 背光 × 离山脊远近」的明暗层次（脊顶受光棱最亮 → 往下渐暗；左侧受光、右侧背光）
    for (let x = -3; x < W + 3; x++) {
      const xc = Math.max(0, Math.min(W - 1, x));
      const ty0 = tops[xc];
      for (let y = ty0; y <= HH - 1; y++) {
        if (!inside(x, y)) continue;
        const depth = y - ty0 + (NA ? 14 : 0);   // 贴北边的山：地图上沿处当作已经下到山腰（离（地图外的）山脊 14px），不会出现脊顶亮棱
        const lit = litAt(x, y);
        let col;
        if (depth <= 2) col = lit ? '#c99565' : '#a0704a';                 // 脊顶受光棱
        else if (depth <= 13) col = lit ? '#b5835a' : '#8a5c3c';            // 近山脊亮面
        else if (depth <= HH * 0.58) col = lit ? '#a2704a' : '#7a5033';     // 山腰
        else col = lit ? '#8a5c3c' : '#66432c';                             // 山脚渐暗
        if (SKIRT && y >= HH - 3) col = lit ? '#7f5536' : '#5a3b26';        // 最底下几行压暗收脚
        ctx.fillStyle = col;
        ctx.fillRect(px + x, py + y, 1, 1);
      }
    }
    // 2) 岩面块状明暗（不规则岩块，只画在离山脊 7px 以下的岩体上；同色系微调，不打乱明暗层次）
    const nPatch = Math.round((W * HH) / 150);
    for (let i = 0; i < nPatch; i++) {
      const rx = Math.floor(rnd(i * 3 + 20) * W);
      const ry = Math.floor(rnd(i * 3 + 21) * HH);
      const rw = 3 + Math.floor(rnd(i * 3 + 22) * 5), rh = 2 + Math.floor(rnd(i * 3 + 23) * 3);
      const kind = rnd(i * 3 + 24);
      for (let x = rx; x < Math.min(W, rx + rw); x++) {
        const top = Math.max(ry, tops[x] + rimD[x] + 2);
        const bot = Math.min(HH - 2, ry + rh);
        if (bot < top) continue;
        const lit = litAt(x, top);
        ctx.fillStyle = kind < 0.5 ? (lit ? '#8f6039' : '#68462d') : (lit ? '#b5835a' : '#875a39');
        for (let y = top; y <= bot; y++) if (inside(x, y)) ctx.fillRect(px + x, py + y, 1, 1);
      }
    }
    // 2.5) 岩石折面棱线：每个峰从山脊向两侧斜下延伸的岩棱（受光面深一档、背光面更深），把山体分成受光 / 背光折面，更有体积感
    for (let i = 0; i < peaks.length; i++) {
      const pk = peaks[i];
      for (const side of [-1, 1]) {
        const rr = side < 0 ? pk[2] : pk[3];
        for (const frac of [0.27, 0.58]) {
          const fr2 = frac + (rnd(i * 7 + (side + 1) * 3 + 5) - 0.5) * 0.1;
          const x0 = Math.max(1, Math.min(W - 2, Math.round(pk[0] + side * rr * fr2)));
          const y0 = NA ? -TOPEXT + 4 : Math.max(0, tops[x0] + 3);
          const yEnd = Math.min(HH - 2, y0 + Math.round((HH - y0) * 0.74));   // 岩棱只画到山腰偏下，山脚留整块岩壁
          for (let y = y0; y < yEnd; y++) {
            const t = (y - y0) / Math.max(1, HH - 2 - y0);
            const xx = Math.round(x0 + side * t * rr * 0.42 + (((y * 7 + seed) % 3) - 1) * 0.6);
            if (xx >= 0 && xx < W && inside(xx, y)) {
              ctx.fillStyle = litAt(xx, y) ? '#6f4a2f' : '#4a3020';
              ctx.fillRect(px + xx, py + y, 1, 1);
            }
          }
        }
      }
    }
    // 3) 竖向裂缝
    const nCrack = Math.max(1, Math.round(W / 56));
    for (let i = 0; i < nCrack; i++) {
      let cx2 = Math.floor(((i + 0.5) / nCrack) * W + (rnd(i + 60) - 0.5) * 10);
      cx2 = Math.max(2, Math.min(W - 3, cx2));
      let cy2 = Math.max(tops[cx2] + rimD[cx2] + 3, Math.floor(rnd(i + 70) * H * 0.4 + 4));
      const len = 6 + Math.floor(rnd(i + 80) * 9) + (SKIRT ? 4 : 0);
      ctx.fillStyle = '#553524';
      for (let k = 0; k < len && cy2 < HH - 2; k++) {
        if (inside(cx2, cy2)) ctx.fillRect(px + cx2, py + cy2, 1, 1);
        if (k % 3 === 2) {
          if (inside(cx2 + 1, cy2)) ctx.fillRect(px + cx2 + 1, py + cy2, 1, 1);
          cx2 += rnd(i * 9 + k) < 0.5 ? 1 : -1;
        }
        cx2 = Math.max(1, Math.min(W - 2, cx2));
        cy2++;
      }
    }
    // 4) 山脊轮廓（顶边 1px 深棕）+ 外侧陡坡补描（贴北边时没有山脊，不画）
    if (!NA) {
      for (let x = 0; x < W; x++) {
        const ty0 = tops[x];
        ctx.fillStyle = '#3a2418';
        ctx.fillRect(px + x, py + ty0 - 1, 1, 1);
        const tL = x > 0 ? tops[x - 1] : 99, tR = x < W - 1 ? tops[x + 1] : 99;
        if (tL > ty0 + 1) ctx.fillRect(px + x - 1, py + ty0, 1, 1);
        if (tR > ty0 + 1) ctx.fillRect(px + x + 1, py + ty0, 1, 1);
      }
    }
    // 两侧轮廓：每一行贴着左右边界的像素描 1px 深棕（台阶 / 岩突的轮廓线）
    ctx.fillStyle = '#3a2418';
    for (let y = NA ? -TOPEXT : 0; y < HH; y++) {
      ctx.fillRect(px + (y < 0 ? 0 : rowL[y]), py + y, 1, 1);
      ctx.fillRect(px + (y < 0 ? W - 1 : rowR[y]), py + y, 1, 1);
    }
    // 山地山脚崖壁上嵌入的山洞拱门（和烘焙的普通洞口同款）；横向相邻的合并成更宽的洞口，竖直叠放的拼成更高的洞口
    if (SKIRT && comp.caves && comp.caves.length) {
      const byRow = new Map();
      for (const cv of comp.caves) {
        if (!byRow.has(cv.y)) byRow.set(cv.y, []);
        byRow.get(cv.y).push(cv.x);
      }
      const runs = [];
      for (const [yy, xs] of byRow) {
        xs.sort((a, b) => a - b);
        let s = 0;
        while (s < xs.length) {
          let e2 = s;
          while (e2 + 1 < xs.length && xs[e2 + 1] === xs[e2] + T) e2++;
          runs.push({ y0: yy, y1: yy, x0: xs[s], n: e2 - s + 1 });
          s = e2 + 1;
        }
      }
      runs.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
      const merged = [];
      for (const r of runs) {
        const prev = merged.find((d) => d.x0 === r.x0 && d.n === r.n && d.y1 === r.y0 - T);
        if (prev) prev.y1 = r.y1; else merged.push(r);
      }
      for (const r of merged) paintCaveMouth(ctx, px + r.x0, py + r.y0, r.n * T, r.y1 - r.y0 + T);
    }
    // 5) 底边收边（山地的崖壁已经和山体画成一体，底边就在整块最下面；雪峰山脚直接在地面上投一条阴影）
    ctx.fillStyle = '#5c3c28';
    ctx.fillRect(px, py + HH - 1, W, 1);
    if (SKIRT) {
      ctx.fillStyle = '#3a2418';
      ctx.fillRect(px, py + HH - 2, W, 1);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(px + 1, py + HH, W - 2, 2);
    }
    // 6) 山脚草丛（参考图山脚的一带绿地）：左右两脚各一丛 + 沿底边零星几簇，避开山洞拱门
    const nearCave = (x0, x1) => (comp.caves || []).some((cv) => x1 >= cv.x - 9 && x0 <= cv.x + T + 9);
    const tufts = [];
    if (W > 24) {
      const twL = 9 + Math.floor(rnd(71) * 6), twR = 9 + Math.floor(rnd(72) * 6);
      if (!nearCave(0, twL)) tufts.push([0, twL, 3]);
      if (!nearCave(W - twR, W - 1)) tufts.push([W - twR, twR, 3]);
      const nt = Math.max(1, Math.round(W / 60));
      for (let k = 0; k < nt; k++) {
        const tx0 = Math.round(W * (0.22 + 0.56 * rnd(k + 73)));
        const tw = 4 + Math.floor(rnd(k + 83) * 4);
        if (!nearCave(tx0, tx0 + tw)) tufts.push([tx0, tw, 2]);
      }
    } else if (!nearCave(0, W - 1)) {
      tufts.push([0, 3, 2], [W - 3, 3, 2]);
    }
    for (const tf of tufts) {
      const tx0 = Math.max(0, Math.min(W - 1, tf[0])), tw = Math.max(2, Math.min(W - tx0, tf[1])), th = tf[2];
      for (let i = 0; i < tw; i++) {
        const k = Math.sin((i / Math.max(1, tw - 1)) * Math.PI);
        const hh2 = Math.max(1, Math.round(k * th));
        for (let j = 0; j <= hh2; j++) {
          ctx.fillStyle = j === hh2 ? '#4fa36a' : (j === 0 ? '#28603a' : '#368052');
          ctx.fillRect(px + tx0 + i, py + HH - 1 - j, 1, 1);
        }
      }
    }
    if (clipped) ctx.restore();
  };

  // 巨岩：px, py 为所在格左上角的屏幕坐标（精灵 16x24，底边与格子底边对齐，向上高出 8px）
  world.drawBoulder = function (ctx, px, py) {
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(px + 1, py + 12, 14, 3);
    ctx.fillRect(px + 3, py + 11, 10, 5);
    ctx.drawImage(G.SPR.boulder.img, px, py - 8);
  };

  // 鸟人石像（O）/ 破损鸟人石像（Q）：取 js/npcs.js 里鸟人族（birdman）的精灵帧，换成棕色石材配色 + 石纹：
  // 顶面受光加亮、底面压暗、石面颗粒噪点、几道裂纹；破损版把画面左侧翅膀敲掉外半截（锯齿断口）、头部右上角（右羽冠 + 右眼上方）敲掉一块，断口描深色边
  const STONE_COL = { k: [38, 28, 21], w: [212, 200, 174], n: [188, 162, 128], g: [140, 114, 86], G: [94, 74, 54], y: [172, 142, 104], o: [120, 94, 68] };
  const STONE_CRACK = [[16, 5], [15, 6], [14, 7], [13, 8], [9, 7], [9, 8], [8, 9], [8, 10], [7, 13], [7, 14]];
  function stoneGrid(src, broken) {
    const rows = src.map((r) => r.split(''));
    if (!rows.length) return rows;
    if (broken) {
      const H = rows.length, W = rows[0].length, removed = [];
      const clear = (y, x0, x1) => {
        for (let x = x0; x <= x1; x++) if (y >= 0 && y < H && x >= 0 && x < W && rows[y][x] !== '.') { rows[y][x] = '.'; removed.push([x, y]); }
      };
      clear(4, 0, 2); clear(5, 0, 2); clear(6, 0, 1); clear(7, 0, 1); clear(8, 0, 2); clear(9, 0, 3);   // 左翅敲掉外半截
      clear(0, 10, 11); clear(1, 9, 12); clear(2, 9, 12); clear(3, 10, 12); clear(4, 10, 12); clear(5, 11, 12);   // 头部右上角
      for (const [rx, ry] of removed) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = rx + dx, ny = ry + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if ('wngGyo'.indexOf(rows[ny][nx]) >= 0) rows[ny][nx] = 'k';   // 断口描边
        }
      }
    }
    return rows.map((r) => r.join(''));
  }
  function bakeStone(rows) {
    const H = rows.length, W = rows[0].length;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const isFill = (xx, yy) => yy >= 0 && yy < H && xx >= 0 && xx < W && rows[yy][xx] !== '.' && rows[yy][xx] !== 'k';
    for (let y = 0; y < H; y++) {
      for (let xx = 0; xx < W; xx++) {
        const ch = rows[y][xx], base = STONE_COL[ch];
        if (!base) continue;
        let r = base[0], g = base[1], b = base[2];
        if (ch !== 'k') {
          if (!isFill(xx, y - 1)) { r += 18; g += 16; b += 14; }
          if (!isFill(xx, y + 1)) { r -= 16; g -= 14; b -= 12; }
          const hs = ((xx * 37 + y * 91 + xx * y * 13) % 11) - 5;
          r += hs; g += hs; b += hs;
          if (STONE_CRACK.some((p) => p[0] === xx && p[1] === y)) { r -= 48; g -= 42; b -= 36; }
        }
        x.fillStyle = 'rgb(' + Math.max(0, Math.min(255, r)) + ',' + Math.max(0, Math.min(255, g)) + ',' + Math.max(0, Math.min(255, b)) + ')';
        x.fillRect(xx, y, 1, 1);
      }
    }
    return c;
  }
  const STATUE_IMG = { normal: null, broken: null };
  {
    const bm = (window.NPCS || []).find((n) => n.id === 'birdman');
    const src = (bm && bm.frames && bm.frames[0]) || [];
    if (src.length) {
      STATUE_IMG.normal = bakeStone(stoneGrid(src, false));
      STATUE_IMG.broken = bakeStone(stoneGrid(src, true));
    }
  }
  // px, py 为所在格左上角的屏幕坐标（精灵 18x16，比格子宽 2px、水平居中；底边与格子底边对齐）
  world.drawStatue = function (ctx, px, py, broken) {
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(px + 1, py + 12, 14, 3);
    ctx.fillRect(px + 3, py + 11, 10, 5);
    const img = broken ? STATUE_IMG.broken : STATUE_IMG.normal;
    if (img) ctx.drawImage(img, px - 1, py);
    if (broken) {
      // 脚边掉的碎石（断掉的翅膀 / 头部碎块）
      ctx.fillStyle = '#8a6c50'; ctx.fillRect(px + 1, py + 13, 3, 2); ctx.fillRect(px + 13, py + 14, 2, 2);
      ctx.fillStyle = '#5e4a36'; ctx.fillRect(px + 1, py + 15, 3, 1); ctx.fillRect(px + 13, py + 15, 2, 1);
      ctx.fillStyle = '#b69876'; ctx.fillRect(px + 2, py + 13, 1, 1); ctx.fillRect(px + 13, py + 14, 1, 1);
    }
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

  // 修道院：px, py 为 13×9 占地区域左上角的屏幕坐标（208×144，程序化绘制：左侧钟楼尖顶 + 金色十字架 + 铜钟、右侧小塔、红色瓦顶主殿、玫瑰窗、彩色玻璃长窗、拱形木门）
  world.drawAbbey = function (ctx, px, py, t) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
    // 砌石墙：底色 + 左/上受光 + 右/下阴影 + 错缝石缝 + 零星亮斑
    const stone = (x, y, w, h, base, hi, lo) => {
      R(x, y, w, h, base);
      R(x, y, 2, h, hi);
      R(x + w - 2, y, 2, h, lo);
      R(x, y, w, 1, hi);
      R(x, y + h - 2, w, 2, lo);
      ctx.fillStyle = lo;
      for (let yy = y + 6; yy < y + h - 2; yy += 6) {
        ctx.fillRect(px + x + 1, py + yy, w - 2, 1);
        for (let xx = x + 4 + (((yy / 6) | 0) % 2) * 5; xx < x + w - 4; xx += 10) ctx.fillRect(px + xx, py + yy, 1, Math.min(5, y + h - 2 - yy));
      }
      for (let yy = y + 2; yy < y + h - 4; yy += 6) {
        for (let xx = x + 3; xx < x + w - 6; xx += 7) if (((xx * 7 + yy * 13) & 7) === 0) R(xx, yy, 3, 1, hi);
      }
    };
    // 坡屋顶：屋脊 (cx, yTop) → 檐口 (yBot, 半宽 hwBot)，逐行画瓦片
    const roof = (cx, yTop, yBot, hwBot, base, hi, lo, ridge) => {
      const n = Math.max(1, yBot - yTop);
      for (let y = yTop; y <= yBot; y++) {
        const k = (y - yTop) / n;
        const hw = Math.round(hwBot * k);
        const xl = cx - hw, xr = cx + hw;
        R(xl, y, xr - xl + 1, 1, base);
        R(xl, y, 1, 1, '#2a1a16');
        R(xr, y, 1, 1, '#2a1a16');
        if (hw > 1) {
          R(xl + 1, y, Math.max(1, Math.round(hw * 0.9)), 1, hi);
          R(cx + Math.round(hw * 0.35), y, Math.max(1, Math.round(hw * 0.65)), 1, lo);
        }
        if ((y - yTop) % 4 === 3 && hw > 2) { R(xl + 1, y, hw * 2 - 1, 1, lo); }
        else if ((y - yTop) % 4 === 1 && hw > 3) {
          for (let xx = xl + 3 + ((((y - yTop) / 4) | 0) % 2) * 4; xx < xr - 2; xx += 8) R(xx, y, 1, 2, lo);
        }
      }
      R(cx - 1, yTop - 1, 3, 2, ridge);
      R(cx - hwBot - 1, yBot + 1, hwBot * 2 + 3, 2, '#2a1a16');
    };
    // 拱形（上半圆、下半直）：用于钟楼开口 / 彩窗 / 大门
    const arch = (x, y, w, h, col) => {
      const r = w >> 1;
      ctx.fillStyle = col;
      for (let yy = 0; yy < h; yy++) {
        let hw2 = r;
        if (yy < r) { const k = (yy + 0.5) / r; hw2 = Math.round(r * Math.sqrt(1 - (1 - k) * (1 - k))); }
        hw2 = Math.max(0, Math.min(r, hw2));
        ctx.fillRect(px + x + r - hw2, py + y + yy, hw2 * 2 + (w & 1), 1);
      }
    };
    // 拱形彩窗：石框 + 彩色玻璃 + 窗棂
    const lancet = (x, y, w, h) => {
      arch(x - 2, y - 2, w + 4, h + 2, '#5a554a');
      arch(x - 1, y - 1, w + 2, h + 1, '#bdb6a4');
      arch(x, y, w, h, '#3a352e');
      const r = w >> 1;
      const cols = ['#3b5dc9', '#b13e53', '#ffcd75', '#257179', '#8fd8ff', '#6a4fc9'];
      for (let yy = 0; yy < h; yy++) {
        let hw2 = r;
        if (yy < r) { const k = (yy + 0.5) / r; hw2 = Math.round(r * Math.sqrt(1 - (1 - k) * (1 - k))); }
        hw2 = Math.max(0, Math.min(r, hw2));
        const x0 = r - hw2, ww = hw2 * 2 + (w & 1);
        for (let xx = 0; xx < ww; xx++) {
          const gx = x0 + xx;
          if (gx === r) continue;   // 中梃留空（透出深色框）
          let col = cols[(((gx / 3) | 0) + (((yy / 4) | 0) * 2)) % 6];
          if (((gx + yy) % 5) === 0) col = '#fff0b0';
          R(x + gx, y + yy, 1, 1, col);
        }
      }
      const bars = Math.max(1, Math.round(h / 14));
      for (let b = 1; b <= bars; b++) {
        const by = Math.round((h * b) / (bars + 1));
        R(x + 1, y + by, w - 2, 1, '#3a352e');
      }
    };

    // 地面阴影（在建筑两侧露出）
    R(0, 139, 208, 5, 'rgba(0,0,0,0.30)');
    R(2, 142, 204, 2, 'rgba(0,0,0,0.22)');

    // 1) 主殿：红瓦坡顶 + 石墙 + 檐下阴影 + 扶壁柱
    roof(104, 30, 66, 47, '#a64a3a', '#cf6c52', '#6c2a22', '#ef9a6a');
    stone(57, 68, 95, 76, '#8f8a7c', '#bdb6a4', '#5a554a');
    R(57, 68, 95, 3, 'rgba(30,20,16,0.35)');
    for (const bx of [59, 143]) { stone(bx, 76, 5, 66, '#9a9484', '#cfc8b4', '#5a554a'); R(bx - 1, 74, 7, 2, '#bdb6a4'); }

    // 2) 右侧小塔：灰蓝石板尖顶 + 亮着暖光的圆窗 + 长条彩窗
    roof(176, 22, 62, 27, '#4e5a70', '#6f7f9a', '#333c50', '#8b9bb4');
    stone(150, 64, 52, 80, '#948e7e', '#c2baa8', '#5a554a');
    R(148, 63, 56, 3, '#bdb6a4'); R(148, 66, 56, 1, '#5a554a');
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 8) continue;
      const col = d > 6.5 ? (dx + dy < 0 ? '#c2baa8' : '#5a554a') : (d > 5 ? '#3a352e' : (d < 2 ? '#fff0b0' : ((dx + dy * 2) & 2 ? '#ffcd75' : '#ef9a4a')));
      R(176 + dx, 88 + dy, 1, 1, col);
    }
    lancet(170, 106, 12, 28);

    // 3) 左侧钟楼：石板尖顶 + 金色十字架 + 钟室铜钟 + 腰线 + 小窗 + 修士小门
    roof(36, 10, 44, 27, '#465268', '#687892', '#2c3548', '#8b9bb4');
    R(35, 1, 2, 11, '#e8c060'); R(35, 1, 1, 10, '#fff0b0');
    R(32, 4, 8, 2, '#e8c060'); R(32, 4, 8, 1, '#fff0b0');
    stone(10, 46, 52, 98, '#98927f', '#c6bfab', '#5a554a');
    R(7, 45, 58, 3, '#c2baa8'); R(7, 45, 58, 1, '#e6dfcf'); R(7, 48, 58, 1, '#5a554a');
    arch(27, 56, 18, 28, '#5a554a');
    arch(28, 57, 16, 27, '#3a352e');
    arch(29, 58, 14, 26, '#141220');
    R(29, 66, 14, 2, '#5a3a22');
    R(34, 63, 4, 1, '#c9963c'); R(33, 64, 6, 8, '#c9963c');
    R(34, 64, 2, 7, '#ffcd75'); R(32, 71, 8, 1, '#8a5c1c'); R(35, 72, 2, 2, '#8a5c1c'); R(35, 74, 2, 1, '#3a2418');
    R(10, 90, 52, 2, '#5a554a'); R(10, 89, 52, 1, '#c6bfab');
    lancet(31, 98, 10, 24);
    arch(14, 122, 14, 22, '#5a554a'); arch(15, 123, 12, 21, '#bdb6a4'); arch(17, 126, 8, 18, '#3a2418'); arch(18, 127, 6, 17, '#6b4630');
    R(20, 132, 1, 6, '#8a5a3c'); R(22, 136, 1, 2, '#ffcd75');

    // 4) 玫瑰窗（主殿正面中央）：石框圆环 + 8 瓣彩色玻璃 + 金色窗心
    {
      const cxr = 104, cyr = 87, rr = 13;
      const PALS = ['#3b5dc9', '#b13e53', '#ffcd75', '#257179', '#6a4fc9', '#ef7d57', '#38b764', '#8fd8ff'];
      for (let dy = -rr - 2; dy <= rr + 2; dy++) for (let dx = -rr - 2; dx <= rr + 2; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rr + 2) continue;
        let col;
        if (d > rr) col = dx + dy < 0 ? '#c2baa8' : '#5a554a';
        else if (dx * dx + dy * dy < 6) col = d < 1.6 ? '#fff0b0' : '#ffcd75';
        else if (d > rr - 2) col = '#3a352e';
        else {
          const ang = Math.atan2(dy, dx) + Math.PI;
          const seg = Math.floor(ang / (Math.PI / 4) + 0.5) % 8;
          const ring = d > rr * 0.62 ? 0 : 1;
          col = PALS[(seg + ring * 3) % PALS.length];
          const frac = (ang / (Math.PI / 4) + 0.5) % 1;
          if (frac < 0.1 || frac > 0.9) col = '#3a352e';   // 花瓣分隔线
        }
        R(cxr + dx, cyr + dy, 1, 1, col);
      }
    }

    // 5) 两扇长条彩窗 + 中央拱门（木门、门楣金饰、石阶）
    lancet(68, 108, 12, 28);
    lancet(128, 108, 12, 28);
    arch(88, 103, 32, 41, '#5a554a');
    arch(89, 104, 30, 40, '#bdb6a4');
    arch(91, 106, 26, 38, '#3a352e');
    arch(93, 108, 22, 36, '#1a1420');
    // 门楣半圆金饰
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 4) R(104 + dx, 116 + dy, 1, 1, d < 1.5 ? '#fff0b0' : d < 2.8 ? '#ffcd75' : '#8a5c1c');
    }
    // 双开木门
    R(95, 121, 9, 23, '#8a5a3c'); R(105, 121, 9, 23, '#7a4a2c');
    R(95, 121, 1, 23, '#b5835a'); R(113, 121, 1, 23, '#4a2a18');
    for (const px2 of [98, 101, 107, 110]) R(px2, 121, 1, 23, '#5c3c28');
    R(104, 121, 1, 23, '#3a2418');
    R(96, 126, 8, 2, '#566c86'); R(105, 126, 8, 2, '#566c86');
    R(96, 136, 8, 2, '#566c86'); R(105, 136, 8, 2, '#566c86');
    R(102, 131, 2, 2, '#ffcd75'); R(105, 131, 2, 2, '#ffcd75');
    // 门前石阶
    R(86, 141, 36, 3, '#c2baa8'); R(86, 141, 36, 1, '#e6dfcf'); R(86, 143, 36, 1, '#6e6658');
    R(90, 139, 28, 2, '#9a9484'); R(90, 139, 28, 1, '#bdb6a4');

    // 6) 门前两盏壁灯（火光随时间跳动）
    for (const lx of [84, 121]) {
      R(lx, 114, 4, 5, '#3a2418'); R(lx - 1, 113, 6, 1, '#5c3c28');
      const f = ((t * 6 + lx) | 0) % 2;
      R(lx, 110 - f, 4, 4, '#ef7d57');
      R(lx + 1, 109 - f, 2, 3, '#ffcd75');
      R(lx + 1, 108 - f, 1, 1, '#fff3c0');
    }

    // 7) 钟楼墙上的藤蔓 + 两侧墙根花圃
    for (let i = 0; i < 14; i++) {
      const vx = 14 + ((i * 13) % 42), vy = 104 + ((i * 17) % 36);
      if (vx < 32 && vy > 118) continue;   // 让开修士小门
      if (i % 3 === 0) R(vx, vy, 2, 1, '#2f6b4a'); else R(vx, vy, 1, 2, '#3f8a5f');
    }
    R(1, 136, 8, 7, '#1e4a36'); R(2, 135, 6, 2, '#2c6a52'); R(3, 139, 1, 1, '#ffcd75'); R(6, 138, 1, 1, '#ef7d57');
    R(200, 137, 8, 6, '#1e4a36'); R(201, 136, 6, 2, '#2c6a52'); R(203, 139, 1, 1, '#ffcd75'); R(205, 140, 1, 1, '#ffcd75');
  };

  // 钢铁堡垒：px, py 为 15×9 占地区域左上角的屏幕坐标（240×144，程序化绘制：铆钉钢板墙、垛口、双炮塔、中央主堡与烟囱、齿轮徽记、汽笛旗、铁栅闸门、炉火窗）
  world.drawFortress = function (ctx, px, py, t) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
    // 钢板：底色 + 顶/左受光 + 右/下暗边 + 竖向接缝 + 铆钉
    const plate = (x, y, w, h, base, hi, lo) => {
      R(x, y, w, h, base);
      R(x, y, w, 1, hi); R(x, y, 2, h, hi);
      R(x, y + h - 2, w, 2, lo); R(x + w - 2, y, 2, h, lo);
      for (let xx = x + 14; xx < x + w - 2; xx += 16) { R(xx, y + 1, 1, h - 2, lo); R(xx + 1, y + 1, 1, h - 2, 'rgba(255,255,255,0.06)'); }
      for (let yy = y + 4; yy < y + h - 3; yy += 9) for (let xx = x + 3; xx < x + w - 4; xx += 9) { R(xx, yy, 2, 2, '#93a1b5'); R(xx, yy + 2, 2, 1, lo); }
    };
    // 垛口（城齿）：在 [x, x+w) 上沿 y 排布，宽 mw、间距 gap、高 mh
    const crenel = (x, y, w, mw, gap, mh, base, hi, lo) => {
      for (let xx = x; xx + mw <= x + w; xx += mw + gap) {
        R(xx, y, mw, mh, base);
        R(xx, y, mw, 1, hi); R(xx, y, 2, mh, hi);
        R(xx + mw - 2, y, 2, mh, lo);
      }
    };
    // 横向钢带 + 铆钉
    const band = (x, y, w) => {
      R(x, y, w, 4, '#232935'); R(x, y, w, 1, '#5a6678'); R(x, y + 3, w, 1, '#141821');
      for (let xx = x + 4; xx < x + w - 2; xx += 8) R(xx, y + 1, 2, 2, '#9aa7b8');
    };

    // 地面阴影
    R(4, 139, 232, 5, 'rgba(0,0,0,0.32)');
    R(0, 142, 240, 2, 'rgba(0,0,0,0.2)');

    // 1) 中央主堡（在最后面）：钢板墙 + 垛口 + 两座烟囱
    plate(84, 22, 72, 82, '#2f3644', '#5a6578', '#1a1f29');
    crenel(84, 12, 72, 12, 8, 10, '#343c4c', '#6b7688', '#1c212c');
    R(84, 21, 72, 2, '#141821');
    for (const sx of [90, 138]) {
      R(sx, 2, 12, 22, '#4a5262'); R(sx, 2, 12, 2, '#8b9bb4'); R(sx, 2, 2, 22, '#6b7688'); R(sx + 10, 2, 2, 22, '#2a303c');
      R(sx, 10, 12, 2, '#8a4a34'); R(sx, 2, 12, 1, '#141821');
      // 烟囱冒出的蒸汽（随时间上升扩散）
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.5 + i / 4 + sx * 0.01) % 1;
        const sz = 2 + Math.round(ph * 5);
        ctx.fillStyle = 'rgba(150,160,175,' + (0.42 * (1 - ph)).toFixed(3) + ')';
        ctx.fillRect(px + sx + 6 - (sz >> 1) + Math.round(Math.sin(ph * 6 + i) * 3), py + 1 - Math.round(ph * 12) - (sz >> 1), sz, sz);
      }
    }
    // 主堡顶上的旗杆 + 飘动的橙红旗
    R(119, 14, 2, 22, '#2a303c'); R(119, 14, 1, 22, '#6b7688');
    for (let i = 0; i < 16; i++) {
      const wv = Math.round(Math.sin(t * 4 + i * 0.55) * 1.6);
      const fh = Math.max(4, 9 - Math.round(Math.abs(i - 6) * 0.3));
      R(121 + i, 15 + Math.round(i * 0.18) + wv, 1, fh, i % 4 === 3 ? '#ffcd75' : (i < 8 ? '#ef7d57' : '#c2453f'));
    }

    // 2) 左右双炮塔
    for (const tx0 of [14, 180]) {
      plate(tx0, 46, 46, 98, '#39414f', '#6b7688', '#20252f');
      crenel(tx0, 36, 46, 10, 6, 10, '#3d4554', '#77839a', '#222732');
      R(tx0, 45, 46, 2, '#171c25');
      band(tx0, 70, 46); band(tx0, 102, 46);
      // 射击孔：上半亮着炉火光，下半是暗的观察缝
      R(tx0 + 18, 54, 10, 16, '#10141c'); R(tx0 + 21, 54, 4, 16, '#10141c');
      R(tx0 + 20, 57, 6, 11, '#6e2a1a');
      R(tx0 + 21, 59 + (((t * 5) | 0) % 2), 4, 7, '#ff9a4d');
      R(tx0 + 22, 61 + (((t * 5 + 1) | 0) % 2), 2, 4, '#ffcd75');
      R(tx0 + 19, 114, 8, 22, '#10141c');
      R(tx0 + 21, 118, 4, 14, '#2a303c');
      // 锈迹
      R(tx0 + 6, 74, 2, 12, 'rgba(150,80,50,0.40)'); R(tx0 + 34, 106, 2, 14, 'rgba(150,80,50,0.35)');
    }

    // 3) 城墙（带垛口，城门楼位置留空）
    plate(58, 100, 124, 44, '#333b49', '#5c6779', '#1b202a');
    for (let xx = 58; xx + 12 <= 182; xx += 18) {
      if (xx + 12 > 94 && xx < 146) continue;   // 城门楼占位
      R(xx, 90, 12, 10, '#39414f'); R(xx, 90, 12, 1, '#6b7688'); R(xx, 90, 2, 10, '#6b7688'); R(xx + 10, 90, 2, 10, '#20252f');
    }
    band(58, 112, 36); band(146, 112, 36);
    band(58, 132, 124);
    // 城墙上的锈蚀与小窗
    R(70, 122, 8, 4, '#10141c'); R(72, 123, 4, 2, 'rgba(255,154,77,0.7)');
    R(162, 122, 8, 4, '#10141c'); R(164, 123, 4, 2, 'rgba(255,154,77,0.7)');

    // 4) 城门楼：钢板 + 垛口 + 齿轮徽记 + 炉火窗 + 铁栅闸门
    plate(94, 78, 52, 66, '#3d4657', '#707c92', '#222834');
    crenel(94, 68, 52, 9, 5, 10, '#414b5d', '#7a879e', '#242b38');
    R(94, 77, 52, 2, '#171c25');
    // 齿轮徽记（中央，缓慢转动）
    for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 12) continue;
      const tooth = Math.floor((Math.atan2(dy, dx) + Math.PI + t * 0.6) / (Math.PI / 8) + 0.5) % 2 === 0;
      let col = null;
      if (d > 8 && d <= (tooth ? 12 : 9.5)) col = '#6b7688';
      else if (d > 5.5 && d <= 8) col = '#454d5e';
      else if (d <= 3) col = '#ff9a4d';
      if (col) R(120 + dx, 89 + dy, 1, 1, col);
    }
    R(119, 88, 3, 2, '#ffcd75');
    // 炉火窗（左右各一，火光跳动）
    for (const fx of [98, 138]) {
      R(fx - 1, 106, 6, 20, '#1a1f29');
      R(fx, 108, 4, 16, '#6e2a1a');
      const f = ((t * 7 + fx) | 0) % 2;
      R(fx, 110 + f, 4, 12 - f, '#ff9a4d');
      R(fx + 1, 112 - f, 2, 8, '#ffcd75');
      R(fx + 1, 114 - f, 1, 3, '#fff3c0');
    }
    // 城门拱（铁栅闸门 + 尖刺）
    for (let y = 104; y <= 141; y++) {
      const k = Math.min(1, (y - 103) / 13);
      const hw = Math.round(15 * Math.sqrt(k));
      R(120 - hw - 2, y, hw * 2 + 5, 1, '#8b9bb4');
      R(120 - hw, y, hw * 2 + 1, 1, y < 106 ? '#566072' : '#0f131b');
    }
    R(105, 105, 31, 2, '#566072'); R(105, 104, 31, 1, '#8b9bb4');
    for (let bx = 108; bx <= 132; bx += 4) {
      R(bx, 112, 2, 30, '#566c86'); R(bx, 112, 1, 30, '#8b9bb4'); R(bx + 1, 112, 1, 30, '#333c57');
    }
    for (const by of [118, 128, 136]) { R(106, by, 29, 2, '#566c86'); R(106, by, 29, 1, '#8b9bb4'); }
    for (let bx = 108; bx <= 132; bx += 4) { R(bx + 1, 142, 1, 2, '#8b9bb4'); }   // 闸门底部尖刺
    // 门洞里的炉火光晕（随时间呼吸）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gg = ctx.createRadialGradient(px + 120, py + 138, 0, px + 120, py + 138, 30);
    gg.addColorStop(0, 'rgba(255,140,60,' + (0.26 + 0.08 * Math.sin(t * 5)).toFixed(3) + ')');
    gg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(px + 88, py + 106, 64, 38);
    ctx.restore();

    // 5) 门前钢板坡道
    R(104, 141, 32, 3, '#4a5262'); R(104, 141, 32, 1, '#8b9bb4'); R(104, 143, 32, 1, '#1a1f29');
  };

  // 黑暗城堡：px, py 为 17×9 占地区域左上角的屏幕坐标（272×144，程序化绘制：黑紫石墙 + 尖刺城齿、中央高塔与悬浮魔球、双塔、角楼、幽光尖拱窗、紫色能量旋涡城门、飘散的鬼火）
  world.drawDarkCastle = function (ctx, px, py, t) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
    // 黑曜石砌墙：底色 + 左/上受光 + 右/下暗边 + 暗缝 + 零星亮斑
    const stone = (x, y, w, h, base, hi, lo) => {
      R(x, y, w, h, base);
      R(x, y, 2, h, hi); R(x + w - 2, y, 2, h, lo);
      R(x, y, w, 1, hi); R(x, y + h - 2, w, 2, lo);
      ctx.fillStyle = lo;
      for (let yy = y + 7; yy < y + h - 2; yy += 7) {
        ctx.fillRect(px + x + 1, py + yy, w - 2, 1);
        for (let xx = x + 5 + (((yy / 7) | 0) % 2) * 6; xx < x + w - 4; xx += 12) ctx.fillRect(px + xx, py + yy, 1, Math.min(6, y + h - 2 - yy));
      }
      for (let yy = y + 3; yy < y + h - 4; yy += 7) {
        for (let xx = x + 3; xx < x + w - 6; xx += 9) if (((xx * 5 + yy * 11) & 7) === 0) R(xx, yy, 3, 1, hi);
      }
    };
    // 尖顶（圆锥）：顶点 (cx, yTop) → 底边 (yBot, 半宽 hw)
    const cone = (cx, yTop, yBot, hw, base, hi, lo) => {
      const n = Math.max(1, yBot - yTop);
      for (let y = yTop; y <= yBot; y++) {
        const w2 = Math.round(hw * ((y - yTop) / n));
        R(cx - w2, y, w2 * 2 + 1, 1, base);
        if (w2 > 1) {
          R(cx - w2, y, Math.max(1, Math.round(w2 * 0.8)), 1, hi);
          R(cx + Math.round(w2 * 0.3), y, Math.max(1, Math.round(w2 * 0.8)), 1, lo);
        }
        if ((y - yTop) % 4 === 0 && w2 > 2) R(cx - w2, y, w2 * 2 + 1, 1, 'rgba(10,5,20,0.5)');
      }
      R(cx - hw - 1, yBot + 1, hw * 2 + 3, 2, '#120c1f');
    };
    // 向上尖刺（哥特式城齿）：底边在 y，半宽 hw，高 h
    const spike = (cx, y, hw, h, col) => {
      for (let r = 0; r < h; r++) {
        const w2 = Math.max(1, Math.round(hw * 2 * (1 - r / h)));
        R(cx - Math.round(w2 / 2), y - h + r, w2, 1, col);
      }
    };
    // 尖拱窗（哥特长窗）：逐行按尖拱收窄
    const arch = (x, y, w, h, col) => {
      const r = w >> 1;
      ctx.fillStyle = col;
      for (let yy = 0; yy < h; yy++) {
        let hw2 = r;
        if (yy < r) { const k = (yy + 0.5) / r; hw2 = Math.round(r * Math.pow(k, 1.4)); }   // 尖拱
        hw2 = Math.max(0, Math.min(r, hw2));
        const ww = hw2 * 2 + (w & 1);
        if (ww > 0) ctx.fillRect(px + x + r - hw2, py + y + yy, ww, 1);
      }
    };
    // 幽光窗：colA 外焰、colB 内焰，随 time 闪烁
    const ghostWin = (x, y, w, h, colA, colB, ph) => {
      arch(x - 2, y - 2, w + 4, h + 2, '#463a6a');
      arch(x - 1, y - 1, w + 2, h + 1, '#120c1f');
      arch(x, y, w, h, '#0d0818');
      const r = w >> 1, fl = 0.5 + 0.5 * Math.sin(t * 5 + ph);
      for (let yy = 2; yy < h - 1; yy++) {
        let hw2 = r;
        if (yy < r) { const k = (yy + 0.5) / r; hw2 = Math.round(r * Math.pow(k, 1.4)); }
        hw2 = Math.max(0, Math.min(r, hw2));
        const x0 = r - hw2 + 1, ww = hw2 * 2 - 1;
        for (let xx = 0; xx < ww; xx++) {
          const gx = x0 + xx, gy = yy;
          const edge = Math.min(xx, ww - 1 - xx);
          let col = colA;
          if (edge === 0) col = '#160f26';
          else if (edge <= 1) col = colA;
          else if (Math.abs(xx - (ww - 1) / 2) < 1.6 + fl) col = colB;
          if (col !== '#160f26' && ((gx + gy * 3 + ((t * 6) | 0)) % 7) === 0) col = '#fff0ff';
          R(x + gx, y + gy, 1, 1, col);
        }
      }
    };

    // 地面阴影
    R(4, 139, 264, 5, 'rgba(0,0,0,0.36)');
    R(0, 142, 272, 2, 'rgba(0,0,0,0.22)');

    // 1) 两侧外墙（带一排骨刺城齿，只在没被塔楼 / 主塔 / 城门楼挡住的墙段上露出）
    stone(40, 104, 70, 40, '#2a2140', '#463a6a', '#160f26');
    stone(162, 104, 70, 40, '#2a2140', '#463a6a', '#160f26');
    for (const xx of [52, 60, 104]) spike(xx, 104, 4, 9, '#33294f');
    for (const xx of [168, 210, 218]) spike(xx, 104, 4, 9, '#33294f');
    // 外墙上的幽光窗（只放在露出来的墙段上）
    ghostWin(53, 116, 10, 20, '#6a2a9a', '#8fd8ff', 0.4);
    ghostWin(211, 116, 10, 20, '#6a2a9a', '#e08cff', 2.7);

    // 2) 左右角楼：黑石塔身 + 紫色尖顶 + 小窗
    for (const tx0 of [12, 224]) {
      stone(tx0, 82, 36, 62, '#2e2446', '#4e4076', '#170f29');
      R(tx0 - 2, 80, 40, 3, '#4e4076'); R(tx0 - 2, 83, 40, 1, '#170f29');
      cone(tx0 + 18, 54, 78, 21, '#341c4a', '#5c3478', '#1b0e2a');
      ghostWin(tx0 + 13, 96, 10, 22, '#5a2a8a', '#8fd8ff', tx0 * 0.1);
      R(tx0, 122, 36, 2, '#170f29'); R(tx0, 121, 36, 1, '#4e4076');
    }

    // 3) 左右中塔：塔身 + 高尖顶 + 魔光窗
    for (const tx0 of [66, 174]) {
      stone(tx0, 62, 32, 82, '#2c2244', '#4c3e72', '#160f26');
      R(tx0 - 2, 60, 36, 3, '#4c3e72'); R(tx0 - 2, 63, 36, 1, '#160f26');
      cone(tx0 + 15, 26, 58, 19, '#3a1f52', '#6a3a8a', '#1c0f2b');
      ghostWin(tx0 + 11, 72, 10, 24, '#5a2a8a', '#e08cff', tx0 * 0.13);
      ghostWin(tx0 + 12, 112, 8, 20, '#5a2a8a', '#8fd8ff', tx0 * 0.21);
      R(tx0, 102, 32, 2, '#160f26'); R(tx0, 101, 32, 1, '#4c3e72');
    }

    // 4) 中央主塔：塔身 + 高耸尖顶 + 顶部悬浮魔球
    stone(108, 46, 56, 98, '#30264a', '#52447c', '#170f29');
    R(106, 44, 60, 3, '#52447c'); R(106, 47, 60, 1, '#120c1f');
    cone(136, 14, 42, 32, '#3f2258', '#744094', '#1e0f2e');
    // 尖顶两侧的小尖刺（飞扶壁）
    spike(112, 46, 4, 18, '#3a2c55'); spike(160, 46, 4, 18, '#3a2c55');
    spike(121, 46, 3, 12, '#33294f'); spike(151, 46, 3, 12, '#33294f');
    // 悬浮魔球：黑紫底座 + 发光球体 + 呼吸光晕
    R(131, 13, 10, 3, '#1c1026'); R(133, 11, 2, 2, '#3a2c55'); R(138, 11, 2, 2, '#3a2c55');
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 6) continue;
      const col = d < 2 ? '#fff0ff' : d < 3.2 ? '#ffb8ff' : d < 4.8 ? '#d05df0' : '#8a2ab0';
      R(136 + dx, 6 + dy, 1, 1, col);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const og = ctx.createRadialGradient(px + 136, py + 6, 0, px + 136, py + 6, 30);
    og.addColorStop(0, 'rgba(208,93,240,' + (0.34 + 0.12 * Math.sin(t * 3)).toFixed(3) + ')');
    og.addColorStop(1, 'rgba(160,60,220,0)');
    ctx.fillStyle = og;
    ctx.fillRect(px + 106, py - 24, 60, 60);
    ctx.restore();
    // 主塔三扇高窗
    ghostWin(114, 60, 8, 30, '#5a2a8a', '#8fd8ff', 0.2);
    ghostWin(132, 58, 8, 34, '#6a2a9a', '#e08cff', 1.1);
    ghostWin(150, 60, 8, 30, '#5a2a8a', '#8fd8ff', 2.3);

    // 5) 城门楼：黑石墙 + 小尖刺 + 能量旋涡城门 + 铁闸
    stone(110, 88, 52, 56, '#2e2446', '#52447c', '#150e24');
    for (let xx = 114; xx <= 158; xx += 9) spike(xx, 88, 4, 9, '#3a2c55');
    R(110, 87, 52, 2, '#150e24');
    // 城门（尖拱）：石框 + 深渊门洞
    arch(116, 104, 40, 40, '#52447c');
    arch(117, 105, 38, 39, '#1c1030');
    arch(120, 108, 32, 36, '#0d0818');
    // 门洞里的紫色能量（涡流微光，随时间上涌）
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.7 + k * 0.2) % 1;
      const ex = 124 + k * 5 + Math.round(Math.sin(ph * 6.28 + k) * 2);
      const ey = 140 - Math.round(ph * 28);
      ctx.fillStyle = k % 2 ? 'rgba(208,93,240,' + (0.85 * (1 - ph)).toFixed(2) + ')' : 'rgba(143,216,255,' + (0.8 * (1 - ph)).toFixed(2) + ')';
      ctx.fillRect(px + ex, py + ey - (k % 2 ? 0 : 2), 2, k % 2 ? 4 : 3);
    }
    // 铁闸竖条 + 尖刺
    for (let bx = 124; bx <= 146; bx += 5) { R(bx, 120, 2, 24, '#3a2c55'); R(bx, 120, 1, 24, '#6a3a8a'); }
    for (const by of [124, 134, 141]) { R(122, by, 28, 2, '#3a2c55'); R(122, by, 28, 1, '#6a3a8a'); }
    for (let bx = 124; bx <= 146; bx += 5) R(bx, 144 - 2, 2, 2, '#6a3a8a');
    // 门前黑石阶 + 发光符文
    R(114, 141, 44, 3, '#2a2140'); R(114, 141, 44, 1, '#463a6a'); R(114, 143, 44, 1, '#120c1f');
    for (let i = 0; i < 5; i++) {
      const a = 0.45 + 0.45 * Math.sin(t * 4 + i * 1.3);
      ctx.fillStyle = 'rgba(143,216,255,' + a.toFixed(2) + ')';
      ctx.fillRect(px + 119 + i * 7, py + 142, 3, 1);
    }

    // 6) 飘散的紫/青鬼火
    for (let i = 0; i < 12; i++) {
      const ph = (t * (0.28 + (i % 4) * 0.06) + i * 0.137) % 1;
      const ex = 20 + ((i * 37) % 232) + Math.round(Math.sin(ph * 6 + i) * 3);
      const ey = 138 - Math.round(ph * 120);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(143,216,255,' + (0.8 * (1 - ph)).toFixed(2) + ')' : 'rgba(208,93,240,' + (0.8 * (1 - ph)).toFixed(2) + ')';
      ctx.fillRect(px + ex, py + ey, 1, i % 4 === 0 ? 2 : 1);
    }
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

  // 离 (x, y) 最近的可站立平地（冲过岩石却停在岩石上时滑落到这里）：返回最近可行站位格中心 { x, y }，附近找不到返回 null
  // 用 collides（不传 isPlayer → 水面也算阻挡）排除岩石 / 水面 / 高台 / 障碍，站在该格中心不压到任何阻挡格即可站立
  world.nearestGround = function (x, y, w, h) {
    const tx0 = Math.floor(x / T), ty0 = Math.floor(y / T);
    let best = null, bestD = 1e9;
    for (let ty = ty0 - 8; ty <= ty0 + 8; ty++) {
      for (let tx = tx0 - 8; tx <= tx0 + 8; tx++) {
        const cx = (tx + 0.5) * T, cy = (ty + 0.5) * T;
        const d = Math.hypot(cx - x, cy - y);
        if (d >= bestD) continue;
        if (world.collides({ x: cx, y: cy, w: w, h: h, z: 0, dashT: 0 })) continue;
        best = { x: cx, y: cy };
        bestD = d;
      }
    }
    return best;
  };

  // 按实体当前高度判定碰撞：普通岩石走路/跳跃都挡，只有空中冲刺（dashT > 0 且 air，即跳起来后再冲）能越过去，地面冲刺也挡，且岩石顶不能站立；
  // 树 / 巨岩 / 山地 任何高度都挡；高台在 z 不够高时挡；河水只挡地面单位；
  // 地图外圈始终是边界墙；高台 / 山地的南侧崖壁格（北邻是高台或山地）：脚底越过墙根（该格底边）就挡住，脚底正好到墙根即可停下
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
    for (const ab of world.abbeys) {
      if (x1 >= ab.tx0 && x0 <= ab.tx1 && y1 >= ab.ty0 && y0 <= ab.ty1) return true;   // 修道院：13×9 整块阻挡
    }
    for (const fo of world.fortresses) {
      if (x1 >= fo.tx0 && x0 <= fo.tx1 && y1 >= fo.ty0 && y0 <= fo.ty1) return true;   // 钢铁堡垒：15×9 整块阻挡
    }
    for (const dc of world.darkCastles) {
      if (x1 >= dc.tx0 && x0 <= dc.tx1 && y1 >= dc.ty0 && y0 <= dc.ty1) return true;   // 黑暗城堡：17×9 整块阻挡
    }
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = tileAt(tx, ty);
        if (t === T_TREE || t === T_BOULDER || t === T_ANCIENT_TREE || t === T_DEAD_TREE || t === T_CAVE_WALL || t === T_CAVE_CEIL || t === T_DUNGEON_WALL || t === T_SNOW_PEAK || t === T_MOUNTAIN || t === T_STATUE || t === T_STATUE_BROKEN || t === T_PUSHROCK || t === T_STAIRS || t === T_SUMMIT_SKY) return true;   // 树 / 巨岩 / 古树 / 枯树 / 洞壁 / 洞穴顶部 / 地牢墙 / 雪峰 / 山地 / 鸟人石像 / 圆石 / 楼梯 / 山顶远景：任何高度都挡（跳/空中冲刺也过不去；楼梯只能通过攀爬穿过）
        if (world.chestTiles && world.chestTiles.has(ty * MW + tx)) return true;   // 宝箱：实心（主角贴着它就能打开，不会站上去把宝箱挡在身后）
        if (t === T_ROCK && !(e.dashT > 0 && e.air)) return true;    // 普通岩石：只有空中冲刺能越过（跳跃 / 地面冲刺都过不去）
        if (t === T_HIGH && z < CLIFF_H - 2) return true;
        // 落水 / 落坑复位后的防再入保护：主角还按着掉落时的方向时，把水面 / 深坑暂时当作墙挡住，
        // 避免一复位就被同一方向带回危险格、反复掉落；松开 / 转向 / 起跳 / 冲刺后由 entities.js 解除
        if (e.noHazard && (t === T_WATER || t === T_CAVE_PIT)) return true;
        if (t === T_WATER && !(e.isPlayer || e.waterOnly || (e.t && e.t.air))) return true;
        if (e.waterOnly && t !== T_WATER) return true;   // 章鱼怪只能在水面活动：岸边 / 沙滩 / 码头都会挡住它
        if (t === T_CAVE_PIT && !(e.isPlayer || (e.t && e.t.air))) return true;   // 洞穴深坑：和看水面一样，只有主角（和会飞的单位）能走上去，主角走上去会掉下去
        if (t !== T_HIGH && t !== T_MOUNTAIN && (tileAt(tx, ty - 1) === T_HIGH || tileAt(tx, ty - 1) === T_MOUNTAIN) && z < CLIFF_H - 2 && bottom < (ty + 1) * T - 0.01) return true;
      }
    }
    return false;
  };

  // 从高台 / 山地的南缘落下或没跳上去时，若脚底还悬在崖壁格里，就让脚底贴着墙根落地
  world.snapToWallBase = function (e) {
    const bottom = e.y + e.h / 2;
    const x0 = Math.floor((e.x - e.w / 2) / T), x1 = Math.floor((e.x + e.w / 2 - 0.01) / T);
    const y0 = Math.floor((e.y - e.h / 2) / T), y1 = Math.floor((e.y + e.h / 2 - 0.01) / T);
    let base = -1;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const up = tileAt(tx, ty - 1);
        if (tileAt(tx, ty) !== T_HIGH && tileAt(tx, ty) !== T_MOUNTAIN && (up === T_HIGH || up === T_MOUNTAIN)) {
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
  world.isPit = function (x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tileAt(tx, ty) !== T_CAVE_PIT) return false;
    const lx = x - tx * T, ly = y - ty * T;
    // 深棕色坑沿 / 北侧山崖是可踩的实地，只有坑沿内侧的深灰坑体才判定为深坑。
    // 相邻格也是深坑的一侧没有棕色坑沿（坑体连续），仍算深坑。
    if (ly < CAVE_PIT_CLIFF && tileAt(tx, ty - 1) !== T_CAVE_PIT) return false;
    if (lx < CAVE_PIT_RIM && tileAt(tx - 1, ty) !== T_CAVE_PIT) return false;
    if (lx >= T - CAVE_PIT_RIM && tileAt(tx + 1, ty) !== T_CAVE_PIT) return false;
    if (ly >= T - CAVE_PIT_RIM && tileAt(tx, ty + 1) !== T_CAVE_PIT) return false;
    return true;
  };
  // 矩形里落在洞穴深坑上的比例（和水面同样 3×3 采样；达到 WATER_SINK 就掉下去）
  world.pitRatio = function (x, y, w, h) {
    const hw = Math.max(0.5, w / 2 - 0.01), hh = Math.max(0.5, h / 2 - 0.01);
    let n = 0;
    for (let iy = -1; iy <= 1; iy++) for (let ix = -1; ix <= 1; ix++) {
      if (world.isPit(x + ix * hw, y + iy * hh)) n++;
    }
    return n / 9;
  };
  // 多层洞穴岩壁最下面一层（靠近洞穴地面的那层）：南侧不再是洞穴岩壁，北侧还有第二层岩壁。
  // 单层薄岩壁仍算普通岩壁（照常挡弹），只有明确存在第二层的岩壁才放开最下面这一层。
  world.isFirstCaveWallLayer = function (tx, ty) {
    return tileAt(tx, ty) === T_CAVE_WALL && tileAt(tx, ty + 1) !== T_CAVE_WALL && tileAt(tx, ty - 1) === T_CAVE_WALL;
  };
  // 弹丸可越过水面；岩石、巨岩、树、古树、洞壁、洞穴顶部、地牢墙、雪峰和小屋/城堡/新建筑永远挡，高台在弹丸高度低于崖顶时挡（崖壁挡住）
  // opts.ignoreFirstCaveWall（火焰弹）：不把洞穴岩壁最下面一层当作挡弹物，火焰可以越过它打到贴在第二层岩壁上的熄灭火把
  world.blocksShot = function (x, y, z, opts) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    for (const hs of world.houses) if (tx >= hs.tx0 && tx <= hs.tx1 && ty >= hs.ty0 && ty <= hs.ty1) return true;
    for (const cs of world.castles) if (tx >= cs.tx0 && tx <= cs.tx1 && ty >= cs.ty0 && ty <= cs.ty1) return true;
    for (const ab of world.abbeys) if (tx >= ab.tx0 && tx <= ab.tx1 && ty >= ab.ty0 && ty <= ab.ty1) return true;
    for (const fo of world.fortresses) if (tx >= fo.tx0 && tx <= fo.tx1 && ty >= fo.ty0 && ty <= fo.ty1) return true;
    for (const dc of world.darkCastles) if (tx >= dc.tx0 && tx <= dc.tx1 && ty >= dc.ty0 && ty <= dc.ty1) return true;
    const t = tileAt(tx, ty);
    const skipCaveWall = t === T_CAVE_WALL && !!(opts && opts.ignoreFirstCaveWall) && world.isFirstCaveWallLayer(tx, ty);
    if (!skipCaveWall && (t === T_ROCK || t === T_TREE || t === T_BOULDER || t === T_ANCIENT_TREE || t === T_DEAD_TREE || t === T_CAVE_WALL || t === T_CAVE_CEIL || t === T_DUNGEON_WALL || t === T_SNOW_PEAK || t === T_MOUNTAIN || t === T_STATUE || t === T_STATUE_BROKEN || t === T_PUSHROCK || t === T_STAIRS || t === T_SUMMIT_SKY)) return true;
    return t === T_HIGH && (z || 0) < CLIFF_H;
  };

  // ---------- 主角的「边角滑过」：与岩石 / 树 / 巨岩 / 小屋 / 城堡（以及新地形：古树 / 洞壁 / 地牢墙 / 雪峰 / 修道院 / 堡垒 / 黑暗城堡）只有很小的接触（侧面重叠 ≤ SLIP_PX 像素）时，
  // 自动沿垂直方向侧移一点让过去，而不是被边角卡住（高台 / 崖壁 / 河水不走这套，保持原有碰撞） ----------
  const SLIP_PX = 4;
  function solidRects(tx0, ty0, tx1, ty1) {
    const rects = [];
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = tileAt(tx, ty);
        if (t === T_ROCK || t === T_TREE || t === T_BOULDER || t === T_ANCIENT_TREE || t === T_DEAD_TREE || t === T_CAVE_WALL || t === T_CAVE_CEIL || t === T_DUNGEON_WALL || t === T_SNOW_PEAK || t === T_STATUE || t === T_STATUE_BROKEN || t === T_PUSHROCK || t === T_STAIRS || t === T_SUMMIT_SKY) rects.push([tx * T, ty * T, tx * T + T, ty * T + T]);
      }
    }
    for (const hs of world.houses) {
      if (tx1 >= hs.tx0 && tx0 <= hs.tx1 && ty1 >= hs.ty0 && ty0 <= hs.ty1) rects.push([hs.tx0 * T, hs.ty0 * T, (hs.tx1 + 1) * T, (hs.ty1 + 1) * T]);
    }
    for (const cs of world.castles) {
      if (tx1 >= cs.tx0 && tx0 <= cs.tx1 && ty1 >= cs.ty0 && ty0 <= cs.ty1) rects.push([cs.tx0 * T, cs.ty0 * T, (cs.tx1 + 1) * T, (cs.ty1 + 1) * T]);
    }
    for (const ab of world.abbeys) {
      if (tx1 >= ab.tx0 && tx0 <= ab.tx1 && ty1 >= ab.ty0 && ty0 <= ab.ty1) rects.push([ab.tx0 * T, ab.ty0 * T, (ab.tx1 + 1) * T, (ab.ty1 + 1) * T]);
    }
    for (const fo of world.fortresses) {
      if (tx1 >= fo.tx0 && tx0 <= fo.tx1 && ty1 >= fo.ty0 && ty0 <= fo.ty1) rects.push([fo.tx0 * T, fo.ty0 * T, (fo.tx1 + 1) * T, (fo.ty1 + 1) * T]);
    }
    for (const dc of world.darkCastles) {
      if (tx1 >= dc.tx0 && tx0 <= dc.tx1 && ty1 >= dc.ty0 && ty0 <= dc.ty1) rects.push([dc.tx0 * T, dc.ty0 * T, (dc.tx1 + 1) * T, (dc.ty1 + 1) * T]);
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
