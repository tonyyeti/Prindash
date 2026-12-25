// NPC 数据（可用 npcEditor.html 可视化编辑后保存覆盖本文件）
// window.NPCS：NPC 数组，每个 NPC：
//   id     唯一标识；name 显示名
//   tmpl   行为模板：'merchant' 商人（可打开装备商店）/ 'blacksmith' 铁匠（把「破损铁枪」修成「铁枪」：需要先找回铁砧和铁块）
//   sw, sh 精灵尺寸；frames 动画帧字符网格（字符对应 gfx.js 调色板，'.' 透明；多帧自动循环播放）
//   portrait 立绘字符网格 48×60（对话框右侧的大头像）
//   goods  商人的货物（只有 merchant 模板用）：[{ id 装备 id（js/items.js）, count 库存数量（0 = 不限量）, price 售价（XP） }]；不写 goods 字段时默认全部装备按各自 price 不限量出售
//   talks  对话段数组：先在带条件（events 或 items 非空）的段落里按从上到下顺序找第一个全部满足的；都没命中时用第一段无条件的（events 与 items 都为空）兜底；都没有时只说“……”
//          events 事件检测：talked 曾与这名 NPC 对话过 / forged 铁枪已修好（铁匠任务完成） / dash 已通过冲刺试炼（解锁冲刺） / shopped 曾在商人处买过装备
//          items  物品检测：w_broken 持有「破损的铁枪」 / w_iron 持有「铁枪」 / w_silver 持有「银枪」 / w_sharp 持有「锋利铁枪」 / w_trident 持有「三叉戟」 / w_glaive 持有「单刃枪」 / anvil 已找到铁砧（铁匠任务） / block 已找到铁块（铁匠任务）
//          action 最后一句确认后触发：'none' 仅对话 / 'shop' 打开装备商店 / 'forge' 把铁砧和铁块交给他（修枪）
//          lines  台词数组 [{ who: 'npc' | 'player', text: '台词' }]
// 地图摆放：'M' = 商人模板（站在高台顶面），'F' = 铁匠模板；任务道具：'a' 铁砧、'i' 铁块
(window.NPCS = window.NPCS || []);
window.NPCS.length = 0;
window.NPCS.push({
  id: "merchant",
  name: "商人",
  tmpl: "merchant",
  sw: 12, sh: 13,
  // 货物：商店里出售的装备 [{ id 装备 id（js/items.js）, count 库存数量（0 = 不限量）, price 售价（XP） }]（可用 npcEditor.html 的商人页面编辑）
  goods: [
    { id: "h_tiara", count: 0, price: 250 },
    { id: "h_pearl", count: 0, price: 400 },
    { id: "h_thorns", count: 0, price: 500 },
    { id: "d_princess", count: 0, price: 0 },
    { id: "d_gorgeous", count: 0, price: 350 },
    { id: "d_blood", count: 0, price: 550 },
    { id: "d_nun", count: 0, price: 650 },
    { id: "c_forest", count: 0, price: 300 },
    { id: "c_cloak", count: 0, price: 500 },
    { id: "c_wind", count: 0, price: 550 },
    { id: "s_wind", count: 0, price: 350 },
    { id: "s_pegasus", count: 0, price: 400 },
    { id: "s_ninja", count: 0, price: 450 },
    { id: "w_broken", count: 0, price: 0 },
    { id: "w_iron", count: 0, price: 200 },
    { id: "w_silver", count: 0, price: 450 },
    { id: "w_sharp", count: 0, price: 600 },
    { id: "w_trident", count: 0, price: 500 },
    { id: "w_glaive", count: 0, price: 700 },
    { id: "n_royal", count: 0, price: 300 },
    { id: "n_crystal", count: 0, price: 450 },
    { id: "n_steel", count: 0, price: 800 },
    { id: "r_royal", count: 0, price: 0 },
    { id: "r_thorn", count: 0, price: 400 },
    { id: "r_power", count: 0, price: 450 },
    { id: "r_bushido", count: 0, price: 700 },
    { id: "r_ultimate", count: 0, price: 900 }
  ],
  talks: [
    {
      events: ["talked"], items: [], action: "shop",
      lines: [
        { who: 'npc', text: "“又见面了，今天想看看什么？”" },
        { who: 'player', text: "“让我看看新货。”" }
      ]
    },
    {
      events: [], items: [], action: "shop",
      lines: [
        { who: 'npc', text: "“欢迎光临！”" },
        { who: 'player', text: "“让我看看有什么好东西。”" }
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
        { who: 'npc', text: "“昨天夜里电闪雷鸣，小岛上突然出现了许多怪物。”" },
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
