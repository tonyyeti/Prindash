// 第1章 · 无名小岛 · 森林（地图 1.3）——可直接改下面的字符，也可用 mapEditor.html 可视化编辑后导出覆盖本文件
// 图例：. 草地   # 岩石   R 巨岩（不可跳过）   ~ 水（河/海）   ^ 高台   b 沙滩   W 破船   t 树（不可通过、不可跳过）   H 小屋（底边中格标记，占 3×3、不可通过）   D 木码头（可走过）   C 城堡（底边中格标记，占 19×9、不可通过）   w 断枪（破损的铁枪拾取点）   c 宝箱（内容见 chestItems）   E 路口   M 商人   F 铁匠   a 铁砧   i 铁块   T 冲刺试炼石碑   S 出生点   B 篝火存档点   1-5 敌人营地（0 = 第 10 号营地的标记，编成见 campTypes 第 10 项；旧地图 6-9 号营地的编成保留在 campTypes 后几项）
// grid 每行 width 个字符、共 height 行；外圈边界格保持 #（不绘制地形，游戏里显示为黑色，也不能走出地图）
(window.MAPS = window.MAPS || [])[2] = {
  id: "1.3",
  chapter: 1,
  chapterName: "无名小岛",
  name: "第1章 · 无名小岛 · 森林",
  tag: "森林",
  width: 68,
  height: 35,
  grid: [
    '####################################################################',
    '#ttttttttttttttttttttEEEtttttttttttttttttt~~~~~~~~RR.......RR~~~~~~#',
    '#ttttttttttttttttttt.....ttttttttttttttttt~~~~~~~~~~.......R~~~~~~~#',
    '#t..##...ttt....#.tt......tt#.........##tt..~~~~~~~~~~...~~~~~~~~~~#',
    '#t................tt......tt.#..........t.....~~~~~~~~~~~~~~~~~~~~.#',
    '#t.......#.......ttt...#..t.............tt.....~~~~~~~~~~~~~~~~~~.t#',
    '#t..tt.tt#t......ttt....#tt......2.....tt.......~~~~~~~~~~~~~~~~.tt#',
    '#t..tttttttt......tt......tt..........tt..........~~~~~~~~~~~~~.ttt#',
    '#t...t.t..t........tt.....tt.........tt...2........~~~~~~~~~~...ttt#',
    '#t.....tt.....1....tt.....tt......#...tt......tt.....~~~~~~~...tttt#',
    '#t.....tt..........tt....tt.........R..tt....t......t..~~~.....tttt#',
    '#t.....tt.........tt.....ttt.tt.....RR.t...ttt.....tt..........tttt#',
    '#t......t..........t.....t..tt......t..t..tt.tt....tt.........ttttt#',
    '#tt.tt..t...t..........ttt..t......#t..t..t...t....tt.............E#',
    '#ttttt.tt.tttt........tt...........tt..tt.....t....tt.............E#',
    '#tt.t..ttttttttt..ttttt.......1.....t..ttttt..ttt..ttttt.........tt#',
    '#tt.....tt.....tt...tt..............t....##...ttt..tttt....3.....tt#',
    '#tt......t......ttt....tt...........ttt......tttt...tt...........tt#',
    '#tt....tttt......tttttttttttt.RttttRRttttttttttt...tt............tt#',
    '#tt....tttt....2...ttttttttttRttttttt..t.t.....tt................tt#',
    '#tt....tttt.t.......tttt..........tttt.........#t................tt#',
    '#tt..S.t.ttttt.....ttttt.#......................tttt.....t....ttttt#',
    '#tt........ttt.....................tttt..........ttt....ttttttttttt#',
    '#tt.........tt...................t.ttt..........ttttttttttttttttttt#',
    '#tt.........ttt.t.........tttt.ttttttt..........t....tttt..ttt...tt#',
    '#tt...F.H...ttt.tttttt...ttttttttttttt.........t...........ttt...tt#',
    '#tt......B..ttt.tttttttttt.c.ttttttt..........ttt...........t....tt#',
    '#tt........#ttt.tttttttttt...tttttt....4......tt..........t.......t#',
    '#tt........tttt.ttttttttttt.tttt.................t...2....t....a..t#',
    '#tt.......tttt..ttttttttttt.ttt..................tt.........tt...tt#',
    '#ttt....ttt....tttttttttttt.ttt..................t..........tt...tt#',
    '#ttt........ttttttttttttttt.ttt...............tt............ttt..tt#',
    '#tttttttttttttttttttttttttt.ttt..........tttttttttttttttttttttttttt#',
    '#ttttttttttttttttttttttttttEttttttttttttttttttttttttttttttttttttttt#',
    '####################################################################',
  ],
  // 路口连接：第 N 个路口（连成一片的 E 整体算一个路口）通向 哪张地图（MAPS 下标）的第几个路口（从 0 开始）；多格路口只能连相同长度的路口
  links: [
    { map: 0, portal: 1 },
    { map: 1, portal: 1 },
    { map: 3, portal: 0 }
  ],
  // 营地编成：第 N 项对应地图上的数字 N（怪物 id 来自 js/monsters.js，可在 monsterEditor.html 里增改）
  campTypes: [
    ['slime', 'slime', 'slime'],
    ['slime', 'slime'],
    ['slime', 'wasp'],
    ['slime', 'slime', 'brute'],
    ['slime'],
    ['slime'],
    ['slime'],
    ['slime'],
    ['slime']
  ],
  // 宝箱内容：第 N 项对应地图上第 N 个宝箱（c，按从左到右、从上到下数）—— 装备 id（js/items.js）或道具 id（js/props.js）
  chestItems: ["h_pearl"]
};
