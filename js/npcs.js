// NPC 数据（可用 npcEditor.html 可视化编辑后保存覆盖本文件）
// window.NPCS：NPC 数组，每个 NPC：
//   id     唯一标识；name 显示名
//   tmpl   行为模板：'merchant' 商人（可打开商店：装备和道具都在同一页里）/ 'blacksmith' 铁匠（把「破损铁枪」修成「铁枪」：需要先找回铁砧和铁块）/ 'birdman' 鸟人族（只有对话，地图字符 j）/ 'merfolk' 人鱼族（只有对话，地图字符 y）/ 'stele' 石碑（新地形「石碑」，地图字符 P，棕色石碑，立在地图格上，主角靠近即触发对话）
//   sw, sh 精灵尺寸；frames 动画帧字符网格（字符对应 gfx.js 调色板，'.' 透明；多帧自动循环播放）
//   portrait 立绘字符网格 48×60（对话框右侧的大头像）
//   goods  商人的货物（只有 merchant 模板用）：[{ id 装备 id（js/items.js）或道具 id（js/props.js）, count 库存数量（0 = 不限量）, price 售价（怪物碎片） }]；不写 goods 字段时默认全部装备按各自 price 不限量出售
//   talks  对话段数组：先在带条件（events 或 items 非空）的段落里按从上到下顺序找第一个全部满足的；都没命中时用第一段无条件的（events 与 items 都为空）兜底；都没有时只说“……”
//          events 事件检测：talked 曾与这名 NPC 对话过 / forged 铁枪已修好（铁匠任务完成） / dash 已通过冲刺试炼（解锁冲刺） / shopped 曾在商人处买过装备
//          items  物品检测：w_broken 持有「破损的铁枪」 / w_iron 持有「铁枪」 / w_silver 持有「银枪」 / w_sharp 持有「锋利铁枪」 / w_trident 持有「三叉戟」 / w_glaive 持有「单刃枪」 / anvil 已找到铁砧（铁匠任务） / block 已找到铁块（铁匠任务）
//          action 最后一句确认后触发：'none' 仅对话 / 'shop' 打开装备商店 / 'forge' 把铁砧和铁块交给他（修枪）
//          lines  台词数组 [{ who: 'npc' | 'player', text: '台词' }]
// 地图摆放：'M' = 商人模板（站在高台顶面），'F' = 铁匠模板，'j' = 鸟人族，'y' = 人鱼族，'P' = 石碑（地形）；任务道具：'a' 铁砧、'i' 铁块
(window.NPCS = window.NPCS || []);
window.NPCS.length = 0;
window.NPCS.push({
  id: "merchant",
  name: "商人",
  tmpl: "merchant",
  sw: 12, sh: 13,
  // 货物：商店里出售的装备（js/items.js）或道具（js/props.js）[{ id, count 库存数量（0 = 不限量）, price 售价（怪物碎片） }]（可用 npcEditor.html 的商人页面编辑）
  goods: [
    { id: "h_tiara", count: 0, price: 250 },
    { id: "monster_essence", count: 0, price: 50 }
  ],
  talks: [
    {
      events: ["talked"], items: [], action: "shop",
      lines: [
        { who: 'npc', text: "“又见面了，今天想看看什么？”" }
      ]
    },
    {
      events: [], items: [], action: "shop",
      lines: [
        { who: 'npc', text: "“欢迎光临！”" },
        { who: 'npc', text: "“这些都是我在附近找到的东西。”" },
        { who: 'npc', text: "“如果你给我怪物碎片，也不是不可以让给你。”" },
        { who: 'player', text: "“怪物碎片？”" },
        { who: 'npc', text: "“就是怪物掉下来的那些蓝色的碎石，现在可值钱...”" },
        { who: 'npc', text: "“不是，不是，不值钱，就是石头而已，对你来说没什么用的，哈哈...哈哈哈...\"" },
        { who: 'player', text: "“是吗？我确实捡到了一些。”" },
        { who: 'npc', text: "“就是这个！”" },
        { who: 'npc', text: "“来交换这些东西吧，哈哈哈...”" }
      ]
    }
  ],
  portrait: [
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
  ],
  frames: [
    [
      '....kkkk....',
      '...kppppk...',
      '..kppppppk..',
      '.kppppppppk.',
      '..kllllllk..',
      '..klkllklk..',
      '..kllllllk..',
      '...kkkkkk...',
      '..kmmmmmmk..',
      '.klmmwwmmmk.',
      '.klmmwwmmmk.',
      '..kmmmmmmk..',
      '..kkk..kkk..'
    ]
  ]
});
window.NPCS.push({
  id: "blacksmith",
  name: "铁匠",
  tmpl: "blacksmith",
  sw: 12, sh: 13,
  talks: [
    {
      events: ["forged"], items: [], action: "none",
      lines: [
        { who: 'npc', text: "“铁枪修好了，用得还顺手吗？”" },
        { who: 'player', text: "“很顺手，谢谢你！”" }
      ]
    },
    {
      events: [], items: ["anvil"], action: "forge",
      lines: [
        { who: 'player', text: "“铁砧在这里。”" },
        { who: 'npc', text: "“铁砧找到了！我这就帮你把破损的铁枪修好。”" },
        { who: 'player', text: "“麻烦你了！”" }
      ]
    },
    {
      events: [], items: [], action: "none",
      lines: [
        { who: 'npc', text: "“孩子，这把枪对你来说，太大太沉了。”" },
        { who: 'player', text: "“这把枪对我有特别的意义。”" },
        { who: 'npc', text: "“我明白了。铁枪布满了裂痕，如果我的铁砧还在，我能帮你修理一下。”" },
        { who: 'player', text: "“叔叔，你的铁砧去哪儿了？”" },
        { who: 'npc', text: "“那天夜里电闪雷鸣，小岛上突然出现了许多怪物。”" },
        { who: 'npc', text: "“有一个高大的怪物，拿着我的铁砧往东边去了。”" },
        { who: 'player', text: "“交给我吧，我这就去找回来！”" }
      ]
    },
    {
      events: ["talked"], items: [], action: "none",
      lines: [
        { who: 'npc', text: "“如果我的铁砧还在，我能帮你修理一下。”" },
        { who: 'player', text: "“交给我吧，我这就去找回来！”" }
      ]
    }
  ],
  portrait: [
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
  ],
  frames: [
    [
      '....kkkk....',
      '...kTTTTk...',
      '..kTTTTTTk..',
      '..kllllllk..',
      '..klkllklk..',
      '..kllllllk..',
      '..kTTTTTTk..',
      '.kkTtlltTkk.',
      'ktkTtlltTktk',
      'ktkTttttTktk',
      'kkkTllllTkkk',
      '..kttTTttk..',
      '..kkk..kkk..'
    ]
  ]
});
window.NPCS.push({
  id: "birdman",
  name: "鸟人族",
  tmpl: "birdman",
  sw: 18, sh: 16,
  talks: [
    {
      events: [], items: [], action: "none",
      lines: [
        { who: 'npc', text: "“啾？外来的旅人啊，很少见呢。”" },
        { who: 'npc', text: "“这座岛上的鸟人族，祖祖辈辈都住在山崖上。”" },
        { who: 'player', text: "“谢谢你的提醒，我会小心的。”" }
      ]
    }
  ],
  portrait: [
    '........................k.......................',
    '.......................kk.......................',
    '...............k.......knk........k.............',
    '...............k......knnk........k.............',
    '...............kk.....knnk.......kk.............',
    '...............kk.....knnnk.....kgk.............',
    '..............kggkk..knnnnk....kggk.............',
    '..............kggggkknnnnnnkkk.kggk.............',
    '.............kgggggnggggggggggkgggk.............',
    '...........kkgggggggnnnnnnggggggggk.............',
    '...........knggggggggnnnnnggggggggk.............',
    '..........knnggggnnnnnnnnnngggggggk.............',
    '..........kngnnnnnnnnnnnnnnggggggggk............',
    '..........knnnnnnnnnnnnnnnngggggggggk...........',
    '.........knnnGGGGGGGGnnnnnnGGGGGGGGgk...........',
    '..........knnnnnnnnnnnnnnnnggggggggggk..........',
    '..........knnnnnnwnnnnnnnnnggggwgggggk..........',
    '..........knnnnwwwwwnnnnnnnggwwwwwgggk..........',
    '...........knnwwwwwwwnnnnnggwwwwwwwggk..........',
    '...........knnwwwwkwwnnnnnggwwwwkwwGgk..........',
    '..........kggwwwwwkkwwnngggwwwwwkkwwGgk.........',
    '...........kggwwkkkkknngggggwwkkkkkGGk..........',
    '.........k.kggwwwkkkwgggggggwwwkkkwGGGkk........',
    '........kk.kgggwwwkwggggggggGwwwkwGGGGGGk.......',
    '.......kgk.kggggyyyyyyyyyyyyyyyyGGGGGGGGGk......',
    '......kgggkkgggggyyllllllllllyyGGGGGGGGGGGk.....',
    '.....kggggk.kgggggyyylllllllyyGGGGGGGGGGGGGk....',
    '....kkkkkkk.kggggggyyykllklyyyGGGGGGGGGkkkkkk...',
    '...........k.kgggggyyyylllyyyGGGGGGGGGk.........',
    '..........k...kgggggyyyylyyyGGGGGGGGGGk.........',
    '..........kk...kgggooooooooooGGGGGGGGGk.........',
    '.........kGGk...kgggoooooooogGGGGGGGGGGk........',
    '........kGGGGk...kkggoooooogggkGGGGGGGGGk.......',
    '........kGGkkkk....kgkooookggk.kkGkkkkGGk.......',
    '.......kkkk........kkkkoookkk....k....kkkk......',
    '......k............kggggoGGGk.............k.....',
    '...................kggggoGGGk...................',
    '...................kgggggGGGk...................',
    '...................kgggggGGGk...................',
    '................kkkggggggGGGGkkkk...............',
    '.....kkkkk..kkkkgggggggggGGGGggggkkkk.....kkkk..',
    '......kgk.kkgggggggggggggGGGGggggggggkk....kgk..',
    '......kggknnnnggggggnnnnnnnnggggngggggnkkk.kgk..',
    '......kgggnnnngggggggnnnnnnggggnggggggnnnk.kk...',
    '.....kgggggnnnggggggggnnnnngggnnggggggnnngkgk...',
    '.....kgggggnnggGgGGggggnnngggnnnGGgggggnngggk...',
    '....kggggggnnGGGgGGGggggngggGGnGGGGGGGgnngggk...',
    '...kgggggGGGnGGGGGGTTgggnggTTTnGGGGGGGGngggggk..',
    '...kgggGGGGGGGGGTTTTTTggggTTTTTTTGGGGGGnGGgggk..',
    '...kgGGGGGGGGGGTTTTTTTTggTTTTTTTTTGGGGGGGGGGgk..',
    '..kgGGGGGGGGGTTTTTTTTTTtgTTTTTTTTTTTGGGGGGGGGgk.',
    '...kGGGGGGGGTTTTTTTTTTTtkTTTTTTTTTTTTGGGGGGGGk..',
    '...kGGGGGGGTTTTTTTTTttytkytttTTTTTTTTTGGGGGGGk..',
    '...kGGGGGGTTTTTTTTttttTtkTtttttTTTTTTTTGGGGGGk..',
    '..kGGGGGGGTTTTTTttttttTtkTtttttttTTTTTTGGGGGGGk.',
    '...kGGGGGTTTTTTtttttttTtkTttttttttTTTTTTGGGGGk..',
    '...kGGGGGTTTTTttttttttytkytttttttttTTTTTGGGGGk..',
    '....kGGGTTTTTTttttttttTtkTtttttttttTTTTTTGGGk...',
    '....kGGGTTTTTtttttttttTtkTttttttttttTTTTTGGGk...',
    '.....kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....'
  ],
  frames: [
    [
        '......kk..kk......',
        '.....knnkknnk.....',
        '.....knggggnk.....',
        '.....kwwggwwk.....',
        '.kk..kwkyykwk..kk.',
        'knnkkkgyyyygkkknnk',
        'knnnnkkgoogkknnnnk',
        'kGGnnnkgGGgknnnGGk',
        '.kkGGGkgGGgkGGGkk.',
        '...kkkkGggGkkkk...',
        '......kyooyk......',
        '.......kGGk.......',
        '......ko..ok......',
        '......ko..ok......',
        '......ko..ok......',
        '.....kyy..yyk.....'
      ]
  ]
});
window.NPCS.push({
  id: "merfolk",
  name: "人鱼族",
  tmpl: "merfolk",
  sw: 12, sh: 13,
  talks: [
    {
      events: [], items: [], action: "none",
      lines: [
        { who: 'npc', text: "“咕噜……陆地来的客人。”" },
        { who: 'npc', text: "“我们人鱼族在浅滩和礁石间生活，用鳃呼吸，也能上岸行走。”" },
        { who: 'player', text: "“原来如此，很高兴认识你。”" }
      ]
    }
  ],
  portrait: [
    '......................GGGGG.....................',
    '.....................GGGGGGG....................',
    '....................GGgGGgGG....................',
    '....................GggggggGG...................',
    '...................GGgGgGgGgG...................',
    '..................GGGgGgGgGgGG..................',
    '..............kkkkGGgggggggggGG.................',
    '.............keeeGGGgGggGggGgGG.................',
    '...........kkeeeGGGggGggGggGggGG................',
    '...........keeeGGGGGGGGGGGGGGGGGG...............',
    '..........keeeeeeeeeeeeeeeebbbbbbk..............',
    '..........keeeeeeeeeeeeeeeebbbbbbbk.............',
    '..........keeeeeeeeeeeeeeeebbbbbbbbk............',
    '.........keeeeeeeeeeeeeeeeeebbbbbbbbk...........',
    '..........keeeeeeeeeeeeeeeebbbbbbbbbk...........',
    '..........keeBBBBBBBBeeeeeeBBBBBBBBbbk..........',
    '..G.......keeeeeeweeeeeeeeebbbbwbbbbbk........G.',
    '...G.......keeewwwwweeeeeebbbwwwwwbbbk.......G..',
    '...GG......keewwwwwwweeeeebbwwwwwwwbbk......GG..',
    '....GG.....kbewwwwGwweeebbbbwwwwGwwBbk.....GG...',
    '....GGG...kbbwwwwwGGwwebbbbwwwwwGGwwBbk...GGG...',
    '.....GgG...kbbwwGGkGGbbbbbbbwwGGkGGBBk...GgG....',
    '.....GGGGG.kbbwwwGGGwbbbbbbbwwwGGGwBBBkGGGGG....',
    '.....GGGG..kbbbwwwGwbbbbbbbbBwwwGwBBBBk.GGGG....',
    '.G....GGG..kbbbbbwbbbbbbbbbbBBBwBBBBBBk.GGG....G',
    '..GGGkGGGG.kbbbbbbbbbbbbbbbbBBBBBBBBBBBGGGGkGGG.',
    '...GGGGGG...kbbbBbbbbbbBBbbBBBBBBBBBBBBkGGGGGG..',
    '....GGGGG...kbBbBebbbbbbBbbbBBBeBBBBBBk.GGGGG...',
    '.....GGGGG..kbBeBbbbbbbbbbbbBBBBBeBBBBBGGGGG....',
    '......GgG...kkkbbbbbbbbbbbbbBBBBBBBeBBk.GgG.....',
    '.......GG...k..kbbbbbbbbbbbbBBBBBBBBBBk.GG......',
    '......GGG.......kbbBbbbbbbbbBBBBBBBBBk..GGG.....',
    '....GGGGG........kkbBBBBBBBBbbkBBBBBk...GGGGG...',
    '........G..........kbeeeeeebbk.kkBkk....G.......',
    '...................kkkkkbkkkk....k..............',
    '...................kbbbbbBBBk...................',
    '...................kbbbbbBBBk...................',
    '...................kbbbbbBBBk...................',
    '...................kbbbbbBBBk...................',
    '...................kbbbbbBBBk...................',
    '............k......kbbbbbBBBk...................',
    '.........kkkekkkkkkbbbbbbBBBBkkkk...kG..........',
    '........keeeeeeeebbbbbbbbBBBBbbbbkkGGGk.........',
    '........keeeeeeeebbbbbbbbBBBBbbbbbGGgGbk........',
    '.......keeeeeeeeeebbbbbbbbbbbbbbbGGGGbbbk.......',
    '........keeeeeeeebbbbbbbbbbbbbbGGGGbbbbbk.......',
    '.......keeeeeeeeebbbbbbbbbbbbbGGgGbbbbbbbk......',
    '......kbbeeeeeeebbbbbbbbBbbbGGGGGbbbbbbbbbk.....',
    '.....kbbbbbbebbbbBBBBBBBBBBGgGGBbbbbbbbbbbbk....',
    '.....kbbbbbbbbBBBBBBBBBBBBGGGGBBBBBbbbbbbbbk....',
    '....kbbbbbbbBBBBBBBBBByBGGGGBBBBBBBBBbbbbbbbk...',
    '....kbbbbbBBBBBBBBBByyyyyGGBBBBBBBBBBBBbbbbbk...',
    '....kbbbbBBBBBBBBBBByyoyyGBBBBBBBBBBBBBBbbbbk...',
    '...kbbbbBBBBBBBBBBByyoooyyBBBBBBBBBBBBBBBbbbbk..',
    '....kbbBBBBBBBBBBBBGyyoyyBBBBBBBBBBBBBBBBBbbk...',
    '....kbbBBBBBBBBBBGGGyyyyyBBBBBBBBBBBBBBBBBbbk...',
    '....kbbBBBBBBBBBGGGGBByBBBBBBBBBBBBBBBBBBBbbk...',
    '.....kBBBBBBBBBGgGGBBBBBBBBBBBBBBBBBBBBBBBBk....',
    '.....kbBBBBBBGGGGBBBBBBBBBBBBBBBBBBBBBBBBBbk....',
    '......kkkkkkGGGGkkkkkkkkkkkkkkkkkkkkkkkkkkk.....'
  ],
  frames: [
    [
      '.....kk.....',
      '....keGk....',
      '...ksebsk...',
      '.kGbkbbkBGk.',
      '..kbbbbbBk..',
      '.kGbBbbBBGk.',
      '...kebbbk...',
      '..kbbbbbBk..',
      '..kbbbbbBk..',
      '...kbbbbk...',
      '...kGkkGk...',
      '...kk..kk...',
      '...kk..kk...'
    ]
  ]
});
window.NPCS.push({
  id: "stele",
  name: "石碑",
  tmpl: "stele",
  sw: 30, sh: 14,
  talks: [
    {
      events: [], items: [], action: "none",
      lines: [
        { who: 'npc', text: "“（碑面上刻着古老的文字，字迹已被岁月磨得有些模糊……）”" },
        { who: 'npc', text: "“「飞行者守望山崖，持钥者开启石门；心存敬畏之人，方能通过试炼。」”" },
        { who: 'player', text: "“…这上面说的，会是山崖上的那些上锁山洞吗？”" }
      ]
    }
  ],
  portrait: [
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '....................kkkkkkkk....................',
    '................kkkkttttttttkkkk................',
    '.............kkkttttTTTTTTTTttttkkk.............',
    '...........kktttTTTTTTTTTTTTTTTTtttkk...........',
    '..........kttTTTTTTTTTTTTTTTTTTTTTTttk..........',
    '.........ktTTTTTTTTTTTTTTTTTTTTTTTTTTtk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTkTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTkTTTTTk.........',
    '.........kttTTTTTTTTTTlTTlTTTTTTkTTTTTk.........',
    '.........kttTTTTTTTTTlTTTTlTTTTkTTTTTTk.........',
    '.........kttTTTTTTTllTTTTTTllTTkTTTTTTk.........',
    '.........kttTTTTTTlTTTTllTTTTlkTTTTTTTk.........',
    '.........kttTTTTTlTTTTTllTTTTTkTTTTTTTk.........',
    '.........kttTTTTTTlTTTTllTTTTlTTTTTTTTk.........',
    '.........kttTTTTTTTlTTTTTTTTlTTTTTTTTTk.........',
    '.........kttTTTTTTTTllTTTTllTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTlTTlTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTllllllTTTTTTTTTTTk.........',
    '.........kttTTTTlllllTllllTlllllTTTTTTk.........',
    '.........kttTlllTTTlllTllTlllTTTlllTTTk.........',
    '.........kttTTTTlllTTTTllTTTTlllTTTTTTk.........',
    '.........kttTTllTTTTTTTllTTTTTTTllTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTllTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTlTTlTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTllTTTTllTTTTTTTTTTk.........',
    '.........kttTTTTTTTlTTTTTTTTlTTTTTTTTTk.........',
    '.........kttTTTTTTlTTTTTTTTTTlTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.........kttTTTllllllllllllllllllTTTTTk.........',
    '.........kttTTTllllllllllllllllllTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTlTTTllTTTlTTTTTTTTTk.........',
    '.........kttTTTTTTTlTTTTTTTTlTTTTTTTTTk.........',
    '.........kttTTTTTTTlTTTllTTTlTTTTTTTTTk.........',
    '.........kttTTTTTTTlTTTTTTTTlTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.........kttTTTTTTTTTTTTTTTTTTTTTTTTTTk.........',
    '.......kkTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTkk.......',
    '.......ktTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTk.......',
    '.......ktTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTk.......',
    '.......kTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTk.......',
    '....kkkTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTkkk....',
    '....ktTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTk....',
    '....ktTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTk....',
    '....kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkTTTTTTk....',
    '.....................................kTTTTTk....',
    '.....................................kkkkkk.....',
    '................................................'
  ],
  frames: [
    [
      '..............................',
      '.........kkkkkkkkkkkk.........',
      '......kkkTTTTTttTTTTTkkk......',
      '....kkTTTTTTTTTTTTTTTTTTkk....',
      '...ktTkTkTTTTTkkTTTTTkTkTTk...',
      '...ktTTTTTTTTkTTkTTTTTTTTTk...',
      '...ktTTkTkTTkTTTTkTTkTkTTTk...',
      '...ktTTTTTTTTkTTkTTTTTTTTTk...',
      '...ktTkTkTTTTTkkTTTTTkTkTTk...',
      '...ktTTkTkTTTTTTTTTTkTkTTTk...',
      '...ktTTTTTTTTTTTTTTTTTTTTTk...',
      'kttttttttttttttttttttttttttttk',
      'kTTTTTTTTTTTTTTTTTTTTTTTTTTTTk',
      'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk'
    ]
  ]
});
