// 公主的装备数据（可用 equipEditor.html 可视化编辑后保存覆盖本文件）
// window.ITEMS：装备数组，每件装备：
//   id     唯一标识（PRINCESS_GEAR / 存档 / 铁匠任务按 id 引用：d_princess、r_royal、w_broken、w_iron）
//   slot   部位：'head' 头饰 / 'dress' 长裙 / 'cape' 披风 / 'shoes' 鞋子 / 'weapon' 武器 / 'neck' 项链 / 'ring' 戒指
//   name   显示名；desc 说明（商店 / 暂停面板里显示）
//   hp     血量上限增减（颗心）；atk 攻击力增减；price 商人处售价（怪物碎片，0 = 非卖品）
//   fx     特殊效果标记（键名对应 game.js 的 recalc）：bubbles / thorns / thornRing / pray / wind / pegasus / ninja / windBlade / silver / trident / sweep / crystal / steel / cloak / bushi / ulti / stealth / shuriken / flame
//   icon   像素图标字符网格（字符对应 gfx.js 调色板，'.' 透明）
window.ITEMS = [
  {
    id: "h_tiara", slot: "head", name: "公主头冠",
    hp: 1, atk: 0, price: 250,
    desc: "公主日常佩戴的头冠，镶嵌着璀璨的蓝宝石 。（血量上限增加 1 颗心）",
    fx: {},
    icon: [
      '............',
      '............',
      '.k...kk...k.',
      'kyk.kyyk.kyk',
      'kyykybbykyyk',
      'kyyyybbyyyyk',
      'kyoyoyyoyoyk',
      'kkkkkkkkkkkk',
      '............',
      '............',
      '............',
      '............'
    ]
  },
  {
    id: "h_pearl", slot: "head", name: "珍珠头冠",
    hp: 0, atk: 0, price: 400,
    desc: "人鱼族的工匠制作的头冠，顶部镶嵌着5颗珍珠，似乎蕴含了微量的大海的魔力。（攻击时会产生泡泡）",
    fx: { bubbles: true },
    icon: [
      '............',
      '............',
      '............',
      '...w....w...',
      '..kwk..kwk..',
      '.kwkwkkwkwk.',
      '.kssssssssk.',
      '.kSssssssSk.',
      '..kkkkkkkk..',
      '............',
      '............',
      '............'
    ]
  },
  {
    id: "h_thorns", slot: "head", name: "荆冠",
    hp: 0, atk: 0, price: 500,
    desc: "受击时对周围敌人造成 1 点伤害",
    fx: { thorns: true },
    icon: [
      '............',
      '............',
      '..k...k...k.',
      '.kGk.kGk.kGk',
      '.kgGkgGkgGgk',
      'kgRgGggRGggk',
      'kGgRGkGgRGgk',
      '.kkkkkkkkkk.',
      '............',
      '............',
      '............',
      '............'
    ]
  },
  {
    id: "d_princess", slot: "dress", name: "公主长裙",
    hp: 1, atk: 0, price: 0,
    desc: "公主日常穿着的长裙，白色纱制的裙身上镶嵌宝石，边缘缝制金色的流苏。（血量上限增加 1 颗心）",
    fx: {},
    icon: [
      '............',
      '....kkkk....',
      '...kwwwwk...',
      '..kwlwwlwk..',
      '..kwwwwwwk..',
      '.koyyyyyyok.',
      '..kwswswsk..',
      '..kwswswsk..',
      '.kwswswswsk.',
      '.koyyyyyyok.',
      '..kkkkkkkk..',
      '............'
    ]
  },
  {
    id: "d_gorgeous", slot: "dress", name: "华丽长裙",
    hp: 2, atk: 0, price: 350,
    desc: "血量上限 +2 颗心",
    fx: {},
    icon: [
      '............',
      '...kkkkkk...',
      '..kwwllwwk..',
      '..kwlrblwk..',
      '.kwwlrrlwwk.',
      '.kooyyyyook.',
      '.kwwswwswwk.',
      'kwlswlswlswk',
      'kwswswswswsk',
      'kooyyyyyoook',
      '.kkkkkkkkkk.',
      '............'
    ]
  },
  {
    id: "d_blood", slot: "dress", name: "神衣·鲜血",
    hp: -1, atk: 2, price: 550,
    desc: "血量上限 −1 颗心 · 攻击力 +2",
    fx: {},
    icon: [
      '............',
      '....kkkk....',
      '...krrrrk...',
      '..krrRrrrk..',
      '..krrrrrrk..',
      '.koRRRRRRok.',
      '..krRrRrrk..',
      '..krrRrRrk..',
      '.kRrRrRrRrk.',
      '.koRRRRRRok.',
      '..kkkkkkkk..',
      '............'
    ]
  },
  {
    id: "d_nun", slot: "dress", name: "修女长裙",
    hp: 1, atk: 0, price: 650,
    desc: "血量上限 +1 颗心 · 技能「祈祷」：按住 E 蓄力 3 秒，消耗 5 点冲刺能量，回复 1 颗心",
    fx: { pray: true },
    icon: [
      '............',
      '....kkkk....',
      '...kddddk...',
      '..kdwwwwdk..',
      '.kwwwwwwwwk.',
      '.kddyyyyddk.',
      '.kdddyydddk.',
      '.kdddyydddk.',
      '.kdddyydddk.',
      '.kddddddddk.',
      '..kkkkkkkk..',
      '............'
    ]
  },
  {
    id: "c_forest", slot: "cape", name: "森林斗篷",
    hp: 0, atk: 0, price: 300,
    desc: "能理解森之一族的话语",
    fx: {},
    icon: [
      '............',
      '....kkkk....',
      '...kGggGk...',
      '..kGggggGk..',
      '.kGggngggGk.',
      '.kGgngnggGk.',
      'kGggnnggggGk',
      'kGgnggngggGk',
      'kGggngggggGk',
      'kGggggggggGk',
      '.kkkkkkkkkk.',
      '............'
    ]
  },
  {
    id: "c_cloak", slot: "cape", name: "隐身斗篷",
    hp: 0, atk: 0, price: 500,
    desc: "免疫敌人发射的弹丸",
    fx: { cloak: true },
    icon: [
      '............',
      '....kkkk....',
      '...kSeesk...',
      '..kSssssSk..',
      '.kSssesssSk.',
      '.kSssseesSk.',
      'kSssssesssSk',
      'kSseesssessk',
      'kSssssssssSk',
      'kSsesssessSk',
      '.kkkkkkkkkk.',
      '............'
    ]
  },
  {
    id: "c_wind", slot: "cape", name: "风刃披风",
    hp: 0, atk: 0, price: 550,
    desc: "冲刺伤害 +1",
    fx: { windBlade: true },
    icon: [
      '............',
      '....kkkk....',
      '...kbbbbk...',
      '..kbwbbbbk..',
      '.kbwbbwbbbk.',
      '.kbbwbbwbbk.',
      'kbwbbwbbbwbk',
      'kbbwbbwbbwbk',
      'kbwbbwbbbwbk',
      'kbbbbbwbbbbk',
      '.kkkkkkkkkk.',
      '............'
    ]
  },
  {
    id: "s_wind", slot: "shoes", name: "风之靴",
    hp: 0, atk: 0, price: 350,
    desc: "移动速度提升",
    fx: { wind: true },
    icon: [
      '............',
      '............',
      '....kkk.....',
      '...kwwwk....',
      '.eekwwlk....',
      'kebkwwwk....',
      '.kkkwwwwk...',
      '...kwwwwwkk.',
      '...klwwwwwwk',
      '...kkkkkkkkk',
      '............',
      '............'
    ]
  },
  {
    id: "s_pegasus", slot: "shoes", name: "飞马靴",
    hp: 0, atk: 0, price: 400,
    desc: "冲刺距离增加",
    fx: { pegasus: true },
    icon: [
      '............',
      '............',
      '....kkk.....',
      '...kwwwk....',
      '.yykwwlk....',
      'kyykwwwk....',
      '.kkkwwwwk...',
      '...kwwwwwkk.',
      '...kyywwwwwk',
      '...kkkkkkkkk',
      '............',
      '............'
    ]
  },
  {
    id: "s_ninja", slot: "shoes", name: "忍者鞋",
    hp: 0, atk: 0, price: 450,
    desc: "空中冲刺也能命中地面上的敌人",
    fx: { ninja: true },
    icon: [
      '............',
      '............',
      '....kkk.....',
      '...kdddk....',
      '.rrkddrk....',
      'krrkdddk....',
      '.kkkddddk...',
      '...kdddddkk.',
      '...krrdddddk',
      '...kkkkkkkkk',
      '............',
      '............'
    ]
  },
  {
    id: "w_broken", slot: "weapon", name: "破损铁枪",
    hp: 0, atk: 1, price: 0,
    desc: "护卫骑士佩戴的铁枪，在战斗中破损了，枪身布满了裂纹，枪头也折断了。（攻击力 +1）",
    fx: {},
    icon: [
      '............',
      '............',
      '...k........',
      '...Sk.......',
      '....Ek......',
      '....ksEksSk.',
      '.....Eksskkk',
      '.....ksskkk.',
      '.....ssktk..',
      '.....skkktk.',
      '.....kkk.ktk',
      '......k...k.'
    ]
  },
  {
    id: "w_iron", slot: "weapon", name: "铁枪",
    hp: 0, atk: 2, price: 200,
    desc: "护卫骑士佩戴的铁枪，经过小岛铁匠的修复，已经恢复了锋芒。（攻击力 +2）",
    fx: {},
    icon: [
      '.k..........',
      'kwk.........',
      '.kwk........',
      '..ksk.......',
      '...ksk......',
      '....ksSkssk.',
      '.....Sksskkk',
      '.....ksskkk.',
      '.....ssktk..',
      '.....skkktk.',
      '.....kkk.ktk',
      '......k...k.'
    ]
  },
  {
    id: "w_silver", slot: "weapon", name: "银枪",
    hp: 0, atk: 2, price: 450,
    desc: "攻击力 +2 · 对不死类敌人（巨汉、魔眼）额外 +2 伤害",
    fx: { silver: true },
    icon: [
      '.k..........',
      'kwk..y......',
      '.kwk...y....',
      '..ksk.......',
      '...ksk......',
      '.y..ksSkssk.',
      '.....sbbskkk',
      '..y..kbbkkk.',
      '.....ssktk..',
      '.....skkktk.',
      '.....kkk.ktk',
      '......k...k.'
    ]
  },
  {
    id: "w_sharp", slot: "weapon", name: "锋利铁枪",
    hp: 0, atk: 3, price: 600,
    desc: "攻击力 +3",
    fx: {},
    icon: [
      '.k..........',
      'kwk.........',
      '.kwk........',
      'w.kwk.......',
      '.w.kwk......',
      '..w.ksSkssk.',
      '.....SRRskkk',
      '.....kRRkkk.',
      '.....ssktk..',
      '.....skkktk.',
      '.....kkk.ktk',
      '......k...k.'
    ]
  },
  {
    id: "w_trident", slot: "weapon", name: "三叉戟",
    hp: 0, atk: 2, price: 500,
    desc: "攻击力 +2 · 可以行走在水面上",
    fx: { trident: true },
    icon: [
      '...ks.......',
      '.k..ss......',
      '..w..ss.....',
      'k..w..sk....',
      'ss..w.s.....',
      '.ss..s.k....',
      '..sss.t.k...',
      '...k.k.t.k..',
      '......k.t.k.',
      '.......k.t.k',
      '........k.t.',
      '.........k..'
    ]
  },
  {
    id: "w_glaive", slot: "weapon", name: "单刃枪",
    hp: 0, atk: 2, price: 700,
    desc: "攻击力 +2 · 普通攻击变为「横劈」：消耗 1 点冲刺能量，攻击力再 +2（能量不足时为普通突刺）",
    fx: { sweep: true },
    icon: [
      '.k..........',
      'kwk.........',
      '.kwk........',
      '..wwk.......',
      '..wwwk......',
      '...wwsSkssk.',
      '.....Sksskkk',
      '.....ksskkk.',
      '.....ssktk..',
      '.....skkktk.',
      '.....kkk.ktk',
      '......k...k.'
    ]
  },
  {
    id: "n_royal", slot: "neck", name: "皇家项链",
    hp: 1, atk: 0, price: 300,
    desc: "皇室日常佩戴的项链，镶嵌着璀璨的蓝宝石 。（血量上限增加 1 颗心）",
    fx: {},
    icon: [
      '............',
      '..kk....kk..',
      '.kyk....kyk.',
      '.kyk.kk.kyk.',
      '..kykyykyk..',
      '...kykkyk...',
      '....kyyk....',
      '....kyyk....',
      '...kybbyk...',
      '...kybbyk...',
      '....kyyk....',
      '............'
    ]
  },
  {
    id: "n_crystal", slot: "neck", name: "结晶项链",
    hp: 0, atk: 0, price: 450,
    desc: "冲刺击杀敌人额外获得 1 点冲刺能量",
    fx: { crystal: true },
    icon: [
      '............',
      '..kk....kk..',
      '.ksk....ksk.',
      '.ksk.kk.ksk.',
      '..kskbbksk..',
      '...ksbbsk...',
      '....kbBk....',
      '....kbBk....',
      '...kbBBbk...',
      '...kbBBbk...',
      '....kkkk....',
      '............'
    ]
  },
  {
    id: "n_flame", slot: "neck", name: "火焰挂坠",
    hp: 0, atk: 0, price: 500,
    desc: "蕴含火之力的挂坠，那颗宝石传说是火神之血的结晶。（按E释放技能「火焰弹」，消耗1点冲刺能量）",
    fx: { flame: true },
    icon: [
      '............',
      '..kk....kk..',
      '.ksk....ksk.',
      '.ksk.kk.ksk.',
      '..kskrrksk..',
      '...ksrrsk...',
      '....krrk....',
      '...krooyk...',
      '..krooyyrk..',
      '..kroywyrk..',
      '..krrRrRrk..',
      '...kkkkkk...'
    ]
  },
  {
    id: "n_steel", slot: "neck", name: "钢铁之心",
    hp: 3, atk: 0, price: 800,
    desc: "血量上限 +3 颗心 · 无法使用普通攻击 · 冲刺不造成伤害 · 每 15 秒回复 1 颗心",
    fx: { steel: true },
    icon: [
      '............',
      '............',
      '..kkk..kkk..',
      '.kssSkkSssk.',
      'kswsssssssSk',
      'ksssssssSSsk',
      'ksssssssSSsk',
      '.kssssssSSk.',
      '..kssssSSk..',
      '...kssSSk...',
      '....kSSk....',
      '.....kk.....'
    ]
  },
  {
    id: "r_royal", slot: "ring", name: "皇家戒指",
    hp: 1, atk: 0, price: 0,
    desc: "皇室日常佩戴的戒指，镶嵌着璀璨的蓝宝石 。（血量上限增加 1 颗心）",
    fx: {},
    icon: [
      '............',
      '............',
      '.....kk.....',
      '....kbbk....',
      '....kbwk....',
      '...kkbbkk...',
      '..kyk..kyk..',
      '.kyk....kyk.',
      '.kyk....kyk.',
      '.kyk....kyk.',
      '..kyk..kyk..',
      '...kkkkkk...'
    ]
  },
  {
    id: "r_thorn", slot: "ring", name: "荆棘戒指",
    hp: -1, atk: 0, price: 400,
    desc: "血量上限 −1 颗心 · 佩戴荆冠时荆棘伤害 +3",
    fx: { thornRing: true },
    icon: [
      '............',
      '....k..k....',
      '...kgk.kgk..',
      '..kkgkkkgkk.',
      '.kgGk..kGgk.',
      '.kgk....kgk.',
      '.kGk....kGk.',
      '.kgk....kgk.',
      '.kgk....kgk.',
      '..kgk..kgk..',
      '..kGkkkkGk..',
      '...kkkkkk...'
    ]
  },
  {
    id: "r_power", slot: "ring", name: "力量指环",
    hp: 0, atk: 1, price: 450,
    desc: "攻击力 +1",
    fx: {},
    icon: [
      '............',
      '............',
      '.....kk.....',
      '....krrk....',
      '....krwk....',
      '...kkrrkk...',
      '..kok..kok..',
      '.kyk....kyk.',
      '.kyk....kyk.',
      '.kyk....kyk.',
      '..kyk..kyk..',
      '...kkkkkk...'
    ]
  },
  {
    id: "r_bushido", slot: "ring", name: "武士道指环",
    hp: 0, atk: 0, price: 700,
    desc: "受击瞬间按下左键：免疫该次伤害并释放「十字斩」（伤害 = 攻击力 + 2）",
    fx: { bushi: true },
    icon: [
      '..k......k..',
      '..kwk..kwk..',
      '...kwkkwk...',
      '....kwwk....',
      '...kkwwkk...',
      '..kdk..kdk..',
      '.ksk....ksk.',
      '.ksk....ksk.',
      '.ksk....ksk.',
      '.ksk....ksk.',
      '..ksk..ksk..',
      '...kkkkkk...'
    ]
  },
  {
    id: "r_ultimate", slot: "ring", name: "终极戒指",
    hp: 0, atk: 0, price: 900,
    desc: "按 Q 释放「终结突刺」：消耗 5 点冲刺能量，伤害 = 攻击力 × 2",
    fx: { ulti: true },
    icon: [
      '............',
      '.....kk.....',
      '....kmmk....',
      '...kmwwmk...',
      '...kmwwmk...',
      '...kkmmkk...',
      '..kyk..kyk..',
      '.kyk....kyk.',
      '.kyk....kyk.',
      '.kyk....kyk.',
      '..kyk..kyk..',
      '...kkkkkk...'
    ]
  }
];
