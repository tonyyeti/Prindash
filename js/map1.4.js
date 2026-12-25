// 第1章 · 无名小岛 · 森林小道（地图 1.4）——可直接改下面的字符，也可用 mapEditor.html 可视化编辑后导出覆盖本文件
// 图例：. 草地   # 岩石   R 巨岩（不可跳过）   ~ 水（河/海）   ^ 高台   b 沙滩   W 破船   t 树（不可通过、不可跳过）   H 小屋（底边中格标记，占 3×3、不可通过）   D 木码头（可走过）   C 城堡（底边中格标记，占 19×9、不可通过）   w 断枪（破损的铁枪拾取点）   E 路口   M 商人   F 铁匠   a 铁砧   i 铁块   T 冲刺试炼石碑   S 出生点   B 篝火存档点   1-5 敌人营地（0 = 第 10 号营地的标记，编成见 campTypes 第 10 项；旧地图 6-9 号营地的编成保留在 campTypes 后几项）
// grid 每行 width 个字符、共 height 行；外圈边界格保持 #（不绘制地形，游戏里显示为黑色，也不能走出地图）
(window.MAPS = window.MAPS || [])[3] = {
  id: "1.4",
  chapter: 1,
  chapterName: "无名小岛",
  name: "第1章 · 无名小岛 · 森林小道",
  tag: "森林小道",
  width: 68,
  height: 22,
  grid: [
    '####################################################################',
    '#tttttttttttttttEttttttttttttttttttttttttttttttttttttttttttEttttttt#',
    '#tttttttttttttt...tttttttttttttttttttttttttttttttttttttttt...tttttt#',
    '#ttttttttttttt#......tttttttttttt.....##.tttttttttttttttt...ttttttt#',
    '#tttttttttttttt.....tttttttttt............ttttt#tttttttt...tttttttt#',
    '#tttttttttttttt....tttttttttt..............tttttttttt.....ttttttttt#',
    '#ttttttttttttt....#tttttttttt...tttttt..S.tttt##tt......ttttttttttt#',
    '#ttttttttttttt.tttttttttt......tttttt.....ttttttt.....ttttttttttttt#',
    '#ttttttttttttt.ttt.ttttt......ttttt.......tttt.....##tttttttttttttt#',
    '#ttttttttttttt..ttttttttt....tttttt......ttttt.....tttttttttttttttt#',
    '#ttttttttttttt..tttttt.....t#ttttt..tttttttttt..#tttttttttttttttttt#',
    '#tttttttttttttt..tt....ttttttttttt...tttttt.....ttttttttttttttttttt#',
    '#ttttttttttttttt.....ttttttttttttt............ttttttttttttttttttttt#',
    '#ttttttttttttttttt..#ttttttttttttttt#.ttttttttttttttttttttttttttttt#',
    '#tttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt#',
    '#tttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt#',
    '#tttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt#',
    '#tttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt#',
    '#tttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt#',
    '#ttttttttttttttttttttttttttttttttttttttttttttttttttttt.tttt.ttt.t..#',
    '#.tt........ttttttt.B..............................................#',
    '####################################################################',
  ],
  // 路口连接：第 N 个路口（连成一片的 E 整体算一个路口）通向 哪张地图（MAPS 下标）的第几个路口（从 0 开始）；多格路口只能连相同长度的路口
  links: [
    { map: 2, portal: 2 },
    { map: 1, portal: 2 }
  ],
  // 营地编成：第 N 项对应地图上的数字 N（怪物 id 来自 js/monsters.js，可在 monsterEditor.html 里增改）
  campTypes: [
    ['slime', 'slime', 'slime'],
    ['slime', 'slime'],
    ['slime', 'wasp'],
    ['slime', 'slime', 'brute'],
    ['slime']
  ]
};
