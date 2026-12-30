// 试炼洞穴4（地图 1.9）——可直接改下面的字符，也可用 mapEditor.html 可视化编辑后导出覆盖本文件
// 图例：. 草地   # 岩石   R 巨岩（不可跳过）   ~ 水（河/海）   ^ 高台   b 沙滩   W 破船   t 树（不可通过、不可跳过）   H 小屋（底边中格标记，占 3×3、不可通过）   D 木码头（可走过）   C 城堡（底边中格标记，占 19×9、不可通过）   w 断枪（破损的铁枪拾取点）   c 宝箱（内容见 chestItems）   f 密林古树（不可通过）   m 苔藓地   k 洞穴岩壁（不可通过）   o 洞穴地面   U 地牢石墙（不可通过）   Y 地牢石砖   V 雪峰（不可通过）   z 雪地   A 修道院（底边中格标记，占 13×9、不可通过）   K 钢铁堡垒（底边中格标记，占 15×9、不可通过）   X 黑暗城堡（底边中格标记，占 17×9、不可通过）   E 路口   M 商人   F 铁匠   a 铁砧   i 铁块   T 冲刺试炼石碑   S 出生点   Z Boss 出生点（Boss 战：有 Z 的地图进图后 Boss 从 Z 上方掉落到这一格）   B 篝火存档点   1-5 敌人营地（0 = 第 10 号营地的标记，编成见 campTypes 第 10 项；旧地图 6-9 号营地的编成保留在 campTypes 后几项）
// 新地形：f 密林古树（不可通过、不可跳过）   m 苔藓地（密林地面，可走）   k 洞穴岩壁（不可通过）   o 洞穴地面（可走）   U 地牢石墙（不可通过）   Y 地牢石砖（可走）   V 雪峰（不可通过、不可跳过）   z 雪地（可走）   N 山地（高台式崖壁方块 + 山峰，不可通过、跳跃/冲刺都过不去）   G 山洞（画在高台/山地/雪峰最下面一行：这一格仍算高台/山体不挖掉，洞口开在它下面的崖壁或山脚，走到洞口前切换地图；和 E 路口一样在 links 里连接）   A 修道院（底边中格标记，占 13×9、不可通过）   K 钢铁堡垒（底边中格标记，占 15×9、不可通过）   X 黑暗城堡（底边中格标记，占 17×9、不可通过）   r 圆石（可推动，阻挡；推进深坑/水里会掉下去）   u 浮动平台（连成一片是一块，路线见 platRoutes，离开后脚下是洞穴深坑）   s 楼梯（梯子，画在岩壁/山地/高台等上，沿同一列向上爬上去 / 向下爬下去）
// grid 每行 width 个字符、共 height 行；外圈边界格保持 #（不绘制地形，游戏里显示为黑色，也不能走出地图）
(window.MAPS = window.MAPS || [])[11] = {
  id: "1.9",
  chapter: 1,
  chapterName: "无名小岛",
  name: "试炼洞穴4",
  tag: "试炼洞穴",
  template: "cave",
  width: 63,
  height: 32,
  grid: [
    '###############################################################',
    '#ppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp#',
    '#ppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp#',
    '#ppppppppppppppppppppppppppppppppppppppppppppddppppppppppppppp#',
    '#pppooooooooooppppppppppppppppppppppppuuoooooddooooooooooooopp#',
    '#pppoodddddoooppppppppppppppppppppppppuuoooookkooooooooooooopp#',
    '#pppooddkddoooppppppppppppppppppppppppppoooookkooooooooooooopp#',
    '#pppooddkddooouuppppppppppppppppppppppppoooooooooooooo#ooooopp#',
    '#pppookhchkooouuppppppppppppppppppppppppdddddddooo2oOoooo1oopp#',
    '#pppookkokkoooppppppppppppppppppppppppppdddddddooooooooooooopp#',
    '#pppoooOoOooooppppppppppppppppppppppppppkkkkkddooooooooooooopp#',
    '#pppoooooooooodddddddppppddddddddddddddpkkkkkkkoooooooo#oooopp#',
    '#pppooooooooookkkkkkddddddkkkkkkkkkkkkkppppppkkooooooooooooopp#',
    '#pppooooooooookkkkkkkkkkkkkkkkkkkkkkkkkppppppppddddddoddddddpp#',
    '#pppooooooooooooooookkkkkk##oooocooooooppppppppddddddoddddddpp#',
    '#pppoooooooooooooo#ooorooooo#ooooooooooppppppppddddddoddddddpp#',
    '#pppppppppppppppppppppppppoooooooooooooppppppppkkkkkhohkkkkkpp#',
    '#pppppppppppppppppppppppppoooooooooBoooppppppppkkkkkkokkkkkkpp#',
    '#pppddddddddddddppppppppppoooooooooooooppppppppo#ooooooooooopp#',
    '#pppkkkkkkkkkkkdddddpppppppppppppppppppppppppppoo#oooooooooopp#',
    '#pppkkkkkkkkkkkkddddpppppppppppppppppppppppppppooooooooooooopp#',
    '#pppoooooooororkkkkkppppppppppppoooooppppppppppooooooooooooopp#',
    '#pppooooooororrokkkkppppppppppppoooooppppppppppoooooOoo2oooopp#',
    '#pppooooooororoooooouuppppppppppooooouuppppppppooooooooooooopp#',
    '#pppooooSoororrodddduuppppppppppooooouuppppppppooooooooooooopp#',
    '#pppoooooooorordddddppppppppppppoooooppppppppppooooooooooooopp#',
    '#pppddddodddddddkkkkpppppppppppppppppppppppppppooooooooooooopp#',
    '#pppkkkkokkkkkkkkkkkpppppppppppppppppppppppppppooooooooooooopp#',
    '#pppkkkkokkkkkkkpppppppppppppppppppppppppppppppppppppppppppppp#',
    '#pppppppoppppppppppppppppppppppppppppppppppppppppppppppppppppp#',
    '#dddddddGddddddddddddddddddddddddddddddddddddddddddddddddddddd#',
    '###############################################################',
  ],
  // 路口连接：第 N 个路口（连成一片的 E 整体算一个路口）通向 哪张地图（MAPS 下标）的第几个路口（从 0 开始）；多格路口只能连相同长度的路口
  links: [
    { map: 10, portal: 1 }
  ],
  // 浮动平台路线：第 N 项对应第 N 组连成一片的 u（按从左到右、从上到下扫到的第一格排序；整组是一块平台）—— dir 移动方向 right/left/up/down，dist 移动格数（沿路线来回，最多 12）
  platRoutes: [{"dir":"left","dist":12},{"dir":"right","dist":12},{"dir":"right","dist":10},{"dir":"right","dist":8}],
  // 营地编成：第 N 项对应地图上的数字 N（怪物 id 来自 js/monsters.js，可在 monsterEditor.html 里增改）
  campTypes: [
    ['bat', 'bat'],
    ['spider', 'slime', 'slime'],
    ['mushroom', 'bat', 'slime'],
    ['crystal', 'crystal', 'bat'],
    ['golem']
  ],
  // 宝箱内容：第 N 项对应地图上第 N 个宝箱（c，按从左到右、从上到下数）—— 装备 id（js/items.js）或道具 id（js/props.js）
  chestItems: ["big_key","monster_essence"]
};
