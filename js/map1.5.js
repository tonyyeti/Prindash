// 第1章 · 无名小岛 · 新高山（地图 1.5）——可直接改下面的字符，也可用 mapEditor.html 可视化编辑后导出覆盖本文件
// 图例：. 草地   # 岩石   R 巨岩（不可跳过）   ~ 水（河/海）   ^ 高台   b 沙滩   W 破船   t 树（不可通过、不可跳过）   H 小屋（底边中格标记，占 3×3、不可通过）   D 木码头（可走过）   C 城堡（底边中格标记，占 19×9、不可通过）   w 断枪（破损的铁枪拾取点）   c 宝箱（内容见 chestItems）   f 密林古树（不可通过）   m 苔藓地   k 洞穴岩壁（不可通过）   o 洞穴地面   U 地牢石墙（不可通过）   Y 地牢石砖   V 雪峰（不可通过）   z 雪地   A 修道院（底边中格标记，占 13×9、不可通过）   K 钢铁堡垒（底边中格标记，占 15×9、不可通过）   X 黑暗城堡（底边中格标记，占 17×9、不可通过）   E 路口   M 商人   F 铁匠   a 铁砧   i 铁块   T 冲刺试炼石碑   S 出生点   B 篝火存档点   1-5 敌人营地（0 = 第 10 号营地的标记，编成见 campTypes 第 10 项；旧地图 6-9 号营地的编成保留在 campTypes 后几项）
// 新地形：f 密林古树（不可通过、不可跳过）   m 苔藓地（密林地面，可走）   k 洞穴岩壁（不可通过）   o 洞穴地面（可走）   U 地牢石墙（不可通过）   Y 地牢石砖（可走）   V 雪峰（不可通过、不可跳过）   z 雪地（可走）   A 修道院（底边中格标记，占 13×9、不可通过）   K 钢铁堡垒（底边中格标记，占 15×9、不可通过）   X 黑暗城堡（底边中格标记，占 17×9、不可通过）
// grid 每行 width 个字符、共 height 行；外圈边界格保持 #（不绘制地形，游戏里显示为黑色，也不能走出地图）
(window.MAPS = window.MAPS || [])[7] = {
  id: "1.5",
  chapter: 1,
  chapterName: "无名小岛",
  name: "第1章 · 无名小岛 · 新高山",
  tag: "新高山",
  width: 56,
  height: 32,
  grid: [
    '########################################################',
    '#zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz#',
    '#zzzzzzzzzzzzzzzzVVVVVVVzzzzzzzVVVVVVVzzzzzzzzzzzzzzzzz#',
    '#zzzzzzzVVVVVzzzVVVVVVVVVzz#zzVVVVVVVVzzzzzzzzzzzzzzzzz#',
    '#zzzzzVVVVVVzVVVVVVVVVVVVVzzzVVVVVVVVVVVzzzzVVVzzzzzzzz#',
    '#zzzzzVVVVVVVVVVVRVVVVzVVVVzVVzVVVVVVVVVVVVVVVVVV#zzzzz#',
    '#zzzzVVVzVVVVVVVVVVVVVVVVVzzzVVVVzVVVVVVVVVVVVVVVzzzzzz#',
    '#zzzzzVVVVzzVVVzVzzzVVVVVzzVVVVzzVVVVVVVVVVVzzVVVVzzzzz#',
    '#zzzzzVVVVVVVVVzzVVVVVVV#VVVVVVVVVVVVVzzVVVVVVVVVzzzzzz#',
    '#zzzzzzzVVVzVzzzzzzzzzzzVVVVzzVVVzzzzzzzVVVVVVVVzzzz1zz#',
    '#zzzzzzzzzzzzzzzz#zzzzzzzVVVVVVVzzzzzzzzzzVVVVVzzzzzzzz#',
    '#zz4zzzzzzzzzzz^^^zzzzzzzzzVVVzzzzzzzzz^^^zzzzzzzzzzzRz#',
    '#zzzzzVVVzzzz^^^^^^^zzzzzz^^^^^zzzzzz^^^^^^^zzzzVVVzzzz#',
    '#zzzzVVzVVzz^^^^^^^^^zz^^^^^^^^^^^zz^^^^^^^^^zzVVVVzzzz#',
    '#zzzVVVVVVVzz^^^^^^^zz^^^^^^^^^^^^^zz^^^^^^^zzVVVVVVVzz#',
    '#zzzVVVVVVVzzzz^^^zzz^^^^^^^^^^^^^^^zzz^^^zzzzVVVVVVzzz#',
    '#zzzVVVVVVVzzzzzzzzzzz^^^^^^^^^^^^^zzzzzzzzzzzVVVVVVVzz#',
    '#zzzVVVVVVVzzzzzzzzzzzz^^^^^^^^^^^zzzzzzzzzzzzVVVVVVVzz#',
    '#zzzzVVVVVVbbbbbbzzzzzzzzz^^^^^zzzzzzzzzzzzzzzVVVVVVVzz#',
    '#zzzzVVzVVb~~~~~bbbzzzz3zzzzzzzzzzzzzzzzzzzz5zzVVzVVzzz#',
    '#zzzzzVVV~~~~~~~~~bbzzzzzzzzzzzzzzzzzzzzzzzzzzzzVVVzzzz#',
    '#zzzzzzb~~~~~~~~~~~bzzzzzzzzzzzzzzzz2zzzzzzzzzzzzzzzzzz#',
    '#zzzzzzbb~~~~~~~~~bbzzzzzzzzzzzzzzzzzzz.......zzzzzzzzz#',
    '#zzzzzzz...~~~~~.bbzzzzzzzztztzzzzzzz.......tt..zzzzzzz#',
    '#zzzzz.....ttzzzzzzzzztttzzztzzzzzzz.........t...zzzzzz#',
    '#z#zz...zzztzzzzz...zzzzzzzzzzzzttz...............zzzzz#',
    '#zzzzzzzzttt.......ttttzzzzzzzzzztzz.............zzzzzz#',
    '#zzzzSzt..t.........ztzz.........zzzz...........zzzzzzz#',
    '#zzzzzz......................................tttzzBzzzz#',
    '#zzzzzzz.................................zzRzzzzzzzzzzz#',
    '#zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz#',
    '########################################################',
  ],
  // 路口连接：第 N 个路口（连成一片的 E 整体算一个路口）通向 哪张地图（MAPS 下标）的第几个路口（从 0 开始）；多格路口只能连相同长度的路口
  links: [],
  // 营地编成：第 N 项对应地图上的数字 N（怪物 id 来自 js/monsters.js，可在 monsterEditor.html 里增改）
  campTypes: [
    ['wolf', 'wolf', 'wolf'],
    ['golem', 'golem'],
    ['gargoyle', 'gargoyle', 'wolf'],
    ['crystal', 'crystal'],
    ['golem', 'gargoyle']
  ],
  // 宝箱内容：第 N 项对应地图上第 N 个宝箱（c，按从左到右、从上到下数）—— 装备 id（js/items.js）或道具 id（js/props.js）
  chestItems: []
};
