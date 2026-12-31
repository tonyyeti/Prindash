// 过场动画 / 剧情对话 / 玩法提示文本（可用 storyEditor.html 可视化编辑后保存覆盖本文件）
// window.STORY：按场景分组的台词数组，可增删改
// 台词：{ who: 说话方键（player / npc / left / right）, text: "台词", expr: "可选表情键，默认 calm" }
// 场景（NPC 编辑器里的商人 / 铁匠等通用对话不在这里）：
//   dock1            序幕 · 码头被围
//   dock2            序幕 · 码头诀别
//   storm            序幕 · 海上风浪字幕（纯字幕行）
//   wake             第一章 · 醒来独白
//   tip_move         开场 · 移动与跳跃提示（纯提示文字）
//   spider_warning   山洞 · 听到声响
//   spider_flee      山洞 · 遇见巨型蜘蛛
//   spider_aftermath 山洞出口 · 落石封洞
//   pickup           第一章 · 拾取破损的铁枪
//   tip_pickup       开场 · 拾取铁枪提示（纯提示文字）
//   tip_attack       开场 · 攻击提示（纯提示文字）
//   bonfire          第一章 · 初次接触营火
//   tip_bonfire      第一章 · 初次接触营火提示（纯提示文字）
//   tip_boat         探索 · 破船提示（纯提示文字）
//   trial            第一章 · 冲刺试炼提示（无表情差分）
//   dash_statue      第一章 · 获取冲刺能力（无表情差分）
//   tip_dash         第一章 · 冲刺能力提示（纯提示文字）
//   boss_pre         第一章 · Boss 登场前
//   ronin_merchant   浪人 · 与商人寒暄
//   ronin_blacksmith 浪人 · 与铁匠寒暄
window.STORY = {
  dock1: [
    { who: 'right', expr: 'angry', text: "“可恶，又被追上了。”" },
    { who: 'left', expr: 'angry', text: "“小骑士，没有受伤吧？”" },
    { who: 'right', text: "“公主殿下，不用担心我。一点小伤，无足轻重。”" },
    { who: 'left', expr: 'angry', text: "“喂喂喂，别逞强啦。”" },
    { who: 'right', text: "“公主，可别小瞧我啦，你先上船，我来拖住他们！”" },
    { who: 'left', expr: 'shout', text: "“好！让这些怪物见识一下你的本领！”" },
    { who: 'right', expr: 'pain', text: "“（小声）嘶……伤口好痛。”" },
    { who: 'right', expr: 'pain', text: "“（小声）这些怪物好可怕，到底是从哪里冒出来的？”" },
    { who: 'right', expr: 'angry', text: "“居然能攻破城堡，还把国王陛下都抓走了。”" },
    { who: 'left', expr: 'shout', text: "“小骑士，父王可厉害了，不会有事的。”" },
    { who: 'right', text: "“嗯，公主，你先上船！”" },
    { who: 'right', expr: 'shout', text: "“看我的！”" }
  ],
  dock2: [
    { who: 'right', expr: 'pain', text: "“啊！！！”" },
    { who: 'right', expr: 'shout', text: "“可恶，我的枪！”" },
    { who: 'right', expr: 'shout', text: "“公主殿下，保护好自己！”" },
    { who: 'left', expr: 'shout', text: "“小骑士！！！”" }
  ],
  storm: [
    "雨不停地下，海浪发疯似的不断向小船打来...",
    "“啊！！！”"
  ],
  wake: [
    { who: 'player', text: "“这是哪里？”" },
    { who: 'player', text: "“好像是一个小岛。”" },
    { who: 'player', expr: 'sad', text: "“父王和小骑士……”" },
    { who: 'player', expr: 'angry', text: "“为什么要逞能嘛……”" },
    { who: 'player', expr: 'angry', text: "“我得赶快振作起来。”" },
    { who: 'player', text: "“先探索一下这个小岛吧。”" }
  ],
  tip_move: [
    "使用 WASD 移动，空格键跳跃，ESC键打开菜单"
  ],
  spider_warning: [
    { who: 'player', text: "“什么声音？”" }
  ],
  spider_flee: [
    { who: 'player', expr: 'scared', text: "“这是什么怪物啊！！！”" },
    { who: 'player', expr: 'scared', text: "“赶快往前逃吧！！！”" }
  ],
  spider_aftermath: [
    { who: 'player', expr: 'pain', text: "“这个怪物太可怕了。”" },
    { who: 'player', expr: 'angry', text: "“别再让本公主碰上你了！”" },
    { who: 'player', expr: 'angry', text: "“呼呼……”" },
    { who: 'player', text: "“让我赶快找找有什么东西能防身吧。”" }
  ],
  pickup: [
    { who: 'player', expr: 'shout', text: "“这是……小骑士的铁枪！”" },
    { who: 'player', expr: 'angry', text: "“父王派你来教我护身的枪法，早知道就好好学了。”" },
    { who: 'player', expr: 'angry', text: "“现在只能靠这把枪了。”" },
    { who: 'player', expr: 'pain', text: "“咿……”" },
    { who: 'player', expr: 'shout', text: "“这也太沉了吧！”" },
    { who: 'player', expr: 'angry', text: "“什么嘛，枪身全是裂纹，枪头还断了。”" },
    { who: 'player', expr: 'angry', text: "“没办法，只能用它防身了。”" },
    { who: 'player', expr: 'shout', text: "“父王、小骑士，不要死啊，等我来救你们。”" }
  ],
  tip_pickup: [
    "公主拾起了“破损铁枪”。"
  ],
  tip_attack: [
    "鼠标左键攻击"
  ],
  bonfire: [
    { who: 'player', text: "“这是一个营火，火焰非常温暖。”" }
  ],
  tip_bonfire: [
    "在营火处休息，可以恢复所有体力，旅行中的遭遇也可以随时记录下来。但是怪物在你休息时会重新聚集。"
  ],
  tip_boat: [
    "这艘船已经彻底坏了。"
  ],
  trial: [
    { who: 'npc', text: "“以长枪击败 4 只幻影，证明你的迅捷！”" }
  ],
  dash_statue: [
    { who: 'npc', text: "“试炼者，你证明了自己的勇气，请接受这份力量吧。”" }
  ],
  tip_dash: [
    "使用鼠标右键冲刺。",
    "在地面、在空中都可以冲刺。",
    "冲刺时可以对敌人造成伤害。",
    "冲刺消灭敌人，可以获得冲刺能量。"
  ],
  boss_pre: [
    { who: 'player', text: "“这个洞穴感觉怪怪的。”" },
    { who: 'player', expr: 'angry', text: "“有种不妙的感觉……”" },
    { who: 'player', expr: 'scared', text: "“什么？！又来！！”" }
  ],
  ronin_merchant: [
    { who: 'npc', text: "“浪人一身轻装，用不上这些。”" },
    { who: 'player', text: "“那就不打扰了。”" }
  ],
  ronin_blacksmith: [
    { who: 'npc', text: "“浪人一身轻装，没什么可修的。”" },
    { who: 'player', text: "“那就不打扰了。”" }
  ]
};
