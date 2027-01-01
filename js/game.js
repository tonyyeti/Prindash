// 游戏流程：标题 → 在固定营地清怪、在篝火（存档点）回满血并刷新全图敌人 → 阵亡后在最近用过的篝火复活
(function () {
  const G = window.G, ctx = G.ctx, PAL = G.PAL;

  const game = (G.game = {
    state: 'title', time: 0,
    player: null, enemies: [], spawns: [], shots: [], thrown: [], fireballs: [], chests: [], drops: [], orbs: [],
    camps: [], saves: [], saveIdx: -1, saveMap: 0, mapIdx: 0,
    kills: 0, deaths: 0, playT: 0, xp: 0,
    quest: { anvil: false, forged: false },   // 铁匠任务：找回铁砧 / 已修好铁枪（旧档里的 block 字段读档时忽略）
    shopped: false,                                          // 是否在商人处买过装备（NPC 对话段的事件检测 shopped 用）
    bonfireSeen: false,                                      // 本存档是否已经看过「第一次接触篝火」的对话 + 提示（随存档保存）
    chestGot: {},                                            // 已打开的宝箱：键为 "地图下标:宝箱序号"（随存档保存，重进地图 / 读档不会重复获得）
    clearChestUnlocked: {},                                  // 已触发「清怪宝箱」的地图：键为地图下标；清空过本图怪物后，宝箱出现状态持续保留
    burnedTrees: {},                                         // 已烧掉的枯树：键为 "地图下标:格x:格y"（随存档保存，进出地图 / 读档后仍可通行）
    litTorches: {},                                          // 已点燃的熄灭火把：键为 "地图下标:格x:格y"（随存档保存，全部点亮后隐藏奖励保持出现）
    npcTalked: {},                                           // 曾对话过的 NPC：键为 "地图下标:NPC序号"（随存档保存，进出地图 / 读档后对话段不重置）
    unlockedCaves: {},                                       // 已解锁的上锁山洞（L）：键为 "地图下标:L序号"（随存档保存）
    blockedCaves: {},                                        // 被落石封死、后续不可通行的山洞：键为 "地图下标:洞口序号"（随存档保存）
    spiderDone: false,                                       // map0.4 巨型蜘蛛的登场 / 逃跑剧情是否已经触发过（随存档保存）
    energy: 0, energyMax: 10, dashOk: false, chainDash: false, devMode: false, trial: null, trialTr: null, shopStock: {},   // energyMax：当前冲刺能量上限；shopStock：商人有限量货物的剩余数量（货物 id → 剩余件数，随存档保存）
    survive: null,   // 生存模式当前局状态；普通模式为 null
    dashSeq: null,   // 冲刺石像授予冲刺的演出（光球飞向公主 → 提示四条冲刺说明）
    slot: -1, selSlot: 0, slots: [null, null, null], menu: 'main', mainSel: 0, hero: 0,
    pendingSlot: -1,
    mapSel: 0, resetMap: 0,                         // DEV MODE 选角后选的地图（MAPS 下标）；resetMap = 本局起始地图（没存过档时阵亡回到这里）
    saveFx: -1, ui: null,
    tutorial: null, tip: null, trans: null,         // 第一章开场教学（map0.3 醒来 → 经 map0.4 到 map1.1 拾取破损的铁枪 → 学会攻击）；tip = 底部提示条；trans = 路口转场状态
    bossKilled: {}, boss: null, ladderReveal: null, playerLocked: false, bossFx: null, portalLock: false, // Boss 击败记录（地图 id → 1，随存档保存）；当前 Boss 战状态；击败后梯子逐格出现的进度；过场期间锁定主角输入；Boss 死亡白烟特效；Boss 战期间锁住地图里所有路口 / 山洞 / 锁洞
    spiderEvent: null, rockEvent: null,     // map0.4 巨型蜘蛛登场脚本 / map1.1 落石封洞脚本（均不是通用 Boss 战，不显示 Boss 名和血条）
    octoNest: null, octoNestSeen: false,    // map2.3 章鱼怪巢穴（类 Boss 战：登场镜头 / 巢穴标题 / 章鱼怪血量之和）；是否已播过第一次登场
    revealCut: null,                        // 隐藏宝箱 / 隐藏路径 / 清怪宝箱出现时的镜头演出（镜头切过去看它出现，不弹提示）
    banner: 0, bannerText: '', toast: null, stopT: 0, shakeAmt: 0
  });

  // ================= 存档：每个档位一份（localStorage + 真实文件） =================
  const SAVE_KEY = 'dashblade.save.';
  // 已击败的 Boss（地图 id → 1）：按存档档位各记一份（不依赖篝火存档）——之后在同一档位返回标题 / 刷新页面 / 再次进入该房间，
  // 都不再播 Boss 登场对话、Boss 不会复活，只显示地图名字横幅；不会串到其它存档档位，NEW GAME 只清空当前档位
  const BOSS_KILL_KEY = 'dashblade.bosskill';   // 旧版全局键，仅用于清理
  const BOSS_KILL_PREFIX = 'dashblade.bosskill.';
  function bossKillScope(slot) { return (typeof slot === 'number' && slot >= 0) ? String(slot | 0) : 'dev'; }
  function bossKillStoreKey(slot) { return BOSS_KILL_PREFIX + bossKillScope(slot); }
  function bossKillStoreLoad(slot) {
    const o = {};
    try {
      const s = JSON.parse(localStorage.getItem(bossKillStoreKey(slot)) || '{}');
      if (s && typeof s === 'object') for (const k in s) if (s[k]) o[k] = 1;
    } catch (e) { /* 存储不可用时忽略 */ }
    return o;
  }
  function bossKillStoreAdd(slot, key) {
    const o = bossKillStoreLoad(slot);
    if (o[key]) return;
    o[key] = 1;
    try { localStorage.setItem(bossKillStoreKey(slot), JSON.stringify(o)); } catch (e) { /* 存储不可用时忽略 */ }
  }
  function bossKillStoreClear(slot) {
    try {
      localStorage.removeItem(bossKillStoreKey(slot));
      localStorage.removeItem(BOSS_KILL_KEY);   // 清理旧版全局记录，避免继续影响新逻辑
    } catch (e) { /* 存储不可用时忽略 */ }
  }

  // ================= 生存模式排行榜（localStorage，永久保留） =================
  const SURVIVE_LB_KEY = 'prindash.survive.leaderboard.v1';
  const SURVIVE_LB_MAX = 100;
  const SURVIVE_LB_SHOW = 5;
  function surviveScoreSort(a, b) {
    return (b.wave - a.wave) || (b.kills - a.kills) || (b.time - a.time) || (a.date - b.date);
  }
  function loadSurviveLeaderboard() {
    try {
      const raw = JSON.parse(localStorage.getItem(SURVIVE_LB_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter((e) => e && typeof e === 'object').map((e) => ({
        wave: Math.max(0, e.wave | 0),
        kills: Math.max(0, e.kills | 0),
        time: Math.max(0, Number(e.time) || 0),
        hero: typeof e.hero === 'string' ? e.hero : 'hero',
        date: Math.max(0, Number(e.date) || 0)
      })).sort(surviveScoreSort).slice(0, SURVIVE_LB_MAX);
    } catch (e) { return []; }
  }
  function recordSurviveResult() {
    const sv = game.survive;
    if (!sv || !sv.active || sv.recorded) return;
    sv.recorded = true;
    const p = game.player;
    const h = p ? HEROES[heroIndex(p.hero)] : null;
    const entry = {
      wave: Math.max(0, sv.wave | 0),
      kills: Math.max(0, game.kills | 0),
      time: Math.max(0, Math.round(sv.runTime * 10) / 10),
      hero: h ? String(h.id || 'hero') : 'hero',
      date: Date.now()
    };
    const all = loadSurviveLeaderboard();
    all.push(entry);
    all.sort(surviveScoreSort);
    const rank = all.indexOf(entry) + 1;
    sv.lastRank = rank <= SURVIVE_LB_MAX ? rank : -1;
    sv.board = all.slice(0, SURVIVE_LB_MAX);
    try { localStorage.setItem(SURVIVE_LB_KEY, JSON.stringify(sv.board)); } catch (e) { /* 存储不可用时忽略 */ }
  }
  function surviveScoreLabel(rank, e) {
    return rank + '.  W' + (e.wave | 0) + '  K' + (e.kills | 0) + '  ' + fmtTime(e.time) + '  ' + String(e.hero || '').toUpperCase();
  }

  const MAIN_Y0 = 84, MAIN_STEP = 20;   // 标题主菜单四行的位置（NEW GAME / LOAD GAME / DEV MODE / SURVIVE MODE）
  const SLOT_Y0 = 104, SLOT_STEP = 14;  // 选档/删档子菜单 3 个档位行的位置
  const CHAR_Y0 = 98, CHAR_STEP = 36;   // 选角色子菜单两行的位置
  const SAVE_FX_T = 1.2;                // 篝火保存光芒特效时长（秒）

  // 可选主角来自 js/heroes.js 的 window.HEROES（可用 heroEditor.html 可视化编辑）；数组顺序即存档里的 hero 下标
  // tmpl 行为模板：'ronin' 浪人（翻滚剑、不能换装备、自带鞋/披风/项链加成与 E、Q 技能）/ 'princess' 公主（长枪、装备与冲刺试炼）
  const HERO_DEFS = (window.HEROES || []);
  const HEROES = HERO_DEFS.map((d) => {
    const p = d.params || {};
    return {
      id: d.id, tmpl: d.tmpl === 'princess' ? 'princess' : 'ronin',
      name: d.name || String(d.id || '').toUpperCase(), cname: d.cname || '', sub: d.sub || '',
      maxHp: p.maxHp || 3, atk: p.atk || 0,
      speed: p.speed || 94, dashTime: p.dashTime || G.DASH_TIME,
      spr: G.SPR.heroes[d.id]
    };
  });
  if (!HEROES.length) HEROES.push({ id: 'princess', tmpl: 'princess', name: 'PRINCESS', sub: '', maxHp: 3, atk: 0, speed: 94, dashTime: G.DASH_TIME, spr: G.SPR.heroes.princess });
  const heroIndex = (i) => { const n = i | 0; return n >= 0 && n < HEROES.length ? n : 0; };
  const princessIndex = () => { const i = HEROES.findIndex((h) => h.tmpl === 'princess'); return i >= 0 ? i : 0; };
  // 新游戏开场地图：使用 map0.3 里的 S 出生点（找不到时退回原来的 map1.1 / MAPS[0]）
  const OPENING_MAP_ID = '0.3';
  const SPIDER_MAP_ID = '0.4';
  function mapIndexById(id) {
    return (window.MAPS || []).findIndex((m) => m && String(m.id) === String(id));
  }
  function openingMapIndex() {
    const i = mapIndexById(OPENING_MAP_ID);
    return i >= 0 ? i : 0;
  }
  // 选角子菜单布局：主角少时两行大间距，多时自动收紧
  function charGeom() {
    const n = Math.max(1, HEROES.length);
    return n <= 2 ? { n: n, step: 36, y0: 98 } : { n: n, step: Math.max(13, Math.floor(64 / n)), y0: 86 };
  }
  // 生存模式角色选择：只列公主和浪人（顺序：公主、浪人）
  const SURVIVE_HERO_IDS = ['princess', 'ronin'];
  function surviveHeroIndices() {
    const out = [];
    for (const id of SURVIVE_HERO_IDS) {
      const i = HEROES.findIndex((h) => h.id === id);
      if (i >= 0 && out.indexOf(i) < 0) out.push(i);
    }
    return out.length ? out : HEROES.map((_, i) => i).slice(0, 2);
  }
  function surviveCharGeom() {
    const n = Math.max(1, surviveHeroIndices().length);
    return { n: n, step: 32, y0: 48 };
  }
  function surviveMapIndex() {
    const maps = window.MAPS || [];
    const i = maps.findIndex((m) => m && String(m.id) === '100.1');
    return i >= 0 ? i : Math.min(6, Math.max(0, maps.length - 1));
  }
  // DEV MODE 地图选择子菜单布局：按地图编号排序，每页最多 MAP_PAGE_SIZE 张；当前页由 game.selSlot 所在的绝对位置推导
  const MAP_PAGE_SIZE = 10;
  function mapGeom() {
    const total = Math.max(1, (window.MAPS || []).length);
    const sel = Math.max(0, Math.min(total - 1, game.selSlot | 0));
    const pageCount = Math.ceil(total / MAP_PAGE_SIZE);
    const page = Math.floor(sel / MAP_PAGE_SIZE);
    const start = page * MAP_PAGE_SIZE;
    const n = Math.min(MAP_PAGE_SIZE, total - start);
    // 一页最多 10 行：10 / 9 行用 8~9px 行距，8 行 10px，7 行及以下 12px；文字都落在页脚上方
    const step = n <= 7 ? 12 : (n === 8 ? 10 : (n === 9 ? 9 : 8));
    return { n: n, total: total, page: page, pageCount: pageCount, start: start, step: step, y0: 86 };
  }
  // 地图编号 id 的数值比较（0.1 < 0.2 < 1.1 < 1.5 < 100.1；按小数点分段比数字）
  function mapIdCmp(a, b) {
    const pa = String(a == null ? '' : a).split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b == null ? '' : b).split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }
  // DEV MODE 地图菜单的显示顺序：按地图文件编号（id）升序排列，返回 MAPS 下标数组（MAPS 本身的下标是脚本注册顺序，不变）
  function mapOrder() {
    const maps = window.MAPS || [];
    return maps.map((m, i) => i).sort((a, b) => mapIdCmp(maps[a] && maps[a].id, maps[b] && maps[b].id) || a - b);
  }

  // ================= NPC：数据来自 js/npcs.js 的 window.NPCS（可用 npcEditor.html 可视化编辑） =================
  // tmpl：'merchant' 商人（公主可打开装备商店）/ 'blacksmith' 铁匠（修枪任务）
  const NPC_DEFS = (window.NPCS || []);
  function npcDef(tmpl) {
    return NPC_DEFS.find((d) => (d.tmpl || 'merchant') === tmpl) || NPC_DEFS[0] || { id: 'npc', name: 'NPC', tmpl: tmpl || 'merchant', talks: [] };
  }

  // ================= 装备系统：7 个部位、装备目录、属性结算 =================
  const ENERGY_MAX = 10;           // 冲刺能量上限满值
  const PRINCESS_ENERGY_START = 5; // 公主初始冲刺能量上限（后续剧情可继续解锁提高）
  function heroBaseEnergyMax(heroIdx) {
    const h = HEROES[heroIndex(heroIdx)] || HEROES[0];
    return h && h.tmpl === 'princess' ? PRINCESS_ENERGY_START : ENERGY_MAX;
  }
  // 设置当前冲刺能量上限（DEV 调参 / 后续剧情解锁共用）；调低时同步截断当前能量
  function setEnergyMax(v) {
    game.energyMax = Math.max(1, Math.min(ENERGY_MAX, Math.round(v) || 1));
    if (game.energy > game.energyMax) game.energy = game.energyMax;
  }
  game.setEnergyMax = setEnergyMax;   // 供后续剧情解锁调用
  // 冲刺石像（map1.11 山顶的鸟人石像）授予冲刺：光球飞到公主身上后显示「获得能力：冲刺」，再依次显示提示（内容来自 story.js 的 tip_dash）
  const DASH_TIPS_FALLBACK = ['使用鼠标右键冲刺。', '在地面、在空中都可以冲刺。', '冲刺时可以对敌人造成伤害。', '冲刺消灭敌人，可以获得冲刺能量。'];
  const STATUE_ORB_T = 0.85;      // 光球从石像头顶飞到公主身上的时长（秒）
  const SLOTS = [
    { id: 'head', name: '头饰' },
    { id: 'dress', name: '长裙' },
    { id: 'cape', name: '披风' },
    { id: 'shoes', name: '鞋子' },
    { id: 'weapon', name: '武器' },
    { id: 'neck', name: '项链' },
    { id: 'ring', name: '戒指' }
  ];
  // hp = 血量上限增减（单位：颗心），atk = 攻击力增减，fx = 特殊效果标记，price = 商人处售价（怪物碎片）
  // 装备目录来自 js/items.js 的 window.ITEMS（可用 equipEditor.html 可视化编辑：数据 + 12×12 图标）
  const ITEMS = (window.ITEMS || []).map((d) => ({
    id: d.id, slot: d.slot, name: d.name || d.id, hp: d.hp || 0, atk: d.atk || 0, price: d.price || 0, desc: d.desc || '', fx: d.fx || {}
  }));
  const ITEM_BY_ID = {};
  for (const it of ITEMS) ITEM_BY_ID[it.id] = it;

  // ================= 道具（消耗品 / 任务道具，数据在 js/props.js 的 window.PROPS）=================
  // 拾取后进入暂停菜单的「道具」格（5×10 背包）：铁砧 / 铁块是铁匠任务道具；怪物精华（monster_essence）使用后恢复 1 颗心
  const PROPS = (window.PROPS || []);
  const PROP_BY_ID = {};
  for (const it of PROPS) PROP_BY_ID[it.id] = it;
  function addProp(p, id, n) {
    if (!p || !PROP_BY_ID[id]) return;
    p.props = p.props || {};
    p.props[id] = (p.props[id] || 0) + (n || 1);
  }
  function removeProp(p, id, n) {
    if (!p || !p.props || !p.props[id]) return;
    p.props[id] -= (n || 1);
    if (p.props[id] <= 0) delete p.props[id];
  }
  function propCount(p, id) { return (p && p.props && p.props[id]) || 0; }
  // 使用道具（暂停菜单「道具」格里点击）：怪物精华 → 恢复 1 颗心并消耗 1 个；铁砧 / 铁块不能直接使用（交给铁匠）
  function useProp(id) {
    const def = PROP_BY_ID[id], p = game.player;
    if (!def || !p || propCount(p, id) <= 0) return;
    if (def.effect === 'heal1') {
      if (p.hp >= p.maxHp) { G.audio.hit(); return; }
      p.hp = Math.min(p.maxHp, p.hp + 1);
      removeProp(p, id, 1);
      G.audio.heal();
      G.particles.burst(p.x, p.y - 6, 16, { speed: 62, life: 0.55, color: [PAL.g, PAL.n, PAL.w, PAL.y], size: 2 });
      openPause(id);
    }
  }
  // 公主模板的初始装备：只有公主长裙 + 皇家戒指（浪人模板不带装备）；「破损的铁枪」在 map1.1 的破船边拾取
  const PRINCESS_GEAR = ['d_princess', 'r_royal'];

  function emptyEq() {
    const eq = {};
    for (const s of SLOTS) eq[s.id] = null;
    return eq;
  }
  // 冲刺 / 连续冲刺能力：浪人（tmpl ronin）和护卫骑士（hero id 'guard'）直接拥有冲刺、且可连续冲刺 2 次；
  // 公主初始只能冲刺 1 次，解锁「连续冲刺」能力（game.chainDash）后可以连续冲刺 2 次（用过最后一次后要落地，或在地面等一段冷却才回满）
  const heroHasDash = (h) => !!h && (h.tmpl === 'ronin' || h.id === 'guard');
  const heroChainDash = (h) => !!h && (h.tmpl === 'ronin' || h.id === 'guard' || !!game.chainDash);
  function applyAbilities(p) {
    const h = HEROES[heroIndex(p.hero)] || HEROES[0];
    p.canDash = heroHasDash(h) || !!game.dashOk;
    p.maxDash = heroChainDash(h) ? 2 : 1;
    p.dashLeft = p.maxDash;
    p.dashCd = 0;
  }
  // 按基础属性（HEROES 数据）+ 当前穿戴装备重算主角数值（血量上限、攻击力、冲刺、移速、各类效果标记）
  // 浪人模板：不能换装备，自带 飞马靴 / 风之靴 / 忍者鞋 / 风刃披风 / 结晶项链 与 潜行刺杀(E) / 螺旋手里剑(Q)
  function recalc(p) {
    const h = HEROES[heroIndex(p.hero)] || HEROES[0];
    const f = { bubbles: false, thorns: false, pray: false, windBlade: false, wind: false, pegasus: false, ninja: false, silver: false, trident: false, sweep: false, crystal: false, steel: false, thornRing: false, bushi: false, ulti: false, cloak: false, stealth: false, shuriken: false, flame: false };
    let hp = 0, atk = 0;
    if (h.tmpl === 'ronin') {
      p.bag.length = 0;
      for (const s of SLOTS) p.eq[s.id] = null;
      f.pegasus = f.wind = f.ninja = f.windBlade = f.crystal = f.stealth = f.shuriken = true;
    } else {
      for (const s of SLOTS) {
        const it = ITEM_BY_ID[p.eq[s.id]];
        if (!it) continue;
        hp += it.hp || 0;
        atk += it.atk || 0;
        if (it.fx) for (const k in it.fx) f[k] = true;
      }
    }
    p.tmpl = h.tmpl;              // 行为模板（js/entities.js 按它选择公主 / 浪人的招式逻辑）
    p.spr = h.spr || null;        // 该主角的精灵帧
    // 生存模式击败 Boss 累积的血量上限奖励（离开 / 重开生存模式清零；换装备重算时不会丢）
    const surviveHpBonus = (game.survive && game.survive.active) ? (game.survive.maxHpBonus || 0) : 0;
    p.maxHp = Math.max(1, h.maxHp + hp + surviveHpBonus);
    if (p.hp > p.maxHp) p.hp = p.maxHp;
    p.dmg = Math.max(0, h.atk + atk);
    p.dashTime = h.dashTime + (f.pegasus ? 0.08 : 0);
    p.maxDash = heroChainDash(h) ? 2 : 1;   // 连续冲刺次数（浪人 / 护卫骑士 2 次；公主解锁「连续冲刺」后 2 次）
    if (p.dashLeft == null || p.dashLeft > p.maxDash) p.dashLeft = p.maxDash;
    p.speed = h.speed * (f.wind ? 1.25 : 1);
    p.canWalkWater = f.trident;
    p.f = f;
    p.thornDmg = f.thorns ? 1 + (f.thornRing ? 3 : 0) : 0;
    p.canAttack = h.tmpl === 'ronin' || !!p.eq.weapon;   // 公主必须装备武器才能普通攻击
  }

  function makePlayer(x, y, hero) {
    const p = new G.Player(x, y);
    const sz = G.world.surface(p);   // 出生点若在高台上，初始高度就按台面算
    p.z = sz; p.visSurf = sz; p.safeZ = sz;
    p.hero = heroIndex(hero);
    p.bag = HEROES[p.hero].tmpl === 'princess' ? PRINCESS_GEAR.slice() : [];
    p.eq = emptyEq();
    p.props = {};
    for (const id of p.bag) {
      const it = ITEM_BY_ID[id];
      if (it && !p.eq[it.slot]) p.eq[it.slot] = id;
    }
    p.canDash = HEROES[p.hero].tmpl === 'ronin' || !!game.dashOk;
    p.hp = 999;
    recalc(p);
    applyAbilities(p);
    p.hp = p.maxHp;
    return p;
  }

  function readSlot(k) {
    try {
      const raw = localStorage.getItem(SAVE_KEY + (k + 1));
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || typeof d.played !== 'number' || typeof d.hp !== 'number') return null;
      return d;
    } catch (e) {
      return null;
    }
  }
  function refreshSlots() {
    for (let k = 0; k < 3; k++) game.slots[k] = readSlot(k);
  }
  function fmtTime(sec) {
    const t = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(t / 60), r = t % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  // 文件层：无弹窗，直接写进浏览器源私有文件系统（OPFS）的 saves/slotN.json；localStorage 同步一份供开始菜单读取
  async function savesDir() {
    try {
      if (navigator.storage && navigator.storage.getDirectory) return await navigator.storage.getDirectory();
    } catch (e) { /* 不支持时忽略 */ }
    return null;
  }
  async function writeSlotFile(slot, data) {
    const root = await savesDir();
    if (!root) return;
    try {
      const dir = await root.getDirectoryHandle('saves', { create: true });
      const fh = await dir.getFileHandle('slot' + (slot + 1) + '.json', { create: true });
      const w = await fh.createWritable();
      await w.write(JSON.stringify(data, null, 2));
      await w.close();
    } catch (e) { /* 写入失败时仅保留 localStorage */ }
  }
  async function deleteSlotFile(slot) {
    const root = await savesDir();
    if (!root) return;
    try {
      const dir = await root.getDirectoryHandle('saves');
      await dir.removeEntry('slot' + (slot + 1) + '.json');
    } catch (e) { /* 文件不存在等，忽略 */ }
  }

  // 在篝火处写档：血量、击杀、死亡、游戏时间、所在章节与复活篝火
  function saveNow() {
    if (game.slot < 0) return;
    const p = game.player;
    const data = {
      v: 1,
      savedAt: Date.now(),
      played: Math.round(game.playT * 10) / 10,
      map: game.saveMap,
      saveIdx: game.saveIdx,
      hp: p.hp,
      maxHp: p.maxHp,
      kills: game.kills,
      deaths: game.deaths,
      xp: game.xp,
      hero: p.hero | 0,
      dash: Math.round(p.dashTime * 1000) / 1000,
      dmg: p.dmg,
      energy: game.energy,
      energyMax: game.energyMax,
      dashOk: !!game.dashOk,
      chainDash: !!game.chainDash,
      quest: { anvil: !!game.quest.anvil, forged: !!game.quest.forged },
      bag: p.bag.slice(),
      eq: Object.assign({}, p.eq),
      props: Object.assign({}, p.props || {}),
      bonfireSeen: !!game.bonfireSeen,
      chestGot: Object.assign({}, game.chestGot),
      clearChestUnlocked: Object.assign({}, game.clearChestUnlocked),
      burnedTrees: Object.assign({}, game.burnedTrees),
      litTorches: Object.assign({}, game.litTorches),
      npcTalked: Object.assign({}, game.npcTalked),
      unlockedCaves: Object.assign({}, game.unlockedCaves),
      blockedCaves: Object.assign({}, game.blockedCaves),
      spiderDone: !!game.spiderDone,
      octoNestSeen: !!game.octoNestSeen,
      bossKilled: Object.assign({}, game.bossKilled),
      shopped: !!game.shopped,
      shopStock: Object.assign({}, game.shopStock),
      x: Math.round(p.x),
      y: Math.round(p.y)
    };
    try {
      localStorage.setItem(SAVE_KEY + (game.slot + 1), JSON.stringify(data));
    } catch (e) { /* 存储不可用时忽略 */ }
    refreshSlots();
    writeSlotFile(game.slot, data);
    game.saveFx = 0;   // 画面中央渐入光芒特效
  }

  // 从存档恢复：章节、篝火、血量、击杀/死亡、游戏时间
  function loadSave(s) {
    game.survive = null;
    game.revealCut = null;
    game.kills = Math.max(0, s.kills | 0);
    game.deaths = Math.max(0, s.deaths | 0);
    game.playT = Math.max(0, +s.played || 0);
    game.xp = Math.max(0, s.xp | 0);
    const maps = G.world.mapCount() || 1;
    game.saveMap = Math.min(maps - 1, Math.max(0, s.map | 0));
    game.saveIdx = (s.saveIdx | 0) >= 0 ? (s.saveIdx | 0) : -1;
    game.bossKilled = {};
    if (s.bossKilled && typeof s.bossKilled === 'object') for (const k in s.bossKilled) if (s.bossKilled[k]) game.bossKilled[k] = 1;
    { const bk = bossKillStoreLoad(game.slot); for (const k in bk) game.bossKilled[k] = 1; }   // 本档位击败后立刻记下的 Boss（存档可能是在击败之前存的）
    game.clearChestUnlocked = {};
    if (s.clearChestUnlocked && typeof s.clearChestUnlocked === 'object') for (const k in s.clearChestUnlocked) if (s.clearChestUnlocked[k]) game.clearChestUnlocked[k] = 1;
    game.burnedTrees = {};
    if (s.burnedTrees && typeof s.burnedTrees === 'object') for (const k in s.burnedTrees) if (s.burnedTrees[k]) game.burnedTrees[k] = 1;
    game.litTorches = {};
    if (s.litTorches && typeof s.litTorches === 'object') for (const k in s.litTorches) if (s.litTorches[k]) game.litTorches[k] = 1;
    enterMap(game.saveMap);
    if (game.saveIdx >= game.saves.length) game.saveIdx = -1;
    if (game.saveIdx >= 0) game.saves[game.saveIdx].lit = true;
    const sp = game.saveIdx >= 0 ? game.saves[game.saveIdx] : null;
    const x = sp ? sp.x : G.world.start.x;
    const y = sp ? sp.y + 20 : G.world.start.y;
    const hero = heroIndex(s.hero);
    const p = new G.Player(x, y);
    const sz0 = G.world.surface(p);   // 篝火 / 出生点在高台上时按台面高度落地
    p.z = sz0; p.visSurf = sz0; p.safeZ = sz0;
    p.hero = hero;
    // 装备：旧存档没有 bag / eq 字段时退回初始装备
    p.bag = Array.isArray(s.bag) ? s.bag.filter((id) => ITEM_BY_ID[id]) : (HEROES[hero].tmpl === 'princess' ? PRINCESS_GEAR.slice() : []);
    p.eq = emptyEq();
    if (s.eq && typeof s.eq === 'object') {
      for (const sl of SLOTS) {
        const it = ITEM_BY_ID[s.eq[sl.id]];
        if (it && it.slot === sl.id && p.bag.indexOf(it.id) >= 0) p.eq[sl.id] = it.id;
      }
    } else {
      for (const id of p.bag) {
        const it = ITEM_BY_ID[id];
        if (it && !p.eq[it.slot]) p.eq[it.slot] = id;
      }
    }
    p.props = {};
    if (s.props && typeof s.props === 'object') {
      for (const k in s.props) if (PROP_BY_ID[k] && (s.props[k] | 0) > 0) p.props[k] = s.props[k] | 0;
    }
    game.dashOk = !!(s.dashOk && HEROES[hero].tmpl === 'princess');
    game.chainDash = !!s.chainDash;   // 连续冲刺能力（公主解锁后为 true；旧存档没有该字段 → 未解锁）
    game.devMode = false;
    setEnergyMax(s.energyMax != null ? s.energyMax : heroBaseEnergyMax(hero));
    game.energy = Math.max(0, Math.min(game.energyMax, s.energy | 0));
    game.bonfireSeen = !!s.bonfireSeen;   // 旧存档没有该字段 → 第一次碰篝火时提示一次
    game.chestGot = {};
    if (s.chestGot && typeof s.chestGot === 'object') for (const k in s.chestGot) if (s.chestGot[k]) game.chestGot[k] = 1;
    game.npcTalked = {};
    if (s.npcTalked && typeof s.npcTalked === 'object') for (const k in s.npcTalked) if (s.npcTalked[k]) game.npcTalked[k] = 1;
    game.unlockedCaves = {};
    if (s.unlockedCaves && typeof s.unlockedCaves === 'object') for (const k in s.unlockedCaves) if (s.unlockedCaves[k]) game.unlockedCaves[k] = 1;
    game.blockedCaves = {};
    if (s.blockedCaves && typeof s.blockedCaves === 'object') for (const k in s.blockedCaves) if (s.blockedCaves[k]) game.blockedCaves[k] = 1;
    game.spiderDone = !!s.spiderDone;
    game.octoNestSeen = !!s.octoNestSeen;
    game.shopped = !!s.shopped;
    syncNpcTalked();
    syncLockedCaves();
    syncBlockedCaves();
    buildChests();   // enterMap 在恢复 chestGot 之前就调用过，这里按读档后的已开状态重建当前地图的宝箱
    game.shopStock = {};
    if (s.shopStock && typeof s.shopStock === 'object') for (const k in s.shopStock) if (ITEM_BY_ID[k] || PROP_BY_ID[k]) game.shopStock[k] = Math.max(0, s.shopStock[k] | 0);
    game.trial = null;
    const q = (s.quest && typeof s.quest === 'object') ? s.quest : {};
    game.quest = { anvil: !!q.anvil, forged: !!q.forged };   // 旧档的 block 字段忽略（铁匠任务现在只需要铁砧）
    // 旧存档只有任务标记：把已找回的铁砧补进道具栏；铁枪已修好（铁砧早已交给铁匠）时不再补，并清掉旧档残留的铁砧 / 铁块
    if (game.quest.forged) delete p.props.anvil;
    else if (game.quest.anvil && !p.props.anvil) p.props.anvil = 1;
    delete p.props.block;
    // 兜底：公主存档里没有武器（开场教学途中存档 / 旧档）时补发「破损的铁枪」，避免读档后无法攻击
    if (HEROES[hero].tmpl === 'princess' && !p.eq.weapon && p.bag.indexOf('w_broken') < 0 && p.bag.indexOf('w_iron') < 0 && !game.quest.forged) {
      p.bag.push('w_broken');
      p.eq.weapon = 'w_broken';
    }
    applyAbilities(p);
    p.hp = 999;
    recalc(p);
    p.hp = Math.max(1, Math.min(p.maxHp, s.hp | 0 || p.maxHp));
    game.hero = hero;
    game.player = p;
    game.tutorial = null;
    game.tip = null;
    game.trans = null;
    closeUI();
    game.banner = 1.6;
    game.bannerText = 'LOADED';
    game.stopT = 0;
    game.shakeAmt = 0;
    game.saveFx = -1;
    game.menu = 'main';
    G.world.snapCam(x, y);
    game.state = 'play';
  }

  // 新开一局并使用档位 k（篝火保存时就写进这个档位）
  function startNew(k) {
    game.slot = k;
    game.menu = 'main';
    game.mainSel = 0;
    const startMi = openingMapIndex();
    reset(startMi);
    game.state = 'play';
    // 公主的新游戏从 map0.3 出生点开始开场教学（醒来 → 移动提示）；破船断枪在 map1.1，碰触断枪后继续拾取 / 攻击教学
    if (game.player && game.player.tmpl === 'princess' && game.mapIdx === startMi) beginTutorial();
    else {
      game.banner = 1.6;
      game.bannerText = G.world.tag;
    }
  }

  // 新游戏先播序幕过场，看完再以公主开始
  function startIntro(k) {
    game.hero = princessIndex();
    game.pendingSlot = k;
    game.menu = 'main';
    game.state = 'intro';
    G.intro.start(game);
  }
  game.startAfterIntro = function (k) { startNew(k); };

  // 开发模式：按选定的角色与地图开局（公主 + 直接拥有全部装备 + 直接解锁冲刺；浪人不带装备）
  // 有 3 个空档位就占用一个用于篝火存档；档位全满时以 slot = -1 运行（不影响已有存档，篝火不写档）
  function startDev() {
    let free = -1;
    for (let k = 0; k < 3; k++) if (!game.slots[k]) { free = k; break; }
    game.slot = free;
    game.menu = 'main';
    game.mainSel = 0;
    // DEV 是测试模式：直接选 Boss 地图时，本次强制让该 Boss 重新出现（即使这个档位以前已经击败过它，也能反复测试）；
    // 其它地图仍沿用已击败的 Boss 记录
    const devBossKey = bossDefForIndex(game.mapSel) ? bossKeyForIndex(game.mapSel) : null;
    reset(game.mapSel, true, devBossKey);
    game.devMode = true;        // DEV 模式：暂停菜单里显示冲刺 / 连续冲刺开关和「添加道具」按钮
    const p = game.player;
    if (p.tmpl === 'princess') {
      for (const it of ITEMS) if (p.bag.indexOf(it.id) < 0) p.bag.push(it.id);
      const bossMap = !!bossDefForIndex(game.mapSel);   // DEV 模式进 Boss 战地图（如 1.10）：不能冲刺、武器换成铁枪
      if (bossMap) p.eq.weapon = 'w_iron';
      else if (!p.eq.weapon) p.eq.weapon = 'w_broken';
      const hp0 = p.hp;
      recalc(p);
      p.hp = Math.max(1, Math.min(p.maxHp, hp0));
      game.dashOk = !bossMap;
      game.chainDash = !bossMap;   // DEV 公主默认解锁连续冲刺（可在暂停菜单里关掉）
      applyAbilities(p);
    }
    game.banner = 1.8;
    game.bannerText = 'DEV MODE';
    game.state = 'play';
  }

  // ================= 生存模式：波次、奖励、排行榜 =================
  // 低波次（1~9 波）使用剧情模式出现过、玩家熟悉的敌人；第 10 波 Boss 之后改用 map100.1 的营地编成。
  // 数组下标即波数；Boss 只出现在波数为 10 的倍数时（10、20、30…），这些波不需要普通敌人编成。
  const SURVIVE_STORY_WAVES = [
    null,
    ['slime'],
    ['slime', 'wasp'],
    ['slime', 'wasp', 'brute'],
    ['slime', 'wasp', 'bat', 'spider'],
    ['slime', 'wasp', 'bat', 'spider', 'brute'],
    ['slime', 'wasp', 'bat', 'spider', 'mushroom'],
    ['slime', 'wasp', 'brute', 'eye', 'bat', 'spider'],
    ['slime', 'wasp', 'bat', 'spider', 'crystal', 'golem', 'mushroom'],
    ['wasp', 'brute', 'eye', 'bat', 'spider', 'crystal', 'golem']
  ];
  const SURVIVE_STORY_LAST_WAVE = 9;

  function startSurvive(heroIdx) {
    const hero = heroIndex(heroIdx);
    game.hero = hero;
    game.slot = -1;              // 生存模式不读写普通存档
    game.menu = 'main';
    game.mainSel = 0;
    game.devMode = false;
    reset(surviveMapIndex(), false);
    const p = game.player;
    if (p.tmpl === 'princess') {
      // 与 NEW GAME 教学完成后的初始状态一致：初始长裙 + 皇家戒指 + 破损的铁枪，尚未解锁冲刺
      if (p.bag.indexOf('w_broken') < 0) p.bag.push('w_broken');
      p.eq.weapon = 'w_broken';
      p.hp = 999;
      recalc(p);
      p.hp = p.maxHp;
    }
    const mi = surviveMapIndex();
    const md = (window.MAPS || [])[mi] || {};
    const tiers = Array.isArray(md.campTypes)
      ? md.campTypes.map((a) => (Array.isArray(a) ? a.slice() : [])).filter((a) => a.length)
      : [];
    const sv = (game.survive = {
      active: true, wave: 0, tier: 0, phase: 'pre', timer: 1.6,
      runTime: 0, spawnPoints: [], spawnSeq: 0, tiers: tiers.length ? tiers : [['slime']],
      drops: [], boss: null, reward: null, maxHpBonus: 0, recorded: false, lastRank: 0, board: null
    });
    // 主角出现在地图中间；若中心格不可站立，则就近找一块可行走地面
    let px = (Math.floor(G.MW / 2) + 0.5) * G.TILE, py = (Math.floor(G.MH / 2) + 0.5) * G.TILE;
    if (!G.world.isFree(px, py, p.w, p.h)) {
      let found = null;
      for (let r = 1; r <= 10 && !found; r++) {
        for (let dy = -r; dy <= r && !found; dy++) for (let dx = -r; dx <= r && !found; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = (Math.floor(G.MW / 2) + dx + 0.5) * G.TILE;
          const y = (Math.floor(G.MH / 2) + dy + 0.5) * G.TILE;
          if (G.world.isFree(x, y, p.w, p.h)) found = { x: x, y: y };
        }
      }
      if (found) { px = found.x; py = found.y; }
    }
    p.x = px; p.y = py; p.vx = 0; p.vy = 0; p.kx = 0; p.ky = 0; p.vz = 0;
    p.z = G.world.surface(p); p.visSurf = p.z; p.safeX = px; p.safeY = py; p.safeZ = p.z;
    p.air = false; p.dashT = 0; p.onStairs = false; p.facing = Math.PI / 2;
    // 固定营地只作为极端情况下的备用刷怪点；正常刷怪会优先在主角周围找空地
    const spawns = [];
    for (const c of game.camps) {
      if (!c || Math.hypot(c.x - px, c.y - py) < G.TILE * 8) continue;
      if (G.world.isFree(c.x, c.y, 16, 12)) spawns.push({ x: c.x, y: c.y });
    }
    if (spawns.length < 3) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = px + Math.cos(a) * G.TILE * 11, y = py + Math.sin(a) * G.TILE * 9;
        if (G.world.isFree(x, y, 16, 12)) spawns.push({ x: x, y: y });
      }
    }
    sv.spawnPoints = spawns.length ? spawns : [{ x: G.world.start.x, y: G.world.start.y }];
    // 生存地图只保留地形与战斗：清掉普通模式的交互物、初始刷怪和存档点
    game.spawns.length = 0; game.enemies.length = 0; game.shots.length = 0; game.thrown.length = 0; game.fireballs.length = 0;
    game.drops.length = 0; game.orbs.length = 0; game.chests.length = 0; game.saves.length = 0;
    G.particles.list.length = 0;
    G.world.npcs.length = 0; G.world.pickups.length = 0; G.world.boats.length = 0;
    G.world.trials.length = 0; G.world.portals.length = 0; G.world.lockedCaves.length = 0;
    G.world.necklaces.length = 0; G.world.chests.length = 0; G.world.saves.length = 0;
    G.world.dashStatue = null;
    game.playerLocked = false;
    game.portalLock = false;
    game.state = 'play';
    game.banner = 1.8;
    game.bannerText = 'SURVIVE MODE';
    G.world.snapCam(px, py - 6);
  }

  function surviveSpawnPos(sv) {
    const p = game.player, T = G.TILE;
    const idx = sv.spawnSeq++;
    const baseAngle = sv.wave * 1.7 + idx * 2.39996323;   // 黄金角，让同波刷怪点分散在主角周围
    const radii = [5, 5.5, 4.5, 6, 6.5, 7, 8, 9, 10, 12];  // 优先 4.5~7 格，找不到空地再逐步外扩
    const offsets = [0, 0.16, -0.16, 0.32, -0.32, 0.5, -0.5, 0.72, -0.72, 0.96, -0.96, 1.2, -1.2];
    const used = [];
    for (const s of game.spawns) if (s.survive) used.push(s);
    for (const e of game.enemies) if (e.survive && !e.dead) used.push(e);
    for (const r of radii) {
      for (const off of offsets) {
        const a = baseAngle + off;
        const x = p.x + Math.cos(a) * r * T;
        const y = p.y + Math.sin(a) * r * T;
        if (!G.world.isFree(x, y, 18, 14)) continue;
        let clear = true;
        for (const u of used) {
          if (Math.hypot(u.x - x, u.y - y) < 26) { clear = false; break; }
        }
        if (clear) return { x: x, y: y };
      }
    }
    // 地图边缘或狭窄处找不到附近空地时，才退回原来的营地刷怪点
    const pts = sv.spawnPoints;
    if (pts && pts.length) {
      const base = pts[(sv.spawnSeq++) % pts.length];
      for (let attempt = 0; attempt < 10; attempt++) {
        const a = sv.spawnSeq * 1.31 + attempt * 1.7;
        const r = attempt === 0 ? 0 : 5 + (attempt % 3) * 4;
        const x = base.x + Math.cos(a) * r;
        const y = base.y + Math.sin(a) * r * 0.7;
        if (G.world.isFree(x, y, 16, 12)) return { x: x, y: y };
      }
      return { x: base.x, y: base.y };
    }
    return { x: p.x, y: p.y };
  }

  function surviveBossSpawn(p) {
    const T = G.TILE;
    let best = null;
    for (let ty = 4; ty < G.MH - 4; ty += 2) {
      for (let tx = 4; tx < G.MW - 4; tx += 2) {
        const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
        if (Math.hypot(x - p.x, y - p.y) < T * 9) continue;
        if (!G.world.isFree(x, y, 68, 46)) continue;
        const d = Math.hypot(x - p.x, y - p.y);
        const sc = -Math.abs(d - T * 14) + Math.random() * T * 3;
        if (!best || sc > best.sc) best = { x: x, y: y, sc: sc };
      }
    }
    if (best) return { x: best.x, y: best.y };
    const pts = (game.survive.spawnPoints || []).slice().sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y));
    for (const q of pts) if (G.world.isFree(q.x, q.y, 64, 40)) return q;
    return { x: p.x, y: p.y - T * 12 };
  }

  function spawnSurviveBoss(sv, wave) {
    const p = game.player;
    const pos = surviveBossSpawn(p);
    const def = { name: (BOSS_MON && BOSS_MON.name) || '巨型洞穴蛛', hp: 10 + wave };
    const b = new G.Boss(pos.x, pos.y, def);
    b.survive = true;
    b.camp = -1;
    game.enemies.push(b);
    sv.boss = b;
    G.audio.roar();
    G.particles.burst(pos.x, pos.y - 4, 36, { speed: 120, life: 0.65, color: [PAL.P, PAL.r, PAL.w, PAL.y], size: 2 });
  }

  function startSurviveWave() {
    const sv = game.survive;
    if (!sv || !sv.active) return;
    sv.wave++;
    sv.phase = 'fighting';
    sv.boss = null;
    const wave = sv.wave;
    if (wave % 10 === 0) {
      // 每 10 波：Boss 战，血量 = 10 + 波数（10 波 20 血、20 波 30 血……）
      spawnSurviveBoss(sv, wave);
      game.banner = 1.7;
      game.bannerText = 'WAVE ' + wave + '  BOSS';
      return;
    }
    const story = (wave <= SURVIVE_STORY_LAST_WAVE && SURVIVE_STORY_WAVES[wave]) ? SURVIVE_STORY_WAVES[wave] : null;
    const tiers = sv.tiers && sv.tiers.length ? sv.tiers : [['slime']];
    let base;
    if (story) {
      base = story;
    } else {
      base = tiers[sv.tier % tiers.length];
      sv.tier++;
    }
    // 波次成长放缓：数量由每波 +0.75 降为 +0.5（上限仍为 10），血量由每 5 波 +25% 降为 +15%（Boss 波除外）
    const count = Math.min(10, 1 + Math.floor(wave * 0.5));
    const hpScale = 1 + Math.floor((wave - 1) / 5) * 0.15;
    for (let i = 0; i < count; i++) {
      const type = base[i % base.length];
      const pos = surviveSpawnPos(sv);
      game.spawns.push({ type: type, x: pos.x, y: pos.y, t: 0.7 + i * 0.13, camp: -1, survive: true, hpScale: hpScale });
    }
    game.banner = 1.4;
    game.bannerText = 'WAVE ' + wave;
    G.audio.charge();
  }

  function surviveDropSpot(p, index, count) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const a = -Math.PI / 2 + (index - (count - 1) / 2) * 0.8;
      const r = 22 + attempt * 8;
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r + 2;
      if (G.world.isFree(x, y, 8, 6)) return { x: x, y: y };
    }
    return { x: p.x, y: p.y };
  }

  // 生存模式三选一奖励的候选：优先出现公主还没拿到的「冲刺 / 连续冲刺」与「铁枪」，
  // 再出现「冲刺能量」（上限 5→10，最多 5 次）；其余从尚未拥有的装备里随机补足；
  // 装备 / 能力全拿满时用怪物精华补位，保证始终有三项可选。
  function surviveRewardChoices(p) {
    const out = [];
    const owned = new Set(p.bag || []);
    if (!game.dashOk) out.push({ kind: 'ability', id: 'dash' });
    else if (!game.chainDash) out.push({ kind: 'ability', id: 'chainDash' });
    if (!owned.has('w_iron')) out.push({ kind: 'item', id: 'w_iron' });
    if (p.tmpl === 'princess' && game.energyMax < ENERGY_MAX) out.push({ kind: 'ability', id: 'energy' });
    const taken = new Set(out.map((c) => c.id));
    const pool = ITEMS.filter((it) => !owned.has(it.id) && !taken.has(it.id));
    while (out.length < 3 && pool.length) {
      const j = Math.floor(Math.random() * pool.length);
      out.push({ kind: 'item', id: pool.splice(j, 1)[0].id });
    }
    while (out.length < 3) out.push({ kind: 'essence', count: 1 });
    return out.slice(0, 3);
  }

  function completeSurviveWave() {
    const sv = game.survive, p = game.player;
    if (!sv || !p) return;
    const wave = sv.wave;
    sv.phase = 'intermission';
    sv.timer = 5.0;
    sv.boss = null;
    game.shots.length = 0;   // 清掉上一波残留的敌方弹丸，避免休整时被流弹击杀
    game.fireballs.length = 0;
    game.banner = 1.8;
    game.bannerText = 'WAVE ' + wave + ' CLEAR';
    G.audio.chest();
    G.audio.heal();
    // 每波结束固定掉 1 个怪物精华；刚结束的是 Boss 波（波数为 10 的倍数）时，公主和浪人都额外多掉 1 个（共 2 个）。
    // 公主等可换装备的主角还会再掉 1 个光球，接触光球打开三选一奖励菜单；浪人没有光球。
    const essenceCount = (wave % 10 === 0) ? 2 : 1;
    if (p.tmpl === 'ronin') {
      for (let i = 0; i < essenceCount; i++) {
        const pos = surviveDropSpot(p, i, essenceCount);
        game.drops.push({ id: 'monster_essence', x: pos.x, y: pos.y, t: 0 });
      }
    } else {
      const total = essenceCount + 1;
      let idx = 0;
      for (let i = 0; i < essenceCount; i++) {
        const pos = surviveDropSpot(p, idx++, total);
        game.drops.push({ id: 'monster_essence', x: pos.x, y: pos.y, t: 0 });
      }
      const pos = surviveDropSpot(p, idx, total);
      sv.drops.push({ kind: 'orb', x: pos.x, y: pos.y, t: 0 });
    }
  }

  function grantSurviveAbility(p, id) {
    if (id === 'dash') {
      if (game.dashOk) return false;
      game.dashOk = true;
      applyAbilities(p);
      G.audio.chest();
      showToast('获得能力：冲刺');
      G.particles.burst(p.x, p.y - 6, 24, { speed: 86, life: 0.55, color: ['#8fd8ff', PAL.w, PAL.y], size: 2 });
      return true;
    }
    if (id === 'chainDash') {
      if (game.chainDash) return false;
      game.chainDash = true;
      applyAbilities(p);
      G.audio.chest();
      showToast('获得能力：连续冲刺');
      G.particles.burst(p.x, p.y - 6, 24, { speed: 86, life: 0.55, color: ['#ffb3e6', PAL.w, PAL.y], size: 2 });
      return true;
    }
    if (id === 'energy') {
      // 公主专属「冲刺能量」：冲刺能量上限 +1，从初始 5 提升到最高 10（最多 5 次）
      if (p.tmpl !== 'princess' || game.energyMax >= ENERGY_MAX) return false;
      setEnergyMax(game.energyMax + 1);
      G.audio.chest();
      showToast('获得能力：冲刺能量（上限 ' + game.energyMax + '）');
      G.particles.burst(p.x, p.y - 6, 24, { speed: 86, life: 0.55, color: [PAL.y, PAL.o, '#8fd8ff', PAL.w], size: 2 });
      return true;
    }
    return false;
  }

  // 发放玩家在三选一菜单里选中的奖励
  function applySurviveReward(choice) {
    const p = game.player;
    if (!p || !choice) return;
    if (choice.kind === 'ability') { grantSurviveAbility(p, choice.id); return; }
    if (choice.kind === 'item') {
      const def = ITEM_BY_ID[choice.id];
      if (!def) return;
      if (p.bag.indexOf(def.id) < 0) p.bag.push(def.id);   // 和宝箱一致：先进背包，由玩家在暂停菜单里决定是否穿戴
      G.audio.chest();
      G.particles.burst(p.x, p.y - 6, 18, { speed: 80, life: 0.55, color: [PAL.y, PAL.w, '#8fd8ff'], size: 2 });
      showToast('获得装备：' + def.name);
      return;
    }
    if (choice.kind === 'essence') {
      addProp(p, 'monster_essence', choice.count || 1);
      G.audio.chest();
      G.particles.burst(p.x, p.y - 6, 14, { speed: 70, life: 0.5, color: [PAL.g, PAL.n, PAL.w, PAL.y], size: 2 });
      showToast('获得' + ((PROP_BY_ID.monster_essence && PROP_BY_ID.monster_essence.name) || '怪物精华'));
    }
  }

  function updateSurviveDrops(dt, p, sv) {
    for (let i = sv.drops.length - 1; i >= 0; i--) {
      const d = sv.drops[i];
      d.t += dt;
      if (d.t < 0.35) continue;
      if (onGround(p) && Math.abs(p.x - d.x) < 13 && Math.abs(p.y - d.y) < 12) {
        sv.drops.splice(i, 1);
        if (d.kind === 'orb') {
          openSurviveRewardMenu();   // 三选一菜单，打开后游戏暂停（game.ui = 'surviveReward'）
          return;
        }
      }
    }
  }

  function updateSurvive(dt, p) {
    const sv = game.survive;
    if (!sv || !sv.active || game.state !== 'play') return;
    sv.runTime += dt;
    updateSurviveDrops(dt, p, sv);
    if (game.ui) return;   // 光球刚打开奖励菜单：本帧不再推进波次计时 / 下一波
    if (sv.phase === 'pre' || sv.phase === 'intermission') {
      sv.timer -= dt;
      if (sv.timer <= 0) startSurviveWave();
      return;
    }
    if (sv.phase === 'fighting') {
      const pending = game.spawns.some((s) => s.survive);
      const alive = game.enemies.some((e) => !e.dead);
      if (!pending && !alive) completeSurviveWave();
    }
  }

  function deleteSlot(k) {
    try {
      localStorage.removeItem(SAVE_KEY + (k + 1));
    } catch (e) { /* 忽略 */ }
    bossKillStoreClear(k);
    refreshSlots();
    deleteSlotFile(k);
  }

  // 开始菜单：主菜单（NEW GAME / LOAD GAME / DEV MODE / SURVIVE MODE）→ 选角色 / 读档 / 满档删档 子菜单
  function updateTitleMenu(inp) {
    const clk = inp.click();
    const hov = inp.pos();   // 鼠标悬停位置：移到某条目上时选中并高亮它（光标跟过去，其它条目变灰）
    if (game.menu === 'main') {
      if (inp.menuUp()) game.mainSel = (game.mainSel + 3) % 4;
      if (inp.menuDown()) game.mainSel = (game.mainSel + 1) % 4;
      if (hov && Math.abs(hov.x - G.W / 2) < 56) {
        const r = Math.floor((hov.y - (MAIN_Y0 - 4)) / MAIN_STEP);
        if (r >= 0 && r <= 3) game.mainSel = r;
      }
      let go = -1;
      if (inp.menuConfirm()) go = game.mainSel;
      if (clk && Math.abs(clk.x - G.W / 2) < 56) {
        const r = Math.floor((clk.y - MAIN_Y0) / MAIN_STEP);
        if (r >= 0 && r <= 3) {
          game.mainSel = r;
          go = r;
        }
      }
      if (go === 3) {
        // 生存模式：先选角色（公主 / 浪人），再直接进入 map100.1 的波次挑战
        game.menu = 'surviveChar';
        game.selSlot = 0;
        return;
      }
      if (go === 2) {
        // 开发模式：先选角色（浪人 / 公主）
        game.menu = 'char';
        game.selSlot = 0;
        return;
      }
      if (go === 0) {
        // 新游戏：固定以公主开局，先播序幕；有空的档位就直接开始，3 个都用了先选一个删除
        game.hero = princessIndex();
        let free = -1;
        for (let k = 0; k < 3; k++) if (!game.slots[k]) { free = k; break; }
        if (free >= 0) startIntro(free);
        else {
          game.menu = 'delete';
          game.selSlot = 0;
        }
      } else if (go === 1) {
        game.menu = 'load';
        game.selSlot = 0;
        for (let k = 0; k < 3; k++) if (game.slots[k]) { game.selSlot = k; break; }
      }
      return;
    }

    // 选角色子菜单（DEV MODE）：RONIN / PRINCESS
    if (game.menu === 'char') {
      if (inp.menuBack()) {
        game.menu = 'main';
        return;
      }
      const gm = charGeom();
      if (inp.menuUp()) game.selSlot = (game.selSlot + gm.n - 1) % gm.n;
      if (inp.menuDown()) game.selSlot = (game.selSlot + 1) % gm.n;
      // 每条占满「名字 + 副标题」（约 13px 高）在行距里居中的那一段，鼠标落在条目下半部分也算这一条
      const top = gm.y0 - Math.max(0, Math.floor((gm.step - 13) / 2));
      if (hov && Math.abs(hov.x - G.W / 2) < 62) {
        const r = Math.floor((hov.y - top) / gm.step);
        if (r >= 0 && r < gm.n && hov.y < top + gm.n * gm.step) game.selSlot = r;
      }
      let pick = -1;
      const dg0 = inp.digitPressed();
      if (dg0 >= 1 && dg0 <= gm.n) pick = dg0 - 1;
      if (inp.menuConfirm()) pick = game.selSlot;
      if (clk && Math.abs(clk.x - G.W / 2) < 62) {
        const r = Math.floor((clk.y - top) / gm.step);
        if (r >= 0 && r < gm.n && clk.y < top + gm.n * gm.step) {
          game.selSlot = r;
          pick = r;
        }
      }
      if (pick < 0) return;
      game.hero = pick;
      // 选完角色再选地图（列出全图，按地图编号排序；默认停在上次选的那张）
      game.menu = 'map';
      { const ord = mapOrder(); const pos = ord.indexOf(game.mapSel | 0); game.selSlot = pos >= 0 ? pos : 0; }
      return;
    }

    // 地图子菜单（DEV MODE）：选角色之后选择要进入的地图
    if (game.menu === 'map') {
      const ord = mapOrder();
      const total = Math.max(1, ord.length);
      if (inp.menuBack()) {
        game.menu = 'char';
        game.selSlot = game.hero;
        return;
      }
      // selSlot 始终是地图编号排序后的绝对位置：上下键跨页时自动翻页，左右键整页翻
      let sel = Math.max(0, Math.min(total - 1, game.selSlot | 0));
      if (inp.menuUp()) sel = (sel + total - 1) % total;
      if (inp.menuDown()) sel = (sel + 1) % total;
      if (inp.menuLeft() || inp.menuRight()) {
        const pages = Math.ceil(total / MAP_PAGE_SIZE);
        const dir = inp.menuRight() ? 1 : -1;
        const page = Math.floor(sel / MAP_PAGE_SIZE);
        const target = Math.max(0, Math.min(pages - 1, page + dir));
        if (target !== page) {
          const local = sel % MAP_PAGE_SIZE;
          const targetStart = target * MAP_PAGE_SIZE;
          const targetN = Math.min(MAP_PAGE_SIZE, total - targetStart);
          sel = targetStart + Math.min(local, targetN - 1);
        }
      }
      game.selSlot = sel;
      const mm = mapGeom();
      // 每条文字约 5px 高，在行距里居中：鼠标落在条目文字附近（含下半部分）都算这一条
      const top = mm.y0 - Math.max(0, Math.floor((mm.step - 5) / 2));
      if (hov && Math.abs(hov.x - G.W / 2) < 120) {
        const r = Math.floor((hov.y - top) / mm.step);
        if (r >= 0 && r < mm.n) game.selSlot = mm.start + r;
      }
      let pick = -1;
      const dg = inp.digitPressed10();
      if (dg >= 1 && dg <= mm.n) pick = mm.start + dg - 1;
      if (inp.menuConfirm()) pick = game.selSlot;
      if (clk && Math.abs(clk.x - G.W / 2) < 120) {
        const r = Math.floor((clk.y - top) / mm.step);
        if (r >= 0 && r < mm.n) {
          game.selSlot = mm.start + r;
          pick = game.selSlot;
        }
      }
      if (pick < 0) return;
      game.mapSel = ord[Math.min(ord.length - 1, Math.max(0, pick))] | 0;
      startDev();
      return;
    }

    // 生存模式选角色子菜单：只有公主和浪人
    if (game.menu === 'surviveChar') {
      const hi = surviveHeroIndices();
      const gm = surviveCharGeom();
      if (inp.menuBack()) {
        game.menu = 'main';
        game.mainSel = 3;
        return;
      }
      if (inp.menuUp()) game.selSlot = (game.selSlot + gm.n - 1) % gm.n;
      if (inp.menuDown()) game.selSlot = (game.selSlot + 1) % gm.n;
      const top = gm.y0 - Math.max(0, Math.floor((gm.step - 13) / 2));
      if (hov && Math.abs(hov.x - G.W / 2) < 62) {
        const r = Math.floor((hov.y - top) / gm.step);
        if (r >= 0 && r < gm.n && hov.y < top + gm.n * gm.step) game.selSlot = r;
      }
      let pick = -1;
      const dg0 = inp.digitPressed();
      if (dg0 >= 1 && dg0 <= gm.n) pick = dg0 - 1;
      if (inp.menuConfirm()) pick = game.selSlot;
      if (clk && Math.abs(clk.x - G.W / 2) < 62) {
        const r = Math.floor((clk.y - top) / gm.step);
        if (r >= 0 && r < gm.n && clk.y < top + gm.n * gm.step) {
          game.selSlot = r;
          pick = r;
        }
      }
      if (pick < 0) return;
      startSurvive(hi[Math.min(hi.length - 1, Math.max(0, pick))]);
      return;
    }

    // 子菜单（load / delete）：3 个档位
    if (inp.menuBack()) {
      game.menu = 'main';
      return;
    }
    if (inp.menuUp()) game.selSlot = (game.selSlot + 2) % 3;
    if (inp.menuDown()) game.selSlot = (game.selSlot + 1) % 3;
    if (hov && Math.abs(hov.x - G.W / 2) < 96) {
      const top = SLOT_Y0 - 4;
      const r = Math.floor((hov.y - top) / SLOT_STEP);
      if (r >= 0 && r < 3 && hov.y < top + 3 * SLOT_STEP) game.selSlot = r;
    }
    let pick = -1;
    const dg = inp.digitPressed();
    if (dg) pick = dg - 1;
    if (inp.menuConfirm()) pick = game.selSlot;
    if (clk && Math.abs(clk.x - G.W / 2) < 96) {
      const r = Math.floor((clk.y - SLOT_Y0) / SLOT_STEP);
      if (r >= 0 && r < 3) {
        game.selSlot = r;
        pick = r;
      }
    }
    if (pick < 0) return;
    if (game.menu === 'load') {
      if (game.slots[pick]) {
        game.slot = pick;
        loadSave(game.slots[pick]);
      }
      // 空档位不能读取：忽略
    } else {
      deleteSlot(pick);
      startIntro(pick);
    }
  }

  // ================= 游戏内覆盖层：商人对话 / 装备商店 / 试炼 / 暂停 / 装备 =================
  const uiEl = document.getElementById('ui');
  function placeUI() {
    const r = G.canvas.getBoundingClientRect();
    uiEl.style.left = r.left + 'px';
    uiEl.style.top = r.top + 'px';
    uiEl.style.width = r.width + 'px';
    uiEl.style.height = r.height + 'px';
    uiEl.style.setProperty('--uh', r.height + 'px');   // 对话框字号等按覆盖层高度等比缩放
  }
  G.placeUI = placeUI;
  window.addEventListener('resize', () => { if (game.ui || game.state === 'intro') placeUI(); });
  // 触屏设备画布缩放由 gfx.js 的 resize 驱动（visualViewport 变化时 window resize 不一定触发），同步贴合覆盖层
  window.addEventListener('gameviewresize', () => { if (game.ui || game.state === 'intro') placeUI(); });
  let dlg = null;   // 当前 NPC 对话状态 { id, name, tmpl, pages:[{ who, text }], i, sub, primary }
  function openUI(kind, html) {
    game.ui = kind;
    if (kind !== 'pause' && kind !== 'shop') padNav = null;   // 暂停 / 商店重绘时保留手柄光标，其它面板清空
    placeUI();
    uiEl.innerHTML = html;
    uiEl.classList.remove('hidden');
    uiEl.classList.toggle('dlgmode', kind === 'dialog');
    uiEl.classList.toggle('pausemode', kind === 'pause' || kind === 'surviveReward');   // 奖励三选一沿用暂停菜单的蓝金面板样式
    uiEl.classList.toggle('shopmode', kind === 'shop');
    if (kind !== 'dialog') dlg = null;
  }
  function closeUI() {
    const cb = dlg && dlg.onClose;
    game.ui = null;
    padNav = null;
    dlg = null;
    uiEl.classList.remove('cine');
    uiEl.classList.remove('dlgmode');
    uiEl.classList.remove('pausemode');
    uiEl.classList.remove('shopmode');
    uiEl.classList.add('hidden');
    uiEl.innerHTML = '';
    if (cb) cb();   // 对话关闭后的回调（开场教学里推进流程）
  }
  // ===== 手柄菜单光标（暂停菜单 / 商店）=====
  // 右摇杆、左摇杆、十字键（以及键盘方向键 / WASD）移动光标，A / Enter / Space / J 确认使用，B / Esc 退出。
  // 暂停菜单打开时游戏暂停，左摇杆 / WASD 不再控制主角移动。
  // 光标按屏幕位置做上下左右就近移动，空格子不参与（只选可用的装备图标、背包道具、DEV 按钮、商店货物和按钮）。
  const PAD_NAV_SELECTORS = {
    pause: 'button.ic, button.bagcell.filled, button.devbtn, button.devprop, #ui-resume, #ui-title',
    shop: 'button.item, #ui-leave'
  };
  let padNav = null;   // { kind, idx, key, items:[Element] }
  function padNavKey(el) {
    if (!el) return '';
    if (el.id) return '#' + el.id;
    const ds = el.dataset || {};
    if (el.classList.contains('ic')) return 'ic|' + (ds.s || '') + '|' + (ds.id || '');
    if (el.classList.contains('bagcell')) return 'bag|' + (ds.prop || '');
    if (el.classList.contains('devprop')) return 'devprop|' + (ds.prop || '');
    if (el.classList.contains('item')) return 'item|' + (ds.i || '');
    return '';
  }
  function setupPadNav(kind) {
    const sel = PAD_NAV_SELECTORS[kind];
    if (!sel || !uiEl || game.ui !== kind) { padNav = null; return; }
    const prev = padNav && padNav.kind === kind ? padNav : null;
    const items = Array.from(uiEl.querySelectorAll(sel)).filter((el) => !el.disabled && el.getClientRects().length > 0);
    if (!items.length) { padNav = { kind: kind, idx: 0, key: '', items: [] }; return; }
    let idx = 0;
    if (prev && prev.items.length) {
      const found = items.findIndex((el) => padNavKey(el) === prev.key);
      idx = found >= 0 ? found : Math.min(prev.idx, items.length - 1);
    } else {
      // 公主首次打开暂停菜单：优先停在道具栏的「怪物精华」上（全局暂停菜单通用）；
      // 没有怪物精华时按原优先级：装备图标 → 背包道具 / DEV 按钮 → 继续游戏 → 返回标题；商店停在第一件货物。
      let picked = false;
      if (kind === 'pause' && game.player && game.player.tmpl === 'princess') {
        const ess = items.findIndex((el) => {
          try { return el.matches('button.bagcell.filled[data-prop="monster_essence"]'); } catch (e) { return false; }
        });
        if (ess >= 0) { idx = ess; picked = true; }
      }
      if (!picked) {
        const priority = kind === 'pause'
          ? ['button.ic', 'button.bagcell.filled', 'button.devbtn', 'button.devprop', '#ui-resume', '#ui-title']
          : ['button.item', '#ui-leave'];
        for (const sel1 of priority) {
          const i0 = items.findIndex((el) => { try { return el.matches(sel1); } catch (e) { return false; } });
          if (i0 >= 0) { idx = i0; break; }
        }
      }
    }
    padNav = { kind: kind, idx: idx, key: '', items: items };
    paintPadNav();
  }
  function paintPadNav() {
    if (!uiEl) return;
    uiEl.querySelectorAll('.padsel').forEach((el) => el.classList.remove('padsel'));
    if (!padNav || !padNav.items.length) return;
    const el = padNav.items[padNav.idx];
    if (!el) return;
    padNav.key = padNavKey(el);
    el.classList.add('padsel');
    if (typeof el.onmouseenter === 'function') { try { el.onmouseenter(); } catch (e) { /* 忽略说明刷新失败 */ } }
    try { if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* 忽略 */ }
  }
  function padNavMove(dx, dy) {
    if (!padNav || padNav.items.length < 2) return;
    const cur = padNav.items[padNav.idx];
    if (!cur) return;
    const cr = cur.getBoundingClientRect(), cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < padNav.items.length; i++) {
      if (i === padNav.idx) continue;
      const r = padNav.items[i].getBoundingClientRect();
      if (!r.width && !r.height) continue;
      const ddx = r.left + r.width / 2 - cx, ddy = r.top + r.height / 2 - cy;
      let main, cross;
      if (dx > 0) { if (ddx <= 6) continue; main = ddx; cross = Math.abs(ddy); }
      else if (dx < 0) { if (ddx >= -6) continue; main = -ddx; cross = Math.abs(ddy); }
      else if (dy > 0) { if (ddy <= 6) continue; main = ddy; cross = Math.abs(ddx); }
      else { if (ddy >= -6) continue; main = -ddy; cross = Math.abs(ddx); }
      const score = main + cross * 2.4;   // 优先同列 / 同行，再按距离
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best >= 0) { padNav.idx = best; paintPadNav(); }
  }
  function updatePadMenu(kind, inp) {
    if (!padNav || padNav.kind !== kind) setupPadNav(kind);
    if (!padNav || !padNav.items.length) return false;
    if (inp.padMenuX()) padNavMove(inp.padMenuX(), 0);
    else if (inp.padMenuY()) padNavMove(0, inp.padMenuY());
    if (inp.padConfirm() || inp.menuConfirm()) {
      const el = padNav.items[padNav.idx];
      if (el) el.click();
      return true;
    }
    return false;
  }
  // ===== NPC 对话框：底部 1/4 全宽对话框 + 对话框上方左右两侧立绘（左主角 / 右对方；正在说话的一方立绘正常，另一方置灰） =====
  const PORTRAIT_BY_ID = { princess: 'portraitPrincess', ronin: 'portraitRonin', merchant: 'portraitMerchant', blacksmith: 'portraitBlacksmith' };
  const PORTRAIT_EXPR_KEYS = ['calm', 'angry', 'happy', 'scared', 'pain', 'shout', 'sad'];
  function normalizePortraitExpr(v) { return PORTRAIT_EXPR_KEYS.indexOf(v) >= 0 ? v : 'calm'; }
  const porUrls = {};
  // key：'portraitPrincess' 等内置立绘键，/'npc:<NPC id>'（来自 js/npcs.js 的 portrait 字段），/'hero:<主角 id>'（来自 js/heroes.js 的 portrait 字段）
  // expr：'calm' | 'angry' | 'happy' | 'scared' | 'pain' | 'shout' | 'sad'；缺差分 / 无效 / 未指定时回退平静主立绘
  function portraitUrl(key, expr) {
    const ex = normalizePortraitExpr(expr);
    const cacheKey = key + '|' + ex;
    if (!porUrls[cacheKey]) {
      let sp = null;
      if (key.indexOf('npc:') === 0) {
        const id = key.slice(4);
        if (ex !== 'calm') sp = ((G.SPR.portraitNpcExpr || {})[id] || {})[ex] || null;
        if (!sp) sp = (G.SPR.portraitNpc || {})[id];
      } else if (key.indexOf('hero:') === 0) {
        const id = key.slice(5);
        if (ex !== 'calm') sp = ((G.SPR.heroPortraitExpr || {})[id] || {})[ex] || null;
        if (!sp) sp = (G.SPR.heroPortrait || {})[id];
      } else {
        sp = G.SPR[key];
      }
      porUrls[cacheKey] = sp && sp.img ? sp.img.toDataURL() : '';
    }
    return porUrls[cacheKey];
  }
  // 立绘实际像素尺寸（多数为 48×60；癞蛤蟆大王等宽立绘可以是其他宽度）：用于对话框 img 的宽高比例
  function portraitSize(key, expr) {
    const ex = normalizePortraitExpr(expr);
    let sp = null;
    if (key.indexOf('npc:') === 0) {
      const id = key.slice(4);
      if (ex !== 'calm') sp = ((G.SPR.portraitNpcExpr || {})[id] || {})[ex] || null;
      if (!sp) sp = (G.SPR.portraitNpc || {})[id];
    } else if (key.indexOf('hero:') === 0) {
      const id = key.slice(5);
      if (ex !== 'calm') sp = ((G.SPR.heroPortraitExpr || {})[id] || {})[ex] || null;
      if (!sp) sp = (G.SPR.heroPortrait || {})[id];
    } else {
      sp = G.SPR[key];
    }
    return sp ? { w: sp.w || 48, h: sp.h || 60 } : { w: 48, h: 60 };
  }
  function playerPortraitKey() {
    const p = game.player;
    if (!p) return 'portraitPrincess';
    const h = HEROES[heroIndex(p.hero)];
    if (h && h.id && (G.SPR.heroPortrait || {})[h.id]) return 'hero:' + h.id;   // 按主角 id 取立绘（护卫骑士等自定义主角用自己的立绘）
    return (p.tmpl === 'ronin') ? 'portraitRonin' : 'portraitPrincess';
  }
  function playerTitle() {
    const p = game.player;
    const h = p ? HEROES[heroIndex(p.hero)] : null;
    if (h && h.cname) return h.cname;   // 中文名来自 js/heroes.js 的 cname（公主 / 浪人 / 护卫骑士…）
    return (p && p.tmpl === 'ronin') ? '浪人' : '公主';
  }
  function npcPortraitKey(npc) {
    // 优先用 js/npcs.js 里这名 NPC 自己的立绘（portrait 字段），没有时退回按模板的默认立绘
    if (npc && npc.id && (G.SPR.portraitNpc || {})[npc.id]) return 'npc:' + npc.id;
    if (npc && npc.id && PORTRAIT_BY_ID[npc.id]) return PORTRAIT_BY_ID[npc.id];
    return npc && npc.tmpl === 'blacksmith' ? 'portraitBlacksmith' : 'portraitMerchant';
  }
  // npc: { id, name, tmpl, solo }；pages: [{ who: 'npc' | 'player', text, expr }]（text 可含 <br>；expr 可选，默认 calm）；primary: { label, fn } 在最后一页按 Enter / 点击对话框触发
  // solo: true = 只有主角独白（不显示右侧立绘，所有页都用主角头像）；onClose: 对话框关闭后的回调
  function talkDialog(npc, pages, primary, onClose) {
    dlg = { id: npc.id || '', name: npc.name || 'NPC', tmpl: npc.tmpl || 'merchant', solo: !!npc.solo, pages: (pages || []).filter((pg) => pg && pg.text), i: 0, primary: primary || null, onClose: onClose || null };
    if (!dlg.pages.length) dlg.pages.push({ who: 'npc', text: '……' });
    renderDialog();
  }
  function renderDialog() {
    if (!dlg) return;
    const pg = dlg.pages[dlg.i] || dlg.pages[0];
    const playerTalk = dlg.solo || pg.who === 'player';
    const pgExpr = normalizePortraitExpr(pg.expr);
    const midPor = dlg.tmpl === 'stele';   // 石碑：立绘放在画面中间（.por.mid），不占右侧
    const playerKey = playerPortraitKey(), playerExpr = playerTalk ? pgExpr : 'calm';
    const npcKey = npcPortraitKey(dlg), npcExpr = playerTalk ? 'calm' : pgExpr;
    const pSz = portraitSize(playerKey, playerExpr), nSz = portraitSize(npcKey, npcExpr);
    const dlgHints = hintHtml(pg.text);
    const html = '<div class="dlg"><div class="dlg-stage">' +
      '<img class="por left' + (playerTalk ? '' : ' off') + '" width="' + pSz.w + '" height="' + pSz.h + '" alt="" src="' + portraitUrl(playerKey, playerExpr) + '">' +
      (dlg.solo ? '' : '<img class="por ' + (midPor ? 'mid' : 'right') + (playerTalk ? ' off' : '') + (nSz.w > 48 ? ' wide' : '') + '" width="' + nSz.w + '" height="' + nSz.h + '" alt="" src="' + portraitUrl(npcKey, npcExpr) + '">') + '</div>' +
      '<div class="dlg-box" id="dlg-box"><div class="dlg-head">' +
      '<span class="dlg-name">' + (playerTalk ? playerTitle() : dlg.name) + '</span></div>' +
      '<div class="dlg-text">' + pg.text + dlgHints + '</div></div></div>';
    openUI('dialog', html);
    // 左键点对话框内外任意位置都翻到下一句（#dlg-box 的点击会冒泡到 .dlg）
    const root = uiEl.querySelector('.dlg');
    if (root) root.onclick = () => dialogConfirm();
  }
  // Enter / J / Space / 点击对话框：翻到下一页；最后一页有主按钮就执行主按钮，否则关闭
  function dialogConfirm() {
    if (!dlg) { closeUI(); return; }
    if (dlg.i < dlg.pages.length - 1) { dlg.i++; G.audio.talk(); renderDialog(); return; }
    if (dlg.primary) dlg.primary.fn();
    else closeUI();
  }
  // ===== NPC 对话段（数据在 js/npcs.js 的 talks 数组，可用 npcEditor.html 逐句增删改）=====
  // 事件检测：判断某个事件是否已发生
  function npcEventOn(ev, npc) {
    switch (ev) {
      case 'talked': return !!(npc && npc.talked);   // 曾与这名 NPC 对话过
      case 'forged': return !!game.quest.forged;      // 铁枪已修好（铁匠任务完成）
      case 'dash': return !!game.dashOk;              // 已通过冲刺试炼（解锁冲刺）
      case 'shopped': return !!game.shopped;          // 曾在商人处买过装备
      default: return false;
    }
  }
  // 物品检测：判断玩家是否持有某件武器 / 已找回某个任务道具（anvil 铁砧；block 铁块已不参与任务）
  function npcItemOn(it, p) {
    if (it === 'anvil') return !!game.quest.anvil;
    return !!(p && Array.isArray(p.bag) && p.bag.indexOf(it) >= 0);
  }
  // 选对话段：先按从上到下的顺序在「有条件的段」（events 或 items 非空）里找第一个全部满足的；都没命中时才用第一段「无条件段」（events 与 items 都为空）兜底
  // 这样无条件段（通常是第一次见面时的长对话）不会挡住后面带条件的段（比如只勾了「曾对话过 talked」的再次对话段）
  function pickNpcTalk(def, npc, p) {
    const talks = def && Array.isArray(def.talks) ? def.talks : [];
    let fallback = null;
    for (const t of talks) {
      const evs = Array.isArray(t.events) ? t.events : [];
      const its = Array.isArray(t.items) ? t.items : [];
      if (!evs.length && !its.length) {
        if (!fallback) fallback = t;
        continue;
      }
      if (evs.every((e) => npcEventOn(e, npc)) && its.every((i) => npcItemOn(i, p))) return t;
    }
    return fallback;
  }
  function talkPages(talk, fallbackText) {
    const lines = talk && Array.isArray(talk.lines) ? talk.lines.filter((l) => l && l.text) : [];
    if (!lines.length) return [{ who: 'npc', text: fallbackText || '……' }];
    return lines.map((l) => ({ who: l.who === 'player' ? 'player' : 'npc', text: String(l.text), expr: normalizePortraitExpr(l.expr) }));
  }
  // NPC 对话：按对话段决定开启哪一段；最后一句确认后按该段的 action 触发：none 仅对话 / shop 打开装备商店 / forge 把铁砧交给他（修枪）
  // 浪人（主角模板 ronin）对商人 / 铁匠只显示固定寒暄，不走对话段；鸟人族 / 人鱼族等普通对话 NPC 走正常对话段
  function openDialog(npc) {
    const tmpl = npc && npc.tmpl ? npc.tmpl : 'merchant';
    const def = npcDef(tmpl);
    const name = def.name || 'NPC';
    const p = game.player;
    const who = { id: def.id || tmpl, name: name, tmpl: tmpl };
    G.audio.talk();
    if (p && p.tmpl === 'ronin' && (tmpl === 'merchant' || tmpl === 'blacksmith')) {
      const key = tmpl === 'blacksmith' ? 'ronin_blacksmith' : 'ronin_merchant';
      const fallback = [
        { who: 'npc', text: tmpl === 'blacksmith' ? '“浪人一身轻装，没什么可修的。”' : '“浪人一身轻装，用不上这些。”' },
        { who: 'player', text: '“那就不打扰了。”' }
      ];
      talkDialog(who, storyPages(key, fallback, true), null);
      return;
    }
    const talk = pickNpcTalk(def, npc, p);
    if (npc) {
      npc.talked = true;   // 记下「和这名 NPC 对话过」，供后续对话段的事件检测使用
      const ni = G.world.npcs.indexOf(npc);
      if (ni >= 0) game.npcTalked[G.world.mapIndex + ':' + ni] = 1;   // 随存档保存，进出地图 / 读档后不会退回首次对话
    }
    const pages = talkPages(talk, '……');
    const act = talk && talk.action;
    let primary = null;
    if (act === 'shop') primary = { label: '进入商店', fn: openShop };
    else if (act === 'forge') primary = { label: '把铁砧交给他', fn: () => forgeSpear(npc) };
    talkDialog(who, pages, primary);
  }
  // 铁匠修枪：把「破损铁枪」(w_broken) 修复为「铁枪」(w_iron)；修好后按「铁枪已修好（forged）」事件重新选对话段显示台词
  function forgeSpear(npc) {
    const p = game.player;
    if (!p) return;
    const i = p.bag.indexOf('w_broken');
    if (i >= 0) p.bag.splice(i, 1);
    if (p.bag.indexOf('w_iron') < 0) p.bag.push('w_iron');
    if (p.eq.weapon === 'w_broken') p.eq.weapon = 'w_iron';
    // 铁砧交给铁匠：从道具栏彻底清掉（旧档里若还有铁块也一并收走）；game.quest.anvil 保持为 true，地图上的铁砧拾取点不会重新出现
    if (p.props) { delete p.props.anvil; delete p.props.block; }
    const hp0 = p.hp;
    recalc(p);
    p.hp = Math.max(1, Math.min(p.maxHp, hp0));
    game.quest.forged = true;
    G.audio.chest();
    G.audio.heal();
    G.particles.burst(p.x, p.y - 4, 26, { speed: 95, life: 0.6, color: [PAL.y, PAL.o, PAL.w], size: 2 });
    const def = npcDef('blacksmith');
    const who = { id: def.id || 'blacksmith', name: def.name || '铁匠', tmpl: 'blacksmith' };
    const talk = pickNpcTalk(def, npc || {}, p);
    talkDialog(who, talkPages(talk, '“修好了，拿好你的铁枪！”'), null, () => {
      game.banner = 2.0;
      game.bannerText = '获得装备：' + (ITEM_BY_ID.w_iron ? ITEM_BY_ID.w_iron.name : '铁枪');
    });
  }
  function openShop() {
    renderShop();
  }
  function slotItems(slot) {
    return ITEMS.filter((it) => it.slot === slot);
  }
  // 商人的货物：来自 js/npcs.js 里商人 NPC 的 goods: [{ id: 装备 id（items.js）或道具 id（props.js）, count: 库存数量（0 = 不限量）, price: 售价（怪物碎片） }]（可在 npcEditor.html 的商人页面编辑）
  // 没写 goods 字段时退回默认：全部装备按各自 price 不限量出售（旧的商店行为）
  function merchantGoods() {
    const def = npcDef('merchant');
    if (Array.isArray(def.goods)) return def.goods.filter((g) => g && (ITEM_BY_ID[g.id] || PROP_BY_ID[g.id]));
    return ITEMS.map((it) => ({ id: it.id, count: 0, price: it.price }));
  }
  // 一件货物对应的数据：装备（ITEM_BY_ID，slot 字段）或道具（PROP_BY_ID，effect 字段）
  function goodKind(g) {
    const it = ITEM_BY_ID[g.id];
    if (it) return { kind: 'item', def: it };
    const pd = PROP_BY_ID[g.id];
    return pd ? { kind: 'prop', def: pd } : null;
  }
  function goodPrice(g) {
    const k = goodKind(g);
    return g.price != null ? Math.max(0, g.price | 0) : (k && k.def.price ? k.def.price : 0);
  }
  // 剩余可买件数：count<=0 视为不限量（Infinity）；否则取存档里扣过的剩余数，没扣过就是初始库存
  function goodLeft(g) {
    const n = Math.max(0, g.count | 0);
    if (n <= 0) return Infinity;
    return game.shopStock[g.id] !== undefined ? Math.max(0, game.shopStock[g.id] | 0) : n;
  }
  // 更换某部位的装备（id 为 null 表示卸下）：上限提高时补上新增的心，降低时截断当前血量；浪人不能换装备
  function equipItem(p, slot, id) {
    if (p.tmpl !== 'princess') return;
    if (id) {
      const it = ITEM_BY_ID[id];
      if (!it || it.slot !== slot || p.bag.indexOf(id) < 0) return;
    }
    const oldMax = p.maxHp;
    p.eq[slot] = id || null;
    recalc(p);
    if (p.maxHp > oldMax) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - oldMax));
    else p.hp = Math.max(1, Math.min(p.maxHp, p.hp));
  }
  // 把界面里的 canvas[data-icon] 画成对应图标：装备 id / prop:<道具 id> / skill:<技能图标键>（空字符串 = 空位图标）
  function paintItemIcons(root) {
    root.querySelectorAll('canvas[data-icon]').forEach((cv) => {
      const id = cv.dataset.icon;
      const s = id && id.indexOf('prop:') === 0 ? ((G.SPR.propIcon || {})[id.slice(5)] || G.SPR.iconEmpty)
        : id && id.indexOf('skill:') === 0 ? ((G.SPR.skillIcon || {})[id.slice(6)] || G.SPR.iconEmpty)
        : ((id && G.SPR.itemIcon[id]) || G.SPR.iconEmpty);
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, cv.width, cv.height);
      c.drawImage(s.img, 0, 0, s.w, s.h, 0, 0, cv.width, cv.height);
    });
  }
  // 商店里当前列出的货物：按 js/npcs.js 里商人 goods 的顺序；已经拥有的装备不再显示（买过就消失），道具一直显示
  function shopGoodsList(p) {
    return merchantGoods().filter((g) => {
      const k = goodKind(g);
      if (!k) return false;
      if (k.kind === 'item' && p && p.bag.indexOf(k.def.id) >= 0) return false;
      return true;
    });
  }
  // 商店：装备和道具在同一页里，不按装备部位分页
  function renderShop() {
    const p = game.player;
    let items = '';
    shopGoodsList(p).forEach((g, i) => {
      const k = goodKind(g);
      const def = k.def;
      const left = goodLeft(g);
      const price = goodPrice(g);
      const soldOut = left <= 0;
      const poor = !soldOut && game.xp < price;
      const icon = k.kind === 'item' ? def.id : 'prop:' + def.id;
      let st = soldOut ? '已售罄' : price + ' 怪物碎片' + (left !== Infinity ? '（剩 ' + left + '）' : '');
      if (k.kind === 'prop') {
        const cnt = propCount(p, def.id);
        if (cnt > 0) st += ' · 已有 ' + cnt;
      }
      items += '<button class="item' + ((soldOut || poor) ? ' poor' : '') + '" data-i="' + i + '">' +
        '<span class="iname"><canvas class="icn" width="24" height="24" data-icon="' + icon + '"></canvas>' +
        '<span>' + def.name + '<span class="desc">' + def.desc + '</span></span></span>' +
        '<span class="price">' + st + '</span></button>';
    });
    if (!items) items = '<div class="sub" style="padding:10px 2px">商人暂时没有货物。</div>';
    openUI('shop',
      '<div class="panel shop"><h2>商店</h2>' +
      '<div class="xpline">怪物碎片：' + game.xp + '</div>' +
      '<div class="items">' + items + '</div>' +
      '<div class="row-btns"><button class="btn alt" id="ui-leave">离开商店</button></div></div>');
    paintItemIcons(uiEl);
    uiEl.querySelectorAll('.item').forEach((b) => { b.onclick = () => buyItem(+b.dataset.i); });
    uiEl.querySelector('#ui-leave').onclick = closeUI;
    setupPadNav('shop');
  }
  function buyItem(idx) {
    const p = game.player;
    if (!p) return;
    const g = shopGoodsList(p)[idx];
    const k = g ? goodKind(g) : null;
    if (!k) return;
    const def = k.def;
    const left = goodLeft(g);
    if (left <= 0) { G.audio.hit(); return; }          // 已售罄
    const price = goodPrice(g);
    if (game.xp < price) { G.audio.hit(); return; }
    game.xp -= price;
    if (left !== Infinity) game.shopStock[def.id] = left - 1;   // 有限量货物扣库存
    game.shopped = true;   // 记下「在商人处买过装备」，供 NPC 对话段的事件检测使用
    if (k.kind === 'prop') {
      addProp(p, def.id, 1);
      G.audio.chest();
    } else {
      p.bag.push(def.id);
      equipItem(p, def.slot, def.id);   // 买装备直接穿戴（已拥有的装备不在商店列表里）
      G.audio.heal();
    }
    G.particles.burst(p.x, p.y - 4, 14, { speed: 60, life: 0.4, color: ['#8fd8ff', PAL.y, PAL.w], size: 2 });
    renderShop();
  }
  function itemInfoHtml(id) {
    const it = id ? ITEM_BY_ID[id] : null;
    if (it) return '<b>' + it.name + '</b><br>' + it.desc;
    const pd = id ? PROP_BY_ID[id] : null;
    if (pd) return '<b>' + pd.name + '</b><br>' + pd.desc + (pd.effect === 'heal1' ? '（点击使用）' : '');
    return '<span class="dim">' + (G.touchMode ? '点按图标查看说明 / 穿戴或卸下 · 点「继续游戏」关闭' : '指向图标查看说明 · 点击穿戴 / 卸下 · Esc 继续游戏') + '</span>';
  }
  function itemInfoText(id) {
    const it = id ? ITEM_BY_ID[id] : null;
    if (it) return it.name + '：' + it.desc;
    const pd = id ? PROP_BY_ID[id] : null;
    if (pd) return pd.name + '：' + pd.desc;
    return G.touchMode ? '点按图标查看说明 / 穿戴或卸下 · 点「继续游戏」关闭' : '指向图标查看说明 · 点击穿戴 / 卸下 · Esc 继续游戏';
  }
  // 装备区：每种装备一行（部位名 + 图标；最左为「空」位，其后是已拥有的该部位装备）
  function equipRowsHtml(p) {
    let rows = '';
    for (const s of SLOTS) {
      const cur = p.eq[s.id] || '';
      let icons = '<button class="ic' + (cur ? '' : ' on') + '" data-s="' + s.id + '" data-id="">' +
        '<canvas width="24" height="24" data-icon=""></canvas></button>';
      for (const it of slotItems(s.id)) {
        if (p.bag.indexOf(it.id) < 0) continue;
        icons += '<button class="ic' + (it.id === cur ? ' on' : '') + '" data-s="' + s.id + '" data-id="' + it.id + '">' +
          '<canvas width="24" height="24" data-icon="' + it.id + '"></canvas></button>';
      }
      rows += '<div class="eqrow"><span class="slotname">' + s.name + '</span><div class="icons">' + icons + '</div></div>';
    }
    return rows;
  }
  // 暂停界面（打开时游戏暂停）：人物立绘站在上方（不在菜单框内）；下方是分栏的暂停菜单，配色与对话框一致：
  //   左侧「角色」信息（属性竖排、行距紧凑）+ 左下「说明」框；右侧上方「装备」每种装备一行（点击图标即穿戴 / 卸下，立即生效）；
  //   右侧下方「道具」= 5×10 背包格子（格子与装备图标同大）
  function openPause(infoId) {
    const p = game.player;
    const dist = Math.round(240 * p.dashTime + 17);
    const ronin = p.tmpl === 'ronin';
    const stat = (label, val) => '<div><span>' + label + '</span><b>' + val + '</b></div>';
    // 「道具」格（5×10 背包）：已拾取的道具按顺序放进格子（带数量角标），其余为空格子
    let bag = '';
    let bn = 0;
    for (const id of Object.keys(p.props || {})) {
      const def = PROP_BY_ID[id];
      if (!def || bn >= 50) continue;
      const c = p.props[id];
      bag += '<button class="bagcell filled" data-prop="' + id + '" title="' + def.desc + '"><canvas width="24" height="24" data-icon="prop:' + id + '"></canvas>' + (c > 1 ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
      bn++;
    }
    for (; bn < 50; bn++) bag += '<div class="bagcell"></div>';
    // DEV 模式专用：冲刺能量上限调节 + 公主的「冲刺」「连续冲刺」能力开关 + 一键添加各种道具（点击 +1，数量和背包格里的角标同步）
    // 冲刺 / 连续冲刺开关只给需要解锁的公主（浪人、护卫骑士自带冲刺和连续冲刺，没有开关）
    const showToggles = !heroHasDash(HEROES[heroIndex(p.hero)] || HEROES[0]);
    const devHtml = game.devMode
      ? '<div class="devbox">' +
        '<div class="devtitle">DEV</div>' +
        '<div class="devrow"><span class="devlab">能量上限</span>' +
        '<button class="devbtn" id="dev-energy-minus" title="冲刺能量上限 −1">−</button>' +
        '<span class="devlab" id="dev-energy-val">' + game.energyMax + ' / ' + ENERGY_MAX + '</span>' +
        '<button class="devbtn" id="dev-energy-plus" title="冲刺能量上限 +1">+</button>' +
        '</div>' +
        (showToggles
          ? '<div class="devrow">' +
            '<span class="devlab">冲刺</span><button class="devbtn' + (p.canDash ? ' on' : '') + '" id="dev-dash">' + (p.canDash ? '开' : '关') + '</button>' +
            '<span class="devlab">连续冲刺</span><button class="devbtn' + (game.chainDash ? ' on' : '') + '" id="dev-chain">' + (game.chainDash ? '开' : '关') + '</button>' +
            '</div>'
          : '') +
        '<div class="devrow"><span class="devlab">加道具</span>' +
        PROPS.map((pr) => '<button class="devprop" data-prop="' + pr.id + '" title="添加 1 个' + pr.name + '（已有 ' + propCount(p, pr.id) + '）"><canvas width="24" height="24" data-icon="prop:' + pr.id + '"></canvas><em>+1</em></button>').join('') +
        '</div></div>'
      : '';
    openUI('pause',
      '<div class="pausewrap">' +
      '<div class="pausestage"><img class="por" src="' + portraitUrl(playerPortraitKey()) + '" width="48" height="60" alt=""><div class="pname">' + playerTitle() + '</div></div>' +
      '<div class="panel pause">' +
      '<div class="hbtns"><button class="btn mini alt" id="ui-title">返回标题画面</button><button class="btn mini" id="ui-resume">继续游戏</button></div>' +
      '<div class="pbody">' +
      '<div class="pcol pcl-info"><div class="coltitle">角色</div>' +
      '<div class="stats">' +
      stat('血量', p.hp + ' / ' + p.maxHp) + stat('怪物碎片', game.xp) + stat('攻击力', p.dmg) +
      stat('冲刺能量', game.energy + ' / ' + game.energyMax) + stat('冲刺距离', p.canDash ? dist + ' px' : '未解锁') +
      stat('连续冲刺', p.canDash ? (p.maxDash || 1) + ' 次' : '未解锁') + stat('杀敌数', game.kills) +
      '</div>' +
      devHtml +
      (ronin ? '' : '<div class="eqinfo" id="ui-info">' + itemInfoHtml(infoId) + '</div>') +
      '</div>' +
      '<div class="pcol pcl-gear"><div class="coltitle">装备</div>' +
      (ronin
        ? '<div class="eqinfo ronin">浪人不能更换装备，自带能力等同：飞马靴（冲刺更远）· 风之靴（移速更快）· 忍者鞋（空中冲刺可击地面敌人）· 风刃披风（冲刺伤害 +1）· 结晶项链（冲刺击杀能量 +1）· 连续冲刺（可连续冲刺 2 次）　技能：E 潜行刺杀（3 能量，5 秒隐身并失去仇恨）· Q 螺旋手里剑（5 能量，伤害 5，穿过整个屏幕）</div>'
        : '<div class="eqflow">' + equipRowsHtml(p) + '</div>') +
      '<div class="bagrow"><span class="bagtag">道具</span><div class="baggrid">' + bag + '</div></div>' +
      '</div>' +
      '</div></div></div>');
    paintItemIcons(uiEl);
    const infoEl = uiEl.querySelector('#ui-info');
    if (infoEl) infoEl.title = itemInfoText(infoId);
    if (game.devMode) {
      const em = uiEl.querySelector('#dev-energy-minus');
      if (em) em.onclick = () => { setEnergyMax(game.energyMax - 1); openPause(); };
      const ep = uiEl.querySelector('#dev-energy-plus');
      if (ep) ep.onclick = () => { setEnergyMax(game.energyMax + 1); openPause(); };
      const bd = uiEl.querySelector('#dev-dash');
      if (bd) bd.onclick = () => { game.dashOk = !game.dashOk; applyAbilities(p); openPause(); };
      const bc = uiEl.querySelector('#dev-chain');
      if (bc) bc.onclick = () => { game.chainDash = !game.chainDash; applyAbilities(p); openPause(); };
      uiEl.querySelectorAll('.devprop').forEach((b) => {
        b.onclick = () => { addProp(p, b.dataset.prop, 1); openPause(); };
      });
    }
    uiEl.querySelectorAll('.ic').forEach((b) => {
      const slot = b.dataset.s, id = b.dataset.id || null;
      b.onmouseenter = b.onfocus = () => { infoEl.innerHTML = itemInfoHtml(id); infoEl.title = itemInfoText(id); };
      b.onclick = () => {
        // 再点一次已穿戴的图标 = 卸下
        equipItem(p, slot, id && p.eq[slot] !== id ? id : null);
        openPause(id);
      };
    });
    // 道具格：悬停 / 点击在左下说明框显示说明；怪物精华点击即使用（恢复 1 颗心）
    uiEl.querySelectorAll('.bagcell.filled').forEach((b) => {
      const id = b.dataset.prop;
      const show = () => { if (infoEl) { infoEl.innerHTML = itemInfoHtml(id); infoEl.title = itemInfoText(id); } };
      b.onmouseenter = b.onfocus = show;
      b.onclick = () => {
        const def = PROP_BY_ID[id];
        if (!def) return;
        if (def.effect === 'heal1') {
          if (p.hp >= p.maxHp) { G.audio.hit(); if (infoEl) infoEl.innerHTML = '<b>' + def.name + '</b><br>血量已满，暂时用不上。'; return; }
          useProp(id);
        } else show();
      };
    });
    uiEl.querySelector('#ui-resume').onclick = closeUI;
    uiEl.querySelector('#ui-title').onclick = toTitle;
    setupPadNav('pause');
  }
  // ===== 生存模式波次奖励：三选一菜单 =====
  // 接触光球后打开；game.ui = 'surviveReward' 期间 update() 只处理菜单输入，角色 / 敌人 / 波次计时全部暂停。
  function openSurviveRewardMenu() {
    const sv = game.survive, p = game.player;
    if (!sv || !sv.active || !p) return;
    sv.reward = { choices: surviveRewardChoices(p), sel: 0 };
    G.audio.charge();
    renderSurviveReward();
  }
  function rewardCardInfo(c) {
    if (c.kind === 'ability') {
      if (c.id === 'dash') return { name: '冲刺', tag: '能力', icon: 'skill:dash', desc: '解锁冲刺：可朝瞄准方向快速冲刺，冲刺时能撞伤敌人。' };
      if (c.id === 'energy') return { name: '冲刺能量', tag: '能力', icon: 'skill:energy', desc: '冲刺能量上限 +1（最高 10 点，最多可获得 5 次）。当前上限：' + game.energyMax + '。' };
      return { name: '连续冲刺', tag: '能力', icon: 'skill:dash', desc: '冲刺使用次数 +1，可以连续冲刺 2 次。' };
    }
    if (c.kind === 'item') {
      const it = ITEM_BY_ID[c.id];
      if (it) return { name: it.name, tag: '装备', icon: it.id, desc: it.desc || '' };
      return null;
    }
    return { name: '怪物精华', tag: '补给', icon: 'prop:monster_essence', desc: '获得 1 个怪物精华，可在暂停菜单使用，回复 1 颗心。' };
  }
  function renderSurviveReward() {
    const sv = game.survive, p = game.player;
    const rw = sv && sv.reward;
    if (!p || !rw) return;
    let cards = '';
    rw.choices.forEach((c, i) => {
      const info = rewardCardInfo(c);
      if (!info) return;
      cards += '<button class="rewardcard" type="button" data-i="' + i + '">' +
        '<div class="ricon"><canvas width="24" height="24" data-icon="' + info.icon + '"></canvas></div>' +
        '<div class="rkind">' + info.tag + '</div>' +
        '<div class="rname">' + info.name + '</div>' +
        '<div class="rdesc">' + info.desc + '</div>' +
        '</button>';
    });
    openUI('surviveReward',
      '<div class="pausewrap">' +
      '<div class="pausestage"><img class="por" src="' + portraitUrl(playerPortraitKey()) + '" width="48" height="60" alt=""><div class="pname">' + playerTitle() + '</div></div>' +
      '<div class="panel pause reward">' +
      '<div class="rewardhead"><div class="rewardtitle">选择一项奖励</div><div class="rewardsub">WAVE ' + sv.wave + ' CLEAR · 三选一（选中的装备会放入背包）</div></div>' +
      '<div class="rewardcards">' + cards + '</div>' +
      '<div class="rewardhint">点击卡片或数字键 1 / 2 / 3 选择 · 方向键 / 十字键 / 右摇杆移动 · A / Enter 确认</div>' +
      '</div></div>');
    paintItemIcons(uiEl);
    uiEl.querySelectorAll('.rewardcard').forEach((b) => {
      const i = +b.dataset.i;
      b.onmouseenter = b.onfocus = () => { rw.sel = i; paintSurviveRewardSel(); };
      b.onclick = () => chooseSurviveReward(i);
    });
    paintSurviveRewardSel();
  }
  function paintSurviveRewardSel() {
    const sv = game.survive, rw = sv && sv.reward;
    if (!rw || game.ui !== 'surviveReward') return;
    uiEl.querySelectorAll('.rewardcard').forEach((b, i) => b.classList.toggle('padsel', i === rw.sel));
  }
  function chooseSurviveReward(i) {
    const sv = game.survive, rw = sv && sv.reward;
    if (!rw || game.ui !== 'surviveReward') return;
    const choice = rw.choices[i];
    if (!choice) return;
    applySurviveReward(choice);
    sv.reward = null;
    closeUI();   // 关闭后游戏恢复：波次计时继续
  }
  // 从暂停界面返回标题画面（本局进度丢弃；已写入档位的存档不受影响）
  function toTitle() {
    closeUI();
    game.survive = null;
    refreshSlots();
    game.menu = 'main';
    game.mainSel = 0;
    game.selSlot = 0;
    game.banner = 0;
    game.bannerText = '';
    game.toast = null;
    game.stopT = 0;
    game.shakeAmt = 0;
    game.saveFx = -1;
    game.tutorial = null;
    game.tip = null;
    game.trans = null;
    game.state = 'title';
  }
  // 冲刺试炼石碑：对话确认后召唤 4 只幻影史莱姆
  function openTrialDialog(tr) {
    G.audio.talk();
    game.trialTr = tr;
    const trialText = storyLines('trial', ['“以长枪击败 4 只幻影，证明你的迅捷！”']).join('<br>');
    const trialKeyText = '完成试炼即可领悟冲刺（右键 / K / Shift，朝光标方向）';
    const trialSub = G.touchMode ? '完成试炼即可领悟冲刺（点右下「冲」按钮，朝移动方向冲出）' : trialKeyText;
    const trialPad = (G.input && G.input.connected && G.input.connected()) ? padHintFor(trialKeyText) : '';
    openUI('trial',
      '<div class="panel"><h2>冲刺试炼</h2>' +
      '<div style="font-size:15px;margin:6px 0 2px">' + trialText + '</div>' +
      '<div class="sub">' + trialSub + '</div>' +
      (trialPad ? '<div class="sub padhint">' + trialPad + '</div>' : '') +
      '<div class="row-btns"><button class="btn" id="ui-next">开始试炼</button><button class="btn alt" id="ui-leave">离开</button></div></div>');
    uiEl.querySelector('#ui-next').onclick = () => startTrial(game.trialTr);
    uiEl.querySelector('#ui-leave').onclick = closeUI;
  }
  function startTrial(tr) {
    closeUI();
    if (!tr || game.trial) return;
    const types = ['slime', 'slime', 'slime', 'slime'];
    const n = types.length;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4;
      let x = tr.x + Math.cos(a) * 26, y = tr.y + Math.sin(a) * 26;
      if (!G.world.isFree(x, y, 12, 8)) { x = tr.x + Math.cos(a) * 14; y = tr.y + Math.sin(a) * 14; }
      game.spawns.push({ type: types[i], x: x, y: y, t: 0.6 + i * 0.12, camp: -1, trial: true });
    }
    game.trial = { left: n, tr: tr };
    game.banner = 1.3;
    game.bannerText = 'TRIAL START';
    G.audio.charge();
  }
  // 冲刺石像（map1.11 山顶的鸟人石像）：公主接触 → 对话「石像：试炼者，你证明了自己的勇气，请接受这份力量吧。」→ 石像头顶的光球飞到公主身上
  // → 横幅「获得能力：冲刺」→ 依次提示四条冲刺说明（点击翻到下一条）
  function startDashStatue(p) {
    G.audio.talk();
    // 右侧立绘用鸟人石像的棕色石像立绘（entities.js 里由鸟人族立绘重上色成石材），名字显示「石像」
    const pages = storyPages('dash_statue', [
      { who: 'npc', text: '“试炼者，你证明了自己的勇气，请接受这份力量吧。”' }
    ], true);
    talkDialog({ id: 'birdman_stone', name: '石像', tmpl: 'birdman' }, pages, null, () => {
      const pl = game.player, ds = G.world.dashStatue;
      if (!pl || !ds) return;
      game.dashSeq = { phase: 'fly', t: 0, fx: ds.x, fy: ds.y - 19, tx: pl.x, ty: pl.y - 8 };
      game.playerLocked = true;   // 光球飞行期间不能操作
      game.tip = null;
      G.audio.charge();
    });
  }
  // 每帧推进冲刺石像演出：光球飞向公主（跟随公主当前位置，带一点上抛弧线）→ 到达后解锁冲刺 + 横幅 + 第一条提示
  function updateDashSeq(dt, p) {
    const sq = game.dashSeq;
    if (!sq) return;
    if (sq.phase === 'fly') {
      sq.t += dt;
      sq.tx = p.x; sq.ty = p.y - 8;
      if (sq.t >= STATUE_ORB_T) {
        game.dashOk = true;
        p.canDash = true;
        game.playerLocked = false;
        G.audio.chest(); G.audio.heal();
        G.particles.burst(p.x, p.y - 6, 30, { speed: 100, life: 0.6, color: [PAL.y, '#fff6d0', PAL.w, '#8fd8ff'], size: 2 });
        game.banner = 2.0;
        game.bannerText = '获得能力：冲刺';
        sq.phase = 'tips'; sq.tip = 0;
        showTip(storyLines('tip_dash', DASH_TIPS_FALLBACK)[0], 'dashtip');
      }
    }
  }
  function updateUI(inp) {
    if (game.ui === 'dialog') {
      // Enter / J / Space：翻到下一页；最后一页有主按钮就按主按钮（进入商店 / 把材料交给他），否则关闭；Esc 关闭
      if (inp.menuConfirm()) dialogConfirm();
      else if (inp.menuBack()) closeUI();
    } else if (game.ui === 'trial') {
      if (inp.menuConfirm()) startTrial(game.trialTr);
      else if (inp.menuBack()) closeUI();
    } else if (game.ui === 'shop') {
      if (inp.menuBack()) closeUI();
      else {
        const d = inp.digitPressed();
        if (d && shopGoodsList(game.player)[d - 1]) buyItem(d - 1);
        else updatePadMenu('shop', inp);
      }
    } else if (game.ui === 'surviveReward') {
      // 生存模式三选一奖励菜单（游戏暂停）：鼠标点击卡片；键盘方向键 / 手柄十字键和右摇杆移动，A / Enter / 数字键 1-3 选择
      const sv = game.survive, rw = sv && sv.reward;
      if (rw && rw.choices && rw.choices.length) {
        const d = inp.digitPressed();
        if (d >= 1 && d <= rw.choices.length) chooseSurviveReward(d - 1);
        else {
          const dx = (inp.menuRight() ? 1 : 0) - (inp.menuLeft() ? 1 : 0);
          if (dx) {
            rw.sel = (rw.sel + dx + rw.choices.length) % rw.choices.length;
            paintSurviveRewardSel();
          }
          if (inp.menuConfirm()) chooseSurviveReward(rw.sel);
        }
      }
      inp.consumeGamepad();   // 用 A 确认关闭菜单的同帧，不要让这一下漏成攻击 / 跳跃
    } else if (game.ui === 'pause') {
      // 暂停菜单：Esc / Backspace / 手柄 Start / B（或点「继续游戏」）关闭；光标用方向键 / WASD / 摇杆 / 十字键移动，Enter / A 确认
      if (inp.menuBack() || inp.startPressed()) closeUI();
      else updatePadMenu('pause', inp);
      inp.consumeGamepad();   // 同帧用手柄关闭菜单时，A/B 不再漏成攻击 / 跳跃
    }
  }

  // 全部营地的敌人重新出现在各自的固定点位
  function spawnAll() {
    game.enemies.length = 0;
    game.spawns.length = 0;
    game.shots.length = 0;
    for (let ci = 0; ci < game.camps.length; ci++) {
      const camp = game.camps[ci];
      camp.essence = false;
      const n = camp.types.length;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ci * 0.7;
        const r = n > 1 ? 11 : 0;
        game.spawns.push({
          type: camp.types[i],
          x: camp.x + Math.cos(a) * r,
          y: camp.y + Math.sin(a) * r,
          t: 0.7 + ci * 0.05,
          camp: ci
        });
      }
    }
  }

  // 当前地图的宝箱（world 'c' / 火把隐藏宝箱 'x' / 清怪隐藏宝箱 'g'）：按地图上的顺序建列表；已打开的状态记在 game.chestGot（"地图下标:序号"）
  function buildChests() {
    const mi = game.mapIdx;
    game.chests = G.world.chests.map((c, k) => ({ x: c.x, y: c.y, tx: c.tx, ty: c.ty, id: c.id, key: mi + ':' + k, hidden: !!c.hidden, opened: !!game.chestGot[mi + ':' + k] }));
  }
  function fireStateKey(tx, ty) {
    return G.world.fireStateKey(game.mapIdx, tx, ty);
  }
  // 隐藏宝箱显现时可能正好在主角脚下：把主角挪到最近的空地，避免直接卡进新出现的实心宝箱里
  function movePlayerOffRevealedChests() {
    const p = game.player;
    if (!p) return false;
    const T = G.TILE;
    const ptx = Math.floor(p.x / T), pty = Math.floor(p.y / T);
    let onChest = false;
    for (const c of game.chests) if (!c.hidden && c.tx === ptx && c.ty === pty) { onChest = true; break; }
    if (!onChest) return false;
    let moved = false;
    for (let r = 1; r <= 4 && onChest; r++) {
      for (let dy = -r; dy <= r && !moved; dy++) {
        for (let dx = -r; dx <= r && !moved; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = (ptx + dx + 0.5) * T, y = (pty + dy + 0.5) * T;
          if (!G.world.isFree(x, y, p.w, p.h)) continue;
          p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.kx = 0; p.ky = 0; p.air = false; p.dashT = 0;
          p.z = G.world.surface(p); p.visSurf = p.z; p.safeZ = p.z;
          moved = true; onChest = false;
        }
      }
      if (moved) break;
    }
    return moved;
  }
  // 隐藏宝箱 / 隐藏路径 / 清怪宝箱出现时的镜头演出：先把镜头切到奖励位置，停留一下再真正显现，
  // 看完后镜头回到主角。不再弹“隐藏宝箱出现了 / 隐藏路径出现了 / 地图怪物已清空…”的提示。
  function revealFocus(cells) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of cells) {
      if (c.x < x0) x0 = c.x; if (c.x > x1) x1 = c.x;
      if (c.y < y0) y0 = c.y; if (c.y > y1) y1 = c.y;
    }
    // 多格奖励在同一屏内时取包围中心（例如一排巨岩一起消失）；太分散时先看第一处
    if (cells.length <= 1 || ((x1 - x0) <= 220 && (y1 - y0) <= 120)) return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    return { x: cells[0].x, y: cells[0].y };
  }
  function startRevealCut(kind, cells, onDone) {
    const p = game.player;
    if (!p || game.survive || game.state !== 'play') { if (onDone) onDone(); return false; }
    if (game.revealCut) { if (onDone) onDone(); return false; }   // 已有镜头演出：直接结算，避免镜头叠加
    const focus = revealFocus(cells);
    game.revealCut = { kind: kind, phase: 'hold', t: 0, targetX: focus.x, targetY: focus.y, onDone: onDone || null };
    game.toast = null;
    game.playerLocked = true;
    p.vx = 0; p.vy = 0; p.kx = 0; p.ky = 0; p.dashT = 0; p.swingT = 0; p.ultiT = 0;
    G.world.snapCam(focus.x, focus.y);
    return true;
  }
  function updateRevealCut(dt, p) {
    const rc = game.revealCut;
    if (!rc) return;
    if (rc.phase === 'hold') {
      rc.t += dt;
      if (rc.t >= 0.4) {
        rc.t = 0; rc.phase = 'show';
        const done = rc.onDone; rc.onDone = null;
        if (done) done();   // 镜头到位后再真正显现宝箱 / 移走巨岩
      }
    } else if (rc.phase === 'show') {
      rc.t += dt;
      if (rc.t >= 1.2) { rc.phase = 'return'; rc.t = 0; }
    } else {
      const cw = G.world.canvas ? G.world.canvas.width : 0, chh = G.world.canvas ? G.world.canvas.height : 0;
      const txc = Math.max(0, Math.min(cw - G.W, p.x - G.W / 2));
      const tyc = Math.max(0, Math.min(chh - G.H, p.y - 6 - G.H / 2));
      if (Math.abs(G.world.cam.x - txc) < 2.5 && Math.abs(G.world.cam.y - tyc) < 2.5) {
        game.revealCut = null;
        game.playerLocked = false;
      }
    }
  }
  function onFirePuzzleRevealed(rewards) {
    buildChests();
    if (!rewards || !rewards.any) return;
    movePlayerOffRevealedChests();
    for (const cell of rewards.cells) {
      G.particles.burst(cell.x, cell.y - 5, 18, { speed: 72, life: 0.55, color: [PAL.y, PAL.o, PAL.w, '#fff3c0'], size: 2 });
    }
    game.shake(2);
    G.audio.chest();
  }
  function onClearChestsRevealed(rewards) {
    buildChests();
    if (!rewards || !rewards.any) return;
    movePlayerOffRevealedChests();
    for (const cell of rewards.cells) {
      G.particles.burst(cell.x, cell.y - 5, 18, { speed: 72, life: 0.55, color: [PAL.y, PAL.o, PAL.w, '#fff3c0'], size: 2 });
    }
    game.shake(1);
    G.audio.chest();
  }
  // 本图全部怪物（包括待生成的营地怪物、Boss 和召唤物）都清空后，显现所有 g 清怪宝箱。
  // 一旦触发就记入 game.clearChestUnlocked，之后在篝火刷新怪物 / 离开再回来 / 读档时仍然保持出现。
  function checkClearChests() {
    if (game.survive || game.state !== 'play' || game.revealCut) return false;
    const mi = game.mapIdx;
    if (game.clearChestUnlocked[mi]) return false;
    if (!G.world.clearChests || !G.world.clearChests.length) return false;
    if (game.spawns.length || game.enemies.some((e) => !e.dead)) return false;
    const cells = [];
    for (const c of G.world.clearChests) if (c.hidden) cells.push({ kind: 'chest', x: c.x, y: c.y });
    if (!cells.length) return false;
    startRevealCut('clear', cells, function () {
      const rewards = G.world.revealClearChests();
      if (!rewards.any) return;
      game.clearChestUnlocked[mi] = 1;
      onClearChestsRevealed(rewards);
    });
    return true;
  }
  // 打开宝箱：给装备（进背包，不加自动穿戴）或道具（进道具格）；装备弹居中横幅「获得装备：名字」，道具弹左下角小提示「获得名字」
  function openChest(c, p) {
    c.opened = true;
    game.chestGot[c.key] = 1;
    G.audio.chest();
    G.particles.burst(c.x, c.y - 6, 22, { speed: 88, life: 0.6, color: [PAL.y, PAL.o, PAL.w, '#fff3c0'], size: 2 });
    const it = ITEM_BY_ID[c.id];
    const pd = PROP_BY_ID[c.id];
    if (it) {
      if (p.bag.indexOf(it.id) < 0) p.bag.push(it.id);
      game.banner = 2.0;
      game.bannerText = '获得装备：' + it.name;
      if (it.id === 'n_flame') showTip('装备火焰挂坠后，按E释放技能「火焰弹」，消耗1点冲刺能量', 'flame');
    } else if (pd) {
      addProp(p, pd.id, 1);
      showToast('获得' + pd.name);
    } else {
      game.banner = 1.4;
      game.bannerText = '宝箱是空的……';
    }
  }

  // 当前地图的 NPC 恢复「曾对话过」标记（world.load 每次重建 npcs，标记记在 game.npcTalked 里，进出地图 / 读档不丢）
  function syncNpcTalked() {
    for (let k = 0; k < G.world.npcs.length; k++) G.world.npcs[k].talked = !!game.npcTalked[G.world.mapIndex + ':' + k];
  }

  // 当前地图的上锁山洞（L）恢复解锁状态（world.load 每次重建 portals / lockedCaves，状态记在 game.unlockedCaves 里，进出地图 / 读档不丢）
  function syncLockedCaves() {
    for (const pt of G.world.portals) {
      if (pt.lock) pt.unlocked = !!game.unlockedCaves[G.world.mapIndex + ':L' + pt.lcIdx];
    }
  }
  // 被落石封死的山洞（map1.1 的 (3,14)）：world.load 每次重建 portals，状态记在 game.blockedCaves 里，读档 / 进出地图不丢
  function syncBlockedCaves() {
    for (let k = 0; k < G.world.portals.length; k++) {
      G.world.portals[k].blocked = !!game.blockedCaves[G.world.mapIndex + ':' + k];
    }
  }

  // 切换地图的 Boss 配置：地图里放了 Boss 出生点（编辑器里的 Z 标记）就是 Boss 战地图；也支持 M.boss = { name, hp } 自定义，
  // 旧的 map1.10（还没放 Z 时）仍按地图中间作为出生点。
  // 默认 Boss（巨型洞穴蛛）的名字 / 血量来自 js/monsters.js 里 ai === 'boss' 的怪物条目（可在 monsterEditor.html 编辑）
  const BOSS_MON = (function () { const a = window.MONSTERS || []; for (const m of a) if (m && m.ai === 'boss') return m; return null; })();
  const BOSS_DEFAULT = {
    name: (BOSS_MON && BOSS_MON.name) || '盘踞在试炼洞穴的巨型洞穴蛛',
    hp: Math.max(1, (BOSS_MON && BOSS_MON.params && BOSS_MON.params.hp) || 20)
  };
  // 癞蛤蟆大王：名字 / 血量来自 js/monsters.js 里 ai === 'boss_toad' 的怪物条目（可在 monsterEditor.html 编辑）
  const BOSS_TOAD_MON = (function () { const a = window.MONSTERS || []; for (const m of a) if (m && m.ai === 'boss_toad') return m; return null; })();
  const BOSS_TOAD_DEFAULT = {
    kind: 'toadking',
    name: (BOSS_TOAD_MON && BOSS_TOAD_MON.name) || '癞蛤蟆大王',
    hp: Math.max(1, (BOSS_TOAD_MON && BOSS_TOAD_MON.params && BOSS_TOAD_MON.params.hp) || 30)
  };
  const BOSS_MAPS = {
    '1.10': BOSS_DEFAULT,
    '2.10': BOSS_TOAD_DEFAULT
  };
  function bossDefForIndex(i) {
    const M = (window.MAPS || [])[i];
    if (!M) return null;
    if (String(M.id) === SPIDER_MAP_ID) return null;   // map0.4 的 Z 由专用巨型蜘蛛脚本使用：不显示 Boss 名 / 血条，也不播通用 Boss 对白
    if (M.boss) return M.boss;
    if (BOSS_MAPS[String(M.id)]) return BOSS_MAPS[String(M.id)];
    const g = M.grid || [];
    for (let k = 0; k < g.length; k++) if (String(g[k]).indexOf('Z') >= 0) return BOSS_DEFAULT;
    return null;
  }
  function bossKeyForIndex(i) {
    const M = (window.MAPS || [])[i];
    return M && M.id != null ? String(M.id) : ('#' + i);
  }
  // 设置当前地图的 Boss 战：进入 Boss 地图且尚未击败 → 先隐藏梯子（world.load 时已传 hideStairs）、boss 不出现，
  // 等 update 里的演出脚本（对话 → 感叹号 → 从上方掉落到地图中间 → 横幅 → 血条 → 开打）；已击败 → 不生成 Boss，梯子保持可见
  function setupBossMap(i, def, killed) {
    game.boss = null;
    game.ladderReveal = null;
    game.playerLocked = false;
    game.bossFx = null;
    game.portalLock = false;
    if (G.world.setCaveGateClosed) G.world.setCaveGateClosed(false);   // 山洞口的北侧光恢复（门开着）
    if (!def || killed) return;
    game.portalLock = true;   // Boss 战期间：Boss 房里所有路口 / 山洞 / 锁洞均不可通行（感叹号时山洞门的灯熄灭、击败后梯子出现完静默恢复通行，不播开门动画）
    const T = G.TILE;
    const sp = G.world.bossSpawn;   // 地图上的 Z 标记（Boss 出生点）；没放 Z 的旧 Boss 图退回地图中间
    const landX = sp ? sp.x : (G.MW * T) / 2, landY = sp ? sp.y : (G.MH * T) / 2;
    const b = def.kind === 'toadking' ? new G.ToadKing(landX, landY, def) : new G.Boss(landX, landY, def);
    b.dropY0 = landY - 230;   // 从地图上方掉下来
    b.y = b.dropY0;
    game.boss = { def: def, key: bossKeyForIndex(i), phase: 'wait', t: 0, boss: b, barT: 0 };
  }
  function setupBossForCurrentMap() {
    const i = game.mapIdx, def = bossDefForIndex(i);
    setupBossMap(i, def, !!(def && game.bossKilled[bossKeyForIndex(i)]));
  }
  // ================= map2.3 章鱼怪巢穴：类 Boss 战的登场镜头 / 标题 / 章鱼怪血量之和 =================
  const OCTO_NEST_MAP_ID = '2.3';
  const OCTO_NEST_DEF = { name: '章鱼怪巢穴' };
  function octoNestDefForIndex(i) {
    const M = (window.MAPS || [])[i];
    return M && String(M.id) === OCTO_NEST_MAP_ID ? OCTO_NEST_DEF : null;
  }
  // 场景里章鱼怪的当前血量之和：已出现的章鱼怪按各自当前 hp 计，还没从传送预警里出现的按怪物数据最大 hp 计
  function octoNestHpNow() {
    const unit = Math.max(1, (G.TYPES.octopus && G.TYPES.octopus.hp) || 1);
    let sum = 0;
    for (const e of game.enemies) if (e.ai === 'octopus' && !e.dead) sum += Math.max(0, e.hp);
    for (const s of game.spawns) if (s.type === 'octopus') sum += unit;
    return sum;
  }
  // 建立 map2.3 的巢穴状态：只在第一次从 (35,64) 山洞进入时由 portalLand 调用；之后再次进入就按普通地图处理（不建巢穴状态 / 不显示血条）
  function setupOctoNestForCurrentMap(intro) {
    game.octoNest = null;
    const def = octoNestDefForIndex(game.mapIdx);
    if (!def) return;
    const unit = Math.max(1, (G.TYPES.octopus && G.TYPES.octopus.hp) || 1);
    let count = 0, sx = 0, sy = 0;
    for (const c of game.camps) {
      for (const ty of c.types) if (ty === 'octopus') { count++; sx += c.x; sy += c.y; }
    }
    if (!count) return;
    game.octoNest = {
      def: def, phase: intro ? 'intro' : 'fight', t: 0, barT: intro ? 0 : 1, snapped: false,
      maxHp: count * unit, hp: count * unit,
      focusX: sx / count, focusY: sy / count   // 所有章鱼营地的中心：map2.3 正好一屏能看到全部 5 只
    };
    if (intro) { game.octoNestSeen = true; game.playerLocked = true; }
  }
  function resetOctoNestCombatState() {
    const N = game.octoNest;
    if (!N) return;
    if (N.phase === 'intro' || N.phase === 'title' || N.phase === 'cleared') {
      N.phase = 'fight'; N.t = 0; N.barT = 1; N.snapped = false;
    }
    N.hp = octoNestHpNow();
  }
  function updateOctoNest(dt, p) {
    const N = game.octoNest;
    if (!N) return;
    N.hp = octoNestHpNow();
    if (N.phase === 'intro') {
      if (!N.snapped) { N.snapped = true; G.world.snapCam(N.focusX, N.focusY); }   // 进入时直接切镜头到章鱼营地
      N.t += dt;
      if (N.t >= 0.95) {
        N.phase = 'title'; N.t = 0; N.barT = 0;
        game.banner = 2.6; game.bannerText = N.def.name;   // 和 Boss 战一样的中文大标题
        G.audio.roar();
      }
    } else if (N.phase === 'title') {
      N.t += dt;
      N.barT = Math.min(1, N.barT + dt * 2.4);   // 标题出现时血条从下方滑入
      if (N.t >= 1.8) { N.phase = 'fight'; N.t = 0; game.playerLocked = false; }
    } else if (N.phase === 'fight') {
      N.barT = Math.min(1, N.barT + dt * 2.4);
      if (N.hp <= 0) N.phase = 'cleared';
    } else if (N.phase === 'cleared') {
      if (N.hp > 0) { N.phase = 'fight'; N.t = 0; N.barT = 1; }   // 篝火 / 复活刷新出章鱼后血条恢复
    }
  }
  // Boss 战演出 & 状态脚本（每帧在玩家 / 敌人更新之前调用）：
  // wait（等转场结束）→ say（主角独白，对话暂停游戏）→ mark（主角头顶感叹号）→ drop（Boss 从上方掉到地图中间，镜头跟过去）→
  // banner（横幅显示 Boss 名字）→ fight（Boss 加入敌人列表 + 下方血条出现）→ defeated（记录击败、背后隐藏的梯子一格一格出现）
  function updateBossScript(dt, p) {
    // 击败 Boss 后：隐藏的梯子逐格出现 → 静默恢复门的灯和通行 → 镜头回主角；全程锁定主角输入（不切镜头看门、不播开门动画）
    if (game.ladderReveal) {
      const lr = game.ladderReveal;
      if (lr.stage === 'ladder') {
        lr.t -= dt;
        while (lr.t <= 0 && lr.idx < lr.cells.length) {
          const c = lr.cells[lr.idx++];
          G.world.revealStair(c.tx, c.ty);
          G.particles.burst((c.tx + 0.5) * G.TILE, (c.ty + 0.5) * G.TILE, 10, { speed: 46, life: 0.4, color: ['#b5835a', '#e3b081', PAL.w], size: 2 });
          G.audio.land();
          lr.t = 0.42;
        }
        if (lr.idx >= lr.cells.length) {
          lr.hold += dt;
          if (lr.hold >= 0.5) { lr.stage = 'cave'; lr.t2 = 0; }
        }
      } else if (lr.stage === 'cave') {
        if (lr.gx != null) {
          // 镜头移到南侧山洞（update 里相机目标用 lr.gx/lr.gy）；到达后光重新出现、门恢复通行，停留片刻再回主角
          const cw = G.world.canvas ? G.world.canvas.width : 0, chh = G.world.canvas ? G.world.canvas.height : 0;
          const txc = Math.max(0, Math.min(cw - G.W, lr.gx - G.W / 2)), tyc = Math.max(0, Math.min(chh - G.H, lr.gy - G.H / 2));
          if (!lr.opened) {
            if (Math.abs(G.world.cam.x - txc) < 2.5 && Math.abs(G.world.cam.y - tyc) < 2.5) {
              lr.opened = true;
              if (G.world.setCaveGateClosed) G.world.setCaveGateClosed(false);   // 北侧的光重新出现（像门又开了）
              game.portalLock = false;                                          // 门恢复通行
              G.audio.chest(); G.audio.talk();
              G.particles.burst(lr.gx, lr.gy + 6, 16, { speed: 60, life: 0.5, color: ['#fff6d0', PAL.y, PAL.w], size: 2 });
              lr.t2 = 0;
            }
          } else {
            lr.t2 += dt;
            if (lr.t2 >= 0.75) lr.stage = 'return';
          }
        } else {
          // 地图里没有带光的山洞洞口：直接恢复通行并回主角
          if (!lr.opened) { lr.opened = true; game.portalLock = false; if (G.world.setCaveGateClosed) G.world.setCaveGateClosed(false); }
          lr.stage = 'return';
        }
      } else {
        const p2 = game.player;
        const cw = G.world.canvas ? G.world.canvas.width : 0, chh = G.world.canvas ? G.world.canvas.height : 0;
        const txc = Math.max(0, Math.min(cw - G.W, p2.x - G.W / 2)), tyc = Math.max(0, Math.min(chh - G.H, p2.y - 6 - G.H / 2));
        if (Math.abs(G.world.cam.x - txc) < 2.5 && Math.abs(G.world.cam.y - tyc) < 2.5) {
          game.ladderReveal = null;
          game.playerLocked = false;
        }
      }
    }
    const B = game.boss;
    if (!B) return;
    if (B.phase === 'wait') {
      if (game.trans) { B.t = 0; return; }
      B.t += dt;
      if (B.t >= 0.5) {
        B.phase = 'say'; B.t = 0;
        G.audio.talk();
        talkDialog({ id: 'boss_say', name: '', tmpl: 'princess', solo: true }, storyPages('boss_pre', [
          { who: 'player', text: '“这个洞穴非常空旷。”' },
          { who: 'player', text: '“感觉怪怪的。”' }
        ], true), null, () => { if (game.boss === B && B.phase === 'say') { B.phase = 'mark'; B.t = 0; if (G.world.setCaveGateClosed) G.world.setCaveGateClosed(true); } });
      }
    } else if (B.phase === 'say') {
      if (!game.ui) { B.phase = 'mark'; B.t = 0; if (G.world.setCaveGateClosed) G.world.setCaveGateClosed(true); }
    } else if (B.phase === 'mark') {
      B.t += dt;
      if (B.t >= 0.85) { B.phase = 'drop'; B.t = 0; G.audio.roar(); }
    } else if (B.phase === 'drop') {
      B.t += dt;
      const b = B.boss;
      const k = Math.min(1, B.t / 0.55);
      b.y = b.dropY0 + (b.landY - b.dropY0) * (k * k);
      b.time += dt;
      if (k >= 1) {
        b.y = b.landY;
        B.phase = 'banner'; B.t = 0;
        game.shake(8); game.hitStop(0.06);
        G.audio.land(); G.audio.roar();
        G.particles.burst(b.x, b.y + 8, 28, { speed: 120, life: 0.55, color: ['#8a6440', '#b5835a', '#e3b081', PAL.w], size: 2 });
        game.banner = 2.6; game.bannerText = B.def.name;
      }
    } else if (B.phase === 'banner') {
      B.t += dt;
      B.boss.time += dt;
      if (B.t >= 1.5) {
        B.phase = 'fight'; B.t = 0; B.barT = 0;
        const b = B.boss;
        b.cd = 1.1; b.state = 'chase'; b.facing = Math.PI / 2;
        game.enemies.push(b);
      }
    } else if (B.phase === 'fight') {
      B.barT = Math.min(1, B.barT + dt * 2.4);
      const b = B.boss;
      if (b.dead) {
        // Boss 死亡：先原地冒几缕白烟（镜头看它）→ 再喷出 50 个怪物碎片被主角吸收（镜头回主角）→ 然后切镜头去梯子逐格出现 → 回主角前全程锁定主角
        B.phase = 'smoke'; B.t = 0;
        game.bossKilled[B.key] = 1;
        bossKillStoreAdd(game.slot, B.key);   // 立刻记下本档位已击败（刷新页面 / 返回标题再进该房间也不再播登场对话）
        // 击败 Boss 时清掉它还在飞的石头（例如癞蛤蟆大王喷出的大石头），避免过场期间继续伤人
        for (let si = game.shots.length - 1; si >= 0; si--) if (game.shots[si].bossShot) game.shots.splice(si, 1);
        const ei = game.enemies.indexOf(b);
        if (ei >= 0) game.enemies.splice(ei, 1);
        // 4 个冒白烟的位置（围绕 Boss 身体错开，位置 / 起烟延迟 / 大小带点随机）
        const base = [[-16, -8], [14, -4], [-6, 8], [12, 8]];
        const spots = [];
        for (let i = 0; i < 4; i++) spots.push({ x: b.x + base[i][0] + (Math.random() * 6 - 3), y: b.y + base[i][1] + (Math.random() * 4 - 2), d: i * 0.05 + Math.random() * 0.04, r: 8 + Math.random() * 3 });
        game.bossFx = { x: b.x, y: b.y, t: 0, spots: spots };
        game.playerLocked = true;
        game.shake(3);
        G.audio.kill();
        G.particles.burst(b.x, b.y - 4, 6, { speed: 40, life: 0.35, color: [PAL.w, '#d9dee8'], size: 2 });
        // 背后隐藏的梯子先记下来（等碎片全被吸收后再切镜头过去）：从下往上（离 Boss 战场近的一格先出现）
        const cells = [];
        if (G.world.hiddenStairs) for (const kk of G.world.hiddenStairs) cells.push({ tx: kk % G.MW, ty: Math.floor(kk / G.MW) });
        cells.sort((a, b2) => b2.ty - a.ty || a.tx - b2.tx);
        let lx = 0, ly = 0;
        if (cells.length) {
          let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
          for (const c of cells) { if (c.tx < x0) x0 = c.tx; if (c.tx > x1) x1 = c.tx; if (c.ty < y0) y0 = c.ty; if (c.ty > y1) y1 = c.ty; }
          const T2 = G.TILE;
          lx = ((x0 + x1 + 1) / 2) * T2; ly = ((y0 + y1 + 1) / 2) * T2;
        }
        B.pendingLadder = { cells: cells, cx: lx, cy: ly };
      }
    } else if (B.phase === 'smoke') {
      // 白烟特效（0.8 秒）：3~4 个位置各冒一小团白烟上升消散；结束时喷出 Boss 的怪物碎片（t.xp = 50，之后会被主角吸过去）
      B.t += dt;
      const b = B.boss, fx = game.bossFx;
      if (fx) fx.t = B.t;
      if (B.t >= 0.8) {
        game.bossFx = null;
        const n = b.t.xp || 50;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 50 + Math.random() * 95;
          game.orbs.push({ x: b.x + Math.cos(a) * 6, y: b.y - 4 + Math.sin(a) * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, seed: Math.random() * 6 });
        }
        G.audio.chest();
        B.phase = 'shards'; B.t = 0;
      }
    } else if (B.phase === 'shards') {
      // 等所有怪物碎片都被主角吸收（orbs 清空）→ 再切镜头给背后梯子（有隐藏梯子时）；没有梯子就直接解锁主角
      B.t += dt;
      if (B.t > 4 && game.orbs.length) { game.xp += game.orbs.length; game.orbs.length = 0; }   // 保险：4 秒还没吸完的碎片直接计入
      if (game.orbs.length === 0) {
        const L = B.pendingLadder;
        B.pendingLadder = null;
        B.phase = 'defeated'; B.t = 0;
        if (L && L.cells.length) {
          // 只播梯子（Boss 背后的那一组）逐格出现的动画；山洞门的灯在感叹号时已经关掉（Boss 战期间不亮），梯子出现完静默开灯 / 恢复通行并切回镜头看主角，不再播开门的镜头动画
          game.ladderReveal = { cells: L.cells, idx: 0, t: 0.8, hold: 0, stage: 'ladder', cx: L.cx, cy: L.cy, gx: null, gy: null, opened: false, t2: 0 };
        } else {
          game.portalLock = false;
          if (G.world.setCaveGateClosed) G.world.setCaveGateClosed(false);
          game.playerLocked = false;
        }
      }
    }
  }

  // 切换到第 i 张地图：重建营地/篝火/敌人（玩家对象保留）
  function enterMap(i) {
    const def = bossDefForIndex(i);
    const killed = !!(def && game.bossKilled[bossKeyForIndex(i)]);
    G.world.load(i, { hideStairs: !!def && !killed });
    game.mapIdx = i;
    G.world.restoreFireState(game.burnedTrees, game.litTorches, i);   // 烧掉的枯树 / 点亮的火把（以及由它们解锁的隐藏奖励）按存档恢复
    if (game.clearChestUnlocked[i]) G.world.revealClearChests();   // 曾经清空过本图怪物：清怪宝箱保持出现
    game.spiderEvent = null;
    game.rockEvent = null;
    game.camps = G.world.camps.map((c) => ({ x: c.x, y: c.y, types: c.types }));
    game.saves = G.world.saves.map((s) => ({ x: s.x, y: s.y, cool: false, lit: false }));
    if (game.saveMap === i && game.saveIdx >= 0 && game.saves[game.saveIdx]) game.saves[game.saveIdx].lit = true;
    syncNpcTalked();
    syncLockedCaves();
    syncBlockedCaves();
    buildChests();
    game.drops.length = 0;
    game.orbs.length = 0;
    game.thrown.length = 0;
    game.fireballs.length = 0;
    G.particles.list.length = 0;
    game.trial = null;
    game.tip = null;
    game.dashSeq = null;
    spawnAll();
    setupBossMap(i, def, killed);
    game.octoNest = null;   // 每次进入地图都先清空；只有第一次从 (35,64) 山洞进入 map2.3 时由 portalLand 重新建立巢穴登场
  }

  // ================= 第一章开场教学：map0.3 醒来 → 独白 → 移动/跳跃提示 → 到 map1.1 破船边拾取「破损的铁枪」→ 学会攻击 =================
  // 此时公主身上没有武器（canAttack = false，不能攻击）；拾取并装备破损的铁枪后才算正式开始
  // 开场醒来时间轴（秒）：黑屏保持 hold → 渐亮 fadeT（同时公主趴着）→ lieEnd 开始起身 → upEnd 站直 → dialogAt 弹出独白
  const WAKE = { hold: 0.45, fadeT: 1.55, glow0: 1.9, glowT: 1.3, lieEnd: 0.9, upEnd: 2.7, dialogAt: 3.25 };
  function beginTutorial() {
    const p = game.player;
    if (!p) return;
    game.tutorial = { phase: 'wake', t: 0 };
    p.facing = Math.PI / 2;
    p.vx = 0; p.vy = 0; p.kx = 0; p.ky = 0;
    G.world.snapCam(p.x, p.y - 6);
  }
  const TUT_PRINCESS = { id: 'princess', name: '公主', tmpl: 'princess', solo: true };
  // 按键提示对话框的手柄键位提示：根据电脑键位文字生成对应手柄操作，显示在电脑键位下一行（仅手柄连接时显示）。
  // NS Pro 交换后：A = 攻击 / 确认，B = 跳跃 / 返回；右摇杆冲刺 / 瞄准，左摇杆或十字键移动，Start 打开菜单。
  function padHintFor(text, tag) {
    const t = String(text || '');
    const parts = [];
    if (tag === 'dashtip' || (/冲刺/.test(t) && /(鼠标右键|右键|\bK\b|Shift)/.test(t))) parts.push('右摇杆冲刺');
    if (/WASD/.test(t) || tag === 'move') parts.push('左摇杆 / 十字键移动');
    if (/空格/.test(t) || tag === 'move') parts.push('B 跳跃');
    if (/ESC/i.test(t) || tag === 'move') parts.push('Start 打开菜单');
    if (/鼠标左键|左键.*攻击/.test(t)) parts.push('A 攻击');
    if (/按E.*火焰弹|按E释放/.test(t)) parts.push('RT 释放「火焰弹」（按住 RT 可用右摇杆瞄准）');
    if (/按Q/.test(t)) parts.push('LT 释放 Q 技能（按住 LT 可用右摇杆瞄准）');
    if (!parts.length) return '';
    return '手柄：' + parts.join('　');
  }
  // 触屏键位提示：和手柄提示一样显示在电脑键位下一行（仅触屏设备 / ?touch=1 时显示）
  function touchHintFor(text, tag, mode) {
    if (!G.touchMode) return '';
    const t = String(text || '');
    if (tag === 'atk') return '触屏：点按提示框即可发动攻击';
    if (tag === 'got') return '触屏：点按提示框继续';
    const parts = [];
    if (tag === 'dashtip' || (/冲刺/.test(t) && /(鼠标右键|右键|\bK\b|Shift)/.test(t))) parts.push('点右下「冲」按钮');
    if (/WASD/.test(t) || tag === 'move') parts.push('左下摇杆移动');
    if (/空格/.test(t) || tag === 'move') parts.push('B 跳跃');
    if (/ESC/i.test(t) || tag === 'move') parts.push('右上「菜单」');
    if (/鼠标左键|左键.*攻击/.test(t)) parts.push('A 攻击');
    if (/按E.*火焰弹|按E释放/.test(t)) parts.push('E 释放「火焰弹」');
    if (/按Q/.test(t) || /Q 技能/.test(t)) parts.push('Q 释放 Q 技能');
    const tail = mode === 'tip' ? '　点按提示框继续' : (mode === 'dialog' ? '　点按继续' : '');
    if (!parts.length) return tail ? '触屏：点按' + (mode === 'tip' ? '提示框' : '') + '继续' : '';
    return '触屏：' + parts.join('　') + tail;
  }
  // 对话框 / 提示框 / 面板里的额外键位提示（触屏提示在前、手柄提示在后）
  function hintHtml(text, tag) {
    let html = '';
    const th = touchHintFor(text, tag, 'dialog');
    if (th) html += '<div class="padhint thint">' + th + '</div>';
    const ph = (G.input && G.input.connected && G.input.connected()) ? padHintFor(text, tag) : '';
    if (ph) html += '<div class="padhint">' + ph + '</div>';
    return html;
  }
  // 提示框（和 NPC 对话框同款：底部 1/4 全宽深蓝半透明 + 金边，只是不显示立绘）；按鼠标左键或 Enter 结束 / 下一步
  function showTip(text, tag) {
    game.tip = { text: text, tag: tag || '' };
  }
  function dismissTip() {
    const tip = game.tip;
    if (!tip || game.state !== 'play') return;
    game.tip = null;
    // 冲刺石像的提示按顺序翻页：点击后显示下一条，最后一条点完结束
    const sq = game.dashSeq;
    if (sq && sq.phase === 'tips' && tip.tag === 'dashtip') {
      sq.tip++;
      const tips = storyLines('tip_dash', DASH_TIPS_FALLBACK);
      if (sq.tip < tips.length) { showTip(tips[sq.tip], 'dashtip'); return; }
      game.dashSeq = null;
      return;
    }
    const tut = game.tutorial;
    if (!tut) return;
    if (tip.tag === 'got' && tut.phase === 'got') {
      tut.phase = 'atk';
      showTip(storyTip('tip_attack', '鼠标左键攻击'), 'atk');
    } else if (tip.tag === 'atk' && tut.phase === 'atk') {
      G.input.simulateAttack();   // 这一下左键同时打出普通攻击，教学随之结束
    }
  }
  // 剧情对话 / 提示来自 js/story.js 的 window.STORY（可用 storyEditor.html 编辑：增删改每一句）；缺省 / 为空时用内置默认台词
  const STORY = window.STORY || {};
  // keepWho：保留每句的 npc / player 说话方（浪人寒暄、冲刺石像等双人对话用）；默认按主角独白处理
  function storyPages(key, def, keepWho) {
    const a = STORY[key];
    if (!Array.isArray(a)) return def;
    const pages = a.map((p) => (typeof p === 'string' ? { who: 'player', text: p } : p))
      .filter((p) => p && p.text)
      .map((p) => ({ who: keepWho && p.who === 'npc' ? 'npc' : 'player', text: String(p.text), expr: normalizePortraitExpr(p.expr) }));
    return pages.length ? pages : def;
  }
  // 纯文字场景（冲刺试炼面板提示等）：只取每句的 text，不显示立绘
  function storyLines(key, def) {
    const a = STORY[key];
    if (!Array.isArray(a)) return def;
    const lines = a.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).filter((t) => t);
    return lines.length ? lines : def;
  }
  // 单条底部提示：内容来自 story.js 的 tip_* 场景；缺失 / 为空时退回内置文字
  function storyTip(key, def) {
    const lines = storyLines(key, [def]);
    return lines[0] || def;
  }
  function tutorialAsk() {
    const pages = storyPages('wake', [
      { who: 'player', text: '“这是哪里？”' },
      { who: 'player', text: '“好像是一个小岛。”' }
    ]);
    talkDialog(TUT_PRINCESS, pages, null, () => {
      if (!game.tutorial) return;
      game.tutorial.phase = 'roam';
      showTip(storyTip('tip_move', '使用 WASD 移动，空格键跳跃'), 'move');
    });
  }
  function tutorialPick() {
    const pages = storyPages('pickup', [
      { who: 'player', text: '“这是护卫骑士的铁枪！”' },
      { who: 'player', text: '“谢谢你，护卫骑士。”' },
      { who: 'player', text: '“我会保护好自己的。”' },
      { who: 'player', text: '“护卫骑士...”' }
    ]);
    talkDialog(TUT_PRINCESS, pages, null, () => {
      const p = game.player, tut = game.tutorial;
      if (!p || !tut) return;
      if (p.bag.indexOf('w_broken') < 0) p.bag.push('w_broken');
      p.eq.weapon = 'w_broken';
      const hp0 = p.hp;
      recalc(p);
      p.hp = Math.max(1, Math.min(p.maxHp, hp0));
      G.audio.chest();
      G.audio.heal();
      G.particles.burst(p.x, p.y - 4, 22, { speed: 80, life: 0.55, color: [PAL.y, PAL.o, PAL.w], size: 2 });
      tut.phase = 'got';
      showTip(storyTip('tip_pickup', '公主拾起了“破损的铁枪”。'), 'got');
      game.banner = 2.0;
      game.bannerText = '获得装备：' + (ITEM_BY_ID.w_broken ? ITEM_BY_ID.w_broken.name : '破损铁枪');
    });
  }
  // 每帧（非 wake / 非对话时）推进教学：接触破船边的断枪即拾取；在「鼠标左键攻击」提示上按左键打出攻击后结束教学并显示章节横幅
  function updateTutorial(dt, p, inp) {
    const tut = game.tutorial;
    if (!tut) return;
    if (tut.phase === 'roam') {
      // 破船边的断枪：走上去（接触）即触发拾取，不需要按键
      const sp = G.world.spear;
      if (sp && Math.abs(p.x - sp.x) < 14 && Math.abs(p.y - sp.y) < 18) {
        tut.phase = 'pick';
        game.tip = null;
        tutorialPick();
      }
    } else if (tut.phase === 'atk') {
      if (inp.attackPressed() && p.canAttack) {
        game.tutorial = null;
        game.tip = null;
        game.banner = 2.0;
        game.bannerText = G.world.tag;
      }
    }
  }

  // keepBoss = true（DEV 模式）：沿用已击败的 Boss 记录；NEW GAME（默认）清空记录，开新游戏从头打
  // reviveBossKey：本次忽略这一张 Boss 地图的击败记录（DEV 直接进入 Boss 地图时用，保证 Boss 会重新生成并重播登场）
  function reset(startMap, keepBoss, reviveBossKey) {
    const mi = Math.max(0, Math.min(Math.max(0, (window.MAPS || []).length - 1), startMap | 0));
    game.survive = null;
    game.resetMap = mi;
    game.saveMap = 0;
    game.saveIdx = -1;
    game.energy = 0;
    setEnergyMax(heroBaseEnergyMax(game.hero));
    game.dashOk = false;
    game.chainDash = false;
    game.devMode = false;
    game.quest = { anvil: false, forged: false };
    game.shopped = false;
    game.bonfireSeen = false;
    game.chestGot = {};
    game.clearChestUnlocked = {};
    game.burnedTrees = {};
    game.litTorches = {};
    game.npcTalked = {};
    game.unlockedCaves = {};
    game.blockedCaves = {};
    game.spiderDone = false;
    game.octoNestSeen = false;
    game.octoNest = null;
    game.revealCut = null;
    game.spiderEvent = null;
    game.rockEvent = null;
    game.bossKilled = {};
    if (keepBoss) game.bossKilled = bossKillStoreLoad(game.slot);
    else bossKillStoreClear(game.slot);
    if (reviveBossKey) delete game.bossKilled[reviveBossKey];   // 只在内存里忽略，不删档位里的击败记录
    game.boss = null;
    game.ladderReveal = null;
    game.trial = null;
    game.tutorial = null;
    game.tip = null;
    game.trans = null;
    game.dashSeq = null;
    game.shopStock = {};
    enterMap(mi);
    game.player = makePlayer(G.world.start.x, G.world.start.y, game.hero);
    closeUI();
    game.kills = 0;
    game.deaths = 0;
    game.playT = 0;
    game.xp = 0;
    game.orbs.length = 0;
    game.saveFx = -1;
    game.banner = 0;
    game.bannerText = '';
    game.toast = null;
    game.stopT = 0;
    game.shakeAmt = 0;
    G.world.snapCam(game.player.x, game.player.y);
  }

  // 阵亡后：在最近用过的篝火复活（没存过档就回本局起始地图的出生点），回满血并刷新全图敌人
  function respawn() {
    const hasSave = game.saveIdx >= 0 && game.saveMap >= 0;
    const map = hasSave ? game.saveMap : (game.resetMap | 0);
    if (game.mapIdx !== map) {
      enterMap(map);
    } else {
      buildChests();
      game.drops.length = 0;
      game.orbs.length = 0;
      game.thrown.length = 0;
      game.fireballs.length = 0;
      G.particles.list.length = 0;
      spawnAll();
      setupBossForCurrentMap();   // 复活时重置 Boss 战（未击败的 Boss 重新登场）
    }
    game.revealCut = null;
    if (game.octoNest) resetOctoNestCombatState();
    // 篝火坐标要按复活地图（game.saveMap）里的篝火表取：当前地图可能没有篝火（没有 B 的地图不再把出生点当篝火）
    const sp = (hasSave && game.saves[game.saveIdx]) ? game.saves[game.saveIdx] : null;
    const x = sp ? sp.x : G.world.start.x;
    const y = sp ? sp.y + 20 : G.world.start.y;
    const old = game.player;
    const np = new G.Player(x, y);
    const sz1 = G.world.surface(np);   // 篝火 / 出生点在高台上时按台面高度复活
    np.z = sz1; np.visSurf = sz1; np.safeZ = sz1;
    if (old) {
      // 阵亡不丢主角、装备与已解锁的冲刺试炼，复活后回满血
      np.hero = old.hero;
      np.bag = old.bag.slice();
      np.eq = Object.assign({}, old.eq);
      np.props = Object.assign({}, old.props || {});
    }
    applyAbilities(np);
    np.hp = 999;
    recalc(np);
    np.hp = np.maxHp;
    game.player = np;
    game.trial = null;
    for (const tr of G.world.trials) tr.cool = false;
    closeUI();
    game.banner = 1.6;
    game.bannerText = sp ? 'RESPAWNED' : 'BACK TO START';
    game.stopT = 0;
    game.shakeAmt = 0;
    G.world.snapCam(x, y);
    game.state = 'play';
  }

  // 在篝火处休息：回满血 + 刷新全图敌人 + 设为复活点（记录所在章节）
  function restAt(p, i) {
    const sp = game.saves[i];
    game.saveIdx = i;
    game.saveMap = game.mapIdx;
    for (const s of game.saves) s.lit = false;
    sp.lit = true;
    p.hp = p.maxHp;
    game.banner = 1.5;
    game.bannerText = game.slot >= 0 ? 'SAVED' : 'DEV MODE';   // 档位全满时开发模式不写档
    G.audio.heal();
    G.audio.chest();
    G.particles.burst(sp.x, sp.y - 6, 22, { speed: 80, life: 0.6, color: [PAL.y, PAL.o, PAL.w], size: 2 });
    spawnAll();
    if (game.boss) setupBossForCurrentMap();   // 篝火会清空敌人：在 Boss 地图休息时顺带重置 Boss 战
    saveNow();   // 存到当前档位（记录血量、击杀、游戏时间等）
  }

  // 踩上地图边缘的路口：按该路口配置的连接（目标地图 + 目标路口）跳转；未配置时退回旧规则（下一张地图的同序号路口）
  // 一个路口可能由多格 E 组成：从第 N 格踩进去，就落在目标路口的第 N 格（多格路口连接的目标路口长度相同）
  // 转场过渡：淡出 → 换图落地 → 淡入；淡入时主角自动朝「前进方向」（进路口时的移动方向）走一格，
  // 走离落点格后立刻解除目标路口的冷却，所以落地后马上回头踩回路口就能返回前一张地图
  const PORTAL_OUT = 0.16;     // 渐暗时长（秒）
  const PORTAL_IN = 0.34;      // 渐亮时长（秒）
  const PORTAL_STEP_T = 0.17;  // 自动往前走一格所用时间（秒，约 94px/s 的走路速度）
  const PORTAL_STEP_PX = 16;   // 前进距离 = 一格
  function startPortalTrans(k, cellIdx) {
    const count = G.world.mapCount();
    const src = G.world.portals[k];
    if (src && src.blocked) return;
    if (count < 2 && !(src && src.link)) return;
    if (game.ui === 'pause') closeUI();   // 换图时顺手收起暂停菜单（暂停时不会换图，这里只是兜底）
    let targetMap = (game.mapIdx + 1) % count, targetPortal = k;
    if (src && src.link) {
      targetMap = ((src.link.map % count) + count) % count;
      targetPortal = src.link.portal | 0;
    }
    // 目标山洞已被落石封死时，从另一侧也不能再穿过去（例如 map0.4 的 66,21 通往被封的 map1.1 洞口）
    if (game.blockedCaves[targetMap + ':' + targetPortal]) return;
    const p = game.player;
    // 前进方向的初始值：取当前移动速度的主轴（站着不动 / 速度太小时用面朝方向）；落地时 portalLand 会按目标路口离哪条地图边最近重新定方向（统一往远离地图边界的一侧走）
    let mvx = p.vx, mvy = p.vy;
    if (Math.hypot(mvx, mvy) < 6) { mvx = Math.cos(p.facing); mvy = Math.sin(p.facing); }
    let fx = 0, fy = 0;
    if (Math.abs(mvx) >= Math.abs(mvy)) fx = mvx >= 0 ? 1 : -1; else fy = mvy >= 0 ? 1 : -1;
    game.trans = { phase: 'out', t: 0, k: k, cellIdx: cellIdx, targetMap: targetMap, targetPortal: targetPortal, fx: fx, fy: fy, walked: false, tg: null, x0: 0, y0: 0 };
    G.audio.dash();
  }
  // 转场中段：换地图、把主角放到目标路口格（落地高度按台面算）、镜头贴过去、横幅 + 音效
  function portalLand(tr) {
    const srcMap = (window.MAPS || [])[game.mapIdx];
    const srcId = srcMap ? String(srcMap.id) : '';
    enterMap(tr.targetMap);
    const dstMap = (window.MAPS || [])[game.mapIdx];
    const dstId = dstMap ? String(dstMap.id) : '';
    const tg = G.world.portals.length
      ? G.world.portals[Math.min(Math.max(tr.targetPortal, 0), G.world.portals.length - 1)]
      : null;
    const tc = tg ? (tg.cells[Math.min(Math.max(tr.cellIdx | 0, 0), tg.cells.length - 1)] || tg.cells[0]) : G.world.start;
    if (tg) tg.cool = true;   // 落点格先冷却，等自动走开一格后再放开（见 updatePortalTrans）
    // map2.3：第一次从 (35,64) 的山洞进入时，转场结束后先切镜头到章鱼营地、显示“章鱼怪巢穴”标题与血条
    let octoNestIntro = false;
    if (dstId === OCTO_NEST_MAP_ID && !game.octoNestSeen && tg && tg.cells && tg.cells.some((c) => c.tx === 35 && c.ty === 64)) {
      setupOctoNestForCurrentMap(true);
      octoNestIntro = !!game.octoNest;
    }
    const p = game.player;
    const ly = tc.ly != null ? tc.ly : tc.y;   // 嵌在山体里的山洞：落在洞口脚下的崖壁前（格中心是实心山体，不能落在那里）
    p.x = tc.x;
    p.y = ly;
    const sz = G.world.surface(p);   // 路口若在高台上，落地高度按台面算
    p.vx = 0; p.vy = 0; p.vz = 0; p.kx = 0; p.ky = 0; p.z = sz; p.dashT = 0;
    p.air = false;
    p.visSurf = sz;
    p.safeX = tc.x; p.safeY = ly; p.safeZ = sz;
    if (p.clearFallGuard) p.clearFallGuard();   // 切到新地图就不再保留上一张图落水 / 落坑后的防再入保护
    // 落地后自动往前走一格的方向：统一朝远离地图边界的一侧（看落点这组路口格子离目标地图哪条边最近：在上边就往下走、下边往上走、左边往右走、右边往左走），
    // 不再沿用进入路口时的移动方向——从侧面进入山洞 / 路口时（比如沿路横着走进南侧的洞口）原来会顺着原方向走，切图后容易撞进墙或卡在洞口里
    if (tg && tg.cells && tg.cells.length) {
      let minx = G.MW, maxx = -1, miny = G.MH, maxy = -1;
      for (const c of tg.cells) {
        if (c.tx < minx) minx = c.tx;
        if (c.tx > maxx) maxx = c.tx;
        if (c.ty < miny) miny = c.ty;
        if (c.ty > maxy) maxy = c.ty;
      }
      const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
      const dl = cx, dr = (G.MW - 1) - cx, dt = cy, db = (G.MH - 1) - cy;
      const best = Math.min(dl, dr, dt, db);
      if (best === dl) { tr.fx = 1; tr.fy = 0; }
      else if (best === dr) { tr.fx = -1; tr.fy = 0; }
      else if (best === dt) { tr.fx = 0; tr.fy = 1; }
      else { tr.fx = 0; tr.fy = -1; }
    }
    // 从 map0.4 的巨型蜘蛛山洞逃到 map1.1：统一先向南多走一格，再触发山顶落石封住 (3,14) 的山洞
    let spiderReturnEvent = false;
    if (srcId === SPIDER_MAP_ID && dstId === '1.1') {
      tr.fx = 0; tr.fy = 1;
      const key = game.mapIdx + ':' + tr.targetPortal;
      const rockY = tc.ly != null ? tc.ly : tc.y;
      if (!game.blockedCaves[key]) {
        spiderReturnEvent = true;
        game.rockEvent = {
          phase: 'fall', t: 0, started: false, mapIndex: game.mapIdx, portalIndex: tr.targetPortal,
          x: tc.x, y: rockY, rocks: makeCaveRocks(tc.x, rockY)
        };
      }
    }
    p.facing = Math.atan2(tr.fy, tr.fx);
    G.world.snapCam(p.x, p.y);
    tr.bannerText = (spiderReturnEvent || octoNestIntro) ? '' : G.world.tag;   // 落石 / 章鱼巢穴登场开场时不再叠地图名横幅；普通转场照常显示
    G.audio.chest();
    tr.tg = tg;
    tr.x0 = p.x; tr.y0 = p.y;
  }
  // 转场每帧推进（转场期间不推进其它游戏逻辑、不响应操作）：out 渐暗 → 落地换图 → in 渐亮（前 PORTAL_STEP_T 秒自动往前走一格）
  function updatePortalTrans(dt) {
    const tr = game.trans;
    if (!tr) return;
    tr.t += dt;
    if (tr.phase === 'out') {
      if (tr.t >= PORTAL_OUT) {
        portalLand(tr);
        tr.phase = 'in';
        tr.t = 0;
      }
      return;
    }
    const p = game.player;
    if (!tr.walked) {
      if (tr.t < PORTAL_STEP_T) {
        // 朝前进方向自动走一格（走动画：带走路帧，速度与正常走路一致）
        const sp = PORTAL_STEP_PX / PORTAL_STEP_T;
        G.world.move(p, tr.fx * sp * dt, tr.fy * sp * dt);
        p.vx = tr.fx * sp; p.vy = tr.fy * sp;
        p.walkT += dt;
        return;
      }
      // 走完这一步：如果已经到了正前方那格附近且目标格空着，就对齐到格心（正好前进一格）；被挡住则停在原地
      const tx = tr.x0 + tr.fx * PORTAL_STEP_PX, ty = tr.y0 + tr.fy * PORTAL_STEP_PX;
      if (Math.hypot(p.x - tx, p.y - ty) < 6 && !G.world.collides({ x: tx, y: ty, w: p.w, h: p.h, z: p.z, isPlayer: true })) { p.x = tx; p.y = ty; }
      p.vx = 0; p.vy = 0; p.walkT = 0;
      tr.walked = true;
      // 已经不在目标路口的任何一格上 → 取消它的冷却：主角马上回头踩回路口就能返回前一张地图（多格路口仍按「离开整个路口后重置」）
      if (tr.tg) {
        const onPortal = tr.tg.cells.some((c) => Math.abs(p.x - c.x) < 8 && Math.abs(p.y - c.y) < 8);
        if (!onPortal) tr.tg.cool = false;
      }
      return;
    }
    if (tr.t >= PORTAL_IN) {
      game.trans = null;
      // 淡入结束（黑屏完全退出）后再显示新地图的名字横幅
      if (tr.bannerText) { game.banner = 1.6; game.bannerText = tr.bannerText; }
    }
  }

  // map1.1 山顶落石：从 (3,14) 山洞口上方落下三块巨石，落地后把该山洞封死（只影响这一处洞口，不锁整张地图）
  const ROCK_SETTLE_T = 0.6;   // 三块都落地后先等扬尘和震屏结束，再弹出对白
  function makeCaveRocks(baseX, baseY) {
    return [
      { x: baseX - 11, footY: baseY + 1, fromY: baseY - 96, scale: 0.82, delay: 0.00, dur: 0.42, hit: false },
      { x: baseX + 1, footY: baseY + 3, fromY: baseY - 108, scale: 1.05, delay: 0.10, dur: 0.46, hit: false },
      { x: baseX + 12, footY: baseY + 2, fromY: baseY - 100, scale: 0.90, delay: 0.20, dur: 0.42, hit: false }
    ];
  }
  function drawCaveBoulderAt(c, x, footY, scale) {
    const img = G.SPR.boulder && G.SPR.boulder.img;
    if (!img) return;
    const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(x - w / 2 - c.x), Math.round(footY - h - c.y), w, h);
  }
  // 洞口巨石的绘制项：排序用落定高度（稳定画在山体之后），实际绘制用当前高度（下落动画）；同时记录当前包围框用于判断是否压住公主
  function makeCaveRockEntry(r, drawFootY) {
    const img = G.SPR.boulder && G.SPR.boulder.img;
    const w = img ? Math.max(1, Math.round(img.width * r.scale)) : 16;
    const h = img ? Math.max(1, Math.round(img.height * r.scale)) : 24;
    return {
      y: r.footY, caveRock: true,
      x0: r.x - w / 2, x1: r.x + w / 2, y0: drawFootY - h, y1: drawFootY,
      shadow() {},
      draw(cam) { drawCaveBoulderAt(cam, r.x, drawFootY, r.scale); }
    };
  }
  function caveRockOverlapsPlayer(rocks) {
    const p = game.player;
    if (!p) return false;
    const px0 = p.x - 7, px1 = p.x + 7, py0 = p.y - 11, py1 = p.y + 4;
    return rocks.some((rk) => px1 > rk.x0 && px0 < rk.x1 && py1 > rk.y0 && py0 < rk.y1);
  }
  // 落石下落中：三块石头按最终落点高度排序（不会因高度变化而钻到山体后面），绘制高度仍按当前下落进度
  function fallingCaveRockEntries(ev) {
    if (!ev || ev.phase !== 'fall') return [];
    const out = [];
    for (const r of ev.rocks) {
      const k = Math.max(0, Math.min(1, (ev.t - r.delay) / r.dur));
      if (k <= 0) continue;
      const e = k * k;
      const footY = r.fromY + (r.footY - r.fromY) * e;
      out.push(makeCaveRockEntry(r, footY));
    }
    return out;
  }
  function blockedCaveRockEntries() {
    const out = [];
    for (let k = 0; k < G.world.portals.length; k++) {
      const pt = G.world.portals[k];
      if (!pt.blocked || !pt.cells || !pt.cells[0]) continue;
      const c0 = pt.cells[0];
      const ly = c0.ly != null ? c0.ly : c0.y;
      for (const r of makeCaveRocks(c0.x, ly)) {
        out.push(makeCaveRockEntry(r, r.footY));
      }
    }
    return out;
  }
  function updateRockEvent(dt) {
    const ev = game.rockEvent;
    if (!ev) return;
    if (ev.phase === 'settle') {
      ev.settleT += dt;
      // 等三块石头落定、扬尘和最后一次震屏都结束后，才弹出“这个怪物太可怕了。”的对白
      if (ev.settleT >= ROCK_SETTLE_T && game.shakeAmt <= 0.02) {
        ev.phase = 'say';
        game.playerLocked = true;
        talkDialog(TUT_PRINCESS, storyPages('spider_aftermath', [
          { who: 'player', text: '“这个怪物太可怕了。”' },
          { who: 'player', text: '“让我赶快找找有什么东西能防身吧。”' }
        ], true), null, () => {
          if (game.rockEvent === ev) game.rockEvent = null;
          game.playerLocked = false;
        });
      }
      return;
    }
    if (ev.phase !== 'fall') return;
    if (!ev.started) {
      ev.started = true;
      game.playerLocked = true;
      G.audio.roar();
      game.shake(4);
    }
    ev.t += dt;
    // 下落过程中持续轻微震屏（落地时再叠加更强的冲击）
    game.shake(2.5);
    for (const r of ev.rocks) {
      if (!r.hit && ev.t >= r.delay + r.dur) {
        r.hit = true;
        G.audio.land();
        game.shake(7);
        G.particles.burst(r.x, r.footY - 4, 12, { speed: 55, life: 0.36, color: ['#8a6440', '#b5835a', '#e3b081', PAL.w], size: 2 });
      }
    }
    const endT = Math.max.apply(null, ev.rocks.map((r) => r.delay + r.dur));
    if (ev.t >= endT) {
      game.blockedCaves[ev.mapIndex + ':' + ev.portalIndex] = 1;
      if (G.world.portals[ev.portalIndex]) G.world.portals[ev.portalIndex].blocked = true;
      ev.phase = 'settle';
      ev.settleT = 0;
      game.playerLocked = true;
    }
  }

  // map0.4 巨型蜘蛛登场：不是通用 Boss 战，不设置 game.boss，所以不显示 Boss 名 / 血条，也不锁地图里的任何山洞
  function spiderMapIndex() { return mapIndexById(SPIDER_MAP_ID); }
  function startSpiderDrop(ev) {
    const p = game.player;
    const sp = G.world.bossSpawn;
    const sx = sp && sp.x != null ? sp.x : Math.max(G.TILE * 2, (p ? p.x : 160) - 140);
    const sy = sp && sp.y != null ? sp.y : (p ? p.y : 200);
    const b = new G.Boss(sx, sy, { name: '巨型蜘蛛' });
    b.survive = true;                 // Boss.update 里靠这个标记允许它攻击（不依赖 game.boss）
    b.dropY0 = sy - 230;
    b.y = b.dropY0;
    ev.spider = b;
    ev.phase = 'drop';
    ev.t = 0;
    G.audio.roar();
  }
  function updateSpiderEvent(dt, p) {
    let ev = game.spiderEvent;
    if (!ev) {
      if (p && p.tmpl === 'princess' && !game.spiderDone && game.mapIdx === spiderMapIndex() && p.x > 18 * G.TILE) {
        ev = game.spiderEvent = { phase: 'mark', t: 0, spider: null };
        game.playerLocked = true;
        game.tip = null;
      } else return;
    }
    if (ev.phase === 'mark') {
      ev.t += dt;
      if (ev.t >= 0.85) {
        ev.phase = 'say';
        ev.t = 0;
        G.audio.talk();
        talkDialog({ id: 'spider_warning', name: '', tmpl: 'princess', solo: true }, storyPages('spider_warning', [
          { who: 'player', text: '“什么声音？”' }
        ], true), null, () => {
          if (game.spiderEvent !== ev || ev.phase !== 'say') return;
          startSpiderDrop(ev);
        });
      }
    } else if (ev.phase === 'drop') {
      ev.t += dt;
      const b = ev.spider;
      if (!b) return;
      const k = Math.min(1, ev.t / 0.55);
      b.y = b.dropY0 + (b.landY - b.dropY0) * (k * k);
      b.time += dt;
      if (k >= 1) {
        b.y = b.landY;
        game.shake(8);
        game.hitStop(0.06);
        G.audio.land();
        G.audio.roar();
        G.particles.burst(b.x, b.y + 8, 28, { speed: 120, life: 0.55, color: ['#8a6440', '#b5835a', '#e3b081', PAL.w], size: 2 });
        G.world.snapCam(b.x, b.y + 10);   // 落地瞬间把镜头对正巨型蜘蛛，避免对话打开时镜头还停在半路
        game.enemies.push(b);
        ev.phase = 'fleeSay';
        ev.t = 0;
        talkDialog({ id: 'spider_flee', name: '', tmpl: 'princess', solo: true }, storyPages('spider_flee', [
          { who: 'player', text: '“这是什么怪物啊！！！”' },
          { who: 'player', text: '“赶快往前逃吧！！！”' }
        ], true), null, () => {
          if (game.spiderEvent !== ev) return;
          game.spiderEvent = null;
          game.spiderDone = true;
          game.playerLocked = false;
        });
      }
    }
  }

  game.hitStop = (t) => {
    if (t > game.stopT) game.stopT = t;
  };
  game.shake = (a) => {
    if (a > game.shakeAmt) game.shakeAmt = a;
  };

  // src：伤害来源 'dash' 冲刺 / 'swing' 普通攻击 / 'ulti' 终结突刺 / 'parry' 十字斩 / 'thorns' 荆冠；kb：击退倍率（可选）
  game.hitEnemy = function (e, fx, fy, dmg, src, kb) {
    if (!(dmg > 0) || e.dead) return;
    e.hurt(dmg, fx, fy, kb);
    G.audio.hit();
    game.hitStop(0.045);
    game.shake(2);
    const p = game.player;
    // 珍珠头冠的泡泡在出招时已经由主角冒过（每次攻击固定 2 个，空挥 / 命中都一样，见 entities.js 的 BUBBLE_N），命中处不再额外冒泡
    if (e.dead) {
      game.kills++;
      if (e.isBoss) {
        game.shake(3);
        // 生存模式：击败 Boss 后血量上限 +1（公主 / 浪人都生效），同步补 1 点当前血量
        if (game.survive && game.survive.active && p) {
          game.survive.maxHpBonus = (game.survive.maxHpBonus || 0) + 1;
          p.maxHp += 1;
          p.hp = Math.min(p.maxHp, p.hp + 1);
          G.audio.heal();
          showToast('击败Boss：血量上限 +1');
          G.particles.burst(p.x, p.y - 6, 24, { speed: 86, life: 0.6, color: [PAL.r, PAL.y, PAL.w, '#ff8a8a'], size: 2 });
        }
        checkClearChests();   // Boss 也计入“地图怪物全清”；其死亡演出仍由 updateBossScript 处理
        return;
      }
      G.audio.kill();
      game.shake(3);
      // 冲刺击杀敌人 → 获得冲刺能量（结晶项链额外 +1）
      if (src === 'dash' && p) {
        const gain = 1 + (p.f && p.f.crystal ? 1 : 0);
        const before = game.energy;
        game.energy = Math.min(game.energyMax, game.energy + gain);
        if (game.energy > before) {
          G.particles.burst(p.x, p.y - 6, 10, { speed: 60, life: 0.4, color: [PAL.y, PAL.o, PAL.w], size: 2 });
        }
      }
      // 冲刺试炼：击败全部幻影后解锁冲刺
      if (e.trial && game.trial) {
        game.trial.left--;
        if (game.trial.left <= 0) {
          game.trial = null;
          game.dashOk = true;
          if (p) {
            p.canDash = true;
            G.particles.burst(p.x, p.y - 6, 28, { speed: 110, life: 0.7, color: [PAL.y, PAL.w, '#8fd8ff'], size: 2 });
          }
          G.audio.chest();
          G.audio.heal();
          game.banner = 2.0;
          game.bannerText = 'DASH UNLOCKED';
        }
      }
      // 掉落怪物碎片颗粒（数量由敌人类型决定：史莱姆 1、黄蜂/魔眼 2、巨汉 4）
      const n = e.t.xp || 1;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 55;
        game.orbs.push({ x: e.x, y: e.y - 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, seed: Math.random() * 6 });
      }
      // 营地全部清空 → 按营地每只怪物的 essence 概率相加，掉落「怪物精华」道具（上限 100%）
      const camp = game.camps[e.camp];
      if (camp && !camp.essence &&
          !game.enemies.some((o) => o !== e && !o.dead && o.camp === e.camp) &&
          !game.spawns.some((s) => s.camp === e.camp)) {
        camp.essence = true;
        if (Math.random() < essenceChance(camp.types)) game.drops.push({ id: 'monster_essence', x: camp.x, y: camp.y, t: 0 });
      }
      checkClearChests();
    }
  };
  // 清空营地后掉落「怪物精华」的概率：把营地编成里每只怪物的 essence 百分比相加，上限 100%
  // 每只怪物的 essence 在 monsterEditor.html 里逐只编辑（旧数据没有该字段时按原公式折算）
  function essenceChance(types) {
    let pc = 0;
    for (const id of (types || [])) {
      const t = (G.TYPES || {})[id];
      pc += t ? Math.max(0, +t.essence || 0) : 10;
    }
    return Math.min(1, pc / 100);
  }
  game.essenceChance = essenceChance;

  // 武士道指环「十字斩」：以主角为中心、半径 AOE_R 的范围伤害
  game.crossSlash = function (p, dmg) {
    G.particles.burst(p.x, p.y - 4, 18, { speed: 120, life: 0.4, color: [PAL.w, PAL.y, PAL.o], size: 2 });
    for (const e of game.enemies) {
      if (e.dead) continue;
      // 空中敌人：影子 + 浮空本体两个中心都判定（不额外加宽半径）
      const r = 46;
      let hit = false;
      for (const pt of G.enemyHitPoints(e)) {
        const dx = pt.x - p.x, dy = pt.y - p.y;
        if (dx * dx + dy * dy <= r * r) { hit = true; break; }
      }
      if (!hit) continue;
      // 空中敌人需要主角离地才能命中；地面敌人按 z 区间重叠判定
      if (e.t.air) {
        if (!p.air) continue;
      } else if (!(e.z + (e.floor || 0) < p.z + G.P_HZ + 8 && e.z + (e.floor || 0) + e.hz > p.z - 4)) continue;
      game.hitEnemy(e, p.x, p.y, dmg, 'parry');
    }
  };
  // 荆冠：受击时对周围敌人造成反伤（佩戴荆棘戒指时 +3）
  game.thorns = function (p) {
    for (const e of game.enemies) {
      if (e.dead) continue;
      // 空中敌人：影子 + 浮空本体两个中心都判定（不额外加宽半径）
      const r = 46;
      let hit = false;
      for (const pt of G.enemyHitPoints(e)) {
        const dx = pt.x - p.x, dy = pt.y - p.y;
        if (dx * dx + dy * dy <= r * r) { hit = true; break; }
      }
      if (!hit) continue;
      // 空中敌人需要主角离地才能命中；地面敌人按 z 区间重叠判定
      if (e.t.air) {
        if (!p.air) continue;
      } else if (!(e.z + (e.floor || 0) < p.z + G.P_HZ + 8 && e.z + (e.floor || 0) + e.hz > p.z - 4)) continue;
      G.audio.swing();
      game.hitEnemy(e, p.x, p.y, p.thornDmg, 'thorns');
    }
  };

  game.die = function () {
    game.state = 'dead';
    game.deaths++;
    if (game.survive && game.survive.active) {
      game.survive.phase = 'dead';
      recordSurviveResult();
    }
    G.audio.die();
    game.shake(8);
    G.particles.burst(game.player.x, game.player.y - 4, 30, {
      speed: 140, life: 0.8, color: [PAL.r, PAL.w, PAL.b], size: 2
    });
  };

  // 主角是否踏在地面上（不在跳跃 / 下落中）：高台上 z 的基准是台面高度（CLIFF_H），按相对脚下台面的高度判断
  function onGround(p) { return p.z - G.world.surface(p) < 10; }

  function update(dt) {
    const inp = G.input;
    // 暂停菜单：游戏完全暂停——时间、主角、敌人、弹幕、Boss 演出、波次计时与粒子都不推进，只处理菜单输入。
    // 关闭暂停的这一帧也直接返回，避免关闭菜单的按键（A / B / Start / 方向键）漏进游戏操作。
    if (game.ui === 'pause') { updateUI(inp); return; }
    game.time += dt;

    if (game.state === 'title') {
      updateTitleMenu(inp);
      return;
    }
    if (game.state === 'intro') {
      G.intro.update(dt, game);
      return;
    }
    if (game.state === 'dead') {
      G.particles.update(dt);
      if (game.survive && game.survive.active) {
        if (inp.restart() || inp.menuBack()) toTitle();
      } else if (inp.restart()) respawn();
      return;
    }
    if (game.trans) {
      // 路口转场过渡（淡出 → 换图落地 → 淡入 + 自动走一格）：过渡期间不推进其它游戏逻辑、不响应操作
      updatePortalTrans(dt);
      return;
    }

    // 对话 / 商店 / 试炼 / 生存奖励：不推进游戏（暂停菜单已在 update 开头统一处理）
    if (game.ui) {
      updateUI(inp);
      return;
    }
    if (inp.menuBack() || inp.startPressed()) {
      if (!game.ui) openPause();
      return;
    }
    // 底部提示框：按鼠标左键或 Enter / Space / J 都能结束（或翻到下一条提示）
    if (game.tip && inp.menuConfirm()) dismissTip();
    game.playT += dt;   // 游戏时间（仅游戏中累计）
    if (game.saveFx >= 0) {
      game.saveFx += dt;
      if (game.saveFx > SAVE_FX_T) game.saveFx = -1;
    }
    if (game.stopT > 0) {
      game.stopT -= dt;
      return;
    }

    const p = game.player;
    const tut = game.tutorial;
    if (tut && tut.phase === 'wake') {
      // 开场醒来：黑屏 → 亮屏，公主先趴在地上再慢慢站起来，然后才弹出对话框（这段时间不处理操作，也不会被敌人攻击）
      tut.t += dt;
      if (tut.t >= WAKE.dialogAt) {
        tut.phase = 'ask';
        G.audio.talk();
        tutorialAsk();
      }
      G.particles.update(dt);
      return;
    }
    // Boss 战演出 & 梯子逐格出现（对话暂停由上面的 game.ui 分支处理）
    if (game.boss || game.ladderReveal) updateBossScript(dt, p);
    if (game.dashSeq) updateDashSeq(dt, p);
    updateSpiderEvent(dt, p);
    updateRockEvent(dt);
    if (game.octoNest) updateOctoNest(dt, p);
    if (game.revealCut) updateRevealCut(dt, p);
    // 动态地形：圆石（推动 / 下沉动画）与浮动平台（往返移动、载人）
    if (G.world.updatePushStones) G.world.updatePushStones(dt);
    if (G.world.updatePlatforms) G.world.updatePlatforms(dt, p);
    p.update(dt, game);
    if (game.banner > 0) game.banner -= dt;
    if (game.toast) { game.toast.t += dt; if (game.toast.t >= TOAST_DUR) game.toast = null; }
    if (game.tutorial) updateTutorial(dt, p, inp);

    // 固定点位的敌人从传送预警中出现
    for (let i = game.spawns.length - 1; i >= 0; i--) {
      const s = game.spawns[i];
      s.t -= dt;
      if (s.t <= 0) {
        game.spawns.splice(i, 1);
        const en = new G.Enemy(s.type, s.x, s.y, s.camp);
        en.trial = !!s.trial;
        en.survive = !!s.survive;
        if (en.survive) {
          en.aggro = true;
          if (s.hpScale && s.hpScale !== 1) {
            en.maxHp = Math.max(1, Math.round(en.maxHp * s.hpScale));
            en.hp = en.maxHp;
          }
        }
        game.enemies.push(en);
        G.particles.burst(s.x, s.y, 8, { speed: 50, life: 0.3, color: [PAL.p, PAL.m] });
      }
    }

    for (const e of game.enemies) if (!e.dead) e.update(dt, game);

    // 敌人之间、敌人与主角之间互相推开，避免叠在一起
    const es = game.enemies;
    for (let i = 0; i < es.length; i++) {
      for (let j = i + 1; j < es.length; j++) {
        const a = es[i], b = es[j];
        if (a.isBoss || b.isBoss || a.dead || b.dead || a.dropT > 0 || b.dropT > 0) continue;   // Boss 体型巨大、不会被敌人 / 主角推来推去；死亡 / 还在天上落下的小癞蛤蟆也不参与推挤
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        const min = (a.w + b.w) / 2;
        if (d < min) {
          const push = (min - d) / 2;
          G.world.move(a, (-dx / d) * push, (-dy / d) * push);
          G.world.move(b, (dx / d) * push, (dy / d) * push);
        }
      }
    }
    for (const e of es) {
      if (e.isBoss || e.dead || e.dropT > 0) continue;   // 从天上落下的小癞蛤蟆落地前不挤开主角
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 0.01;
      const min = (e.w + p.w) / 2;
      if (d < min) G.world.move(e, (dx / d) * (min - d), (dy / d) * (min - d));
    }
    for (let i = es.length - 1; i >= 0; i--) {
      if (es[i].dead) es.splice(i, 1);
    }
    // 生存模式：波次推进 / 波次结束奖励 / 能力与装备掉落物拾取
    if (game.survive) updateSurvive(dt, p);

    // 魔眼弹丸：贴地飞行，跳起来或冲刺无敌都能躲
    for (let i = game.shots.length - 1; i >= 0; i--) {
      const s = game.shots[i];
      const stone = s.kind === 'stone';
      const shotCol = stone ? PAL.S : PAL.m;
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (Math.random() < 0.35) {
        G.particles.burst(s.x, s.y - (s.vs != null ? s.vs : s.z), 1, { speed: 12, life: 0.2, color: shotCol });
      }
      let gone = s.life <= 0;
      if (!gone && G.world.blocksShot(s.x, s.y, s.z)) {
        gone = true;
        G.particles.burst(s.x, s.y, 5, { speed: 40, life: 0.25, color: [shotCol, PAL.w] });
      }
      // 隐身斗篷：免疫敌人弹丸（弹丸直接穿过）
      // 癞蛤蟆大王喷的大石头（s.big）体积更大，命中范围也稍微大一点
      const hitPad = s.big ? 4 : 2;
      if (!gone && !(p.f && p.f.cloak) && Math.abs(p.x - s.x) < p.w / 2 + hitPad && Math.abs(p.y - s.y) < p.h / 2 + hitPad
          && s.z < p.z + G.P_HZ && p.z < s.z + 6) {
        const hp0 = p.hp;
        p.hurt(game, s.x, s.y, 1);
        if (p.hp < hp0) gone = true;
      }
      if (gone) game.shots.splice(i, 1);
    }

    // 浪人「螺旋手里剑」：直线飞过整个屏幕，途中每个敌人只结算一次（5 点伤害）
    for (let i = game.thrown.length - 1; i >= 0; i--) {
      const s = game.thrown[i];
      s.t += dt;
      s.life -= dt;
      const spd = s.speed || 330;
      s.x += Math.cos(s.ang) * spd * dt;
      s.y += Math.sin(s.ang) * spd * dt;
      if (Math.random() < 0.5) {
        G.particles.burst(s.x, s.y, 1, { speed: 18, life: 0.25, color: [PAL.s, PAL.w, PAL.S] });
      }
      for (const e of game.enemies) {
        if (e.dead || s.hit.has(e)) continue;
        // 判定半径 28 = 浪人冲刺斩击（挥砍弧）的半径；再外扩敌人半个身位；空中敌人按影子 + 浮空本体双判定（不额外加宽）
        const r = 28 + e.w / 2;
        let hit = false;
        for (const pt of G.enemyHitPoints(e)) {
          if (Math.hypot(pt.x - s.x, pt.y - s.y) < r) { hit = true; break; }
        }
        if (hit) {
          s.hit.add(e);
          game.hitEnemy(e, s.x, s.y, 5, 'shuriken');
        }
      }
      if (s.life <= 0) game.thrown.splice(i, 1);
    }

    // 火焰挂坠「火焰弹」：直线飞行，命中第一个敌人后熄灭；抵达射程边缘或撞到地形时也会熄灭
    for (let i = game.fireballs.length - 1; i >= 0; i--) {
      const s = game.fireballs[i];
      s.t += dt;
      const remain = s.range - s.dist;
      if (remain <= 0) { game.fireballs.splice(i, 1); continue; }
      const step = Math.min(s.speed * dt, remain);
      s.dist += step;
      s.x += s.dx * step;
      s.y += s.dy * step;
      if (Math.random() < 0.65) {
        G.particles.burst(s.x, s.y - 3, 1, { speed: 10 + Math.random() * 14, life: 0.24 + Math.random() * 0.16, color: [PAL.r, PAL.o, PAL.y], size: 2 });
      }
      let gone = false;
      const fireHit = G.world.hitFlammable(s.x, s.y, { deferReveal: true });
      if (fireHit) {
        gone = true;
        if (fireHit.kind === 'tree') {
          game.burnedTrees[fireStateKey(fireHit.tx, fireHit.ty)] = 1;
          const cx = (fireHit.tx + 0.5) * G.TILE, cy = (fireHit.ty + 0.6) * G.TILE;
          G.particles.burst(cx, cy, 22, { speed: 64, life: 0.5, color: [PAL.r, PAL.o, PAL.y, PAL.S], size: 2 });
          G.audio.burn();
          game.shake(1);
        } else if (fireHit.kind === 'torch') {
          game.litTorches[fireStateKey(fireHit.tx, fireHit.ty)] = 1;
          G.particles.burst(fireHit.tx * G.TILE + G.TILE / 2, fireHit.ty * G.TILE + 3, 14, { speed: 46, life: 0.42, color: [PAL.r, PAL.o, PAL.y, PAL.w], size: 2 });
          G.audio.ignite();
          if (fireHit.solved) {
            // 最后一个火把：先不显现奖励，切镜头到奖励位置后再让宝箱出现 / 巨岩消失（不弹提示）
            const cells = [];
            for (const c of G.world.hiddenChests) if (c.hidden && c.trigger === 'fire') cells.push({ kind: 'chest', x: c.x, y: c.y });
            for (const pth of G.world.hiddenPaths) if (!pth.revealed) cells.push({ kind: 'path', x: (pth.tx + 0.5) * G.TILE, y: (pth.ty + 0.5) * G.TILE });
            if (cells.length) {
              startRevealCut('fire', cells, function () {
                const rewards = G.world.revealFireRewards();
                onFirePuzzleRevealed(rewards);
              });
            } else {
              G.world.revealFireRewards();
              showToast('全部火把已点燃');
            }
          } else {
            showToast('火把已点燃 ' + fireHit.lit + ' / ' + fireHit.total);
          }
        }
      }
      // 火焰弹：洞穴岩壁最下面一层不挡（可以越过它打到贴在第二层岩壁上的熄灭火把）；其它地形 / 第二层岩壁照常挡
      if (!gone && G.world.blocksShot(s.x, s.y, s.z, { ignoreFirstCaveWall: true })) {
        gone = true;
        G.particles.burst(s.x, s.y - 3, 5, { speed: 34, life: 0.28, color: [PAL.S, PAL.o, PAL.w], size: 2 });
      }
      if (!gone) {
        for (const e of game.enemies) {
          if (e.dead) continue;
          // 空中敌人（wasp / eye 等）画在抬高的 y - z 位置；火焰弹同时判定地面投影（影子上方）
          // 和浮空本体（不额外加宽），两种瞄准方式都能命中。
          const hitR = s.hitR + e.w / 2;
          let fireHit = false;
          for (const pt of G.enemyHitPoints(e)) {
            if (Math.hypot(pt.x - s.x, pt.y - s.y) < hitR) { fireHit = true; break; }
          }
          if (fireHit) {
            game.hitEnemy(e, s.x, s.y, s.dmg, 'flame');
            G.particles.burst(s.x, s.y - 3, 10, { speed: 70, life: 0.32, color: [PAL.r, PAL.o, PAL.y, PAL.w], size: 2 });
            gone = true;
            break;
          }
        }
      }
      if (!gone && s.dist >= s.range - 0.001) {
        gone = true;
        G.particles.burst(s.x, s.y - 3, 6, { speed: 24, life: 0.3, color: [PAL.o, PAL.y, PAL.r], size: 2 });
      }
      if (gone) game.fireballs.splice(i, 1);
    }

    // 宝箱（地图上的 'c' 地形）：实心障碍，站在上下左右相邻的格子里贴上去才打开（斜对角 / 隔着圆石够不到），获得装备或道具（只触发一次，状态记在 game.chestGot）
    for (const c of game.chests) {
      if (c.hidden || c.opened || !onGround(p)) continue;
      const ptx = Math.floor(p.x / G.TILE), pty = Math.floor(p.y / G.TILE);
      const ddx = ptx - c.tx, ddy = pty - c.ty;
      if (Math.abs(ddx) + Math.abs(ddy) !== 1) continue;   // 必须在正相邻的那一格（斜角不算）
      if (G.world.tileAt(ptx, pty) === G.world.T.PUSHROCK) continue;   // 那一格被圆石占着：隔着圆石打不开
      const near = ddx ? Math.abs(p.x - c.x) <= 14.5 : Math.abs(p.y - c.y) <= 13.5;
      if (near) openChest(c, p);
    }

    // 皇家项链（地图上的 'n' 特殊交互物品）：走上去（贴近）即拾取，获得装备「皇家项链」（拾取状态记在 game.chestGot，随存档保存）
    for (let k = 0; k < G.world.necklaces.length; k++) {
      const nk = G.world.necklaces[k];
      const nkey = G.world.mapIndex + ':n' + k;
      if (game.chestGot[nkey]) continue;
      if (onGround(p) && Math.abs(p.x - nk.x) < 15 && Math.abs(p.y - nk.y) < 14) {
        game.chestGot[nkey] = 1;
        G.audio.chest();
        G.audio.heal();
        G.particles.burst(nk.x, nk.y - 8, 22, { speed: 88, life: 0.6, color: [PAL.y, PAL.o, PAL.w, PAL.l, PAL.b], size: 2 });
        const it = ITEM_BY_ID.n_royal;
        if (it && p.bag.indexOf(it.id) < 0) p.bag.push(it.id);
        game.banner = 2.0;
        game.bannerText = '获得装备：' + (it ? it.name : '皇家项链');
      }
    }

    // 篝火存档点：走上去回满血并刷新全图敌人；离开后才重新生效
    for (let i = 0; i < game.saves.length; i++) {
      const sp = game.saves[i];
      const near = onGround(p) && Math.abs(p.x - sp.x) < 12 && Math.abs(p.y - sp.y) < 10;
      if (near && !sp.cool) {
        sp.cool = true;
        const firstBonfire = !game.bonfireSeen;
        if (firstBonfire) game.bonfireSeen = true;   // 先记下（restAt 里会写档），保证每个存档只提示一次
        restAt(p, i);
        if (firstBonfire) {
          // 第一次接触篝火：公主独白 + 提示框（按鼠标左键或 Enter 结束）
          G.audio.talk();
          talkDialog(TUT_PRINCESS, storyPages('bonfire', [
            { who: 'player', text: '“这是一个营火，火焰非常温暖。”' }
          ], true), null, () => {
            showTip(storyTip('tip_bonfire', '在营火处休息，可以恢复所有体力，旅行中的遭遇也可以随时记录下来。但是怪物在你休息时会重新聚集。'), 'bonfire');
          });
        }
      } else if (!near && (Math.abs(p.x - sp.x) > 20 || Math.abs(p.y - sp.y) > 18)) {
        sp.cool = false;
      }
    }

    // NPC：接触触发对话（离开后才会再次触发）；按 NPC 模板分派（商人开商店 / 铁匠修枪任务）
    for (const n of G.world.npcs) {
      const rx = n.tmpl === 'stele' ? 18 : 12;   // 2×1 宽的石碑横向触发范围放宽到两格
      const near = Math.abs(p.x - n.x) < rx && Math.abs(p.y - n.y) < 11;
      if (near && !n.cool) {
        n.cool = true;
        openDialog(n);
        break;
      } else if (!near && (Math.abs(p.x - n.x) > rx + 8 || Math.abs(p.y - n.y) > 18)) {
        n.cool = false;
      }
    }

    // 铁匠任务道具：铁砧（'a'；'i' 铁块标记仍保留支持，目前没有地图摆放），走上去即拾取（每个只拾取一次，状态记在 game.quest 里）
    for (const pk of G.world.pickups) {
      if (game.quest[pk.kind]) continue;
      if (onGround(p) && Math.abs(p.x - pk.x) < 10 && Math.abs(p.y - pk.y) < 9) {
        game.quest[pk.kind] = true;
        addProp(p, pk.kind, 1);   // 铁砧 / 铁块是道具：拾取后进入暂停菜单的「道具」格
        G.audio.chest();
        G.particles.burst(pk.x, pk.y - 4, 16, { speed: 80, life: 0.5, color: [PAL.s, PAL.w, PAL.y], size: 2 });
        showToast('获得' + (PROP_BY_ID[pk.kind] ? PROP_BY_ID[pk.kind].name : pk.kind));
      }
    }

    // 营地掉落的道具（怪物精华）：走上去拾取，进入暂停菜单的「道具」格
    for (let i = game.drops.length - 1; i >= 0; i--) {
      const d = game.drops[i];
      d.t += dt;
      if (onGround(p) && Math.abs(p.x - d.x) < 10 && Math.abs(p.y - d.y) < 9) {
        const def = PROP_BY_ID[d.id];
        addProp(p, d.id, 1);
        game.drops.splice(i, 1);
        G.audio.chest();
        G.particles.burst(d.x, d.y - 4, 16, { speed: 80, life: 0.5, color: [PAL.g, PAL.n, PAL.w, PAL.y], size: 2 });
        showToast('获得' + (def ? def.name : d.id));
      }
    }

    // 沙滩上的破船：走近时弹出提示框（按鼠标左键或 Enter 结束；走远也会收起；离开后再靠近会再次提示；开场教学期间提示框另有用途，先不打扰）
    if (!game.tutorial) {
      for (const bt of G.world.boats) {
        const near = onGround(p) && Math.abs(p.x - bt.x) < 20 && Math.abs(p.y - bt.y) < 12;
        if (near && !bt.cool && !game.tip) {
          bt.cool = true;
          showTip(storyTip('tip_boat', '这艘船已经彻底坏了。'), 'boat');
        } else if (!near && (Math.abs(p.x - bt.x) > 28 || Math.abs(p.y - bt.y) > 20)) {
          bt.cool = false;
          if (game.tip && game.tip.tag === 'boat') game.tip = null;
        }
      }
    }

    // 冲刺试炼石碑：尚未解锁冲刺的公主靠近时触发
    if (!game.ui && !game.trial) {
      for (const tr of G.world.trials) {
        const near = p.z < 12 && Math.abs(p.x - tr.x) < 14 && Math.abs(p.y - tr.y) < 12;
        if (near && !tr.cool) {
          if (p.tmpl === 'princess' && !p.canDash) {
            tr.cool = true;
            openTrialDialog(tr);
            break;
          }
        } else if (!near && (Math.abs(p.x - tr.x) > 22 || Math.abs(p.y - tr.y) > 20)) {
          tr.cool = false;
        }
      }
    }

    // 冲刺石像（map1.11 山顶的鸟人石像，头顶浮着光球）：尚未解锁冲刺的公主靠近即触发（对话 → 光球飞向公主 → 获得能力：冲刺 + 四条提示）
    const ds0 = G.world.dashStatue;
    if (ds0 && !game.ui && !game.trial && !game.dashSeq && !game.trans) {
      const dsy = (ds0.ty + 0.5) * G.TILE;
      const near = onGround(p) && Math.abs(p.x - ds0.x) < 18 && Math.abs(p.y - dsy) < 17;
      if (near && !ds0.cool) {
        if (p.tmpl === 'princess' && !p.canDash) {
          ds0.cool = true;
          startDashStatue(p);
        }
      } else if (!near && (Math.abs(p.x - ds0.x) > 26 || Math.abs(p.y - dsy) > 24)) {
        ds0.cool = false;
      }
    }

    // 上锁的山洞（L）：背包里有对应的钥匙时，走到木门前（贴近）即开锁并提示“门锁打开了。”，同时开始开门动画（门扇滑开，播完才可通行）；没钥匙时木门挡路
    //   普通上锁山洞（1 格宽 / 1 格高）要「小钥匙」small_key；2×2 等成片叠放（带牛角，BOSS 房）要「大钥匙」big_key，两者不能互开；开锁会消耗 1 把对应的钥匙
    for (const pt of G.world.portals) {
      if (pt.lock && pt.openT != null) {
        pt.openT += dt;   // 开门动画计时，播完变成打开的山洞（之后和普通山洞一样切图）
        if (pt.openT >= G.world.LOCK_OPEN_T) { pt.openT = null; pt.unlocked = true; }
      }
    }
    for (const pt of G.world.portals) {
      if (game.portalLock) break;   // Boss 战期间锁洞也不可开锁 / 通行
      if (!pt.lock || pt.unlocked || pt.openT != null) continue;
      if (!onGround(p)) continue;
      let near = false;
      for (const c of pt.cells) if (Math.abs(p.x - c.x) < 14 && Math.abs(p.y - c.y) < 12) { near = true; break; }
      const lc = G.world.lockedCaves[pt.lcIdx];
      const needKey = lc && lc.horn ? 'big_key' : 'small_key';
      if (!near || propCount(p, needKey) <= 0) continue;
      pt.openT = 0;   // 开始开门动画（动画播完后 pt.unlocked 才变 true）
      removeProp(p, needKey, 1);   // 开锁消耗 1 把对应的钥匙（用完从道具栏消失；门以后一直保持打开，不用再带钥匙）
      game.unlockedCaves[G.world.mapIndex + ':L' + pt.lcIdx] = 1;
      showToast('门锁打开了。');
      G.audio.chest();
      const cc = pt.cells[0];
      G.particles.burst(cc.x, cc.y - 6, 16, { speed: 70, life: 0.5, color: [PAL.y, PAL.o, PAL.w], size: 2 });
    }

    // 地图路口：踩上 E 格切到另一张地图（一个路口 = 一组相连的 E 格；离开整个路口后才会再次触发）；上锁山洞没解锁时不触发
    // Boss 战期间（game.portalLock）Boss 房里所有路口 / 山洞 / 锁洞均不可通行
    for (let k = 0; k < G.world.portals.length && !game.portalLock; k++) {
      const pt = G.world.portals[k];
      if (pt.lock && !pt.unlocked) continue;
      if (pt.blocked) continue;   // 落石封死的山洞：后续不可通行
      let hit = -1, far = true;
      for (let ci = 0; ci < pt.cells.length; ci++) {
        const c = pt.cells[ci];
        const dx = Math.abs(p.x - c.x), dy = Math.abs(p.y - c.y);
        if (dx <= 18 && dy <= 18) far = false;
        if (hit < 0 && onGround(p) && dx < 8 && dy < 8) hit = ci;
      }
      if (hit >= 0 && !pt.cool) {
        pt.cool = true;
        startPortalTrans(k, hit);
        break;
      } else if (hit < 0 && far) {
        pt.cool = false;
      }
    }

    // 怪物碎片颗粒：先向外散开，再被主角吸引并吸收
    for (let i = game.orbs.length - 1; i >= 0; i--) {
      const o = game.orbs[i];
      o.t += dt;
      const dx = p.x - o.x, dy = p.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      if (o.t > 0.28) {
        const sp = Math.min(270, 70 + o.t * 300);
        const k = Math.min(1, 9 * dt);
        o.vx += ((dx / d) * sp - o.vx) * k;
        o.vy += ((dy / d) * sp - o.vy) * k;
      } else {
        const dr = Math.pow(0.05, dt);
        o.vx *= dr;
        o.vy *= dr;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (d < 9) {
        game.orbs.splice(i, 1);
        game.xp++;
        G.particles.burst(o.x, o.y - 4, 3, { speed: 30, life: 0.25, color: ['#8fd8ff', '#3d8bfd', '#ffffff'] });
        G.audio.xp();
      }
    }

    G.particles.update(dt);
    // 镜头：「头顶感叹号」阶段镜头仍看着主角（要看到公主头上的感叹号）；Boss 掉落 / 横幅阶段镜头跟到 Boss 身上；
    // Boss 击败后梯子出现期间镜头移到梯子那边；开打 / 结束后回到主角
    let camX = p.x, camY = p.y - 6;
    const Bc = game.boss;
    if (Bc && (Bc.phase === 'drop' || Bc.phase === 'banner')) { camX = Bc.boss.x; camY = Bc.boss.y + 10; }
    if (Bc && Bc.phase === 'smoke' && game.bossFx) { camX = game.bossFx.x; camY = game.bossFx.y; }
    const Se = game.spiderEvent;
    if (Se && (Se.phase === 'drop' || Se.phase === 'fleeSay') && Se.spider) { camX = Se.spider.x; camY = Se.spider.y + 10; }
    if (game.ladderReveal) {
      const lr = game.ladderReveal;
      if (lr.stage === 'ladder') { camX = lr.cx; camY = lr.cy; }
      else if (lr.stage === 'cave' && lr.gx != null) { camX = lr.gx; camY = lr.gy; }
    }
    const Nc = game.octoNest;
    if (Nc && (Nc.phase === 'intro' || Nc.phase === 'title')) { camX = Nc.focusX; camY = Nc.focusY; }   // 章鱼巢穴登场镜头
    if (game.revealCut && game.revealCut.phase !== 'return') { camX = game.revealCut.targetX; camY = game.revealCut.targetY; }   // 隐藏奖励揭晓镜头优先
    G.world.updateCam(camX, camY, dt);
    game.shakeAmt = Math.max(0, game.shakeAmt - dt * 18);
  }

  // Boss 死亡白烟（卡通风格爆炸烟雾）：3~4 个位置各炸开一团带深色描边的白色云朵烟，迅速鼓起后向上飘散淡出
  function drawBossSmoke(c, fx) {
    const t = fx.t;
    if (t < 0 || t > 0.8) return;
    ctx.save();
    for (let si = 0; si < fx.spots.length; si++) {
      const sp = fx.spots[si];
      const p = (t - sp.d) / 0.58;
      if (p <= 0 || p >= 1) continue;
      const ox = Math.round(sp.x - c.x), oy = Math.round(sp.y - c.y) - p * 8;
      const pop = Math.min(1, p / 0.22);   // 先快速鼓起（带回弹感）
      const scale = (0.45 + 0.75 * (pop * pop * (3 - 2 * pop))) * (1 - Math.max(0, p - 0.65) * 0.9);
      const R = sp.r * scale;
      const fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
      // 云朵轮廓：中心大圆 + 周围 5 个圆鼓包
      const lobes = [[0, 0, 0.82]];
      const rot = si * 1.37 + 0.4;
      for (let i = 0; i < 5; i++) {
        const a = rot + i * (Math.PI * 2 / 5);
        lobes.push([Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.62, i % 2 ? 0.56 : 0.62]);
      }
      ctx.globalAlpha = fade;
      // 深色描边：整朵云的并集外扩 2px
      ctx.fillStyle = '#181425';
      ctx.beginPath();
      for (const [lx, ly, lr] of lobes) { ctx.moveTo(ox + lx + lr * R + 2, oy + ly); ctx.arc(ox + lx, oy + ly, lr * R + 2, 0, Math.PI * 2); }
      ctx.fill();
      // 白色云体（同一个并集路径，盖住描边内侧只留 2px 黑边）
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (const [lx, ly, lr] of lobes) { ctx.moveTo(ox + lx + lr * R, oy + ly); ctx.arc(ox + lx, oy + ly, lr * R, 0, Math.PI * 2); }
      ctx.fill();
      // 云体底部浅灰蓝阴影（裁进云体里）
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(148,176,194,0.55)';
      ctx.beginPath(); ctx.arc(ox, oy + R * 0.85, R * 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ox - R * 0.6, oy + R * 0.6, R * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ox + R * 0.65, oy + R * 0.55, R * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Boss 风格的底部血条（居中、从下方滑入）；Boss 战和章鱼怪巢穴共用
  function drawBossStyleBar(hp, maxHp, k) {
    maxHp = Math.max(1, maxHp);
    const w = 156, h = 7;
    const x0 = Math.round((G.W - w) / 2), y0 = Math.round(G.H - 17 + (1 - k) * 14);
    G.px(x0 - 3, y0 - 3, w + 6, h + 6, PAL.k);
    G.px(x0 - 2, y0 - 2, w + 4, h + 4, PAL.y);
    G.px(x0 - 1, y0 - 1, w + 2, h + 2, PAL.k);
    G.px(x0, y0, w, h, '#3a1420');
    const fw = Math.max(0, Math.min(w, Math.round(w * hp / maxHp)));
    if (fw > 0) {
      G.px(x0, y0, fw, h, PAL.r);
      G.px(x0, y0, fw, 1, '#ff9a9a');
      G.px(x0, y0 + 1, fw, 1, PAL.o);
      G.px(x0, y0 + h - 1, fw, 1, '#8a1f32');
    }
    // 按血量上限每 4 点画一道刻线
    for (let i = 4; i < maxHp; i += 4) {
      const tx = x0 + Math.round(w * i / maxHp);
      G.px(tx, y0, 1, h, 'rgba(24,20,37,0.55)');
    }
  }
  function drawBossBar() {
    const B = game.boss;
    if (!B || B.phase !== 'fight' || B.boss.dead) return;
    drawBossStyleBar(B.boss.hp, B.boss.maxHp, B.barT);
  }
  // 章鱼怪巢穴：底部血条显示场景中所有章鱼怪当前血量之和（标题出现时滑入，全部击败后消失）
  function drawOctoNestBar() {
    const N = game.octoNest;
    if (!N || game.revealCut || (N.phase !== 'title' && N.phase !== 'fight') || N.hp <= 0) return;
    drawBossStyleBar(N.hp, N.maxHp, N.barT);
  }

  // 生存模式 HUD：波次 / 杀敌 / 时间，以及当前 Boss 的血条
  function drawSurviveHud() {
    const sv = game.survive;
    if (!sv || !sv.active || game.state !== 'play') return;
    G.textCenter(sv.phase === 'pre' ? 'GET READY' : 'WAVE ' + sv.wave, 5, PAL.y, { scale: 2, shadow: PAL.k });
    G.textCenter('KILLS ' + game.kills + '  ' + fmtTime(sv.runTime), 20, PAL.l, { shadow: PAL.k });
    if (sv.phase === 'intermission') {
      G.textCenter('NEXT WAVE IN ' + Math.max(1, Math.ceil(sv.timer)), 31, PAL.S, { shadow: PAL.k });
    }
    const b = sv.boss;
    if (b && !b.dead) {
      const w = 156, h = 7;
      const x0 = Math.round((G.W - w) / 2), y0 = Math.round(G.H - 17);
      G.textCenter('BOSS  ' + Math.max(0, Math.ceil(b.hp)) + ' / ' + b.maxHp, y0 - 12, PAL.y, { shadow: PAL.k });
      G.px(x0 - 3, y0 - 3, w + 6, h + 6, PAL.k);
      G.px(x0 - 2, y0 - 2, w + 4, h + 4, PAL.y);
      G.px(x0 - 1, y0 - 1, w + 2, h + 2, PAL.k);
      G.px(x0, y0, w, h, '#3a1420');
      const fw = Math.max(0, Math.round(w * b.hp / b.maxHp));
      if (fw > 0) {
        G.px(x0, y0, fw, h, PAL.r);
        G.px(x0, y0, fw, 1, '#ff9a9a');
        G.px(x0, y0 + 1, fw, 1, PAL.o);
        G.px(x0, y0 + h - 1, fw, 1, '#8a1f32');
      }
    }
  }

  function hud() {
    const p = game.player;
    for (let i = 0; i < p.maxHp; i++) {
      G.draw(i < p.hp ? G.SPR.heart.img : G.SPR.heartEmpty.img, 6 + i * 9, 6);
    }
    // 血条下方：冲刺能量黄条（按当前上限显示格数，冲刺击杀获得）
    G.px(6, 15, game.energyMax * 4, 4, PAL.k);
    for (let i = 0; i < game.energyMax; i++) {
      const full = i < game.energy;
      G.px(7 + i * 4, 16, 3, 2, full ? PAL.y : '#3d3a2e');
      if (full) G.px(7 + i * 4, 16, 1, 1, PAL.w);
    }
    // 能量条下方：已穿戴的带技能装备 → 竖排的技能图标 + 按键（能量不足时变暗）
    const skills = [];
    const F = p.f || {};
    if (F.stealth) skills.push({ icon: 'stealth', key: 'E', ok: p.stealthT <= 0 && game.energy >= 3 });
    if (F.flame) skills.push({ icon: 'flame', key: 'E', ok: game.energy >= 1 });
    if (F.shuriken) skills.push({ icon: 'shuriken', key: 'Q', ok: game.energy >= 5 });
    if (F.pray) skills.push({ icon: 'pray', key: 'E', ok: p.hp < p.maxHp && game.energy >= 5 });
    if (F.ulti) skills.push({ icon: 'ulti', key: 'Q', ok: game.energy >= 5 });
    if (F.sweep) skills.push({ icon: 'sweep', key: 'LMB', ok: game.energy >= 1 });
    if (F.bushi) skills.push({ icon: 'cross', key: 'LMB', ok: true });
    let sy = 23;
    for (const sk of skills) {
      ctx.globalAlpha = sk.ok ? 1 : 0.4;
      G.draw(G.SPR.skillIcon[sk.icon].img, 6, sy);
      if (sk.key === 'LMB') {
        G.draw(G.SPR.keyMouse.img, 21, sy + 1);
      } else {
        const kx = 20, ky = sy + 1;
        G.px(kx, ky, 9, 9, sk.ok ? PAL.y : PAL.S);
        G.px(kx + 1, ky + 1, 7, 6, PAL.d);
        G.px(kx + 1, ky + 7, 7, 1, PAL.k);
        G.text(sk.key, kx + 3, ky + 2, sk.ok ? PAL.w : PAL.S);
      }
      ctx.globalAlpha = 1;
      sy += 16;
    }

    // 右上角只显示怪物碎片数量
    const xx = String(game.xp);
    G.text(xx, G.W - 6 - G.textWidth(xx), 6, '#8fd8ff', { shadow: PAL.k });

    drawBossBar();
    drawOctoNestBar();
    if (game.survive && game.survive.active) drawSurviveHud();

    // 横幅：纯英文用像素字体画在画布上；含中文的（章节名等）用 HTML 横幅显示在画布上方
    if (game.state === 'play' && game.banner > 0 && !hasCJK(game.bannerText) && (game.banner > 0.3 || ((game.time * 12) | 0) % 2 === 0)) {
      G.textCenter(game.bannerText, 58, PAL.w, { scale: 3, shadow: PAL.k });
    }
  }

  function hasCJK(s) { return /[^\x00-\x7f]/.test(s || ''); }
  const bannerEl = document.getElementById('banner');
  const BANNER_IN_T = 0.45;   // 横幅（地图名等中文横幅）出现时的淡入时长（秒）
  let bLastText = '', bLastLeft = 0, bStart = 0;   // 上一个横幅文字 / 剩余时间 / 本次横幅开始显示的时间（game.time）
  function syncBanner() {
    const on = game.state === 'play' && game.banner > 0 && hasCJK(game.bannerText);
    if (!on) {
      if (bannerEl.style.display !== 'none') { bannerEl.style.display = 'none'; bannerEl.textContent = ''; }
      bLastText = ''; bLastLeft = 0;
      return;
    }
    // 新的横幅（文字变了，或剩余时间被重新设大）→ 从这里开始做文字淡入
    if (game.bannerText !== bLastText || game.banner > bLastLeft + 0.02) { bLastText = game.bannerText; bStart = game.time; }
    bLastLeft = game.banner;
    const r = G.canvas.getBoundingClientRect();
    bannerEl.style.display = 'block';
    bannerEl.textContent = game.bannerText;
    bannerEl.style.left = (r.left + r.width / 2) + 'px';
    bannerEl.style.top = (r.top + r.height * 0.3) + 'px';
    bannerEl.style.fontSize = Math.max(15, Math.round(r.width * 0.04)) + 'px';
    // 淡入：透明度 0→1 + 从下方 5px 轻轻上浮到位（smoothstep）；淡入结束后恢复原来的末段闪烁
    const k = Math.min(1, Math.max(0, (game.time - bStart) / BANNER_IN_T));
    const e = k * k * (3 - 2 * k);
    const blinkA = game.banner > 0.3 || ((game.time * 12) | 0) % 2 === 0 ? 1 : 0.25;
    bannerEl.style.opacity = (blinkA * e).toFixed(3);
    bannerEl.style.transform = 'translate(-50%, calc(-50% + ' + ((1 - e) * 5).toFixed(2) + 'px))';
  }

  // 左下角「获得XXX」小提示（获得道具时用；替代原来的居中横幅）：淡入 → 停留 → 淡出
  const TOAST_DUR = 2.0, TOAST_IN = 0.3, TOAST_OUT = 0.55;
  function showToast(text) { game.toast = { text: text, t: 0 }; }
  const toastEl = document.getElementById('toast');
  function syncToast() {
    if (!toastEl) return;
    const t = game.state === 'play' ? game.toast : null;
    if (!t) {
      if (toastEl.style.display !== 'none') { toastEl.style.display = 'none'; toastEl.textContent = ''; }
      return;
    }
    const r = G.canvas.getBoundingClientRect();
    const fs = Math.max(11, Math.round(r.width * 0.028));
    if (toastEl.style.display !== 'block') toastEl.style.display = 'block';
    if (toastEl.textContent !== t.text) toastEl.textContent = t.text;
    toastEl.style.left = (r.left + r.width * 0.03) + 'px';
    toastEl.style.top = (r.top + r.height - r.height * 0.055 - fs * 1.3) + 'px';
    toastEl.style.fontSize = fs + 'px';
    const a = Math.min(1, t.t / TOAST_IN) * Math.min(1, Math.max(0, (TOAST_DUR - t.t) / TOAST_OUT));
    toastEl.style.opacity = a.toFixed(3);
  }

  // 提示框（HTML）：与 NPC 对话框同款（底部 1/4 全宽深蓝半透明 + 金边），只是不显示立绘；覆盖画布，按鼠标左键或 Enter 结束 / 下一步
  const tipEl = document.getElementById('tip');
  const tipTextEl = tipEl ? tipEl.querySelector('.dlg-text') : null;
  let tipShown = null, tipShownKey = null;
  function syncTip() {
    if (!tipEl) return;
    const tip = game.tip;
    if (!tip || game.state !== 'play' || game.ui) {
      if (tipEl.style.display !== 'none') { tipEl.style.display = 'none'; tipShown = null; tipShownKey = null; }
      return;
    }
    const r = G.canvas.getBoundingClientRect();
    if (tipEl.style.display !== 'flex') tipEl.style.display = 'flex';
    tipEl.style.left = r.left + 'px';
    tipEl.style.top = r.top + 'px';
    tipEl.style.width = r.width + 'px';
    tipEl.style.height = r.height + 'px';
    tipEl.style.setProperty('--uh', r.height + 'px');
    const hints = [];
    const th = touchHintFor(tip.text, tip.tag, 'tip');
    if (th) hints.push({ cls: 'padhint thint', text: th });
    const ph = (G.input && G.input.connected && G.input.connected()) ? padHintFor(tip.text, tip.tag) : '';
    if (ph) hints.push({ cls: 'padhint', text: ph });
    const key = tip.text + '\u0000' + hints.map((h) => h.text).join('\u0001');
    if (tipShown !== tip || tipShownKey !== key) {
      tipShown = tip; tipShownKey = key;
      if (tipTextEl) {
        tipTextEl.textContent = tip.text;
        for (const h of hints) {
          const pe = document.createElement('div');
          pe.className = h.cls;
          pe.textContent = h.text;
          tipTextEl.appendChild(pe);
        }
      }
    }
  }
  // 手柄主控（手柄有按键 / 摇杆输入）时在战斗画面隐藏鼠标十字光标；移动或点击鼠标后恢复
  let padCursorShown = false;
  function syncCursor() {
    const hide = game.state === 'play' && !!(G.input && G.input.mouseCursorHidden && G.input.mouseCursorHidden());
    if (hide === padCursorShown) return;
    padCursorShown = hide;
    if (G.canvas && G.canvas.classList) G.canvas.classList.toggle('padcursor', hide);
  }
  if (tipEl) {
    tipEl.onclick = () => dismissTip();
    tipEl.oncontextmenu = (e) => e.preventDefault();
  }

  function slotLabel(k, s) {
    if (!s) return 'SLOT ' + (k + 1) + '  EMPTY';
    const m = (window.MAPS || [])[s.map | 0];
    const mid = m && m.id ? m.id : String((s.map | 0) + 1);
    return 'SLOT ' + (k + 1) + '  M' + mid + '  ' + fmtTime(s.played);
  }

  // ================= 标题画面背景（方案 7「雷雨城堡」）=================
  // 序幕的雷雨之夜：厚重乌云 + 闪电劈向悬崖上的黑暗城堡（几扇窗户燃着火）、斜雨、暗色海面；标题 / 菜单文字叠在它上面
  // 分三层：天空 / 海面底图（缓存）；动态层（云、闪电、海浪、火光、雨，每帧按 game.time 画）；前景剪影叠层（悬崖 + 城堡 + 石头，缓存，压在云和闪电之上）
  let titleBgImg = null;
  let titleFgImg = null;
  let titleFxData = null;
  function titleRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function tPx(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function tEll(c, cx, cy, rx, ry, col) {
    if (rx <= 0 || ry <= 0) return;
    c.fillStyle = col;
    const iy = Math.floor(ry);
    for (let dy = -iy; dy <= iy; dy++) {
      const k = 1 - (dy * dy) / (ry * ry);
      if (k <= 0) continue;
      const w = Math.floor(rx * Math.sqrt(k));
      c.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
    }
  }
  function tLine(c, x0, y0, x1, y1, col, w) {
    w = w || 1;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    c.fillStyle = col;
    for (let n = 0; n < 900; n++) {
      c.fillRect(x0, y0, w, w);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // 积云：几团椭圆叠成，底部阴影 / 主体 / 顶部受光
  function titleCloud(c, cx, cy, sc, lit, mid, shade) {
    const blobs = [[-22, 2, 10, 4], [-11, -2, 12, 6], [2, -3, 14, 7], [15, 0, 11, 5], [26, 3, 7, 3], [0, 4, 22, 4]];
    for (const b of blobs) tEll(c, cx + b[0] * sc, cy + b[1] * sc + 2 * sc, Math.max(2, b[2] * sc), Math.max(2, b[3] * sc), shade);
    for (const b of blobs) tEll(c, cx + b[0] * sc, cy + b[1] * sc, Math.max(2, b[2] * sc), Math.max(2, b[3] * sc), mid);
    for (const b of blobs) if (b[1] <= 0) tEll(c, cx + b[0] * sc - 2, cy + b[1] * sc - 2, Math.max(1, b[2] * sc * 0.62), Math.max(1, b[3] * sc * 0.5), lit);
  }
  // 底图（缓存）：天空渐变 + 左下暗色海面底色（云 / 闪电 / 海浪 / 火光 / 雨都在 drawTitleFx 里逐帧画）
  function titleBg() {
    if (titleBgImg) return titleBgImg;
    const cv = document.createElement('canvas');
    cv.width = G.W; cv.height = G.H;
    const c = cv.getContext('2d');
    const W = G.W, P = PAL;
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    // 竖直线性渐变：色带之间用 4×4 Bayer 有序抖动过渡（像素画渐变）
    const vgrad = (x0, y0, w, h, cols) => {
      const n = cols.length;
      for (let y = 0; y < h; y++) {
        const t = h > 1 ? (y / (h - 1)) * (n - 1) : 0;
        const i = Math.min(n - 1, Math.floor(t));
        const f = t - i;
        if (i >= n - 1) { c.fillStyle = cols[n - 1]; c.fillRect(x0, y0 + y, w, 1); continue; }
        c.fillStyle = cols[i]; c.fillRect(x0, y0 + y, w, 1);
        c.fillStyle = cols[i + 1];
        const row = BAYER[(y0 + y) & 3];
        for (let x = 0; x < w; x++) if (f > (row[(x0 + x) & 3] + 0.5) / 16) c.fillRect(x0 + x, y0 + y, 1, 1);
      }
    };
    vgrad(0, 0, W, 132, [P.k, '#1a2244', P.B, '#2c3a66', P.d]);
    vgrad(0, 132, 160, 48, ['#1b2447', '#141a36', P.k]);
    titleBgImg = cv;
    return cv;
  }
  // 前景剪影叠层（缓存，透明底）：悬崖 + 黑暗城堡剪影 + 近景石头
  function titleFg() {
    if (titleFgImg) return titleFgImg;
    const cv = document.createElement('canvas');
    cv.width = G.W; cv.height = G.H;
    const c = cv.getContext('2d');
    const W = G.W, H = G.H, P = PAL;
    const castleSil = (cx, baseY, col) => {
      tPx(c, cx - 44, baseY - 20, 88, 20, col);
      for (let x = cx - 44; x < cx + 44; x += 6) tPx(c, x, baseY - 23, 4, 3, col);
      const towers = [[-44, 30, 12, 9], [-22, 44, 13, 11], [6, 50, 14, 12], [30, 34, 11, 9], [44, 22, 8, 7]];
      for (const t of towers) {
        const dx = t[0], h = t[1], w = t[2], rh = t[3];
        const tx = cx + dx - w / 2;
        tPx(c, tx, baseY - h, w, h, col);
        for (let i = 0; i < rh; i++) {
          const hw = Math.round((w / 2) * (i + 1) / rh);
          c.fillStyle = col; c.fillRect(Math.round(cx + dx - hw), baseY - h - rh + i, hw * 2, 1);
        }
      }
    };
    for (let x = 140; x < W; x++) {
      let yT;
      if (x < 184) yT = Math.round(134 - (x - 140) * (16 / 44));
      else if (x < 268) yT = 118 + (((x * 5) % 7) < 2 ? 1 : 0);
      else yT = Math.round(118 + (x - 268) * (12 / 52));
      tPx(c, x, yT, 1, H - yT, P.k);
      if (x < 184 && x % 9 === 0) tPx(c, x, yT, 1, 1, '#2a2f48');
    }
    castleSil(212, 118, P.k);
    tEll(c, 26, 178, 34, 10, P.k);
    tEll(c, 78, 182, 22, 8, P.k);
    titleFgImg = cv;
    return cv;
  }
  // 动态元素的数据（只建一次）
  function titleFx() {
    if (titleFxData) return titleFxData;
    const W = G.W, H = G.H;
    const r = titleRng(19);
    const drops = [];
    for (let i = 0; i < 240; i++) {
      drops.push({ x0: r() * (W + 80), d0: r() * (H + 80), sp: 230 + r() * 200, len: 3 + ((r() * 4) | 0), bright: r() < 0.3 });
    }
    const rw = titleRng(46);
    const waves = [];
    for (let i = 0; i < 26; i++) {
      waves.push({
        x0: rw() * 130, y: 137 + ((rw() * 41) | 0), len: 3 + ((rw() * 8) | 0),
        sp: (rw() < 0.5 ? -1 : 1) * (6 + rw() * 20), ph: rw() * 6.28,
        col: ['#3b4d7a', '#2a3560', '#5c6b8a', 'rgba(148,176,194,0.55)'][(rw() * 4) | 0]
      });
    }
    const firePos = [[187, 107], [199, 102], [209, 113], [221, 105], [233, 110], [245, 103], [194, 115], [252, 114]];
    const fires = [];
    for (let i = 0; i < firePos.length; i++) fires.push({ x: firePos[i][0], y: firePos[i][1], ph: rw() * 6.28, sp: 6 + rw() * 4, seed: rw() * 10 });
    // 云：初始位置 / 缩放 / 配色 / 飘移速度（负 = 向左飘；大云慢、低处小云快一些，做出视差）
    const clouds = [
      { x0: 64, y: 26, sc: 1.55, lit: '#3c4b78', mid: '#2c3a66', shade: PAL.k, v: -5.5 },
      { x0: 186, y: 18, sc: 1.85, lit: '#33416c', mid: '#232f55', shade: PAL.k, v: -4.0 },
      { x0: 292, y: 34, sc: 1.35, lit: '#3c4b78', mid: '#2c3a66', shade: PAL.k, v: -6.5 },
      { x0: 120, y: 66, sc: 1.0, lit: '#2c3a66', mid: '#202a4c', shade: PAL.k, v: -10 },
      { x0: 250, y: 74, sc: 0.9, lit: '#2c3a66', mid: '#202a4c', shade: PAL.k, v: -12 }
    ];
    titleFxData = { drops: drops, waves: waves, fires: fires, clouds: clouds };
    return titleFxData;
  }
  function drawTitleFx(T) {
    const fx = titleFx();
    const W = G.W, H = G.H;
    const glowDisc = (cx, cy, r, col) => {
      ctx.fillStyle = col;
      for (let dy = -r; dy <= r; dy++) {
        const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
        ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
      }
    };
    // ---- 云：向左缓缓飘动，飘出画面后从另一侧循环回来 ----
    const spanC = W + 220;
    for (const cl of fx.clouds) {
      const x = ((cl.x0 + 110 + cl.v * T) % spanC + spanC) % spanC - 110;
      titleCloud(ctx, x, cl.y, cl.sc, cl.lit, cl.mid, cl.shade);
    }
    // ---- 闪电：每 5.2 秒劈一次（亮一下 → 暗一下 → 再亮 → 余闪），只在闪的瞬间出现；每次落点与折线走向随机 ----
    const tc = ((T % 5.2) + 5.2) % 5.2;
    let br = 0;
    if (tc < 0.08) br = 1;
    else if (tc < 0.14) br = 0.18;
    else if (tc < 0.25) br = 0.85;
    else if (tc < 0.34) br = 0.12;
    else if (tc < 0.46) br = 0.45;
    else if (tc < 0.56) br = 0.05;
    if (br > 0) {
      // 按本次闪电的序号生成折线与分叉（同一次闪电的各帧保持相同形状）
      const ci = Math.floor(T / 5.2);
      const rb = titleRng(ci * 977 + 31);
      const segs = 5;
      const top = [70 + rb() * 160, 20 + rb() * 10];
      const byEnd = 96 + rb() * 22;
      const bolt = [top];
      let bx = top[0];
      for (let i = 0; i < segs; i++) {
        bx = Math.max(44, Math.min(276, bx + (rb() * 2 - 1) * (8 + rb() * 10)));
        const frac = (i + 1) / segs;
        bolt.push([bx, top[1] + (byEnd - top[1]) * frac + (i < segs - 1 ? (rb() * 2 - 1) * 4 : 0)]);
      }
      const branches = [];
      for (let i = 0; i < 2; i++) {
        const k = 1 + ((rb() * segs) | 0);
        const src = bolt[k];
        branches.push([src[0], src[1], src[0] + (rb() < 0.5 ? -1 : 1) * (8 + rb() * 9), src[1] + 8 + rb() * 9]);
      }
      if (br > 0.02) {
        ctx.fillStyle = 'rgba(200,220,255,' + (0.10 * br).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      const mid = bolt[2];
      glowDisc(mid[0], mid[1], 24 + Math.round(br * 22), 'rgba(148,176,194,' + (0.10 + 0.20 * br).toFixed(3) + ')');
      for (let i = 0; i < bolt.length - 1; i++) tLine(ctx, bolt[i][0], bolt[i][1], bolt[i + 1][0], bolt[i + 1][1], 'rgba(192,203,220,' + (0.22 + 0.45 * br).toFixed(3) + ')', 5 + Math.round(br * 3));
      for (let j = 0; j < bolt.length - 1; j++) tLine(ctx, bolt[j][0], bolt[j][1], bolt[j + 1][0], bolt[j + 1][1], PAL.w, 2 + Math.round(br));
      if (br > 0.3) {
        for (const b of branches) {
          tLine(ctx, b[0], b[1], b[2], b[3], 'rgba(192,203,220,' + (0.5 * br).toFixed(3) + ')', 3);
          tLine(ctx, b[0], b[1], b[2], b[3], PAL.w, 1);
        }
      }
    }
    // ---- 海浪：海面上左右漂移、轻微起伏的波光短线 ----
    for (const w of fx.waves) {
      const x = ((w.x0 + w.sp * T) % 130 + 130) % 130 + 1;
      const y = w.y + Math.round(Math.sin(T * 1.7 + w.ph) * 0.7);
      ctx.fillStyle = w.col;
      ctx.fillRect(Math.round(x), y, w.len, 1);
      if (w.len > 6) ctx.fillRect(Math.round(x) + 1, y + 1, w.len - 3, 1);
    }
    // ---- 前景剪影（悬崖 + 城堡 + 石头）压在云、闪电、海浪之上 ----
    ctx.drawImage(titleFg(), 0, 0);
    // ---- 城堡窗户火光：忽大忽小的暖色光晕 + 跳动的火苗 + 缓缓升起的火星 ----
    for (const f of fx.fires) {
      const fl = 0.5 + 0.5 * Math.sin(T * f.sp + f.ph) * Math.sin(T * f.sp * 0.37 + f.ph * 2);
      const r = 4 + Math.round(fl * 2);
      glowDisc(f.x, f.y, r + 2, 'rgba(239,125,87,' + (0.10 + 0.08 * fl).toFixed(3) + ')');
      glowDisc(f.x, f.y, r, 'rgba(255,205,117,' + (0.11 + 0.13 * fl).toFixed(3) + ')');
      const fr = ((T * 9 + f.ph * 3) | 0) % 3;
      ctx.fillStyle = '#ef7d57';
      ctx.fillRect(f.x - 1, f.y - 1, 3, 3);
      ctx.fillStyle = '#ffcd75';
      ctx.fillRect(f.x, f.y - 1, 1, fr === 0 ? 3 : 2);
      if (fr === 1) { ctx.fillStyle = '#ef7d57'; ctx.fillRect(f.x, f.y - 3, 1, 1); }
      else if (fr === 2) { ctx.fillStyle = '#ffcd75'; ctx.fillRect(f.x - 1, f.y - 2, 1, 1); }
      const ep = (T * 0.55 + f.seed) % 1;
      if (ep < 0.85) {
        const ey = f.y - 2 - Math.round(ep * 18);
        const ex = f.x + Math.round(Math.sin(ep * 9 + f.seed) * 2);
        ctx.fillStyle = ep < 0.45 ? '#ffcd75' : 'rgba(239,125,87,0.7)';
        ctx.fillRect(ex, ey, 1, 1);
      }
    }
    // ---- 斜雨：向左下方落的雨丝（位置按时间连续推算，循环往复） ----
    const span = H + 80, spanX = W + 80;
    for (const d of fx.drops) {
      const dist = (d.d0 + d.sp * T) % span;
      const y = Math.round(dist - 40);
      let x = (d.x0 - dist) % spanX;
      if (x < 0) x += spanX;
      const xi = Math.round(x - 40);
      ctx.fillStyle = d.bright ? 'rgba(192,203,220,0.42)' : 'rgba(148,176,194,0.30)';
      for (let s = 0; s < d.len; s++) ctx.fillRect(xi + s, y - s, 1, 1);
    }
  }

  function titleScreen() {
    ctx.drawImage(titleBg(), 0, 0);
    drawTitleFx(game.time);
    ctx.fillStyle = 'rgba(8,9,18,0.26)';   // 文字下垫一层薄暗色蒙版，保证标题 / 菜单文字清晰
    ctx.fillRect(0, 0, G.W, G.H);
    // 生存模式选角页有自己的标题，避免和背景大标题叠字
    if (game.menu !== 'surviveChar') G.textCenter('PRINDASH', 34, PAL.y, { scale: 4, shadow: PAL.R });
    const blink = ((game.time * 3) | 0) % 2 === 0;
    const row = (label, y, sel, sc) => {
      const s = sc || 1;
      G.textCenter(label, y, sel ? PAL.y : PAL.E, { scale: s, shadow: PAL.k });
      if (sel) {
        const w = G.textWidth(label, s);
        G.text('>', Math.round((G.W - w) / 2 - 6 - 4 * s), y, blink ? PAL.y : PAL.o, { scale: s, shadow: PAL.k });
      }
    };
    if (game.menu === 'main') {
      row('NEW GAME', MAIN_Y0, game.mainSel === 0, 2);
      row('LOAD GAME', MAIN_Y0 + MAIN_STEP, game.mainSel === 1, 2);
      row('DEV MODE', MAIN_Y0 + 2 * MAIN_STEP, game.mainSel === 2, 2);
      row('SURVIVE MODE', MAIN_Y0 + 3 * MAIN_STEP, game.mainSel === 3, 2);
    } else if (game.menu === 'surviveChar') {
      G.textCenter('SURVIVE MODE', 10, PAL.y, { scale: 2, shadow: PAL.k });
      G.textCenter('CHOOSE HERO', 30, PAL.w, { shadow: PAL.k });
      const hi = surviveHeroIndices();
      const gm = surviveCharGeom();
      const big = gm.step >= 24;
      for (let k = 0; k < gm.n; k++) {
        const h = HEROES[hi[k]];
        const y = gm.y0 + k * gm.step;
        const sel = k === game.selSlot;
        const w = G.textWidth(h.name);
        const tx = Math.round((G.W - w) / 2);
        const spr = h.spr || (h.tmpl === 'princess' ? G.SPR.princess : G.SPR.ronin);
        if (spr && spr.down && spr.down[0]) {
          const im0 = spr.down[0].img;
          ctx.drawImage(im0, 0, 0, im0.width, im0.height, tx - (big ? 36 : 22), y - (big ? 13 : 6), big ? 24 : im0.width, big ? 26 : im0.height);
        }
        G.text(h.name, tx, y, sel ? PAL.y : PAL.E, { shadow: PAL.k });
        G.textCenter(h.sub, y + 8, sel ? PAL.l : PAL.E, { shadow: PAL.k });
        if (sel) G.text('>', tx - (big ? 48 : 34), y, blink ? PAL.y : PAL.o, { shadow: PAL.k });
      }
      G.textCenter('SURVIVE RANKING', 104, PAL.l, { shadow: PAL.k });
      const board = loadSurviveLeaderboard();
      if (!board.length) G.textCenter('NO RECORDS YET', 118, PAL.S, { shadow: PAL.k });
      else for (let i = 0; i < Math.min(SURVIVE_LB_SHOW, board.length); i++) {
        G.textCenter(surviveScoreLabel(i + 1, board[i]), 114 + i * 9, i === 0 ? PAL.y : PAL.l, { shadow: PAL.k });
      }
    } else if (game.menu === 'char') {
      G.textCenter('DEV MODE : CHOOSE HERO', 66, PAL.w, { scale: 2, shadow: PAL.k });
      const gm = charGeom();
      const big = gm.step >= 24;
      for (let k = 0; k < gm.n; k++) {
        const h = HEROES[k];
        const y = gm.y0 + k * gm.step;
        const sel = k === game.selSlot;
        const w = G.textWidth(h.name);
        const tx = Math.round((G.W - w) / 2);
        // 角色小像（来自 js/heroes.js 的精灵）
        const spr = h.spr || (h.tmpl === 'princess' ? G.SPR.princess : G.SPR.ronin);
        if (spr && spr.down && spr.down[0]) {
          const im0 = spr.down[0].img;   // 按各自精灵的实际尺寸画（护卫骑士 12×14，浪人 / 公主 12×13）
          ctx.drawImage(im0, 0, 0, im0.width, im0.height, tx - (big ? 36 : 22), y - (big ? 13 : 6), big ? 24 : im0.width, big ? 26 : im0.height);
        }
        G.text(h.name, tx, y, sel ? PAL.y : PAL.E, { shadow: PAL.k });
        G.textCenter(h.sub, y + 8, sel ? PAL.l : PAL.E, { shadow: PAL.k });
        if (sel) G.text('>', tx - (big ? 48 : 34), y, blink ? PAL.y : PAL.o, { shadow: PAL.k });
      }
    } else if (game.menu === 'map') {
      G.textCenter('DEV MODE : CHOOSE MAP', 62, PAL.w, { scale: 2, shadow: PAL.k });
      const mm = mapGeom();
      const maps = window.MAPS || [];
      const ord = mapOrder();   // 按地图编号排序后的 MAPS 下标
      G.textCenter('PAGE ' + (mm.page + 1) + '/' + mm.pageCount + '   MAPS ' + (mm.start + 1) + '-' + (mm.start + mm.n) + ' OF ' + mm.total, 76, PAL.S, { shadow: PAL.k });
      for (let k = 0; k < mm.n; k++) {
        const mi = ord[mm.start + k];
        const m = maps[mi] || {};
        const y = mm.y0 + k * mm.step;
        const sel = mm.start + k === game.selSlot;   // selSlot 是跨页的绝对序号（第 2 页从 10 开始），要加上本页起始
        const label = (k + 1) + '. MAP ' + (m.id || (mi + 1)) + (m.en ? '  ' + m.en : '');
        const tx = Math.round((G.W - G.textWidth(label)) / 2);
        G.text(label, tx, y, sel ? PAL.y : PAL.E, { shadow: PAL.k });
        if (sel) G.text('>', tx - 8, y, blink ? PAL.y : PAL.o, { shadow: PAL.k });
      }
    } else if (game.menu === 'load') {
      G.textCenter('LOAD GAME', 78, PAL.w, { scale: 2, shadow: PAL.k });
      for (let k = 0; k < 3; k++) row(slotLabel(k, game.slots[k]), SLOT_Y0 + k * SLOT_STEP, k === game.selSlot);
    } else {
      G.textCenter('ALL SLOTS FULL', 72, PAL.o, { scale: 2, shadow: PAL.k });
      G.textCenter('DELETE ONE TO START', 92, PAL.S, { shadow: PAL.k });
      for (let k = 0; k < 3; k++) row(slotLabel(k, game.slots[k]), SLOT_Y0 + k * SLOT_STEP, k === game.selSlot);
    }
    if (game.menu === 'map' && mapGeom().pageCount > 1) G.textCenter('LEFT / RIGHT : FLIP PAGE', 166, PAL.S, { shadow: PAL.k });
    else G.textCenter('tonyyeti+deepseek', 166, PAL.S, { shadow: PAL.k });
  }

  // 篝火保存时的光芒特效：画面中央放射光 + 光晕，渐入 → 短暂保持 → 淡出
  function drawSaveFx(p) {
    let a;
    if (p < 0.38) {
      const k = p / 0.38;
      a = k * k * (3 - 2 * k);
    } else if (p < 0.62) a = 1;
    else {
      const k = Math.min(1, (p - 0.62) / 0.38);
      a = 1 - k * k * (3 - 2 * k);
    }
    if (a <= 0.01) return;
    const cx = G.W / 2, cy = G.H / 2;
    const R = 56 + 76 * Math.min(1, p * 1.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p * 1.1);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      const len = R * (i % 2 === 0 ? 1.3 : 0.95);
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, 'rgba(255,226,140,' + (0.20 * a).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -3.2);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, 3.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g2.addColorStop(0, 'rgba(255,247,210,' + (0.62 * a).toFixed(3) + ')');
    g2.addColorStop(0.35, 'rgba(255,216,120,' + (0.30 * a).toFixed(3) + ')');
    g2.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
  }

  function deadScreen() {
    const sv = game.survive;
    if (sv && sv.active) {
      ctx.fillStyle = 'rgba(40,8,16,0.68)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.textCenter('YOU DIED', 22, PAL.r, { scale: 3, shadow: PAL.k });
      G.textCenter('WAVE ' + sv.wave + '   KILLS ' + game.kills, 56, PAL.l, { scale: 2, shadow: PAL.k });
      const rankTxt = sv.lastRank > 0 ? String(sv.lastRank) : (sv.lastRank < 0 ? '100+' : '-');
      G.textCenter('TIME ' + fmtTime(sv.runTime) + '   RANK ' + rankTxt, 78, PAL.y, { shadow: PAL.k });
      G.textCenter('TOP RECORDS', 98, PAL.S, { shadow: PAL.k });
      const board = sv.board || loadSurviveLeaderboard();
      for (let i = 0; i < Math.min(3, board.length); i++) {
        G.textCenter(surviveScoreLabel(i + 1, board[i]), 110 + i * 10, i === 0 ? PAL.y : PAL.l, { shadow: PAL.k });
      }
      if (((game.time * 2) | 0) % 2 === 0) G.textCenter('PRESS R TO RETURN TO TITLE', 152, PAL.w, { shadow: PAL.k });
      return;
    }
    ctx.fillStyle = 'rgba(40,8,16,0.6)';
    ctx.fillRect(0, 0, G.W, G.H);
    G.textCenter('YOU DIED', 44, PAL.r, { scale: 4, shadow: PAL.k });
    G.textCenter('KILLS ' + game.kills + '   DEATHS ' + game.deaths, 80, PAL.l, { shadow: PAL.k });
    G.textCenter(game.saveIdx >= 0 ? 'RESPAWN AT BONFIRE' : 'RESPAWN AT START', 92, PAL.S, { shadow: PAL.k });
    if (((game.time * 2) | 0) % 2 === 0) {
      G.textCenter('PRESS R TO RESPAWN', 120, PAL.w, { shadow: PAL.k });
    }
  }

  // 冲刺石像头顶的光球（金白色光晕 + 内核 + 绕圈闪烁的小星点）
  function drawLightOrb(sx, sy, t) {
    const pulse = 0.86 + 0.14 * Math.sin(t * 4.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const R = Math.round(22 * pulse);
    const gr = ctx.createRadialGradient(sx, sy, 1, sx, sy, R);
    gr.addColorStop(0, 'rgba(255,246,208,0.85)');
    gr.addColorStop(0.4, 'rgba(255,213,120,0.32)');
    gr.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
    ctx.restore();
    const r = Math.round(4 * pulse);
    G.px(sx - r, sy - r, r * 2 + 1, r * 2 + 1, '#ffd166');
    G.px(sx - r + 1, sy - r + 1, r * 2 - 1, r * 2 - 1, '#ffe7a0');
    G.px(sx - 1, sy - 2, 3, 3, '#fff6d0');
    G.px(sx, sy - 1, 1, 1, '#ffffff');
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + i * 2.094;
      const px = Math.round(sx + Math.cos(a) * 7), py = Math.round(sy + Math.sin(a) * 5);
      if (((t * 6 + i) | 0) % 2 === 0) G.px(px, py, 1, 1, '#fff6d0');
    }
  }

  function draw() {
    syncCursor();
    syncTip();
    if (game.state === 'intro') {
      G.intro.draw(ctx);
      return;
    }
    syncBanner();
    syncToast();
    const sa = game.ui === 'pause' ? 0 : game.shakeAmt;   // 暂停时冻结画面抖动，避免菜单后面的背景仍在晃动
    const ox = sa > 0.3 ? Math.round((Math.random() * 2 - 1) * sa) : 0;
    const oy = sa > 0.3 ? Math.round((Math.random() * 2 - 1) * sa) : 0;
    const c = { x: G.world.cam.x + ox, y: G.world.cam.y + oy };

    if (game.state === 'title') {
      titleScreen();
      return;
    }

    G.world.draw(ox, oy);

    // 上锁的山洞（L）：锁着画木门 + 锁（2×2 叠放时锁上长牛角）；解锁后播开门动画（门扇向两侧滑开），再画成打开的山洞洞口（不往南侧投光）
    for (const lc of G.world.lockedCaves) {
      G.world.drawLockedCave(ctx, Math.round(lc.c0 * G.TILE - c.x), Math.round(lc.r0 * G.TILE - c.y), lc, !!(lc.portal && lc.portal.unlocked), lc.portal ? lc.portal.openT : null);
    }
    // 浮动平台：地面与洞穴地面一致，最南侧一格用深坑北侧的山崖贴图（画在角色 / 敌人之下，贴近地面层）
    for (const pf of G.world.platforms) G.world.drawPlatform(ctx, pf, c);

    for (const s of game.spawns) {
      const k = Math.min(1, Math.max(0, 1 - s.t / 0.7));
      const r = 4 + ((k * 6) | 0);
      const blink = ((game.time * 16) | 0) % 2 === 0;
      G.px(s.x - r - c.x, s.y - 1 - c.y, r * 2, 3, PAL.P);
      G.px(s.x - r + 2 - c.x, s.y - 3 - c.y, (r - 2) * 2, 7, 'rgba(59,31,71,0.55)');
      G.px(s.x - r + 3 - c.x, s.y - 1 - c.y, (r - 3) * 2, 3, blink ? PAL.m : PAL.p);
    }

    // 篝火存档点
    for (const sp of game.saves) {
      const sox = Math.round(sp.x - c.x), soy = Math.round(sp.y - c.y);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sox - 7, soy + 2, 14, 3);
      const fi = ((game.time * 7 + sp.x * 0.02) | 0) % 2;
      G.draw(G.SPR.fire[fi].img, sox - 7, soy - 10);
      if (sp.lit) {
        const bl = ((game.time * 5 + sp.x) | 0) % 3;
        if (bl === 0) {
          G.px(sox - 1, soy - 19, 1, 3, PAL.w);
          G.px(sox - 2, soy - 18, 3, 1, PAL.w);
        } else if (bl === 1) {
          G.px(sox - 6, soy - 13, 1, 1, PAL.y);
          G.px(sox + 5, soy - 15, 1, 1, PAL.y);
        }
      }
    }

    // 宝箱（地图 'c' 地形）：没打开时轻轻浮动 + 闪光；打开后显示掀开的盖子
    for (const ch of game.chests) {
      if (ch.hidden) continue;
      const ox2 = Math.round(ch.x - c.x), oy2 = Math.round(ch.y - c.y);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(ox2 - 6, oy2 + 2, 12, 3);
      if (ch.opened) { G.draw(G.SPR.chestOpen.img, ox2 - 6, oy2 - 9); continue; }
      const bob = Math.round(Math.sin(game.time * 3 + ch.x * 0.1) * 1);
      G.draw(G.SPR.chest.img, ox2 - 6, oy2 - 7 + bob);
      const bl = ((game.time * 5 + ch.x * 0.05) | 0) % 4;
      if (bl === 0) {
        G.px(ox2 - 1, oy2 - 14 + bob, 1, 3, PAL.w);
        G.px(ox2 - 2, oy2 - 13 + bob, 3, 1, PAL.w);
      } else if (bl === 2) {
        G.px(ox2 + 6, oy2 - 9 + bob, 1, 1, PAL.y);
      }
    }

    // NPC（来自 js/npcs.js：按模板取精灵与头顶标记；不会被攻击）
    for (const n of G.world.npcs) {
      const def = npcDef(n.tmpl);
      const spr = (G.SPR.npcs && G.SPR.npcs[def.id]) || [];
      const nx = Math.round(n.x - c.x), ny = Math.round(n.y - c.y);
      const fr = spr.length ? spr[spr.length > 1 ? ((game.time * 2) | 0) % spr.length : 0] : G.SPR.npc;
      // 宽精灵（鸟人族 / 2×1 宽的石碑）脚下阴影跟着加宽；癞蛤蟆大王 70 宽的身体，阴影固定按身体宽度 60 画
      const shw = n.tmpl === 'toadking' ? 60 : (fr && fr.w > 16 ? fr.w - 6 : 10);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(nx - Math.round(shw / 2), ny + 1, shw, 3);
      if (fr) G.draw(fr.img, nx - Math.round(fr.w / 2), ny + 3 - fr.h);
      else if (G.SPR.npc) G.draw(G.SPR.npc.img, nx - 6, ny - 10);
      const bob = Math.round(Math.sin(game.time * 4 + n.x * 0.1) * 1.5);
      const p0 = game.player;
      if (n.tmpl === 'blacksmith' && p0 && p0.tmpl === 'princess' && !game.quest.forged) {
        // 铁匠：头顶橙色感叹号（任务进行中 / 可交付）
        G.px(nx - 1, ny - 21 + bob, 3, 7, PAL.o);
        G.px(nx - 1, ny - 12 + bob, 3, 3, PAL.o);
        if (game.quest.anvil) G.px(nx - 1, ny - 21 + bob, 1, 3, PAL.w);
      } else if (n.tmpl !== 'stele') {
        // 普通 NPC：头顶黄色十字标记（石碑是地形，不画）
        // 癞蛤蟆大王精灵比普通 NPC 高得多，标记挂在精灵顶端上方，避免压进身体里
        const my = n.tmpl === 'toadking' ? ny + 3 - (fr ? fr.h : 10) - 7 : ny - 18;
        G.px(nx - 2, my + bob, 5, 1, PAL.y);
        G.px(nx, my - 2 + bob, 1, 5, PAL.y);
      }
    }

    // 铁匠任务道具：铁砧（'a'）/ 铁块（'i'，目前无地图摆放）（还没拾取时显示，轻微浮动 + 闪光）
    for (const pk of G.world.pickups) {
      if (game.quest[pk.kind]) continue;
      const sx = Math.round(pk.x - c.x), sy = Math.round(pk.y - c.y);
      const bob = Math.round(Math.sin(game.time * 3 + pk.x * 0.1) * 1.2);
      const sp = pk.kind === 'anvil' ? G.SPR.anvil : G.SPR.ingot;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx - 5, sy + 2, 10, 3);
      G.draw(sp.img, sx - Math.round(sp.w / 2), sy + 3 - sp.h + bob);
      const bl = ((game.time * 5 + pk.x) | 0) % 4;
      if (bl === 0) {
        G.px(sx + 6, sy - 4 - sp.h + bob, 1, 3, PAL.w);
        G.px(sx + 5, sy - 3 - sp.h + bob, 3, 1, PAL.w);
      }
    }

    // 冲刺试炼石碑
    for (const tr of G.world.trials) {
      const sx = Math.round(tr.x - c.x), sy = Math.round(tr.y - c.y);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx - 6, sy + 2, 12, 3);
      G.draw(G.SPR.stele.img, sx - 6, sy - 11);
      const lit = game.player && game.player.canDash;
      const bl = ((game.time * 4 + tr.x) | 0) % 3;
      if (!lit && bl === 0) {
        G.px(sx - 1, sy - 8, 3, 3, PAL.b);
        G.px(sx, sy - 10, 1, 1, PAL.l);
      } else if (!lit && bl === 1) {
        G.px(sx + 5, sy - 12, 1, 1, PAL.l);
        G.px(sx - 6, sy - 9, 1, 1, PAL.b);
      }
    }

    // 沙滩上的破船（第一章起点，可走过的装饰）
    for (const bt of G.world.boats) {
      const bx = Math.round(bt.x - c.x), by = Math.round(bt.y - c.y);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(bx - 11, by + 2, 22, 4);
      G.draw(G.SPR.boat.img, bx - 12, by - 11);
    }

    // 营地掉落的道具（怪物精华）：漂浮 + 闪光
    for (const d of game.drops) {
      const dx = Math.round(d.x - c.x), dy = Math.round(d.y - c.y + Math.sin(d.t * 3 + d.x * 0.1) * 1.5);
      const sp = (G.SPR.propIcon || {})[d.id];
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(dx - 5, Math.round(d.y - c.y) + 2, 10, 3);
      if (sp) G.draw(sp.img, dx - Math.round(sp.w / 2), dy - sp.h + 3);
      const bh = sp ? sp.h : 12;
      const bl = ((d.t * 5 + d.x) | 0) % 4;
      if (bl === 0) { G.px(dx + 6, dy - bh - 1, 1, 3, PAL.w); G.px(dx + 5, dy - bh, 3, 1, PAL.w); }
      else if (bl === 2) { G.px(dx - 8, dy - 6, 1, 1, PAL.n); G.px(dx + 7, dy - 2, 1, 1, PAL.y); }
    }

    // 生存模式波次奖励光球：接触后打开三选一奖励菜单（公主等可换装备的主角）
    if (game.survive && game.survive.active) {
      for (const d of game.survive.drops) {
        if (d.kind !== 'orb') continue;
        const dx = Math.round(d.x - c.x);
        const dy = Math.round(d.y - c.y + Math.sin(d.t * 3 + d.x * 0.1) * 1.5);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const R = 15 + Math.round(Math.sin(d.t * 4) * 2);
        const gr = ctx.createRadialGradient(dx, dy - 4, 1, dx, dy - 4, R);
        gr.addColorStop(0, 'rgba(255,248,210,0.85)');
        gr.addColorStop(0.45, 'rgba(143,216,255,0.45)');
        gr.addColorStop(1, 'rgba(143,216,255,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(dx - R, dy - 4 - R, R * 2, R * 2);
        ctx.restore();
        G.px(dx - 4, dy - 9, 9, 9, PAL.k);
        G.px(dx - 3, dy - 8, 7, 7, PAL.y);
        G.px(dx - 2, dy - 7, 5, 5, PAL.o);
        G.px(dx - 1, dy - 6, 3, 3, PAL.w);
        G.px(dx, dy - 5, 1, 1, PAL.w);
      }
    }

    // 皇家项链（地图 'n' 特殊交互物品）：没拾取前摆在地上，轻轻浮动 + 闪光（图标同装备图标 n_royal）
    for (let k = 0; k < G.world.necklaces.length; k++) {
      if (game.chestGot[G.world.mapIndex + ':n' + k]) continue;
      const nk = G.world.necklaces[k];
      const nx = Math.round(nk.x - c.x), ny = Math.round(nk.y - c.y);
      const ic = G.SPR.itemIcon && G.SPR.itemIcon['n_royal'];
      const ih = ic ? ic.h : 12;
      const bob = Math.round(Math.sin(game.time * 3 + nk.x * 0.1) * 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(nx - 5, ny + 2, 10, 3);
      if (ic) G.draw(ic.img, nx - Math.round(ic.w / 2), ny + 1 - ih + bob);
      const bl = ((game.time * 5 + nk.x) | 0) % 4;
      if (bl === 0) {
        G.px(nx + 6, ny - ih - 1 + bob, 1, 3, PAL.w);
        G.px(nx + 5, ny - ih + bob, 3, 1, PAL.w);
      } else if (bl === 2) {
        G.px(nx - 8, ny - 5 + bob, 1, 1, PAL.l);
        G.px(nx + 7, ny - 1 + bob, 1, 1, PAL.y);
      }
    }

    // 破船旁的断枪（第一章开场教学里的「破损的铁枪」拾取物）：公主拿到之前一直躺在沙滩上
    const spk = G.world.spear, pl0 = game.player;
    if (spk && pl0 && pl0.bag.indexOf('w_broken') < 0 && pl0.bag.indexOf('w_iron') < 0) {
      const sx = Math.round(spk.x - c.x), sy = Math.round(spk.y - c.y);
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(sx - 6, sy + 1, 14, 3);
      const spkIc = G.SPR.itemIcon && G.SPR.itemIcon['w_broken'];
      if (spkIc) G.draw(spkIc.img, sx - 6, sy - 11);
      const bl = ((game.time * 5 + spk.x) | 0) % 4;
      if (bl === 0) {
        G.px(sx - 1, sy - 9, 1, 3, PAL.w);
        G.px(sx - 2, sy - 8, 3, 1, PAL.w);
      } else if (bl === 1) {
        G.px(sx + 8, sy - 6, 1, 1, PAL.l);
        G.px(sx - 9, sy - 2, 1, 1, PAL.l);
      }
    }

    // 火炬（地图 'h' / 'e' 地形，固定在洞穴岩壁上）：墙面上的托架 + 木柄 + 摇曳火焰（3 帧循环），周围暖光在实体之后统一叠加。
    // e 是熄灭的火把：不画火焰、不发光，但用脉动的亮金色轮廓和小光点提示“可以用火焰弹点燃”。
    for (const tr of G.world.torches) {
      const tx0 = Math.round(tr.x - c.x), ty0 = Math.round(tr.y - c.y);
      G.px(tx0 - 1, ty0 + 3, 3, 1, '#2a1c13');          // 墙上托架
      G.px(tx0, ty0 - 1, 1, 5, '#3a2418');              // 木柄
      if (tr.lit === false) {
        // 未点燃：焦黑的火把头 + 脉动的金色环 / 光点，明显区别于普通火把
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 5.5 + tr.tx * 1.7);
        G.px(tx0 - 1, ty0 - 1, 3, 2, '#241711');
        G.px(tx0 - 1, ty0 - 2, 3, 1, '#3a2418');
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.55 * pulse;
        G.px(tx0 - 2, ty0 - 4, 5, 1, '#ffcd75');
        G.px(tx0 - 3, ty0 - 2, 1, 3, '#ffcd75');
        G.px(tx0 + 3, ty0 - 2, 1, 3, '#ffcd75');
        G.px(tx0 - 1, ty0 - 6, 3, 1, '#fff6d0');
        G.px(tx0, ty0 - 7, 1, 1, pulse > 0.45 ? '#fff6d0' : '#ffcd75');
        ctx.restore();
      } else {
        const f = ((game.time * 9 + tr.tx * 0.37) | 0) % 3;
        G.px(tx0 - 1, ty0, 3, 1, '#5c3c28');            // 火把头部
        if (f === 0) {
          G.px(tx0 - 2, ty0 - 4, 5, 3, '#ef7d57');
          G.px(tx0 - 1, ty0 - 6, 3, 2, '#f5a742');
          G.px(tx0, ty0 - 7, 1, 2, '#ffcd75');
          G.px(tx0 - 1, ty0 - 3, 3, 2, '#ffcd75');
        } else if (f === 1) {
          G.px(tx0 - 2, ty0 - 4, 5, 3, '#ef7d57');
          G.px(tx0 - 1, ty0 - 6, 3, 2, '#f5a742');
          G.px(tx0 - 1, ty0 - 7, 1, 2, '#ffcd75');
          G.px(tx0 - 1, ty0 - 3, 3, 2, '#ffcd75');
        } else {
          G.px(tx0 - 2, ty0 - 4, 4, 3, '#ef7d57');
          G.px(tx0 - 1, ty0 - 6, 2, 2, '#f5a742');
          G.px(tx0, ty0 - 7, 2, 1, '#ffcd75');
          G.px(tx0 - 1, ty0 - 3, 2, 2, '#ffcd75');
        }
        G.px(tx0, ty0 - 3, 1, 1, '#fff6d0');
      }
    }

    const list = game.enemies.slice();
    // 开场醒来：公主不按普通方式绘制，由 drawWaking 画成“趴着 → 慢慢站起”
    const waking = !!(game.tutorial && game.tutorial.phase === 'wake');
    if (game.state !== 'dead' && !waking) list.push(game.player);
    // 只让镜头附近的树参与排序与绘制：密林地图有上千棵树，全部逐棵动态绘制会拖慢帧率
    const viewPad = G.TILE * 2;
    const vx0 = c.x - viewPad, vx1 = c.x + G.W + viewPad;
    const vy0 = c.y - viewPad, vy1 = c.y + G.H + viewPad;
    const inViewTile = (o) => {
      const x = o.tx * G.TILE, y = o.ty * G.TILE;
      return x >= vx0 && x <= vx1 && y >= vy0 && y <= vy1;
    };
    for (const tr of G.world.trees) if (inViewTile(tr)) list.push(tr);   // 树也参与 y 排序：树冠能挡住站在它北侧的角色
    for (const tr of G.world.deadTrees) if (inViewTile(tr)) list.push(tr);   // 枯树：同样参与 y 排序
    for (const bo of G.world.boulders) list.push(bo);   // 巨岩同样按 y 排序（比普通岩石高，挡在角色前面）
    for (const st of G.world.statues) list.push(st);    // 鸟人石像 / 破损鸟人石像：站一格，按 y 排序遮挡角色
    for (const st of G.world.pushStones) list.push(st);   // 圆石：按 y 排序
    for (const ro of G.world.rocks) list.push(ro);      // 普通岩石也动态绘制（比其他图块宽，可按 y 遮挡）
    for (const hs of G.world.houses) list.push(hs);     // 小屋也按 y 排序（站在屋子南侧时挡住屋檐，北侧时被屋子挡住）
    for (const cs of G.world.castles) list.push(cs);    // 城堡也按 y 排序（序章的地图）
    for (const at of G.world.ancientTrees) if (inViewTile(at)) list.push(at);   // 密林古树：更大的树冠，按 y 排序遮挡角色
    for (const pk of G.world.peaks) list.push(pk);         // 山峰（雪峰 / 山地连成的整座山）：向上高出一截，按 y 排序遮挡角色
    for (const ab of G.world.abbeys) list.push(ab);         // 修道院（13×9）
    for (const fo of G.world.fortresses) list.push(fo);     // 钢铁堡垒（15×9）
    for (const dc of G.world.darkCastles) list.push(dc);    // 黑暗城堡（17×9）
    for (const cl of G.world.ceilings) list.push(cl);       // 洞穴顶部：按 y 排序（和树一样）——不可通过，站在它北侧时被北侧屋檐遮住下半身
    const caveRocks = blockedCaveRockEntries().concat(fallingCaveRockEntries(game.rockEvent));
    for (const rk of caveRocks) list.push(rk);   // 被封死的洞口 / 正在下落的巨石
    const Bdraw = game.boss;
    if (Bdraw && (Bdraw.phase === 'drop' || Bdraw.phase === 'banner')) list.push(Bdraw.boss);   // Boss 登场演出（掉落 / 横幅）时还没进敌人列表，单独参与 y 排序绘制
    const Sdraw = game.spiderEvent;
    if (Sdraw && Sdraw.phase === 'drop' && Sdraw.spider) list.push(Sdraw.spider);   // 巨型蜘蛛落下时还没进敌人列表，先参与 y 排序绘制
    list.sort((a, b) => a.y - b.y);
    // 公主不该被洞口巨石挡住：如果她的精灵和巨石范围重叠（例如走进洞口），就把它挪到所有洞口巨石之后绘制
    if (game.state !== 'dead' && !waking && game.player && caveRocks.length && caveRockOverlapsPlayer(caveRocks)) {
      const pi = list.indexOf(game.player);
      let lastRock = -1;
      for (let i = 0; i < list.length; i++) if (list[i].caveRock) lastRock = i;
      if (pi >= 0 && pi < lastRock) {
        const pEntry = list[pi];
        list.splice(pi, 1);
        list.splice(lastRock, 0, pEntry);
      }
    }
    for (const e of list) e.shadow(c);
    for (const e of list) e.draw(c);
    if (waking) drawWaking(c);
    // 手柄瞄准提示：按下 / 按住 RT 或 LT 立即显示技能瞄准线（右摇杆不推时默认主角当前朝向，推右摇杆调整方向）
    // 线长与技能实际出招距离一致：火焰弹 / 螺旋手里剑画到各自射程的可见边缘，终结突刺画到光刃完全伸出的枪尖
    const gaim = G.input.gamepadAimAngle();
    if (gaim !== null && game.state === 'play' && game.player && !game.ui && !game.tip && !waking) {
      const pl = game.player, F = pl.f || {};
      const held = G.input.gamepadAimHeld ? G.input.gamepadAimHeld() : 0;
      const kinds = [];
      if ((held & 1) && F.flame) kinds.push('flame');
      if (held & 2) {
        if (F.ulti) kinds.push('ulti');
        else if (F.shuriken) kinds.push('shuriken');
      }
      const ax = pl.x - c.x, ay = pl.y - 4 - c.y;
      const dx = Math.cos(gaim), dy = Math.sin(gaim);
      for (const kind of kinds) {
        const reach = G.skillAimReach ? G.skillAimReach(pl, kind, gaim) : 0;
        if (!(reach > 0)) continue;
        // 从主角身前到技能射程终点画虚线（2×2 像素点，白 / 黄交替）
        for (let d = 9, i = 0; d <= reach - 4; d += 4, i++) {
          G.px(Math.round(ax + dx * d), Math.round(ay + dy * d), 2, 2, i % 2 === 0 ? PAL.w : PAL.y);
        }
        // 射程终点十字准星（深色描边 + 金色内芯）
        const tx = Math.round(ax + dx * reach), ty = Math.round(ay + dy * reach);
        G.px(tx - 3, ty, 7, 1, PAL.k);
        G.px(tx, ty - 3, 1, 7, PAL.k);
        G.px(tx - 2, ty, 5, 1, PAL.y);
        G.px(tx, ty - 2, 1, 5, PAL.y);
      }
    }
    // 冲刺石像头顶的光球：未解锁冲刺的公主可见（石像上方轻轻浮动）；授予时从石像头顶沿弧线飞到公主身上
    {
      const p0 = game.player;
      const sq = game.dashSeq;
      if (sq && sq.phase === 'fly') {
        const k = Math.min(1, sq.t / STATUE_ORB_T);
        const e = k * k * (3 - 2 * k);
        const ox0 = sq.fx + (sq.tx - sq.fx) * e, oy0 = sq.fy + (sq.ty - sq.fy) * e - Math.sin(k * Math.PI) * 10;
        drawLightOrb(Math.round(ox0 - c.x), Math.round(oy0 - c.y), game.time);
      } else {
        const dsd = G.world.dashStatue;
        if (dsd && p0 && p0.tmpl === 'princess' && !game.dashOk && game.state === 'play') {
          const bob = Math.round(Math.sin(game.time * 3) * 1.5);
          drawLightOrb(Math.round(dsd.x - c.x), Math.round(dsd.y - 19 - c.y + bob), game.time);
        }
      }
    }
    // 登场前：主角头顶弹出感叹号（通用 Boss / map0.4 巨型蜘蛛）
    if ((game.boss && game.boss.phase === 'mark') || (game.spiderEvent && game.spiderEvent.phase === 'mark')) {
      const pl = game.player;
      const mx = Math.round(pl.x - c.x) - 3;
      const my = Math.round(pl.y - c.y) - 23 - Math.max(0, Math.round(pl.z - pl.visSurf)) + Math.round(Math.sin(game.time * 16) * 1.5);
      G.text('!', mx, my, PAL.y, { scale: 2, shadow: PAL.k });
    }
    for (const s of game.shots) {
      const sxo = Math.round(s.x - c.x), syo = Math.round(s.y - c.y), sy = syo - (s.vs != null ? s.vs : s.z);   // s.z 是绝对高度（高台上的弹丸更高）；绘制按相对台面的高度 s.vs
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      if (s.big) ctx.fillRect(sxo - 4, syo - 1, 8, 3);
      else ctx.fillRect(sxo - 2, syo - 1, 4, 2);
      if (s.kind === 'stone') {
        if (s.big) {
          // 癞蛤蟆大王喷出的大石头：比章鱼怪的小石头大一圈，灰色带高光，伤害 1
          G.px(sxo - 5, sy - 5, 11, 10, PAL.k);
          G.px(sxo - 4, sy - 4, 9, 8, PAL.S);
          G.px(sxo - 4, sy - 4, 6, 2, PAL.s);
          G.px(sxo + 1, sy - 1, 3, 5, PAL.E);
          G.px(sxo - 3, sy + 2, 5, 2, PAL.E);
          G.px(sxo - 3, sy - 3, 2, 1, PAL.w);
          G.px(sxo - 2, sy + 1, 1, 1, PAL.k);
        } else {
          // 章鱼怪喷出的小石头：灰色带高光，伤害 1
          G.px(sxo - 2, sy - 2, 5, 4, PAL.k);
          G.px(sxo - 1, sy - 2, 3, 3, PAL.S);
          G.px(sxo - 2, sy - 1, 4, 2, PAL.S);
          G.px(sxo, sy - 2, 1, 1, PAL.s);
          G.px(sxo - 1, sy, 1, 1, PAL.E);
        }
      } else {
        G.px(sxo - 2, sy - 1, 5, 3, PAL.m);
        G.px(sxo - 1, sy - 2, 3, 5, PAL.m);
        G.px(sxo - 1, sy - 1, 3, 3, PAL.r);
        G.px(sxo, sy - 1, 1, 3, PAL.w);
        G.px(sxo - 1, sy, 3, 1, PAL.w);
      }
    }
    // 浪人的螺旋手里剑：两帧交替旋转的巨型四刃飞镖（25x25）
    for (const s of game.thrown) {
      const fi = ((s.t * 18) | 0) % 2;
      G.draw(G.SPR.shuriken[fi].img, Math.round(s.x - c.x) - 12, Math.round(s.y - c.y) - 12);
    }
    // 火焰挂坠的火焰弹：两帧火球 + 轻微暖色光晕
    for (const s of game.fireballs) {
      const sx = Math.round(s.x - c.x), sy = Math.round(s.y - c.y);
      const fi = ((s.t * 18) | 0) % 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(sx, sy, 1, sx, sy, 15);
      gr.addColorStop(0, 'rgba(255,180,90,0.36)');
      gr.addColorStop(0.45, 'rgba(255,110,60,0.16)');
      gr.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(sx - 15, sy - 15, 30, 30);
      ctx.restore();
      G.draw(G.SPR.fireball[fi].img, sx - 6, sy - 6);
    }
    // 怪物碎片颗粒：蓝色小光点
    for (const o of game.orbs) {
      const ox3 = Math.round(o.x - c.x), oy3 = Math.round(o.y - c.y + Math.sin(o.t * 9 + o.seed) * 1.5);
      G.px(ox3 - 2, oy3, 5, 1, '#8fd8ff');
      G.px(ox3, oy3 - 2, 1, 5, '#8fd8ff');
      G.px(ox3 - 1, oy3 - 1, 3, 3, '#3d9bff');
      G.px(ox3, oy3, 1, 1, '#ffffff');
    }
    if (game.bossFx) drawBossSmoke(c, game.bossFx);
    G.particles.draw(c);

    // 火炬照亮周围环境：加色混合的暖色径向光晕（随火焰轻微明暗闪烁）
    for (const tr of G.world.torches) {
      if (tr.lit === false) continue;
      const lx = Math.round(tr.x - c.x), ly = Math.round(tr.y - c.y) - 3;
      const fl = 1 + Math.sin(game.time * 9 + tr.tx * 1.7) * 0.06;
      const R = Math.round(46 * fl);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(lx, ly, 2, lx, ly, R);
      gr.addColorStop(0, 'rgba(255,190,110,0.36)');
      gr.addColorStop(0.35, 'rgba(255,150,70,0.17)');
      gr.addColorStop(0.7, 'rgba(255,120,40,0.06)');
      gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
      ctx.restore();
    }

    if (game.saveFx >= 0) drawSaveFx(game.saveFx / SAVE_FX_T);
    hud();

    // 开场醒来：黑屏 → 亮屏（盖住包括 HUD 在内的一切）；亮起后散开一层柔光
    if (game.tutorial && game.tutorial.phase === 'wake') {
      const k = Math.min(1, Math.max(0, (game.tutorial.t - WAKE.hold) / WAKE.fadeT));
      const a = 1 - k * k * (3 - 2 * k);
      if (a > 0.005) {
        ctx.fillStyle = 'rgba(6,7,14,' + a.toFixed(3) + ')';
        ctx.fillRect(0, 0, G.W, G.H);
      }
      const g = Math.min(1, Math.max(0, (game.tutorial.t - WAKE.glow0) / WAKE.glowT));
      if (g > 0 && g < 1) {
        ctx.fillStyle = 'rgba(255,244,214,' + (0.16 * Math.sin(g * Math.PI)).toFixed(3) + ')';
        ctx.fillRect(0, 0, G.W, G.H);
      }
    }

    if (game.state === 'dead') deadScreen();

    // 路口转场：黑屏过渡（渐暗 → 渐亮），盖住包括 HUD 在内的一切
    if (game.trans) {
      const tr = game.trans;
      let a = tr.phase === 'out' ? Math.min(1, tr.t / PORTAL_OUT) : 1 - Math.min(1, tr.t / PORTAL_IN);
      a = a * a * (3 - 2 * a);
      if (a > 0.004) {
        ctx.fillStyle = 'rgba(6,7,14,' + a.toFixed(3) + ')';
        ctx.fillRect(0, 0, G.W, G.H);
      }
    }
  }

  // 开场醒来动画：公主先趴在地上（整张精灵旋转 90° 躺倒、身下一道长长的影子），再随黑屏褪去慢慢转正站起；
  // 站直后与普通的站立绘制完全重合（以脚底为轴）
  function drawWaking(c) {
    const p = game.player, t = game.tutorial.t;
    const sx = Math.round(p.x - c.x), sy = Math.round(p.y - c.y);
    const k = Math.min(1, Math.max(0, (t - WAKE.lieEnd) / (WAKE.upEnd - WAKE.lieEnd)));
    const kk = k * k * (3 - 2 * k);
    const th = (Math.PI / 2) * (1 - kk);
    const py = sy - 4 * (1 - kk);
    const set = p.spr || G.SPR.princess;
    const fr = set.down[0];
    // 影子：趴着时是身下一条长影，站起来收回到脚下
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(sx - 5 + Math.round(2 * (1 - kk)), sy + 1, Math.round(18 - 8 * kk), 3);
    ctx.save();
    ctx.translate(sx, Math.round(py));
    if (th) ctx.rotate(th);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fr.img, -6, -10);
    ctx.restore();
  }

  const STEP = 1 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      update(STEP);
      G.input.endFrame();
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }

  G.world.load(0);
  G.world.snapCam(G.world.start.x, G.world.start.y);
  refreshSlots();
  requestAnimationFrame(frame);
})();
