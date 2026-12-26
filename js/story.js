// 过场动画 / 开场教学的对话文本（可用 storyEditor.html 可视化编辑后保存覆盖本文件）
// window.STORY：按场景分组的台词数组，可增删改
//   dock1  序幕·码头被围：护卫骑士 / 公主 的对话（左 = 公主，右 = 护卫骑士），每句 { who: 'left' | 'right', text: '台词' }
//   dock2  序幕·码头诀别：护卫骑士 / 公主 的对话（同上）
//   storm  序幕·海上风浪：画面底部的字幕（纯文本行，数组里每项是一行字幕）
//   wake   第一章·开场醒来：公主的独白（单人头像对话框，每句 { who: 'player', text: '台词' }）
//   pickup 第一章·拾取破损的铁枪：公主的独白（同上）
window.STORY = {
  dock1: [
    { who: 'right', text: "“可恶，又被追上了。”" },
    { who: 'left', text: "“护卫骑士，你没有受伤吧？”" },
    { who: 'right', text: "“哼，一点小伤，无足轻重。”" },
    { who: 'right', text: "“公主，你先上船，我来拖住他们！”" },
    { who: 'left', text: "“护卫骑士！”" },
    { who: 'right', text: "“你们这些怪物，是从哪里冒出来的？！”" },
    { who: 'right', text: "“为什么要入侵我们国家？！”" },
    { who: 'left', text: "“父王和母后...”" },
    { who: 'right', text: "“公主放心，国王和王后一定没事的！”" },
    { who: 'right', text: "“公主，你先上船！”" }
  ],
  dock2: [
    { who: 'right', text: "“啊！！！”" },
    { who: 'right', text: "“可恶，我的枪！”" },
    { who: 'right', text: "“公主，保护好自己！”" },
    { who: 'left', text: "“护卫骑士！！！”" }
  ],
  storm: [
    "雨不停地下，海浪发疯似的不断向小船打来...",
    "“啊！！！”"
  ],
  wake: [
    { who: 'player', text: "“这是哪里？”" },
    { who: 'player', text: "“好像是一个小岛。”" }
  ],
  pickup: [
    { who: 'player', text: "“这是护卫骑士的铁枪！”" },
    { who: 'player', text: "“... ...”" },
    { who: 'player', text: "“谢谢你，护卫骑士。”" },
    { who: 'player', text: "“我会保护好自己的。”" },
    { who: 'player', text: "“护卫骑士...”" }
  ]
};
