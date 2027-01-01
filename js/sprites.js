// 精灵数据：全部用「字符网格 + 调色板」定义，逐帧手绘保证像素一致
(function () {
  const G = window.G;
  const S = (G.SPR = {});

  function spr(rows) {
    return { img: G.bake(rows, false), white: G.bake(rows, true), w: rows[0].length, h: rows.length };
  }

  // ---------- 护卫骑士 12x14：钢盔（红缨贴在盔顶、向右后方垂下，不再翘起 + 金边眉庇）+ 蓝衣，四向只靠眼睛像素区分 ----------
  const BODY = [
    '....krrrrk..',
    '....kkkkrrk.',
    '...ksssskrk.',
    '..kssssssk..',
    '..kssssssk..',
    '..ksoyyosk..',
    '...kkkkkk...',
    '..kbbbbbbk..',
    '.klbbbybbbk.',
    '.klbbbybbbk.',
    '..kbbbbbbk..'
  ];
  const LEGS = [
    ['..kBBkkBBk..', '..kBBkkBBk..', '..kkk..kkk..'],
    ['..kBBkkBBk..', '..kkk.kBBk..', '.......kkk..'],
    ['..kBBkkBBk..', '..kBBk.kkk..', '..kkk.......']
  ];
  const EYES = { down: [4, 7], up: [], left: [3, 5], right: [6, 8] };

  const EYE_ROW = 4;   // BODY 第 5 行（钢盔中段）用来点眼睛
  function knight(dir, leg) {
    const rows = BODY.concat(LEGS[leg]);
    const r3 = rows[EYE_ROW].split('');
    for (const i of EYES[dir]) r3[i] = 'k';
    rows[EYE_ROW] = r3.join('');
    return spr(rows);
  }
  S.player = {};
  for (const d of ['down', 'up', 'left', 'right']) {
    S.player[d] = [knight(d, 0), knight(d, 1), knight(d, 2)];
  }

  // 浪人 / 公主的主角精灵已迁到 js/heroes.js（可用 heroEditor.html 编辑），由 entities.js 烘焙到 G.SPR.heroes / S.ronin / S.princess

  // ---------- 史莱姆 14x11 / 压扁 14x9 ----------
  S.slime = [
    spr([
      '....kkkkkk....',
      '..kknnnnnnkk..',
      '.knnnnnnnnnnk.',
      '.knnknnnnknnk.',
      'knnnknnnnknnnk',
      'knnnnnnnnnnnnk',
      'knnnnnnnnnnngk',
      'knnnnnnnnngggk',
      'kgnnnnnngggggk',
      'kggggggggggggk',
      '.kkkkkkkkkkkk.'
    ]),
    spr([
      '..............',
      '..............',
      '..............',
      '...kkkkkkkk...',
      '.kknnnnnnnnkk.',
      'knnknnnnknnnnk',
      'knnnnnnnnnnngk',
      'kgnnnnnngggggk',
      '.kkkkkkkkkkkk.'
    ])
  ];

  // ---------- 巨汉 16x16 ----------
  const BRUTE = [
    '..kk........kk..',
    '.kwwk.kkkk.kwwk.',
    '.kwwksssssskwwk.',
    '.kssssssssssssk.',
    '.ksskksssskkssk.',
    '.ksskksssskkssk.',
    '.kssssrssrssssk.',
    '..kssssssssssk..',
    '.kkrrrrrrrrrrkk.',
    'krrrrrrrrrrrrrrk',
    'krrkrrrrrrrrkrrk',
    'krrkrrrrrrrrkrrk'
  ];
  S.brute = [
    spr(BRUTE.concat(['kkk.kRRRRRRk.kkk', '....kRRkkRRk....', '....kRRkkRRk....', '....kkk..kkk....'])),
    spr(BRUTE.concat(['kkk.kRRRRRRk.kkk', '....kRRkkRRk....', '...kkRRkkRRkk...', '...kkk....kkk...']))
  ];

  // ---------- 黄蜂 12x8（两帧翅膀上下扇动） ----------
  S.wasp = [
    spr([
      '.kk......kk.',
      'kwwk.kk.kwwk',
      'kwwwkrrkwwwk',
      '.kwwkyykwwk.',
      '..kkyyookk..',
      '...koyyok...',
      '....kkkk....',
      '.....kk.....'
    ]),
    spr([
      '.....kk.....',
      '.kk......kk.',
      '.kwk.kk.kwk.',
      'kwwwkrrkwwwk',
      '.kwwkyykwwk.',
      '..kkyyookk..',
      '...koyyok...',
      '....kkkk....'
    ])
  ];

  // ---------- 魔眼 12x12（悬浮射手，两帧触须摆动） ----------
  S.eye = [
    spr([
      '....kkkk....',
      '..kkwwwwkk..',
      '.kwwwwwwwwk.',
      'kwwwwrrwwwwk',
      'kwwwrkkrwwwk',
      'kwwwrkkrwwwk',
      'kwwwwrrwwwwk',
      '.kwwwwwwwwk.',
      '..kkwwwwkk..',
      '....kkkk....',
      '...k.kk.k...',
      '..k..kk..k..'
    ]),
    spr([
      '....kkkk....',
      '..kkwwwwkk..',
      '.kwwwwwwwwk.',
      'kwwwwrrwwwwk',
      'kwwwrkkrwwwk',
      'kwwwrkkrwwwk',
      'kwwwwrrwwwwk',
      '.kwwwwwwwwk.',
      '..kkwwwwkk..',
      '....kkkk....',
      '..k.k..k.k..',
      '.k...kk...k.'
    ])
  ];

  // ---------- 宝箱 12x10 ----------
  S.chest = spr([
    '..kkkkkkkk..',
    '.kTTTTTTTTk.',
    'kTttttttttTk',
    'kTyyyyyyyyTk',
    'kkkkkkkkkkkk',
    'kTttttttttTk',
    'kTtttkookttk',
    'kTtttkookttk',
    'kTTTTTTTTTTk',
    '.kkkkkkkkkk.'
  ]);
  // ---------- 打开的宝箱 12x12（盖子掀起、露出深色箱内和一点金色反光；宝箱打开后一直显示） ----------
  S.chestOpen = spr([
    '..kkkkkkkk..',
    '.kTTTTTTTTk.',
    'kTttttttttTk',
    'kTyyyyyyyyTk',
    '.kkkkkkkkkk.',
    '.kddddddddk.',
    '.kdddyydddk.',
    'kTttttttttTk',
    'kTtttkookttk',
    'kTtttkookttk',
    'kTTTTTTTTTTk',
    '.kkkkkkkkkk.'
  ]);

  // 商人与铁匠等 NPC 精灵已迁到 js/npcs.js（可用 npcEditor.html 编辑），由 entities.js 烘焙到 G.SPR.npcs

  // ---------- 任务道具：铁砧 12x10 / 铁块 10x6（铁匠任务用） ----------
  S.anvil = spr([
    '..kkkkkkkk..',
    '.ksssssssSk.',
    'kssssssssssk',
    '.kkkkkkkkkk.',
    '...kSSSSk...',
    '...kSSSSk...',
    '...kSssSk...',
    '..kSSSSSSk..',
    '.kSSSSSSSSk.',
    '.kkkkkkkkkk.'
  ]);
  S.ingot = spr([
    '...kkkkk..',
    '..kssssSk.',
    '.ksssssssk',
    'ksssSssSsk',
    'kkkkkkkkkk',
    '..........'
  ]);

  // ---------- 试炼石碑 12x13（冲刺试炼用，蓝色符文） ----------
  S.stele = spr([
    '...kkkkkk...',
    '..kssssssk..',
    '.kssssssssk.',
    '.kssSbbSssk.',
    '.kssSbbSssk.',
    '.kssssssssk.',
    '.ksSssssSsk.',
    '.kssssssssk.',
    '.ksssbbsssk.',
    '.kssssssssk.',
    '.kddddddddk.',
    '.kdkkkkkkdk.',
    '.kkkkkkkkkk.'
  ]);

  // 装备图标（S.itemIcon）已迁到 js/items.js（每件装备的 icon 字段），由 entities.js 烘焙成 G.SPR.itemIcon

  // 「空」：虚位方框（卸下装备用）
  S.iconEmpty = spr([
    '............',
    '............',
    '..SSSSSSSS..',
    '..S......S..',
    '..S.k....S..',
    '..S..k...S..',
    '..S...k..S..',
    '..S....k.S..',
    '..S......S..',
    '..SSSSSSSS..',
    '............',
    '............'
  ]);

  // ---------- HUD 技能图标 12x12（祈祷 / 终结突刺 / 横劈 / 十字斩）与鼠标左键提示 7x10 ----------
  S.skillIcon = {
    // 祈祷：发光的十字
    pray: spr([
      '............',
      '.....yy.....',
      '..y..yy..y..',
      '...y.yy.y...',
      '.....ww.....',
      '....kwwk....',
      '.y..kwwk..y.',
      '....kwwk....',
      '....kwwk....',
      '....kkkk....',
      '............',
      '............'
    ]),
    // 终结突刺：枪尖发光的突刺
    ulti: spr([
      '............',
      '..........y.',
      '.........yyy',
      '........ywwy',
      '.......ywwk.',
      '......kwwk..',
      '.....kwwk...',
      '....kwwk....',
      '...kTTk.....',
      '..kTTk......',
      '..kkk.......',
      '............'
    ]),
    // 横劈：月牙形横扫弧光
    sweep: spr([
      '............',
      '............',
      '....kwwk....',
      '..kwwwwwwk..',
      '.kwwyyyywwk.',
      '.kwy....ywk.',
      'kwy......ywk',
      'kwk......kwk',
      '.k........k.',
      '............',
      '............',
      '............'
    ]),
    // 十字斩：交叉的斩击光
    cross: spr([
      '............',
      '.kk......kk.',
      'kwwk....kwwk',
      '.kwwk..kwwk.',
      '..kwwkkwwk..',
      '...kwwwwk...',
      '...kwwwwk...',
      '..kwwkkwwk..',
      '.kwwk..kwwk.',
      'kwwk....kwwk',
      '.kk......kk.',
      '............'
    ]),
    // 潜行刺杀：黑雾（暗色云团 + 垂下的雾丝）
    stealth: spr([
      '............',
      '............',
      '...kk..kk...',
      '..kEdkkEdk..',
      '.kEedddddPk.',
      'kEeedddddPPk',
      'kEeddddddPPk',
      'kddddddPPpPk',
      '.kddPPPPPPk.',
      '..kkPkkPkk..',
      '...k.k..k...',
      '............'
    ]),
    // 火焰弹：红橙色火焰包围的亮黄色弹体
    flame: spr([
      '............',
      '........yr..',
      '.......yyo..',
      '......yyo...',
      '.....kroyr..',
      '....krooyk..',
      '...krooyyrk.',
      '..krooywyrk.',
      '..kroywwyrk.',
      '..krooyyrk..',
      '...krrrrk...',
      '....kkkk....'
    ]),
    // 螺旋手里剑：旋转的四刃风车手里剑
    shuriken: spr([
      'kkk......kkk',
      'kssk....kwsk',
      'kwssk..kwssk',
      '.kwsskkwssk.',
      '..kwskkssk..',
      '...kkkkkk...',
      '...kkkkkk...',
      '..ksskkswk..',
      '.ksswkksswk.',
      'ksswk..ksswk',
      'kswk....kssk',
      'kkk......kkk'
    ]),
    // 冲刺：两道向右的疾风箭头 + 底部速度线（生存模式奖励菜单里的「冲刺 / 连续冲刺」能力图标）
    dash: spr([
      '............',
      '...y....y...',
      '..yy...yy...',
      '.yyy..yyy...',
      'yyyy.yyyy...',
      '.yyy..yyy...',
      '..yy...yy...',
      '...y....y...',
      '............',
      '..wwwwwwww..',
      '............',
      '............'
    ]),
    // 冲刺能量：金色闪电（生存模式奖励菜单里的「冲刺能量」能力图标）
    energy: spr([
      '............',
      '.....yyyy...',
      '....yyyy....',
      '...yyyy.....',
      '..yyyyyy....',
      '.....yyy....',
      '....yyy.....',
      '...yyy......',
      '..yyy.......',
      '..yy........',
      '............',
      '............'
    ])
  };
  // 鼠标提示：左键高亮
  S.keyMouse = spr([
    '.kkkkk.',
    'kyykssk',
    'kyykssk',
    'ksssssk',
    'ksssssk',
    'ksssssk',
    'ksssssk',
    'ksssssk',
    '.ksssk.',
    '..kkk..'
  ]);

  // 浪人「螺旋手里剑」飞行道具 25x25：4 刃回旋星，两帧（0° / 45°）交替旋转
  function shurikenSpr(turn) {
    const rows = [];
    for (let y = 0; y < 25; y++) {
      let s = '';
      for (let x = 0; x < 25; x++) {
        const dx = x - 12, dy = y - 12, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + turn;
        const R = 6.2 + 6.6 * Math.pow(Math.abs(Math.cos(2 * a)), 0.5);
        let ch = '.';
        if (r <= R) ch = r > R - 1.35 ? 'k' : r > 8.2 ? 'w' : r > 2.6 ? 's' : 'k';
        s += ch;
      }
      rows.push(s);
    }
    return spr(rows);
  }
  S.shuriken = [shurikenSpr(0), shurikenSpr(Math.PI / 4)];

  // 火焰挂坠的「火焰弹」：12x12 两帧火球（外焰深红 → 橙 → 黄芯），飞行时交替闪烁
  S.fireball = [
    spr([
      '.....RR.....',
      '...R.RRR....',
      '..RRrooR....',
      '.Rrrooyor...',
      '.rrooywyor..',
      'Rrooywwwyor.',
      'Rrooywwwyor.',
      '.rrooyyor...',
      '.Rrroorr....',
      '..RRrrRR....',
      '...RRRR.....',
      '............'
    ]),
    spr([
      '......RR....',
      '....R.RRR...',
      '...RRooRR...',
      '..Rrrooyor..',
      '..rrooywyor.',
      '.Rrooywwwyor',
      '.Rrooywwwyor',
      '..rrooyyor..',
      '..Rrroorr...',
      '...RRrrRR...',
      '....RRRR....',
      '............'
    ])
  ];

  // ---------- 破船 24x13（第一章沙滩上的沉船残骸：断裂的桅杆 + 破帆） ----------
  S.boat = spr([
    '.............k..........',
    '............kTk.........',
    '............kTk.........',
    '........kwwwkTk.........',
    '.......kwwwwkTk.........',
    '.......kwwwkkTk.........',
    '..kkkkkkkkkkkTkkkkkkk...',
    '.kTtttttTtttTTttttTttTk.',
    'kTtttttTtttttTtttttTtttk',
    'kTtTttttTttttkkTttttTttk',
    '.kTTttttTttttkkTtttttTk.',
    '..kkTTTkkTTTkkkkTTTkkk..',
    '....kkkkkkkkkkkkkkkk....'
  ]);


  // 完好的小帆船 28x15（map0.2 与海上动画用）：白帆 + 完整桅杆 + 红色三角旗 + 木船身（破洞版 S.boat 只留给沙滩上的破船）
  S.boatOK = spr([
    '............kTkkrrrk........',
    '............kTkkrRrk........',
    '............kTkkkkkkkkkkkk..',
    '............kTkkwwwwwwwwwwk.',
    '............kTkkwwwwwwwwwwk.',
    '............kTkkwwlwwwwlwwk.',
    '............kTkkwwlwwwwlwwk.',
    '............kTkkwwwwwwwwwwk.',
    '............kTkkllllllllllk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkk..',
    '.kTTTTTTTTTTTTTTTTTTTTTTTTk.',
    '.kTttttTtttttTtttttTtttttTk.',
    '..kTttttTtttttTtttttTttttk..',
    '...kkTTTkkTTTTkkTTTkkTTkk...',
    '.....kkkkkkkkkkkkkkkkkk.....'
  ]);

  // ---------- 篝火（存档点）14x12，两帧火焰 ----------
  S.fire = [
    spr([
      '......w.......',
      '.....yy.......',
      '.....yoy......',
      '....yooy......',
      '....ywooy.....',
      '...yyooyr.....',
      '...yoyyoyr....',
      '..ryooyoyr....',
      '..kTTTTTTTTk..',
      '.kTTttttttTTk.',
      'kskTTttttTTksk',
      '.kkkkkkkkkkkk.'
    ]),
    spr([
      '.....yy.......',
      '.....yoy......',
      '....yooy......',
      '....ywoy......',
      '...yyooyr.....',
      '...yoyyoyr....',
      '..ryooyoyr....',
      '..ryoyyoyr....',
      '..kTTTTTTTTk..',
      '.kTTttttttTTk.',
      'kskTTttttTTksk',
      '.kkkkkkkkkkkk.'
    ])
  ];

  // ---------- 场景 ----------
  // 普通岩石 20x13：照巨岩的样子压矮拉宽（灰色块面 + 苔藓），冲刺可越过、跳跃不能越过
  S.rock = spr([
    '......kkkkkkkk......',
    '....kksseeessskk....',
    '...kseeeesssssSkk...',
    '..kseeessssssSSSSk..',
    '.kgGeeessssssSSSSSk.',
    '.kgGsessssssSSSSSdk.',
    'kgGsssssssssSSSSddk.',
    'kgGssssssssSSSSdddk.',
    'kGSSsssssssSSSddddk.',
    '.kGSSSssssSSdddddk..',
    '.kkSSSSSSSddddddkk..',
    '...kkkSSdddddkkk....',
    '.....kkkkkkkkk......'
  ]);

  // 巨岩 16x24：比普通岩石（16x11）高一截的巨石（灰色块面 + 苔藓），跳跃也过不去
  S.boulder = spr([
    '......kkkk......',
    '.....kseesk.....',
    '....kseeeesk....',
    '...kseeeesssk...',
    '..kseeeesssssk..',
    '.ksgGeeessssssk.',
    '.kgGGesssssssSk.',
    'ksgGssssssssSSsk',
    'ksssssssssssSSdk',
    'kssssssssssSSSdk',
    'kssssssssssSSSdk',
    'kgGsssssssSSSSdk',
    'kggSssssssSSSddk',
    'kGSSSssssSSSSddk',
    'kGSSSSSssSSSSddk',
    '.kGSSSSSSSSdddk.',
    '.kSSSSSSSSddddk.',
    '.kSSSSSSSdddddk.',
    '..kSSSSSdddddk..',
    '..kkSSSddddddk..',
    '...kkSSdddddkk..',
    '....kkkddddkk...',
    '.....kkkkkkk....',
    '......kkkk......'
  ]);

  S.heart = spr([
    '.kk.kk.',
    'krrkrrk',
    'krrrrrk',
    '.krrrk.',
    '..krk..',
    '...k...'
  ]);
  S.heartEmpty = spr([
    '.kk.kk.',
    'kddkddk',
    'kdddddk',
    '.kdddk.',
    '..kdk..',
    '...k...'
  ]);

  // ---------- 对话立绘 48x60（日系风）：公主 / 浪人 / 商人 / 铁匠（NPC 对话框上方左右两侧，说话方正常显示、未说话方置灰） ----------
  S.portraitPrincess = spr([
    '..............kyyyyyyyyyyyyyyyyyyk..............',
    '.............kyyyyyyyyyyyyyyyyyyyyk.............',
    '............kyyyyyyyyyyyyyyyyyyyyyyk............',
    '...........kyyyyyyykkkkkkkkkkyyyyyyyk...........',
    '..........kyyyyykkkyyyyyyyyyykkkyyyyyk..........',
    '.......kkkkkkykkyyyylllyylllyyyykkyyyyk.........',
    '.....bBbbwwwbbByyyyyyyyyyyyyyyyyyykyyyk.........',
    '....bBwbbbbbbwbBlllyyyyyyyyyllyyyyykyyyk........',
    '...bBwwwbwwbwwwbByyoyyyyyyyyoyllyyyykyykk.......',
    '...bBbbbbwwbbbbbByyoyyyyyyyyoyyyyyyyykyyk.......',
    '....bBbbbBbbbbbByyyoyyyyyyyyoyyyylyyykyyk.......',
    '......BbbbBbbkByyyyoyyyooyyyoyyyyyyyykyyyk......',
    '......kkkkkkklyyyyyyyyyooyyyyyyyyylyykyyyk......',
    '.....kybBkyklkyyyyyyyyyooyyyyyyyyyklkyyyyyk.....',
    '.....kywBkyykkyyyyooyyyyyyyyooyyyykkyyyyyyk.....',
    '.....kwBkyyykyyyyyooyyyyyyyyooyyyyykyyyyyyk.....',
    '.....kbBkykkklyyyyooyyyyyyyyooyyyylkkkyyyyk.....',
    '....kbBkykyylyyyyyooyyyyyyyyooyyyyylyykyyyyk....',
    '....kkBkyyyyyykokokkoyyyyyyokkokokyyyyyyyyyk....',
    '....kyyykyyyykkllyllkokookokllyllkkyyyykyyyk....',
    '....kyyykyyyykklooollllllllllooolkkyyyykyyyk....',
    '....kyyykyyyykklllloolllllloollllkkyyyykyyyk....',
    '....kyyykyoyykkkkllllllllllllllkkkkyyoykyyyk....',
    '....kyykyyoyyykkkkkkkllllllkkkkkkkyyyoyykyyk....',
    '....kyykyyoylykkwbwBbkllllkbBwbwkkylyoyykyyk....',
    '....kyykyoyylykkwbBBbkllllkbBBbwkkylyyoykyyk....',
    '....kykkyoyylykkwbBBbkllllkbBBbwkkylyyoykkyk....',
    '....kkykyoylyykkkbbbbkllllkbbbbkkkyylyoykykk....',
    '....kyykyoylyykkkkkkkllllllkkkkkkkyylyoykyyk....',
    '....kyykyoylyykkllllllllllllllllkkyylyoykyyk....',
    '...kyyykyoylyykklllllllttlllllolkkyylyoykyyyk...',
    '...kyyykoyyyyykykllllllllllllolkykyyyyyokyyyk...',
    '...kyyykoyyyyykykllllllllllllllkykyyyyyokyyyk...',
    '..kyyyykoyyyyykykllllllllllllllkykyyyyyokyyyyk..',
    '..kyyyykoyyyyykyykllllrllrllllkyykyyyyyokyyyyk..',
    '..kyyyokoyyyyykyykklllloollllkkyykyyyyyokoyyyk..',
    '..kyyyooyyyyyykyyykkllllllllkkyyykyyyyyyooyyyk..',
    '..kyyyookyyyykkyyykokllllllkokyyykkyyyykooyyyk..',
    '..kyyyookyyyykkyyyyyokkkkkkoyyyyykkyyyykooyyyk..',
    '..kyyyookyyyykkkkkkkktlllltkkkkkkkkyyyykooyyyk..',
    '..kyyyookyyyykklllllkllllllklllllkkyyyykooyyyk..',
    '..kyyooylyyyylllllltkllllllktllllllyyyylyooyyk..',
    '..kyyooolkyykllllwllkllllllkllwllllkyykloooyyk..',
    '..kyyoooykkklttlllwlkllllllklwlllttlkkkyoooyyk..',
    '..kyykkkkkllllllllswllllllllwsllllllllkkkkkyyk..',
    '..kkkwwwwwkklllllllswwllllwwslllllllkkwwwwwkkk..',
    '..kwwwwwwwwwklllllllslkwbklslllllllkwwwwwwwwwk..',
    '.kkwwwwwwwSwkswswswswskbbkwswswswswkwSwwwwwwwkk.',
    '.kwsswwwwwwwkwswswswswsBBwswswswswwkwwwwwwwsswk.',
    'kkSwwswwwwwwkswswswswswswswswswswswkwwwwwwswwSkk',
    'kwwswwswwwwwkwwwwwwwwwwwwwwwwwwwwwwkwwwwwswwswwk',
    'kwwwswwswwwwkwwwwwwwwwwwwwwwwwwwwwwkwwwwswwswwwk',
    'kwswwswwswwwkswwwwwwwwwwwwwwwwwwwwskwwwswwswwswk',
    'kwwswwswwwwwkswwwwwwwwwwwwwwwwwwwwskwwwwwswwswwk',
    'kwwwswwswSwwkswwwwwwwwwwwwwwwwwwwwskwwSwswwswwwk',
    'kwwSwswwswwwkswwwwwwwwwwwwwwwwwwwwskwwwswwswSwwk',
    'kkwwSwswwwwwkswwwwwwwwwwwwwwwwwwwwskwwwwwswSwwkk',
    '.kwwwSwswwwwkswwwwwwwwwwwwwwwwwwwwskwwwwswSwwwk.',
    '.kkwwwSwwwwwkwswwwswwwswwswwswwwwswkwwwwwSwwwkk.',
    '..kwwwwwwwwwkwswwswswwwwwwwwwsswwswkwwwwwwwwwk..'
  ]);

  S.portraitRonin = spr([
    '....................kkkkkkkk....................',
    '...................kttyTTtttk...................',
    '..................kttTtTTtyttk..................',
    '.................ktTtytTTTtTttk.................',
    '................kttTtttTTttytttk................',
    '................ktttyttTTtttTttk................',
    '...............ktTtttTtTTTtytTttk...............',
    '...............kttttyttTTtttttTtk...............',
    '..............ktTttttttTTtttyttttk..............',
    '..............ktTttyTttTTtttTttTtk..............',
    '.............kTttttttttTTtttytttttk.............',
    '.............ktttttytttTTttttttttTk.............',
    '............kTTtttTtttTTTtTttyTttttk............',
    '............ktttttyttttTTtttttttttTk............',
    '...........ktttttttttttTTtttttttttttk...........',
    '........kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk........',
    '....kkttTyttTyttTyttTyttTyttTyttTyttTyttTtkk....',
    '..kktTyttTyttTyttTyttTyttTyttTyttTyttTyttTytkk..',
    '.ktttTyttTyttTyttTyttTyttTyttTyttTyttTyttTytttk.',
    'kttTyttTyttTyttTyttTyttTyttTyttTyttTyttTyttTyttk',
    '.kkTTTTTkTkTkTkTkTkTkTkTkTkTkTkTkTkTkTkTTTTTTkk.',
    '......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk......',
    '..............kkkkkkkttttttkkkkkkk..............',
    '..............kllllllkllllkllllllk..............',
    '..............kkkllllllllllllllkkk..............',
    '..............kkkkkkkllllllkkkkkkk..............',
    '...............kwbwBbkllllkbBwbwk...............',
    '...............kwbBBbkllllkbBBbwk...............',
    '...............kwbBBbkllllkbBBbwk...............',
    '...............kkbbbbkllllkbbbbkk...............',
    '...............kkkkkkllllllkkkkkk...............',
    '................kllllllltllllrlk................',
    '................klllllltllllllrk................',
    '................kllllllllllllrlk................',
    '.................kllltlllltlllk.................',
    '..................klllkkkklllk..................',
    '...................klllttlllk...................',
    '....................kllllllk....................',
    '.....................kkkkkk.....................',
    '....................kllllllk....................',
    '....................kllllllk....................',
    '....................kllllllk....................',
    '.................kswlllttlllwsk.................',
    '................kswllllttllllwsk................',
    '...............kswlllllllllllkoyyk..............',
    '..............kswllllltlltllkowwkk..............',
    '.............kswlllllllllllkoyykwsk.............',
    '............kswlllllltllllkoyykllwsk............',
    '...........kswlblllllllllkowwklllbwsk...........',
    '..........kswlblllllllllkoyyklllllbwsk..........',
    '.........kswbllllllllllkoyyklllllllbwsk.........',
    '........kskwbbbBbbbbbbkowwkbbbbbBbbbwksk........',
    '.......kbbbwbbbbbbbbbkoyykbbbbbbbbbwbbbbk.......',
    '......kkbbbbwbbbbbbbkoyykBbbbbbbbbwbbbbbkk......',
    '.....kBbbbbbbbbwbbbkowwkkBbbbbbbwbbbbbbbbBk.....',
    '.....kbwbbbbbbbbbbkoyykBkBbbbbbbbbbbbbbbwbk.....',
    '....kBbbbbbbbbbbbkoyykbBkBbbbbbbbbbbbbbbbbBk....',
    '...kkbbbbBbbbbbbkobwkbbBkBbbbbbbbbbbbbBbbbbkk...',
    '...kBbbbbbbbbbbbbbbbbbbBkBbbbbbbbbbbbbbbbbbBk...',
    '...kBbbbbbbbbbbbbbbbbbbBkBbbbbbbbbbbbbbbbbbBk...'
  ]);

  // 护卫骑士立绘 48x60（钢盔 + 红缨 + 金边眉庇 + 护颊；脸部与蓝甲沿用浪人）
  S.portraitGuard = spr([
    '......................krrrrk....................',
    '....................krrrrrRRRk..................',
    '...................kwssssSSdk.rk................',
    '.................kwsssswwsSSSdkrk...............',
    '................kwwsssswwsSSSddkRk..............',
    '...............kwwsssSswwsSSSSddkRk.............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '..............kwwssssSswwsSSSSSddk..............',
    '.............kwwsssssSswwsSSSSSSddk.............',
    '.............kwwsssssSswwsSSSSSSddk.............',
    '.............kwwsssssSswwsSSSSSSddk.............',
    '.............kwwsssssSswwsSSSSSSddk.............',
    '............kwwwsssssssssssSSSSSdddk............',
    '............kooyyyyyooowrooooooooook............',
    '............kyyyyyyyyyRrrRyyyyyyyyyk............',
    '............kyooooyyyyyrryyyyyyyyyyk............',
    '............kkkkkkkkkkkkkkkkkkkkkkkk............',
    '............kskttttttttttttttttttkSk............',
    '............kskttttttttttttttttttkSk............',
    '............kykkkkkkkllllllkkkkkkkyk............',
    '............kskkwbwBbkllllkbBwbwkkSk............',
    '............kSkkwbBBbkllllkbBBbwkkdk............',
    '............kSkkwbBBbkllllkbBBbwkkdk............',
    '............kSkkkbbbbkllllkbbbbkkkdk............',
    '.............kkkkkkkkllllllkkkkkkkkk............',
    '................kllllllltllllrlk................',
    '................klllllltllllllrk................',
    '................kllllllllllllrlk................',
    '.................kllltlllltlllk.................',
    '..................klllkkkklllk..................',
    '...................klllttlllk...................',
    '....................kllllllk....................',
    '.....................kkkkkk.....................',
    '....................kllllllk....................',
    '....................kllllllk....................',
    '....................kllllllk....................',
    '.................kswlllttlllwsk.................',
    '................kswllllttllllwsk................',
    '...............kswlllllllllllkoyyk..............',
    '..............kswllllltlltllkowwkk..............',
    '.............kswlllllllllllkoyykwsk.............',
    '............kswlllllltllllkoyykllwsk............',
    '...........kswlblllllllllkowwklllbwsk...........',
    '..........kswlblllllllllkoyyklllllbwsk..........',
    '.........kswbllllllllllkoyyklllllllbwsk.........',
    '........kskwbbbBbbbbbbkowwkbbbbbBbbbwksk........',
    '.......kbbbwbbbbbbbbbkoyykbbbbbbbbbwbbbbk.......',
    '......kkbbbbwbbbbbbbkoyykBbbbbbbbbwbbbbbkk......',
    '.....kBbbbbbbbbwbbbkowwkkBbbbbbbwbbbbbbbbBk.....',
    '.....kbwbbbbbbbbbbkoyykBkBbbbbbbbbbbbbbbwbk.....',
    '....kBbbbbbbbbbbbkoyykbBkBbbbbbbbbbbbbbbbbBk....',
    '...kkbbbbBbbbbbbkobwkbbBkBbbbbbbbbbbbbBbbbbkk...',
    '...kBbbbbbbbbbbbbbbbbbbBkBbbbbbbbbbbbbbbbbbBk...',
    '...kBbbbbbbbbbbbbbbbbbbBkBbbbbbbbbbbbbbbbbbBk...'
  ]);

  S.portraitMerchant = spr([
    '....................kkkkkkkk....................',
    '...................kmmmmmmmmk...................',
    '..................kppPPwwwmppk..................',
    '.................kpppmpppPPpppk.................',
    '.................kpppPwwwwmpppk.................',
    '................kpppmpppppPPpppk................',
    '................kpppPPpppppmpppk................',
    '...............kppppmpppppPPppppk...............',
    '...............kppppPPppppppppppk...............',
    '..............kpppppppkkkkpPPppppk..............',
    '..............kppppPPkkyykkppppppk..............',
    '.............kpppppppkyyyykPPpppppk.............',
    '............kywwywwyykywwokyyyyywwyk............',
    '............kyooyooyokywoykoyooyooyk............',
    '........kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk........',
    '....kkppmpppmpppmpppmpppmpppmpppmpppmpppmpkk....',
    '..kkpPmppPmppPmppPmppPmppPmppPmppPmppPmppPmpkk..',
    '.kkppmmppmmppmmppmmppmmppmmppmmppmmppmmppmmppkk.',
    'kppPpppPpppPpppPpppPpppPpppPpppPpppPpppPpppPpppk',
    'kpppmpppmpppmpppmpppmpppmpppmpppmpppmpppmpppmppk',
    '.kkPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPkk.',
    '.....kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.....',
    '............PPkTTTTTTttttttTTTTTTkPP............',
    '...........kPPTllllllTllllTllllllTPPk...........',
    '...........kPPPkkkkkkkkllkkkkkkkkPPPk...........',
    '...........kPPPlkBwwbkllllkBwwbklPPPk...........',
    '...........kPPPkkbbbbkllllkbbbbkkPPPk...........',
    '............kPPklkkkkllllllkkkklkPPk............',
    '.............PPkllllllllllllllllkPP.............',
    '...............kllllllllllllllllk...............',
    '...............klllllllltlllllllk...............',
    '................kllllllttllllllk................',
    '................kllTTTkllkTTTllk................',
    '................kllllrllllrllllk................',
    '.................kllllrrrrllllk.................',
    '..................kllllwwllllk..................',
    '...................kllllllllk...................',
    '....................kllllllk....................',
    '.....................kkkkkk.....................',
    '....................ktlllltk....................',
    '..................kkkllllllkkk..................',
    '...............kkkwwkllllllkwwkkk...............',
    '.............kkwwwwwkllllllkwwwwwkk.............',
    '............kwwwwwwwkllllllkwwwwwwwk............',
    '...........kwwwswwwwkllllllkwwwwwswwk...........',
    '...........kwwswwwwwkllllllkwwwwwwswk...........',
    '...........kwswwwwwwwwwwwwwwwwwwwwwsk...........',
    '...........kwwwwsswwwwwwwwwwwwsswwwwk...........',
    '............kwwswwwwwwwwwwwwwwwwswwk............',
    '.............kkwwwwsswwwwwwsswwwwkk.............',
    '...........kkkmswswswswswswswswswmkkk...........',
    '........m.kPppppSpSkSkSkSkSkSkSpppppPk.m........',
    '.....P..kmppPppppyypppkkkkpppyyppppPppmk..P.....',
    '.......kkpmppppppypyykyyyykyypyppppppmpkk.......',
    '.....PkppppmpppppypopkyyyykpopypppppmppppkP.....',
    '.....kpppppppppppoppkyywwoykppopppppppppppk.....',
    '....kkPpppppppPppypppkywoykpppyppPpppppppPkk....',
    '....kpppppPppppppypppkyoyokpppyppppppPpppppk....',
    '...kkppPpppppppppoppppkkkkppppopppppppppPppkk...',
    '...kppppPppppppppypppmppppmpppyppppppppPppppk...'
  ]);

  S.portraitBlacksmith = spr([
    '..................kkkkkkkkkkkk..................',
    '...............kkkTTTTTTTTTTTTkkk...............',
    '.............kkTTTTTTTlllllTTTTTTkk.............',
    '...........kkTTTTTTRTtttTTTTTRTTTTTkk...........',
    '..........kTTTTTTTRTTlllllllTTRTTTTTTk..........',
    '.........kTTTTTTTRTttTTTTTTTttTRTTTTTTk.........',
    '.........kTTTTTTRTTTTTTTTTTTTTTTRTTTTTk.........',
    '........kTTTTTTTTTTTRTTTTTTRTTTTTTTTTTTk........',
    '........kTTTTTTRTTTTTRTTTTRTTTTTTRTTTTTk........',
    '........kTTTTTTTttTTTTTTTTTTTTTttTTTTTTk........',
    '........kTTTTTRTTTTTTTTTTTTTTTTTTTRTTTTk........',
    '.........kTTTTTTTTRTTTTTTTTTTTRTTTTTTTk.........',
    '.........kTTTTTttTTTtTTTTTTtTTTTttTTTTk.........',
    '..........kTRTTTTRTTTTTTTTTTTTTRTTTRTk..........',
    '...........kkTTTTTTTTtTTTTtTTTTTTTTkk...........',
    '...........kTTkTTTTTTTTTTTTTTTTTTkTTk...........',
    '...........kTtTkTTTTTTTTTTTTTTkTTTtTk...........',
    '...........kTtTkllTTTkkkkkkkTTTlkTtTk...........',
    '...........kTtkllllllTTTTTTTlllllktTk...........',
    '...........kTtTllllllllllllllllllTtTk...........',
    '...........kTtTkkkkkkkllllkkkkkkkTtTk...........',
    '...........kTtkkRRRRllllllllRRRRkktTk...........',
    '...........kTTTllllllllllllllllllTTTk...........',
    '...........kTTTkkkkkkkkllkkkkkkkkTTTk...........',
    '...........kTTTlkBwbbkllllkBwbbklTTTk...........',
    '............kTTlkBBbBkllllkBBbBklTTk............',
    '...........kTkTklkkkkllllllkkkklkTTTk...........',
    '...........kkkTklllllllltlllllllkTTkk...........',
    '...........kTTTkllllllltllllllllkTTTk...........',
    '...........ktTTTkllllllttllllllkTTTtk...........',
    '...........kTTTTkllllllttllllllkTTTTk...........',
    '...........ktTTTTkllllkllkllllkTTTTtk...........',
    '...........kTTTTTTTTTTkkkkTTTTTTTTTTk...........',
    '...........ktTkTTktTtTTllTTtTtkTTkTtk...........',
    '...........kTTTkTTTtTTTttTTTtTTTkTTTk...........',
    '............kTTtTTTTTTTllTTTTTTTtTTk............',
    '............kTTTRRlRllllllllRlRRTTTk............',
    '............kTTRTtTlkkkkkkkklTtTRTTk............',
    '............kTRtTTTtkwwwwwwktTTTtRTk............',
    '...........kRkTRTtTTkRRRRRRkTTtTRTkRk...........',
    '...........kTktTRTRTkRkRRkRkTRTRTtkTk...........',
    '...........kkkTTTTtTkkkkkkkkTtTTTTkkk...........',
    '............kTktTRTtTTTTTTTTtTRTtkTk............',
    '............kktkTTRTtTTTTTTtTRTTktkk............',
    '.............kkTkkTTTRtTTtRTTTkkTkk.............',
    '...............kkTkRktRRRRtkRkTkk...............',
    '................kkkRRkkttkkRRkkk................',
    '..................kkkkkkkkkkkk..................',
    '...............kkkssskTTTTTkssskk...............',
    '............kkkTTkltlkTTTTTkltlkTkkk............',
    '..........ktTTTTTkltlkTTTTTkltlkTTTTtk..........',
    '.........kkTtRTTTkltlkTTTTTkltlkTTRtTkk.........',
    '.......kRTTTTtTTTkywykTTTTTkywykTTtTTTTRk.......',
    '......kkTTTTTTtTTklllkTTTTTklllkTtTTTTTTkk......',
    '.....kRTTTTTkkkkkkkkkkkkkkkkkkkkkkkkTTTTTRk.....',
    '.....kTtTTTTkllllwwwllllllllwwwllllkTTTTtTk.....',
    '....kRTTTTTTklllllltllllllltlllllllkTTTTTTRk....',
    '...kTTTTTTTTktllllltkttttttktllllltkTTTTTTTTk...',
    '...kRTTTTTTTkltlllllttttttttllllltlkTTTTTTTRk...',
    '...kRTTTTTTTklltltlllllwwllllltltllkTTTTTTTRk...'
  ]);
})();
