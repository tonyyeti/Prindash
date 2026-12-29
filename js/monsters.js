// 怪物数据（可用 monsterEditor.html 可视化编辑后保存覆盖本文件）
// window.MONSTERS：怪物数组，每个怪物：
//   id      唯一标识（地图 campTypes 里写的就是它）
//   name    显示名
//   ai      行为模板：'hop' 追击·蹦跳  /  'brute' 追击·蓄力冲撞  /  'wasp' 悬停·蓄力俯冲  /  'eye' 保持距离·远程弹幕  /  'knight' 追击·蓄力挥砍  /  'caster' 保持中距离·咏唱环形弹幕  /  'lunge' 追击·蓄力突刺  /  'bomber' 贴近·自爆  /  'shield' 举盾推进·盾击
//   sw, sh  精灵画布尺寸（宽 × 高，像素格）；frames 里每帧都是 sw × sh 的字符网格
//   frames  动画帧：字符对应 gfx.js 的调色板（k 黑 w 白 l 肤 s 银 S 灰 b 蓝 … '.' 透明）
//   params  参数：hp 生命 / speed 速度 / dmg 接触伤害 / kb 被击退系数 / hz 身体 z 区间高度 /
//           zBase 悬浮基准高度 / air 是否空中敌人（只能空中冲刺命中）/ aggro 仇恨半径 / xp 掉落怪物碎片 /
//           w,h 受击与碰撞体积 / undead 是否不死类（银枪额外伤害）
(window.MONSTERS = window.MONSTERS || []);
window.MONSTERS.length = 0;
window.MONSTERS.push({
  id: 'slime',
  name: '史莱姆',
  ai: 'hop',
  sw: 14, sh: 11,
  params: { hp: 2, speed: 34, dmg: 1, kb: 1, hz: 10, zBase: 0, air: false, aggro: 80, xp: 1, w: 12, h: 7, undead: false },
  frames: [
    [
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
    ],
    [
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '...kkkkkkkk...',
      '.kknnnnnnnnkk.',
      'knnknnnnknnnnk',
      'knnnnnnnnnnngk',
      'kgnnnnnngggggk',
      '.kkkkkkkkkkkk.'
    ]
  ]
});
window.MONSTERS.push({
  id: 'brute',
  name: '巨汉',
  ai: 'brute',
  sw: 16, sh: 16,
  params: { hp: 4, speed: 21, dmg: 2, kb: 0.3, hz: 18, zBase: 0, air: false, aggro: 88, xp: 4, w: 12, h: 9, undead: true },
  frames: [
    [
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
      'krrkrrrrrrrrkrrk',
      'kkk.kRRRRRRk.kkk',
      '....kRRkkRRk....',
      '....kRRkkRRk....',
      '....kkk..kkk....'
    ],
    [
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
      'krrkrrrrrrrrkrrk',
      'kkk.kRRRRRRk.kkk',
      '....kRRkkRRk....',
      '...kkRRkkRRkk...',
      '...kkk....kkk...'
    ]
  ]
});
window.MONSTERS.push({
  id: 'wasp',
  name: '黄蜂',
  ai: 'wasp',
  sw: 12, sh: 8,
  params: { hp: 2, speed: 50, dmg: 1, kb: 1.1, hz: 8, zBase: 26, air: true, aggro: 96, xp: 2, w: 10, h: 6, undead: false },
  frames: [
    [
      '.kk......kk.',
      'kwwk.kk.kwwk',
      'kwwwkrrkwwwk',
      '.kwwkyykwwk.',
      '..kkyyookk..',
      '...koyyok...',
      '....kkkk....',
      '.....kk.....'
    ],
    [
      '.....kk.....',
      '.kk......kk.',
      '.kwk.kk.kwk.',
      'kwwwkrrkwwwk',
      '.kwwkyykwwk.',
      '..kkyyookk..',
      '...koyyok...',
      '....kkkk....'
    ]
  ]
});
window.MONSTERS.push({
  id: 'eye',
  name: '魔眼',
  ai: 'eye',
  sw: 12, sh: 12,
  params: { hp: 2, speed: 34, dmg: 1, kb: 0.8, hz: 10, zBase: 20, air: true, aggro: 100, xp: 2, w: 10, h: 8, undead: true },
  frames: [
    [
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
    ],
    [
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
    ]
  ]
});
// —— 小岛（沙滩 / 海岸）——
window.MONSTERS.push({
  id: 'crab',
  name: '寄居蟹',
  ai: 'hop',
  sw: 16, sh: 12,
  params: { hp: 3, speed: 30, dmg: 1, kb: 0.9, hz: 10, zBase: 0, air: false, aggro: 84, xp: 2, w: 14, h: 7, undead: false },
  frames: [
    [
      '..kk........kk..',
      '.krrk......krrk.',
      '.krrk.kkkk.krrk.',
      '.krrkrrrrrrkrrk.',
      '..kkrrrrrrrrkk..',
      '..krrkrrrrkrrk..',
      '..krrrrrrrrrrk..',
      '..krrrRRRRrrrk..',
      '...kkrrrrrrkk...',
      '..k.k.kkkk.k.k..',
      '................',
      '................'
    ],
    [
      '................',
      '................',
      '................',
      '..kk........kk..',
      '.krrk.kkkk.krrk.',
      '.krrkrrrrrrkrrk.',
      '..kkrrrrrrrrkk..',
      '..krrkrrrrkrrk..',
      '..krrrrrrrrrrk..',
      '..kkrrRRRRrrkk..',
      '..k.k.k..k.k.k..',
      '.k...k....k...k.'
    ]
  ]
});
window.MONSTERS.push({
  id: 'gull',
  name: '海鸥',
  ai: 'wasp',
  sw: 16, sh: 10,
  params: { hp: 2, speed: 52, dmg: 1, kb: 1.1, hz: 10, zBase: 28, air: true, aggro: 100, xp: 2, w: 14, h: 6, undead: false },
  frames: [
    [
      '.kk..........kk.',
      '.kwk........kwk.',
      'kwwk..kkkk..kwwk',
      'kwwkkkwwwwkkkwwk',
      '.kwwkwwwwwwkwwk.',
      '..kkkwkwwkwkkk..',
      '....kwwyywwk....',
      '....kwwwwwwk....',
      '.....kkwwkk.....',
      '....kyk..kyk....'
    ],
    [
      '................',
      '.....kkkkkk.....',
      '.kkkkkwwwwkkkkk.',
      'kwwwwkwwwwkwwwwk',
      'kwwwkwwwwwwkwwwk',
      '.kkkkwkwwkwkkkk.',
      '....kwwyywwk....',
      '....kwwwwwwk....',
      '.....kkwwkk.....',
      '....kyk..kyk....'
    ]
  ]
});
// —— 森林 ——
window.MONSTERS.push({
  id: 'mushroom',
  name: '毒蘑菇',
  ai: 'hop',
  sw: 14, sh: 12,
  params: { hp: 2, speed: 32, dmg: 1, kb: 1, hz: 11, zBase: 0, air: false, aggro: 78, xp: 1, w: 12, h: 7, undead: false },
  frames: [
    [
      '....kkkkkk....',
      '..kkmmmmmmkk..',
      '.kmmnnmmnnmmk.',
      'kmmnnnmmnnnmmk',
      'kmmmmmnnmmmmmk',
      'kmmnnmmmmnnmmk',
      '.kkmmmmmmmmkk.',
      '...kllllllk...',
      '...klkllklk...',
      '...kllllllk...',
      '...kkllllkk...',
      '..............'
    ],
    [
      '..............',
      '..............',
      '..............',
      '...kkkkkkkk...',
      '.kkmmmmmmmmkk.',
      'kmmnnmmmnnmmmk',
      'kmmmnnmmnnmmmk',
      'kmmmmmnnmmmmmk',
      '.kkmmmmmmmmkk.',
      '...klkllklk...',
      '..kllllllllk..',
      '.kkkkkkkkkkkk.'
    ]
  ]
});
window.MONSTERS.push({
  id: 'treant',
  name: '树精',
  ai: 'brute',
  sw: 16, sh: 20,
  params: { hp: 5, speed: 20, dmg: 2, kb: 0.4, hz: 20, zBase: 0, air: false, aggro: 84, xp: 5, w: 14, h: 12, undead: false },
  frames: [
    [
      '.....kkkkkk.....',
      '...kkggggggkk...',
      '..kggggggggggk..',
      '.kggnnggggggnnk.',
      '.kggggggggggggk.',
      'kggnnggggggnnggk',
      'kggggggggggggggk',
      '.kkggggggggggkk.',
      '...kkkggggkkk...',
      '.....kTTTTk.....',
      '....kTTTTTTk....',
      '..kkkTTTTTTkkk..',
      '.kTTkTTTTTTkTTk.',
      'kTTTkTTTTTTkTTTk',
      '....kTkTTkTk....',
      '....kTTkkTTk....',
      '....kTTTTTTk....',
      '....kTTTTTTk....',
      '....kTTkkTTk....',
      '...kTTk..kTTk...'
    ],
    [
      '.....kkkkkk.....',
      '...kkggggggkk...',
      '..kggggggggggk..',
      '.kggnnggggggnnk.',
      '.kggggggggggggk.',
      'kggnnggggggnnggk',
      'kggggggggggggggk',
      '.kkggggggggggkk.',
      '...kkkggggkkk...',
      '.....kTTTTk.....',
      'kk..kTTTTTTk..kk',
      'kTTkkTTTTTTkkTTk',
      '.kTTkTTTTTTkTTk.',
      '..kkkTTTTTTkkk..',
      '....kTkTTkTk....',
      '....kTTkkTTk....',
      '....kTTTTTTk....',
      '....kTTTTTTk....',
      '...kTTTkkTTTk...',
      '..kTTk....kTTk..'
    ]
  ]
});
// —— 山洞 ——
window.MONSTERS.push({
  id: 'bat',
  name: '蝙蝠',
  ai: 'wasp',
  sw: 16, sh: 10,
  params: { hp: 2, speed: 54, dmg: 1, kb: 1.1, hz: 10, zBase: 24, air: true, aggro: 96, xp: 2, w: 14, h: 6, undead: false },
  frames: [
    [
      'kk............kk',
      'kPk..kkkkkk..kPk',
      'kPPk.kppppk.kPPk',
      'kPppkppppppkppPk',
      '.kPpkprpprpkPpk.',
      '..kkkppppppkkk..',
      '....kpwwwwpk....',
      '.....kppppk.....',
      '......kppk......',
      '......kkkk......'
    ],
    [
      '.....kkkkkk.....',
      '.kk..kppppk..kk.',
      'kPPkkppppppkkPPk',
      'kPpPkprpprpkPpPk',
      '.kPpPkppppkPpPk.',
      '..kkkkppppkkkk..',
      '....kpwwwwpk....',
      '.....kppppk.....',
      '......kppk......',
      '......kkkk......'
    ]
  ]
});
window.MONSTERS.push({
  id: 'golem',
  name: '石魔',
  ai: 'brute',
  sw: 16, sh: 18,
  params: { hp: 6, speed: 18, dmg: 2, kb: 0.3, hz: 18, zBase: 0, air: false, aggro: 86, xp: 6, w: 14, h: 11, undead: false },
  frames: [
    [
      '...kkkkkkkkkk...',
      '..kSSSSSSSSSSk..',
      '.kSSSSSSSSSSSSk.',
      '.kSSrrSSSSrrSSk.',
      '.kSSSSkkkkSSSSk.',
      '..kSSSSSSSSSSk..',
      'kk.kGGGGGGGGk.kk',
      'kSk.kSSSSSSk.kSk',
      'kSSkkSSSSSSkkSSk',
      'kSSSkSSSSSSkSSSk',
      '.kSSkGGGGGGkSSk.',
      '.kSSkSSSSSSkSSk.',
      '..kkkSSSSSSkkk..',
      '....kSSSSSSk....',
      '....kSSSSSSk....',
      '....kSSkkSSk....',
      '....kSSkkSSk....',
      '..kSSSk..kSSSk..'
    ],
    [
      '...kkkkkkkkkk...',
      '..kSSSSSSSSSSk..',
      '.kSSSSSSSSSSSSk.',
      '.kSSrrSSSSrrSSk.',
      '.kSSSSkkkkSSSSk.',
      '..kSSSSSSSSSSk..',
      'kk.kGGGGGGGGk.kk',
      'kSkkSSSSSSSSkkSk',
      'kSSkSSSSSSSSkSSk',
      'kSSkSSSSSSSSkSSk',
      'kkSkGGGGGGGGkSkk',
      '.kkkSSSSSSSSkkk.',
      '...kSSSSSSSSk...',
      '...kSSSSSSSSk...',
      '...kSSSkkSSSk...',
      '...kSSSkkSSSk...',
      '..kSSSk..kSSSk..',
      '..kSSk....kSSk..'
    ]
  ]
});
// —— 修道院 ——
window.MONSTERS.push({
  id: 'monk',
  name: '堕落修士',
  ai: 'eye',
  sw: 14, sh: 16,
  params: { hp: 3, speed: 34, dmg: 1, kb: 0.8, hz: 14, zBase: 22, air: true, aggro: 100, xp: 3, w: 12, h: 10, undead: true },
  frames: [
    [
      '....kkkkkk....',
      '..kkPPPPPPkk..',
      '.kPPPPPPPPPPk.',
      '.kPPPllllPPPk.',
      '.kPPlrllrlPPk.',
      '.kPPllllllPPk.',
      '.kPPPPppPPPPk.',
      'kPPPkppppkPPPk',
      '.kPPPkyykPPPk.',
      '.kPPPkyykPPPk.',
      '.kPPPPppPPPPk.',
      '..kPPPppPPPk..',
      '..kPPPPPPPPk..',
      '...kPPppPPk...',
      '..kPPP..PPPk..',
      '..kk.k..k.kk..'
    ],
    [
      '....kkkkkk....',
      '..kkPPPPPPkk..',
      '.kPPPPPPPPPPk.',
      '.kPPPllllPPPk.',
      '.kPPlrllrlPPk.',
      '.kPPllllllPPk.',
      '.kPPPPppPPPPk.',
      'kPPPkooyokPPPk',
      '.kPPPkyokPPPk.',
      '.kPPPkookPPPk.',
      '.kPPPPppPPPPk.',
      '..kPPPppPPPk..',
      '..kPPPPPPPPk..',
      '...kPPppPPk...',
      '.kPPPP..PPPPk.',
      '.kk.k....k.kk.'
    ]
  ]
});
window.MONSTERS.push({
  id: 'gargoyle',
  name: '石像鬼',
  ai: 'wasp',
  sw: 16, sh: 12,
  params: { hp: 4, speed: 46, dmg: 2, kb: 0.8, hz: 14, zBase: 24, air: true, aggro: 98, xp: 4, w: 14, h: 7, undead: false },
  frames: [
    [
      'kk............kk',
      'kEk.kk....kk.kEk',
      'kESkkSSSSSSkkSEk',
      'kESkSrSSSSrSkSEk',
      '.kEkSSSSSSSSkEk.',
      '..kkkSkkkkSkkk..',
      '...kkSSSSSSkk...',
      '....kSSSSSSk....',
      '...kSSSSSSSSk...',
      '...kSSSSSSSSk...',
      '...kSSSkkSSSk...',
      '..kSSSk..kSSSk..'
    ],
    [
      '................',
      '....kk....kk....',
      'kk..kSSSSSSk..kk',
      'kEkkSSrSSrSSkkEk',
      'kESkSSSSSSSSkSEk',
      '.kEkkSkkkkSkkEk.',
      '..kkkSSSSSSkkk..',
      '....kSSSSSSk....',
      '...kSSSSSSSSk...',
      '...kSSSSSSSSk...',
      '...kSSSkkSSSk...',
      '..kSSSk..kSSSk..'
    ]
  ]
});
// —— 钢铁堡垒 ——
window.MONSTERS.push({
  id: 'clockwork',
  name: '发条卫兵',
  ai: 'hop',
  sw: 14, sh: 14,
  params: { hp: 4, speed: 36, dmg: 1, kb: 0.7, hz: 13, zBase: 0, air: false, aggro: 88, xp: 3, w: 12, h: 8, undead: false },
  frames: [
    [
      '....kkkkkk....',
      '...kyyyyyyk...',
      '..kyoyyyyoyk..',
      '..kyyyyyyyyk..',
      '..kykyyyykyk..',
      '..kyykkkkyyk..',
      '.kkSSSSSSSSkk.',
      'kSSkSbyybSkSSk',
      'kSSkSbyybSkSSk',
      '.kSkSSSSSSkSk.',
      '..kkkSSSSkkk..',
      '...kk.kk.kk...',
      '..............',
      '..............'
    ],
    [
      '..............',
      '....kkkkkk....',
      '...kyyyyyyk...',
      '..kyoyyyyoyk..',
      '..kykyyyykyk..',
      '..kyykkkkyyk..',
      '.kkSSSSSSSSkk.',
      'kSSkSbyybSkSSk',
      'kSSkSbyybSkSSk',
      '.kSkSSSSSSkSk.',
      '..kkkSSSSkkk..',
      '...kSSkkSSk...',
      '...kSSkkSSk...',
      '..kSSk..kSSk..'
    ]
  ]
});
window.MONSTERS.push({
  id: 'turret',
  name: '炮台眼',
  ai: 'eye',
  sw: 16, sh: 14,
  params: { hp: 4, speed: 26, dmg: 1, kb: 0.6, hz: 12, zBase: 22, air: true, aggro: 110, xp: 4, w: 14, h: 8, undead: false },
  frames: [
    [
      '...kkkkkkkkkk...',
      '..kSSSSSSSSSSk..',
      '.kSSSSSSSSSSSSk.',
      'kSSkkkkkkkkkkSSk',
      'kSkkooyyyyookSSk',
      'kSkoyyyrryyyoSSk',
      'kSkoyyrkkryyoSSk',
      'kSkoyyyrryyyoSSk',
      'kSkkoyyyyyyokSSk',
      'kSSkkkkkkkkkkSSk',
      '.kSSSSSSSSSSSSk.',
      '..kSSSSSSSSSSk..',
      '...kkkkkkkkkk...',
      '....kyk..kyk....'
    ],
    [
      '...kkkkkkkkkk...',
      '..kSSSSSSSSSSk..',
      '.kSSSSSSSSSSSSk.',
      'kSSkkkkkkkkkkSSk',
      'kSkkooyyyyookSSk',
      'kSkoyyyrryyyoSSk',
      'kSkoyyrRRryyoSSk',
      'kSkoyyyrryyyoSSk',
      'kSkkoyyyyyyokSSk',
      'kSSkkkkkkkkkkSSk',
      '.kSSSSSSSSSSSSk.',
      '..kSSSSSSSSSSk..',
      '...kkkkkkkkkk...',
      '...kyyk..kyyk...'
    ]
  ]
});
// —— 黑暗城堡 ——
window.MONSTERS.push({
  id: 'skeleton',
  name: '骷髅兵',
  ai: 'hop',
  sw: 14, sh: 16,
  params: { hp: 3, speed: 34, dmg: 1, kb: 0.9, hz: 15, zBase: 0, air: false, aggro: 86, xp: 2, w: 12, h: 10, undead: true },
  frames: [
    [
      '....kkkkkk....',
      '...kwwwwwwk...',
      '..kwwwwwwwwk..',
      '..kwkkwwkkwk..',
      '..kwwwwwwwwk..',
      '...kwkkkkwk...',
      '....kkwwkk....',
      '.kkwwwwwwwwkk.',
      'kwkwwkwwkwwkwk',
      'kwkwwwwwwwwkwk',
      '.kkwwkwwkwwkk.',
      '...kwwwwwwk...',
      '...kwwkkwwk...',
      '...kwk..kwk...',
      '..kkk....kkk..',
      '..............'
    ],
    [
      '..............',
      '....kkkkkk....',
      '...kwwwwwwk...',
      '..kwwwwwwwwk..',
      '..kwkkwwkkwk..',
      '...kwkkkkwk...',
      '....kkwwkk....',
      '.kkwwwwwwwwkk.',
      'kwkwwkwwkwwkwk',
      'kwkwwwwwwwwkwk',
      '.kkwwkwwkwwkk.',
      '...kwwwwwwk...',
      '...kwwkkwwk...',
      '...kwk..kwk...',
      '...kwk..kwk...',
      '..kkk....kkk..'
    ]
  ]
});
window.MONSTERS.push({
  id: 'darkknight',
  name: '黑骑士',
  ai: 'knight',
  sw: 14, sh: 25,
  params: { hp: 6, speed: 24, dmg: 2, kb: 0.35, hz: 19, zBase: 0, air: false, aggro: 96, xp: 6, w: 14, h: 12, undead: true },
  frames: [
    [
      '..............',
      '............s.',
      '............s.',
      '............s.',
      '....p..p....d.',
      '...PddddP...d.',
      '...PddddP..SSS',
      '...PPPPPP...d.',
      '...kokkok...d.',
      '...PPPPPP...d.',
      '...PPPPPP...d.',
      'BBPddddddPBBd.',
      'BBPddBBddPBBd.',
      'BBPddBBddPBBd.',
      'kkPddBBddP..d.',
      'kkPddBBddP..d.',
      'kkTTTTTTTT..d.',
      'kkPPPPPPPP..d.',
      'kkPPPPPPPP..d.',
      '..kkk..kkk..d.',
      '..kkk..kkk..d.',
      '..kkk..kkk..d.',
      '..kkk..kkk..d.',
      '..ddd..ddd..d.',
      '............d.'
    ],
    [
      '............s.',
      '............s.',
      '............s.',
      '....p..p....d.',
      '...PddddP...d.',
      '...PddddP..SSS',
      '...PPPPPP...d.',
      '...kokkok...d.',
      '...PPPPPP...d.',
      '...PPPPPP...d.',
      'BBPddddddPBBd.',
      'BBPddBBddPBBd.',
      'BBPddBBddPBBd.',
      'kkPddBBddP..d.',
      'kkPddBBddP..d.',
      'kkTTTTTTTT..d.',
      'kkPPPPPPPP..d.',
      'kkPPPPPPPP..d.',
      '..kkk..kkk..d.',
      '..kkk..kkk..d.',
      '..kkk..kkk..d.',
      '..kkk..kkk..d.',
      '..ddd..ddd..d.',
      '............d.',
      '..............'
    ]
  ]
});
// —— 森林 ——
window.MONSTERS.push({
  id: 'wolf',
  name: '林狼',
  ai: 'lunge',
  sw: 16, sh: 12,
  params: { hp: 3, speed: 46, dmg: 2, kb: 0.9, hz: 11, zBase: 0, air: false, aggro: 92, xp: 3, w: 14, h: 8, undead: false },
  frames: [
    [
      '..kk........kk..',
      '.kSSk......kSSk.',
      '.kSEdkkkkkkdESk.',
      '..kddddddddddk..',
      '..kdrddddddrrk..',
      '..kddddddddddk..',
      '..kddkwwwwkddk..',
      '...kdkwwwwkdk...',
      '..kSSSSSSSSSSk..',
      '.kSSkSSSSSSkSSk.',
      '.kSk.kSSSSk.kSk.',
      '..kk..kSSk..kk..'
    ],
    [
      '................',
      '..kk........kk..',
      '.kSSk......kSSk.',
      '.kSEdkkkkkkdESk.',
      '..kddddddddddk..',
      '..kdrddddddrrk..',
      '..kddkwwwwkddk..',
      '..kkSSSSSSSSkk..',
      '.kSSkSSSSSSkSSk.',
      '.kSSkkSSSSkkSSk.',
      '..kk.kSSSSk.kk..',
      '.....kkkkkk.....'
    ]
  ]
});
window.MONSTERS.push({
  id: 'sporepod',
  name: '孢囊怪',
  ai: 'bomber',
  sw: 14, sh: 12,
  params: { hp: 2, speed: 42, dmg: 2, kb: 1, hz: 11, zBase: 0, air: false, aggro: 88, xp: 3, w: 12, h: 8, undead: false },
  frames: [
    [
      '....kkkkkk....',
      '..kknnnnnnkk..',
      '.knnynnnnynnk.',
      '.knnnnynnnnnnk',
      'knnnoonnnnoonk',
      'knnoonGGoonnnk',
      'knnonGGGGnonnk',
      '.knnGgGGgGnnk.',
      '..kkGggggGkk..',
      '...kGk..kGk...',
      '...kGk..kGk...',
      '...kkk..kkk...'
    ],
    [
      '....kkkkkk....',
      '..kknnnnnnkk..',
      '.knnynnnnynnk.',
      'knnnnynnnnnnnk',
      'knnoonnnnooonk',
      'knnooGGooGoonk',
      'knnonGGGGnonnk',
      'knnoGgGGgGonnk',
      '.kknGggggGnkk.',
      '..kkGk..kGkk..',
      '..kGk....kGk..',
      '..kkk....kkk..'
    ]
  ]
});
// —— 山洞 ——
window.MONSTERS.push({
  id: 'spider',
  name: '洞穴蛛',
  ai: 'lunge',
  sw: 14, sh: 10,
  params: { hp: 2, speed: 42, dmg: 1, kb: 1, hz: 9, zBase: 0, air: false, aggro: 88, xp: 2, w: 12, h: 7, undead: false },
  frames: [
    [
      '.k..........k.',
      '..k...pp...k..',
      '..kk.kPPk.kk..',
      '...kkPPPPkk...',
      '..kPrPPPPrPk..',
      '..kPPkPPkPPk..',
      '..kPPkwwkPPk..',
      '...kPPPPPPk...',
      '..k.kPPPPk.k..',
      '.k...kkkk...k.'
    ],
    [
      '..............',
      '.k..........k.',
      '..k...pp...k..',
      '..kk.kPPk.kk..',
      '...kkPPPPkk...',
      '..kPrPPPPrPk..',
      '..kPPkwwkPPk..',
      '...kPPPPPPk...',
      '...kkPPPPkk...',
      '....kkkkkk....'
    ]
  ]
});
window.MONSTERS.push({
  id: 'crystal',
  name: '晶簇妖',
  ai: 'caster',
  sw: 12, sh: 14,
  params: { hp: 3, speed: 22, dmg: 1, kb: 0.5, hz: 14, zBase: 0, air: false, aggro: 100, xp: 4, w: 12, h: 10, undead: false },
  frames: [
    [
      '.....kk.....',
      '....kwwk....',
      '....kwbk....',
      '...kwwbbk...',
      '.kkkwbbbbkk.',
      '.kwwbbbmbbk.',
      '.kwbbbbmbbk.',
      '.kbbbmmmbBk.',
      '..kbbmmmBBk.',
      '..kbBmBBBBk.',
      '..kbBBBBBBk.',
      '...kbBBBBk..',
      '...kBBBBk...',
      '....kkkk....'
    ],
    [
      '.....kk.....',
      '....kwwk....',
      '...kwwbbk...',
      '...kwbbbk...',
      '.kkkwbbbbkk.',
      '.kwwbbwbbbk.',
      '.kwbbbwwbbk.',
      '.kbbbwwwbBk.',
      '..kbbwwwBBk.',
      '..kbBwBBBBk.',
      '..kbBBBBBBk.',
      '...kbBBBBk..',
      '...kBBBBk...',
      '....kkkk....'
    ]
  ]
});
// —— 修道院 ——
window.MONSTERS.push({
  id: 'chorister',
  name: '唱诗幽魂',
  ai: 'caster',
  sw: 12, sh: 14,
  params: { hp: 3, speed: 24, dmg: 1, kb: 0.7, hz: 14, zBase: 0, air: false, aggro: 104, xp: 4, w: 12, h: 10, undead: true },
  frames: [
    [
      '...kkkkkk...',
      '..kwwwwwwk..',
      '.kwwwwwwwwk.',
      '.kwkkwwkkwk.',
      '.kwkkwwkkwk.',
      '.kwwwwwwwwk.',
      '.kwwwkkwwwk.',
      '.kwwkkkkwwk.',
      '.kwwwkkwwwk.',
      'kwEwwwwwwEwk',
      'kwEEwwwwEEwk',
      '.kwEEwwEEwk.',
      '..kwEEEEwk..',
      '.kwk.kk.kwk.'
    ],
    [
      '............',
      '...kkkkkk...',
      '..kwwwwwwk..',
      '.kwwwwwwwwk.',
      '.kwkkwwkkwk.',
      '.kwkkwwkkwk.',
      '.kwwwwwwwwk.',
      '.kwwwkkwwwk.',
      '.kwwkkkkwwk.',
      '.kwwwkkwwwk.',
      'kwEEwwwwEEwk',
      '.kwEEwwEEwk.',
      '..kwEEEEwk..',
      '.kkwk..kwkk.'
    ]
  ]
});
window.MONSTERS.push({
  id: 'iconward',
  name: '圣像盾卫',
  ai: 'shield',
  sw: 16, sh: 18,
  params: { hp: 5, speed: 20, dmg: 2, kb: 0.35, hz: 18, zBase: 0, air: false, aggro: 86, xp: 5, w: 14, h: 11, undead: false },
  frames: [
    [
      '.....kkkkkk.....',
      '....kSssssSk....',
      '...kSssssssSk...',
      '...ksskkkkssk...',
      '...ksskrrkssk...',
      '...kSssssssSk...',
      '....kSskksSk....',
      '..kkSSSyySSSkk..',
      '.kSSkSbbbbSkSSk.',
      '.kSSkSyyyySkSSk.',
      '.kSkkSSbbSSkkSk.',
      '.kk.kSyyyySk.kk.',
      '....kSbyybSk....',
      '....kSbyybSk....',
      '....kSyyyySk....',
      '.....kSyySk.....',
      '.....kSbbSk.....',
      '......kkkk......'
    ],
    [
      '.....kkkkkk.....',
      '....kSssssSk....',
      '...kSssssssSk...',
      '...ksskkkkssk...',
      '...ksskwwkssk...',
      '...kSssssssSk...',
      '....kSskksSk....',
      '..kkSSSyySSSkk..',
      '.kSSkSbbbbSkSSk.',
      '.kSSkSwyyySkSSk.',
      '.kSkkSSbbSSkkSk.',
      '.kk.kSyyyySk.kk.',
      '....kSbyybSk....',
      '....kSbyybSk....',
      '....kSyyyySk....',
      '.....kSywSk.....',
      '.....kSbbSk.....',
      '......kkkk......'
    ]
  ]
});
// —— 钢铁堡垒 ——
window.MONSTERS.push({
  id: 'steambomb',
  name: '蒸汽爆弹',
  ai: 'bomber',
  sw: 12, sh: 12,
  params: { hp: 2, speed: 46, dmg: 2, kb: 0.8, hz: 12, zBase: 0, air: false, aggro: 90, xp: 3, w: 12, h: 9, undead: false },
  frames: [
    [
      '....kkkk....',
      '...kSSSSk...',
      '...kkddkk...',
      '..kkSSSSkk..',
      '.kSSssssSSk.',
      'kSssrrrrssSk',
      'kSssrwwrssSk',
      '.kSSssssSSk.',
      '..kkSSSSkk..',
      '..kSk..kSk..',
      '..kk....kk..',
      '............'
    ],
    [
      '....kkkk....',
      '...kSSSSk...',
      '...kkddkk...',
      '.kkkSSSSkkk.',
      'kSSssssssSSk',
      'kSsooyyooSSk',
      'kSsooyyooSSk',
      'kSSssssssSSk',
      '.kkSSSSSSkk.',
      '..kSk..kSk..',
      '..kk....kk..',
      '............'
    ]
  ]
});
window.MONSTERS.push({
  id: 'bulwark',
  name: '铁壁盾卫',
  ai: 'shield',
  sw: 16, sh: 18,
  params: { hp: 6, speed: 18, dmg: 2, kb: 0.3, hz: 19, zBase: 0, air: false, aggro: 88, xp: 6, w: 14, h: 12, undead: false },
  frames: [
    [
      '.....kkkkkk.....',
      '....kSSSSSSk....',
      '...kSSssssSSk...',
      '...kSskkkksSk...',
      '...kSskyyksSk...',
      '...kSSssssSSk...',
      '....kkSSSSkk....',
      '..kkSSyyyySSkk..',
      '.kSSkddddddkSSk.',
      '.kSkkSyyyySkkSk.',
      '.kSkkSyrrySkkSk.',
      '.kSkkSyrrySkkSk.',
      '.kSkkSyyyySkkSk.',
      '.kkkkSSyySSkkkk.',
      '.....kSyySk.....',
      '......kSSk......',
      '.....kkkkkk.....',
      '....kk....kk....'
    ],
    [
      '.....kkkkkk.....',
      '....kSSSSSSk....',
      '...kSSssssSSk...',
      '...kSskkkksSk...',
      '...kSskwwksSk...',
      '...kSSssssSSk...',
      '....kkSSSSkk....',
      '..kkSSyyyySSkk..',
      '.kSSkddddddkSSk.',
      '.kSkkSwyywSkkSk.',
      '.kSkkSwrrwSkkSk.',
      '.kSkkSyrrySkkSk.',
      '.kSkkSyyyySkkSk.',
      '.kkkkSSyySSkkkk.',
      '.....kSyySk.....',
      '......kSSk......',
      '.....kkkkkk.....',
      '...kk......kk...'
    ]
  ]
});
// —— 黑暗城堡 ——
window.MONSTERS.push({
  id: 'necromancer',
  name: '死灵术士',
  ai: 'eye',
  sw: 14, sh: 16,
  params: { hp: 4, speed: 22, dmg: 1, kb: 0.6, hz: 15, zBase: 18, air: true, aggro: 108, xp: 5, w: 12, h: 10, undead: true },
  frames: [
    [
      '......kk......',
      '....kkppkk....',
      '...kppppppk...',
      '..kppppppppk..',
      '..kpkkkkkkpk..',
      '..kpknkknkpk..',
      '..kpkkkkkkpk..',
      '..kppkwwkppk..',
      '..kppppppppk..',
      '.kppppppppppk.',
      '.kpPppmmppPpk.',
      '.kppPppppPppk.',
      '.kpppPPPPpppk.',
      '..kppppppppk..',
      '..kppk..kppk..',
      '...kk....kk...'
    ],
    [
      '......kk......',
      '....kkppkk....',
      '...kppppppk...',
      '..kppppppppk..',
      '..kpkkkkkkpk..',
      '..kpknkknkpk..',
      '..kpkkkkkkpk..',
      '..kppkwwkppk..',
      '.kkppppppppkk.',
      'knkppPmmPppknk',
      '.kppPppppPppk.',
      '.kpppPPPPpppk.',
      '..kppppppppk..',
      '..kpppPPpppk..',
      '..kppk..kppk..',
      '...kk....kk...'
    ]
  ]
});
window.MONSTERS.push({
  id: 'bonegolem',
  name: '骸骨魔像',
  ai: 'brute',
  sw: 16, sh: 20,
  params: { hp: 6, speed: 17, dmg: 2, kb: 0.3, hz: 20, zBase: 0, air: false, aggro: 86, xp: 6, w: 14, h: 12, undead: true },
  frames: [
    [
      '....kkkkkkkk....',
      '...kwwwwwwwwk...',
      '..kwwkkwwkkwwk..',
      '..kwwwwwwwwwwk..',
      '..kwwkkkkkkwwk..',
      '...kkwkwwkwkk...',
      '....kkkkkkkk....',
      '..kkwwwwwwwwkk..',
      '.kwwkwwwwwwkwwk.',
      '.kwwkwkwwkwkwwk.',
      '.kwwkwwkkwwkwwk.',
      '..kkkwwwwwwkkk..',
      '....kwkwwkwk....',
      '....kwkwwkwk....',
      '....kwwwwwwk....',
      '.....kkkkkk.....',
      '....kwwkkwwk....',
      '....kwwkkwwk....',
      '....kwk..kwk....',
      '...kkk....kkk...'
    ],
    [
      '....kkkkkkkk....',
      '...kwwwwwwwwk...',
      '..kwwkkwwkkwwk..',
      '..kwwwwwwwwwwk..',
      '..kwwkkkkkkwwk..',
      '...kkwkwwkwkk...',
      '....kkkkkkkk....',
      '..kkwwwwwwwwkk..',
      '.kwwkwwwwwwkwwk.',
      '.kwwkwkwwkwkwwk.',
      '.kkwkwwkkwwkwkk.',
      '..kkkwwwwwwkkk..',
      '....kwkwwkwk....',
      '....kwkwwkwk....',
      '....kwwwwwwk....',
      '.....kkkkkk.....',
      '....kwwkkwwk....',
      '....kwwkkwwk....',
      '...kwkk..kkwk...',
      '...kkk....kkk...'
    ]
  ]
});

window.MONSTERS.push({
  id: "boss_spider",
  name: "盘踞在试炼洞穴的巨型洞穴蛛",
  ai: "boss",
  sw: 70, sh: 50,
  params: {"hp":20,"speed":40,"dmg":1,"kb":0,"hz":24,"zBase":0,"air":false,"aggro":999,"xp":50,"w":60,"h":36,"undead":false},
  frames: [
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
      '......kkk................kkkkkkkkkkkkkkkkkkkk................kkk......'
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
      '....................kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....................'
    ]
  ]
});
