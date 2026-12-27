// 道具数据（消耗品 / 任务道具，和装备分开）：拾取后进入暂停菜单的「道具」格（5×10 背包）
// window.PROPS：道具数组，每个道具：
//   id     唯一标识（铁匠任务按 id 用 anvil / block；怪物精华 monster_essence 由清空怪物营地概率掉落）
//   name   显示名；desc 说明（暂停菜单里指向 / 点击道具格时显示）
//   effect 使用效果：'none' 不能直接使用（任务道具，如交给铁匠）/ 'heal1' 使用后恢复 1 颗心
//   icon   像素图标字符网格（字符对应 gfx.js 调色板，'.' 透明）
(window.PROPS = window.PROPS || []);
window.PROPS.length = 0;
window.PROPS.push({
  id: "anvil", name: "铁砧", effect: 'none',
  desc: "铁匠丢失的铁砧。交给铁匠就能修复破损的铁枪。",
  icon: [
    '............',
    '..kkkkkkkk..',
    '.ksssssssSk.',
    'kssssssssssk',
    '.kkkkkkkkkk.',
    '...kSSSSk...',
    '...kSSSSk...',
    '...kSssSk...',
    '..kSSSSSSk..',
    '.kSSSSSSSSk.',
    '.kkkkkkkkkk.',
    '............'
  ]
});
window.PROPS.push({
  id: "block", name: "铁块", effect: 'none',
  desc: "铁匠丢失的铁块。交给铁匠就能修复破损的铁枪。",
  icon: [
    '............',
    '............',
    '............',
    '....kkkkk...',
    '...kssssSk..',
    '..ksssssssk.',
    '.ksssSssSsk.',
    '.kkkkkkkkkk.',
    '............',
    '............',
    '............',
    '............'
  ]
});
window.PROPS.push({
  id: "monster_essence", name: "怪物精华", effect: 'heal1',
  desc: "怪物被消灭时偶尔凝结出的精华。使用后恢复 1 颗心。",
  icon: [
    '............',
    '.....kk.....',
    '....kggk....',
    '...kgnggk...',
    '..kgnggnnk..',
    '..kgnwggnk..',
    '.kgngwgggnk.',
    '.kgngwgggGk.',
    '.kggggggGGk.',
    '..kgggGGGk..',
    '...kkGGkk...',
    '.....kk.....'
  ]
});
window.PROPS.push({
  id: "small_key", name: "小钥匙", effect: 'none',
  desc: "一把银色的小钥匙，能打开上锁的山洞的木门（打不开有牛角的大门）。",
  icon: [
    '............',
    '..kkkkk.....',
    '.kSSSSSk....',
    '.kSkkkSk....',
    '.kSkkkSk....',
    '.kSSSSSk....',
    '..kSSSSk....',
    '...kSSkkkkk.',
    '....kSsssSk.',
    '....kkkkkSk.',
    '.........kk.',
    '............'
  ]
});
window.PROPS.push({
  id: "big_key", name: "大钥匙", effect: 'none',
  desc: "一把金色的大钥匙，钥匙头上长着两只牛角，能打开有牛角的上锁山洞（BOSS 房的大门）。",
  icon: [
    '..k....k....',
    '.klk..klk...',
    '..kkkkkk....',
    '..kYkkykkkkk',
    '..kykkykyYyk',
    '..kyyyykyyyk',
    '...kkkk.kyk.',
    '........kyk.',
    '........kyk.',
    '........kkk.',
    '............',
    '............'
  ]
});
