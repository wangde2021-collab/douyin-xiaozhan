// 星芽学堂 · 游戏目录与多学科题库
export const SUBJECTS = {
  chinese: { name: "语文", color: "#F0645A", bg: "#FFE4DE" },
  math: { name: "数学", color: "#3F7BFF", bg: "#DEE9FF" },
  english: { name: "英语", color: "#7C5CFC", bg: "#E9E1FF" },
  geography: { name: "地理", color: "#11A37A", bg: "#D6F5E9" },
  history: { name: "历史", color: "#C87A22", bg: "#FBE8D2" },
  biology: { name: "生物", color: "#3C9C4B", bg: "#DDF3DD" },
  science: { name: "科学", color: "#0A9BAE", bg: "#D7F4F8" },
};

export const GAMES = [
  {
    id: "frog", name: "青蛙过河", en: "Frog Hop", icon: "frog",
    tagline: "踩着正确答案，一路跳向对岸", desc: "读题、选浮木、向前跳一格。连续答对就能到达河对岸，选错会扑通落水哦！",
    accent: "#1FB8A6", accent2: "#8FE7DA", soft: "#D6F7F0", ink: "#0B5E57",
    how: ["读清题目，看清河面上的三块浮木", "点选正确答案，小青蛙向前跳一格", "连续答对 5 题，就能登上对岸"],
    tip: "不确定时，先排除明显错误的选项。",
    packs: ["frog-en", "frog-cn", "frog-math", "frog-geo"],
  },
  {
    id: "mole", name: "打地鼠", en: "Whack-a-Mole", icon: "mole",
    tagline: "只敲符合要求的那一只", desc: "地鼠举着字卡、单词和算式冒出来啦！看清题目要求，只敲正确的那一只，敲错会扣分。",
    accent: "#E99A16", accent2: "#FFD98A", soft: "#FFF1D2", ink: "#7A4A00",
    how: ["看题目要求，判断每只地鼠举的牌子", "在 45 秒内敲中全部正确目标", "敲错会扣一颗心，5 轮全部完成即过关"],
    tip: "先默念题目要求，再逐个判断，不要着急下手。",
    packs: ["mole-cn", "mole-math", "mole-en", "mole-sci"],
  },
  {
    id: "pacman", name: "吃豆人", en: "Answer Maze", icon: "pacman",
    tagline: "吃掉正确答案，躲开捣蛋幽灵", desc: "迷宫里有三个答案豆，吃掉正确的那一个才能打开下一道门。小心幽灵，也别吃错答案！",
    accent: "#4B63E8", accent2: "#9FB2FF", soft: "#E2E8FF", ink: "#1D2B7A",
    how: ["读题，找到写着正确答案的豆子", "滑动屏幕或按方向键移动吃豆人", "吃对进入下一题，吃错或碰到幽灵扣一颗心"],
    tip: "幽灵速度比你慢，先观察路线再出发。",
    packs: ["pac-bio", "pac-geo", "pac-his", "pac-sci"],
  },
  {
    id: "bee", name: "小蜜蜂", en: "Bee Defender", icon: "bee",
    tagline: "瞄准目标，只击落对的那一类", desc: "敌机举着词语、人物和地名俯冲下来。驾驶小蜜蜂自动射击，只击落属于题目类别的目标。",
    accent: "#E0A800", accent2: "#FFE27A", soft: "#FFF4C9", ink: "#6B4B00",
    how: ["看清题目要求击落的类别", "拖动屏幕左右移动，小蜜蜂会自动射击", "打错或放跑正确目标都会扣一颗心"],
    tip: "先把同类目标认全，再移动对准，别误伤。",
    packs: ["bee-bio", "bee-his", "bee-geo", "bee-en"],
  },
  {
    id: "brick", name: "打砖块", en: "Brick Breaker", icon: "brick",
    tagline: "把球打到正确答案的砖块上", desc: "黑板上挂着题目砖，下面三块砖是候选答案。控制挡板，把球送到正确的那一块！",
    accent: "#F0645A", accent2: "#FFB0A8", soft: "#FFE3DE", ink: "#7C1F17",
    how: ["读题，看清三块答案砖", "左右拖动挡板，让球击中正确砖块", "击错或漏球会扣心，答完 5 题过关"],
    tip: "挡板中心对准球，球会按入射角度反弹。",
    packs: ["brick-cn", "brick-en", "brick-sci", "brick-his"],
  },
  {
    id: "bubble", name: "泡泡龙", en: "Bubble Pop", icon: "bubble",
    tagline: "打爆同色泡泡，找出三个正确答案", desc: "题目藏在泡泡阵里！同色的三个正确泡泡连在一起，发射对应颜色的泡泡把它们全部击破。",
    accent: "#7657F0", accent2: "#C6B4FF", soft: "#ECE5FF", ink: "#3B238F",
    how: ["读题，在泡泡阵中找出 3 个正确答案", "拖动瞄准，松手发射同色泡泡", "连成 3 个同色即可消除，答错扣一颗心"],
    tip: "同色泡泡不一定都对，先读泡泡上的内容再瞄准。",
    packs: ["bubble-cn", "bubble-en", "bubble-math"],
  },
  {
    id: "tetris", name: "拼字方块", en: "Word Tetris", icon: "tetris",
    tagline: "让字母和汉字排队组成答案", desc: "方块带着字母、汉字和数字落下来。把它们横向或纵向拼成完整单词、诗句或算式，就能整行消除！",
    accent: "#F08A24", accent2: "#FFC78A", soft: "#FFEBD5", ink: "#7A3B00",
    how: ["看目标单词、诗句或算式，规划落点", "左右移动、加速下落，把方块拼在一起", "拼出完整目标即消除，堆到顶部会扣心"],
    tip: "可以先拼竖列，宽度不够时竖着拼更灵活。",
    packs: ["tetris-en", "tetris-cn", "tetris-math"],
  },
  {
    id: "snake", name: "贪吃蛇", en: "Order Snake", icon: "snake",
    tagline: "按正确顺序吃，不能吃错哦", desc: "小蛇要按顺序吃掉朝代、字母或步骤。顺序正确才会变长得分，吃错顺序会扣心并显示正确答案。",
    accent: "#2FA24C", accent2: "#9BE39E", soft: "#DDF6DF", ink: "#135C28",
    how: ["看题目要求的顺序，记住下一个该吃什么", "滑动屏幕或按方向键控制小蛇", "按顺序吃完全部目标即过关，撞墙或吃错扣心"],
    tip: "先规划一条不撞到自己的路线，再靠近目标。",
    packs: ["snake-his", "snake-en", "snake-sci", "snake-cn"],
  },
  {
    id: "match", name: "连连看", en: "Match Pairs", icon: "link",
    tagline: "题目配答案，一题一题连起来", desc: "左边是题目，右边是打乱的答案。点一张题目卡，再点对应的答案卡，配对成功就会连成一条线。",
    accent: "#0C97A8", accent2: "#8ADDE6", soft: "#D8F4F7", ink: "#07535D",
    how: ["先点左边的题目卡，再点右边的答案卡", "配对正确连线得分，错误会扣一颗心", "每轮 6 对全部连对，进入下一轮"],
    tip: "拿不准时，先配最有把握的一对，缩小范围。",
    packs: ["match-cn", "match-his", "match-geo", "match-en", "match-sci"],
  },
  {
    id: "zuma", name: "祖玛", en: "Zuma Temple", icon: "zuma",
    tagline: "看准正确答案，一球击中它", desc: "带答案的彩球沿着石轨滚向神庙。你的弹珠颜色和正确答案相同，看准它、瞄准它，一球消掉！",
    accent: "#DF5570", accent2: "#FFA9B9", soft: "#FFE1E7", ink: "#7A1B30",
    how: ["读题，在滚动的彩球中找到正确答案", "拖动瞄准，松手发射同色弹珠", "击中正确球即得分，打错或让球滚到终点会扣心"],
    tip: "同色球可能不止一个，一定要看清上面的内容。",
    packs: ["zuma-math", "zuma-en", "zuma-cn"],
  },
  {
    id: "down", name: "下100层", en: "100 Floors", icon: "down",
    tagline: "选对平台，才能安全落地", desc: "从井口一路向下！每一层的三块平台各写着一个答案，只有站上正确平台才能继续下探。",
    accent: "#3856D6", accent2: "#9DB0FF", soft: "#E0E6FF", ink: "#172A7A",
    how: ["读题，观察这一层三块平台上的答案", "按住屏幕左右拖动，或按底部按钮移动", "落到正确平台继续下一层，落错扣心并重新挑战该层"],
    tip: "提前看清下一层的位置，轻轻移动，不要冲过头。",
    packs: ["down-cn", "down-math", "down-en", "down-sci", "down-geo"],
  },
  {
    id: "mines", name: "知识扫雷", en: "Knowledge Mines", icon: "mine",
    tagline: "用知识排除错误格子，标出所有“雷”", desc: "每个格子写着词语或数字，其中藏着不符合条件的“知识雷”。格子角上的数字提示周围八格有几颗雷，把它们全部标出来！",
    accent: "#D94F4F", accent2: "#FFA6A6", soft: "#FFE2E2", ink: "#761B1B",
    how: ["读题，判断哪些格子不符合条件", "点格子插旗标记，再点一次可取消", "标错会扣心并显示解析，全部标对即过关"],
    tip: "先用学科知识找出明显错的，再用角上的数字核对周围。",
    packs: ["mine-math", "mine-bio", "mine-geo", "mine-his", "mine-sci", "mine-en", "mine-cn"],
  },
];

export const BANKS = {
  // ================= 1. 青蛙过河 =================
  "frog-en": {
    subject: "english", title: "单词跳跳", subtitle: "看中文，选英文单词", grade: "小学三至六年级",
    rounds: [
      { q: "“苹果”的英文是？", options: ["apple", "banana", "orange", "pear"], answer: 0, explain: "apple 是苹果；banana 是香蕉，orange 是橙子。" },
      { q: "“老师”的英文是？", options: ["doctor", "teacher", "farmer", "driver"], answer: 1, explain: "teacher 是老师；doctor 是医生，farmer 是农民。" },
      { q: "“图书馆”的英文是？", options: ["hospital", "restaurant", "library", "supermarket"], answer: 2, explain: "library 是图书馆；hospital 是医院，restaurant 是餐厅。" },
      { q: "“下雨的”英文是？", options: ["sunny", "windy", "snowy", "rainy"], answer: 3, explain: "rainy 是下雨的；sunny 晴朗的，windy 有风的。" },
      { q: "“星期三”的英文是？", options: ["Wednesday", "Tuesday", "Thursday", "Monday"], answer: 0, explain: "Wednesday 是星期三，注意中间的 d 不发音但要认真拼写。" },
    ],
  },
  "frog-cn": {
    subject: "chinese", title: "成语补全", subtitle: "把成语缺少的字跳出来", grade: "小学三至六年级",
    rounds: [
      { q: "画龙点（ ）——比喻在关键处点明要害", options: ["睛", "晴", "精", "清"], answer: 0, explain: "“画龙点睛”点的是眼睛，所以用目字旁的“睛”。" },
      { q: "守株待（ ）——比喻死守经验，不知变通", options: ["龟", "兔", "虎", "羊"], answer: 1, explain: "“守株待兔”讲的是农夫守在树桩旁等兔子撞上来的故事。" },
      { q: "亡羊补（ ）——出了问题及时补救", options: ["栏", "圈", "牢", "门"], answer: 2, explain: "“亡羊补牢”中的“牢”指牲口圈，不是坐牢的牢房。" },
      { q: "掩耳盗（ ）——自欺欺人", options: ["钟", "鼓", "钱", "铃"], answer: 3, explain: "“掩耳盗铃”指捂住耳朵偷铃铛，以为别人也听不见。" },
      { q: "刻舟求（ ）——拘泥成法，不知变通", options: ["剑", "刀", "箭", "鱼"], answer: 0, explain: "“刻舟求剑”讲的是在船上刻记号找掉进江里的剑。" },
    ],
  },
  "frog-math": {
    subject: "math", title: "口算小溪", subtitle: "算对得数，跳过河去", grade: "小学二至四年级",
    rounds: [
      { q: "7 × 8 = ？", options: ["48", "54", "56", "64"], answer: 2, explain: "七八五十六，7 × 8 = 56。" },
      { q: "72 ÷ 9 = ？", options: ["6", "7", "8", "9"], answer: 2, explain: "八九七十二，72 ÷ 9 = 8。" },
      { q: "25 × 4 = ？", options: ["75", "90", "100", "125"], answer: 2, explain: "25 × 4 = 100，这是常用的巧算组合。" },
      { q: "96 − 48 = ？", options: ["38", "42", "48", "58"], answer: 2, explain: "96 − 48 = 48，因为 48 + 48 = 96。" },
      { q: "0.5 + 0.25 = ？", options: ["0.3", "0.55", "0.75", "1.0"], answer: 2, explain: "0.5 就是 0.50，0.50 + 0.25 = 0.75。" },
    ],
  },
  "frog-geo": {
    subject: "geography", title: "环球旅行", subtitle: "找到国家对应的首都", grade: "小学高年级至初中",
    rounds: [
      { q: "法国的首都是？", options: ["巴黎", "伦敦", "柏林", "罗马"], answer: 0, explain: "法国首都是巴黎；伦敦是英国首都，柏林是德国首都。" },
      { q: "日本的首都是？", options: ["大阪", "东京", "京都", "首尔"], answer: 1, explain: "日本首都是东京；大阪和京都都是日本城市，但不是首都。" },
      { q: "澳大利亚的首都是？", options: ["悉尼", "墨尔本", "堪培拉", "珀斯"], answer: 2, explain: "澳大利亚首都是堪培拉，不是更大的悉尼或墨尔本。" },
      { q: "加拿大的首都是？", options: ["多伦多", "温哥华", "蒙特利尔", "渥太华"], answer: 3, explain: "加拿大首都是渥太华，多伦多和温哥华是更大的城市。" },
      { q: "埃及的首都是？", options: ["开罗", "亚历山大", "卢克索", "阿斯旺"], answer: 0, explain: "埃及首都是开罗，位于尼罗河三角洲附近。" },
    ],
  },

  // ================= 2. 打地鼠 =================
  "mole-cn": {
    subject: "chinese", title: "偏旁识字", subtitle: "只敲带有指定偏旁的字", grade: "小学一至三年级",
    rounds: [
      { prompt: "只敲：带“氵”的字", moles: [{ t: "江", ok: true }, { t: "河", ok: true }, { t: "海", ok: true }, { t: "火", ok: false }, { t: "木", ok: false }, { t: "山", ok: false }], explain: "江、河、海都带三点水“氵”，意思大多和水有关。" },
      { prompt: "只敲：带“木”的字", moles: [{ t: "林", ok: true }, { t: "树", ok: true }, { t: "桥", ok: true }, { t: "河", ok: false }, { t: "花", ok: false }, { t: "鸟", ok: false }], explain: "林、树、桥都带木字旁；花是草字头，河是三点水。" },
      { prompt: "只敲：带“讠”的字", moles: [{ t: "说", ok: true }, { t: "话", ok: true }, { t: "请", ok: true }, { t: "跑", ok: false }, { t: "跳", ok: false }, { t: "吃", ok: false }], explain: "说、话、请都带言字旁“讠”，大多和说话有关。" },
      { prompt: "只敲：带“扌”的字", moles: [{ t: "打", ok: true }, { t: "拍", ok: true }, { t: "提", ok: true }, { t: "看", ok: false }, { t: "听", ok: false }, { t: "走", ok: false }], explain: "打、拍、提都带提手旁“扌”，表示用手做的动作。" },
      { prompt: "只敲：带“心”的字", moles: [{ t: "想", ok: true }, { t: "思", ok: true }, { t: "念", ok: true }, { t: "明", ok: false }, { t: "朋", ok: false }, { t: "林", ok: false }], explain: "想、思、念都带心字底，和心里的想法、情感有关。" },
    ],
  },
  "mole-math": {
    subject: "math", title: "算式地鼠", subtitle: "只敲得数正确的算式", grade: "小学二至四年级",
    rounds: [
      { prompt: "只敲：得数是 12 的算式", moles: [{ t: "6+6", ok: true }, { t: "5+7", ok: true }, { t: "3×4", ok: true }, { t: "4×5", ok: false }, { t: "9+2", ok: false }, { t: "7+6", ok: false }], explain: "6+6=12，5+7=12，3×4=12；4×5=20，9+2=11，7+6=13。" },
      { prompt: "只敲：得数是 24 的算式", moles: [{ t: "4×6", ok: true }, { t: "3×8", ok: true }, { t: "20+4", ok: true }, { t: "5×5", ok: false }, { t: "30−5", ok: false }, { t: "12+10", ok: false }], explain: "4×6=24，3×8=24，20+4=24；5×5=25，30−5=25，12+10=22。" },
      { prompt: "只敲：得数是 36 的算式", moles: [{ t: "6×6", ok: true }, { t: "4×9", ok: true }, { t: "30+6", ok: true }, { t: "5×7", ok: false }, { t: "40−6", ok: false }, { t: "18+20", ok: false }], explain: "6×6=36，4×9=36，30+6=36；5×7=35，40−6=34，18+20=38。" },
      { prompt: "只敲：得数是 8 的算式", moles: [{ t: "16÷2", ok: true }, { t: "3+5", ok: true }, { t: "2×4", ok: true }, { t: "12÷3", ok: false }, { t: "9−2", ok: false }, { t: "4+6", ok: false }], explain: "16÷2=8，3+5=8，2×4=8；12÷3=4，9−2=7，4+6=10。" },
      { prompt: "只敲：得数是 100 的算式", moles: [{ t: "25×4", ok: true }, { t: "10×10", ok: true }, { t: "150−50", ok: true }, { t: "20×4", ok: false }, { t: "50+60", ok: false }, { t: "90+5", ok: false }], explain: "25×4=100，10×10=100，150−50=100；20×4=80，50+60=110，90+5=95。" },
    ],
  },
  "mole-en": {
    subject: "english", title: "单词地鼠", subtitle: "只敲属于这一类别的单词", grade: "小学三至六年级",
    rounds: [
      { prompt: "只敲：表示颜色的单词", moles: [{ t: "red", ok: true }, { t: "blue", ok: true }, { t: "green", ok: true }, { t: "desk", ok: false }, { t: "book", ok: false }, { t: "cat", ok: false }], explain: "red 红色、blue 蓝色、green 绿色；desk 书桌，book 书，cat 猫。" },
      { prompt: "只敲：表示动物的单词", moles: [{ t: "dog", ok: true }, { t: "cat", ok: true }, { t: "bird", ok: true }, { t: "red", ok: false }, { t: "chair", ok: false }, { t: "apple", ok: false }], explain: "dog 狗、cat 猫、bird 鸟都是动物；red 是颜色。" },
      { prompt: "只敲：表示水果的单词", moles: [{ t: "apple", ok: true }, { t: "banana", ok: true }, { t: "orange", ok: true }, { t: "milk", ok: false }, { t: "bread", ok: false }, { t: "ruler", ok: false }], explain: "apple 苹果、banana 香蕉、orange 橙子；milk 牛奶，bread 面包。" },
      { prompt: "只敲：表示学习用品的单词", moles: [{ t: "pen", ok: true }, { t: "ruler", ok: true }, { t: "book", ok: true }, { t: "panda", ok: false }, { t: "rainy", ok: false }, { t: "seven", ok: false }], explain: "pen 钢笔、ruler 尺子、book 书都是学习用品；panda 熊猫。" },
      { prompt: "只敲：表示身体部位的单词", moles: [{ t: "hand", ok: true }, { t: "eye", ok: true }, { t: "nose", ok: true }, { t: "cake", ok: false }, { t: "bike", ok: false }, { t: "door", ok: false }], explain: "hand 手、eye 眼睛、nose 鼻子；cake 蛋糕，bike 自行车。" },
    ],
  },
  "mole-sci": {
    subject: "science", title: "元素地鼠", subtitle: "只敲符合要求的化学元素", grade: "初中化学",
    rounds: [
      { prompt: "只敲：金属元素", moles: [{ t: "铁", ok: true }, { t: "铜", ok: true }, { t: "铝", ok: true }, { t: "氧", ok: false }, { t: "碳", ok: false }, { t: "氢", ok: false }], explain: "铁、铜、铝都带“钅”，是金属元素；氧、碳、氢是非金属元素。" },
      { prompt: "只敲：常温常压下为气体的元素", moles: [{ t: "氧", ok: true }, { t: "氢", ok: true }, { t: "氮", ok: true }, { t: "铁", ok: false }, { t: "铜", ok: false }, { t: "碳", ok: false }], explain: "氧气、氢气、氮气在常温常压下都是气体；铁、铜是固体，碳是固体。" },
      { prompt: "只敲：非金属元素", moles: [{ t: "氧", ok: true }, { t: "碳", ok: true }, { t: "硫", ok: true }, { t: "铁", ok: false }, { t: "铜", ok: false }, { t: "铝", ok: false }], explain: "氧、碳、硫都是非金属元素；铁、铜、铝是金属元素。" },
      { prompt: "只敲：稀有气体元素", moles: [{ t: "氦", ok: true }, { t: "氖", ok: true }, { t: "氩", ok: true }, { t: "氧", ok: false }, { t: "氮", ok: false }, { t: "氯", ok: false }], explain: "氦、氖、氩都属于稀有气体（惰性气体），化学性质很不活泼。" },
      { prompt: "只敲：地壳中含量前三位的元素", moles: [{ t: "氧", ok: true }, { t: "硅", ok: true }, { t: "铝", ok: true }, { t: "铁", ok: false }, { t: "钙", ok: false }, { t: "钠", ok: false }], explain: "地壳中含量前四位的元素依次是：氧、硅、铝、铁，所以前三名是氧、硅、铝。" },
    ],
  },

  // ================= 3. 吃豆人 =================
  "pac-bio": {
    subject: "biology", title: "生物分类馆", subtitle: "吃掉属于该类别的生物", grade: "小学高年级至初中",
    rounds: [
      { q: "下面哪个是哺乳动物？", options: [{ t: "鲸鱼", ok: true }, { t: "鲨鱼", ok: false }, { t: "企鹅", ok: false }], explain: "鲸鱼用肺呼吸、胎生哺乳，是哺乳动物；鲨鱼是鱼，企鹅是鸟。" },
      { q: "下面哪个是鸟类？", options: [{ t: "企鹅", ok: true }, { t: "鲸鱼", ok: false }, { t: "海豚", ok: false }], explain: "企鹅有羽毛、产卵，是鸟类；鲸鱼和海豚都是哺乳动物。" },
      { q: "下面哪个是两栖动物？", options: [{ t: "蜥蜴", ok: false }, { t: "青蛙", ok: true }, { t: "乌龟", ok: false }], explain: "青蛙幼体用鳃呼吸、成体用肺呼吸，是两栖动物；蜥蜴和乌龟是爬行动物。" },
      { q: "下面哪个是昆虫？", options: [{ t: "蜘蛛", ok: false }, { t: "蜗牛", ok: false }, { t: "蝴蝶", ok: true }], explain: "蝴蝶有 6 条腿、身体分头胸腹，是昆虫；蜘蛛有 8 条腿，蜗牛是软体动物。" },
      { q: "下面哪个是种子植物？", options: [{ t: "松树", ok: true }, { t: "蘑菇", ok: false }, { t: "苔藓", ok: false }], explain: "松树靠种子繁殖，是种子植物；蘑菇是真菌，苔藓靠孢子繁殖。" },
    ],
  },
  "pac-geo": {
    subject: "geography", title: "中国地理", subtitle: "在迷宫里找到正确地理答案", grade: "小学高年级至初中",
    rounds: [
      { q: "中国的首都是？", options: [{ t: "北京", ok: true }, { t: "上海", ok: false }, { t: "广州", ok: false }], explain: "中华人民共和国的首都是北京。" },
      { q: "长江最终注入哪个海？", options: [{ t: "黄海", ok: false }, { t: "东海", ok: true }, { t: "南海", ok: false }], explain: "长江在上海附近注入东海，是我国第一长河。" },
      { q: "中国面积最大的省级行政区是？", options: [{ t: "西藏", ok: false }, { t: "内蒙古", ok: false }, { t: "新疆", ok: true }], explain: "新疆维吾尔自治区面积约 166 万平方千米，是我国面积最大的省级行政区。" },
      { q: "五岳中的“东岳”是？", options: [{ t: "泰山", ok: true }, { t: "华山", ok: false }, { t: "衡山", ok: false }], explain: "东岳泰山在山东；西岳华山在陕西，南岳衡山在湖南。" },
      { q: "中国最大的淡水湖是？", options: [{ t: "洞庭湖", ok: false }, { t: "鄱阳湖", ok: true }, { t: "太湖", ok: false }], explain: "鄱阳湖位于江西，是中国最大的淡水湖；洞庭湖是第二大淡水湖。" },
    ],
  },
  "pac-his": {
    subject: "history", title: "历史时光机", subtitle: "吃掉正确的那段历史", grade: "小学高年级至初中",
    rounds: [
      { q: "中国第一个统一的中央集权王朝是？", options: [{ t: "秦朝", ok: true }, { t: "汉朝", ok: false }, { t: "周朝", ok: false }], explain: "公元前 221 年秦始皇统一六国，建立秦朝，是中国第一个统一的中央集权王朝。" },
      { q: "开辟丝绸之路的西汉使者是？", options: [{ t: "郑和", ok: false }, { t: "张骞", ok: true }, { t: "玄奘", ok: false }], explain: "西汉张骞两次出使西域，为丝绸之路的开辟奠定基础。" },
      { q: "开创“贞观之治”的皇帝是？", options: [{ t: "唐高祖李渊", ok: false }, { t: "唐玄宗李隆基", ok: false }, { t: "唐太宗李世民", ok: true }], explain: "唐太宗李世民虚心纳谏、发展生产，开创了“贞观之治”。" },
      { q: "活字印刷术的发明者是？", options: [{ t: "毕昇", ok: true }, { t: "蔡伦", ok: false }, { t: "张衡", ok: false }], explain: "北宋毕昇发明活字印刷术；蔡伦改进造纸术，张衡发明地动仪。" },
      { q: "《史记》的作者是？", options: [{ t: "司马光", ok: false }, { t: "班固", ok: false }, { t: "司马迁", ok: true }], explain: "《史记》是西汉司马迁写的纪传体通史；司马光主编《资治通鉴》。" },
    ],
  },
  "pac-sci": {
    subject: "science", title: "科学实验室", subtitle: "吃掉正确的科学常识", grade: "小学高年级至初中",
    rounds: [
      { q: "标准大气压下，水的沸点是多少？", options: [{ t: "100℃", ok: true }, { t: "0℃", ok: false }, { t: "50℃", ok: false }], explain: "标准大气压下水在 100℃ 沸腾，0℃ 是水的凝固点。" },
      { q: "地球绕太阳公转一周大约需要？", options: [{ t: "24 小时", ok: false }, { t: "365 天", ok: true }, { t: "30 天", ok: false }], explain: "地球公转一周约 365 天，也就是一年；自转一周约 24 小时。" },
      { q: "植物进行光合作用主要吸收什么气体？", options: [{ t: "氧气", ok: false }, { t: "氮气", ok: false }, { t: "二氧化碳", ok: true }], explain: "光合作用吸收二氧化碳和水，在光下制造有机物并释放氧气。" },
      { q: "下列属于可再生能源的是？", options: [{ t: "太阳能", ok: true }, { t: "煤", ok: false }, { t: "石油", ok: false }], explain: "太阳能可以源源不断获得，是可再生能源；煤和石油用完短期内无法再生。" },
      { q: "声音在真空中能传播吗？", options: [{ t: "能，而且更快", ok: false }, { t: "不能传播", ok: true }, { t: "速度不变", ok: false }], explain: "声音的传播需要介质，真空不能传声。" },
    ],
  },

  // ================= 4. 小蜜蜂 =================
  "bee-bio": {
    subject: "biology", title: "动物分类", subtitle: "只击落属于该类的动物", grade: "小学高年级至初中",
    rounds: [
      { prompt: "只击落：哺乳动物", items: [{ t: "鲸鱼", ok: true }, { t: "蝙蝠", ok: true }, { t: "海豚", ok: true }, { t: "鲨鱼", ok: false }, { t: "企鹅", ok: false }, { t: "鳄鱼", ok: false }], explain: "鲸鱼、蝙蝠、海豚都是哺乳动物；鲨鱼是鱼，企鹅是鸟，鳄鱼是爬行动物。" },
      { prompt: "只击落：昆虫", items: [{ t: "蝴蝶", ok: true }, { t: "蜜蜂", ok: true }, { t: "蚂蚁", ok: true }, { t: "蜘蛛", ok: false }, { t: "蜗牛", ok: false }, { t: "蜈蚣", ok: false }], explain: "昆虫有 6 条腿、身体分头胸腹；蜘蛛有 8 条腿，蜗牛是软体动物，蜈蚣是多足类。" },
      { prompt: "只击落：鸟类", items: [{ t: "企鹅", ok: true }, { t: "鸵鸟", ok: true }, { t: "麻雀", ok: true }, { t: "蝙蝠", ok: false }, { t: "蜻蜓", ok: false }, { t: "鲸鱼", ok: false }], explain: "企鹅和鸵鸟虽不会飞，但有羽毛、产卵，是鸟类；蝙蝠是哺乳动物，蜻蜓是昆虫。" },
      { prompt: "只击落：两栖动物", items: [{ t: "青蛙", ok: true }, { t: "蟾蜍", ok: true }, { t: "大鲵", ok: true }, { t: "蜥蜴", ok: false }, { t: "乌龟", ok: false }, { t: "蛇", ok: false }], explain: "两栖动物幼体用鳃、成体用肺，皮肤裸露；蜥蜴、龟、蛇是爬行动物。" },
    ],
  },
  "bee-his": {
    subject: "history", title: "历史人物", subtitle: "只击落属于该时期的人物", grade: "小学高年级至初中",
    rounds: [
      { prompt: "只击落：唐朝诗人", items: [{ t: "李白", ok: true }, { t: "杜甫", ok: true }, { t: "白居易", ok: true }, { t: "苏轼", ok: false }, { t: "辛弃疾", ok: false }, { t: "曹操", ok: false }], explain: "李白、杜甫、白居易是唐朝诗人；苏轼、辛弃疾是宋词大家，曹操是东汉末年人物。" },
      { prompt: "只击落：三国时期人物", items: [{ t: "诸葛亮", ok: true }, { t: "曹操", ok: true }, { t: "刘备", ok: true }, { t: "秦始皇", ok: false }, { t: "汉武帝", ok: false }, { t: "唐太宗", ok: false }], explain: "诸葛亮、曹操、刘备都是三国时期的核心人物；秦始皇、汉武帝、唐太宗都更早。" },
      { prompt: "只击落：明朝人物", items: [{ t: "朱元璋", ok: true }, { t: "郑和", ok: true }, { t: "李时珍", ok: true }, { t: "岳飞", ok: false }, { t: "文天祥", ok: false }, { t: "忽必烈", ok: false }], explain: "朱元璋建立明朝，郑和七下西洋，李时珍著《本草纲目》；岳飞、文天祥是南宋人物，忽必烈是元朝皇帝。" },
      { prompt: "只击落：春秋战国思想家", items: [{ t: "孔子", ok: true }, { t: "老子", ok: true }, { t: "墨子", ok: true }, { t: "董仲舒", ok: false }, { t: "朱熹", ok: false }, { t: "王阳明", ok: false }], explain: "孔子、老子、墨子都是春秋战国时期的思想家；董仲舒是西汉儒学家，朱熹是南宋理学家，王阳明是明代思想家。" },
    ],
  },
  "bee-geo": {
    subject: "geography", title: "中国地理", subtitle: "只击落符合条件的地点", grade: "小学高年级至初中",
    rounds: [
      { prompt: "只击落：中国的直辖市", items: [{ t: "北京", ok: true }, { t: "上海", ok: true }, { t: "天津", ok: true }, { t: "广州", ok: false }, { t: "南京", ok: false }, { t: "杭州", ok: false }], explain: "中国有四个直辖市：北京、上海、天津、重庆。广州、南京、杭州都是省会城市。" },
      { prompt: "只击落：长江流经的省份", items: [{ t: "湖北", ok: true }, { t: "江西", ok: true }, { t: "江苏", ok: true }, { t: "广东", ok: false }, { t: "河南", ok: false }, { t: "山西", ok: false }], explain: "长江干流流经青海、西藏、四川、云南、重庆、湖北、湖南、江西、安徽、江苏、上海，不流经广东、河南、山西。" },
      { prompt: "只击落：濒临南海的省级行政区", items: [{ t: "广东", ok: true }, { t: "海南", ok: true }, { t: "广西", ok: true }, { t: "山东", ok: false }, { t: "浙江", ok: false }, { t: "辽宁", ok: false }], explain: "广东、海南、广西濒临南海；山东、辽宁临渤海和黄海，浙江临东海。" },
      { prompt: "只击落：与中国陆上接壤的国家", items: [{ t: "越南", ok: true }, { t: "蒙古", ok: true }, { t: "哈萨克斯坦", ok: true }, { t: "日本", ok: false }, { t: "韩国", ok: false }, { t: "泰国", ok: false }], explain: "越南、蒙古、哈萨克斯坦都与中国陆地相连；日本、韩国、泰国与中国不接壤。" },
    ],
  },
  "bee-en": {
    subject: "english", title: "词性雷达", subtitle: "只击落符合词性的单词", grade: "小学高年级至初中",
    rounds: [
      { prompt: "只击落：动词", items: [{ t: "run", ok: true }, { t: "jump", ok: true }, { t: "swim", ok: true }, { t: "apple", ok: false }, { t: "happy", ok: false }, { t: "table", ok: false }], explain: "run 跑、jump 跳、swim 游泳都是动词；apple 苹果、table 桌子是名词，happy 开心的形容词。" },
      { prompt: "只击落：形容词", items: [{ t: "happy", ok: true }, { t: "tall", ok: true }, { t: "red", ok: true }, { t: "run", ok: false }, { t: "book", ok: false }, { t: "quickly", ok: false }], explain: "happy 开心的、tall 高的、red 红色的都是形容词；quickly 是副词。" },
      { prompt: "只击落：表示天气的单词", items: [{ t: "rainy", ok: true }, { t: "sunny", ok: true }, { t: "snowy", ok: true }, { t: "Monday", ok: false }, { t: "apple", ok: false }, { t: "teacher", ok: false }], explain: "rainy 下雨的、sunny 晴朗的、snowy 下雪的；Monday 星期一。" },
      { prompt: "只击落：表示家庭成员的单词", items: [{ t: "mother", ok: true }, { t: "father", ok: true }, { t: "sister", ok: true }, { t: "teacher", ok: false }, { t: "doctor", ok: false }, { t: "student", ok: false }], explain: "mother 妈妈、father 爸爸、sister 姐妹都是家庭成员；teacher、doctor、student 是职业或身份。" },
    ],
  },

  // ================= 5. 打砖块 =================
  "brick-cn": {
    subject: "chinese", title: "古诗接句", subtitle: "把球打到正确的下一句", grade: "小学必背古诗",
    rounds: [
      { q: "“床前明月光”的下一句是？", options: ["疑是地上霜", "低头思故乡", "举头望明月"], answer: 0, explain: "《静夜思》前两句是“床前明月光，疑是地上霜”。" },
      { q: "“欲穷千里目”的下一句是？", options: ["黄河入海流", "更上一层楼", "白日依山尽"], answer: 1, explain: "《登鹳雀楼》后两句是“欲穷千里目，更上一层楼”。" },
      { q: "“春眠不觉晓”的下一句是？", options: ["夜来风雨声", "花落知多少", "处处闻啼鸟"], answer: 2, explain: "《春晓》前两句是“春眠不觉晓，处处闻啼鸟”。" },
      { q: "“锄禾日当午”的下一句是？", options: ["汗滴禾下土", "谁知盘中餐", "粒粒皆辛苦"], answer: 0, explain: "《悯农》前两句是“锄禾日当午，汗滴禾下土”。" },
      { q: "“两岸青山相对出”的下一句是？", options: ["碧水东流至此回", "天门中断楚江开", "孤帆一片日边来"], answer: 2, explain: "《望天门山》后两句是“两岸青山相对出，孤帆一片日边来”。" },
    ],
  },
  "brick-en": {
    subject: "english", title: "英语短语", subtitle: "击中正确的英文表达", grade: "小学三至六年级",
    rounds: [
      { q: "“谢谢你”用英文怎么说？", options: ["Thank you", "Sorry", "Good night"], answer: 0, explain: "Thank you 是“谢谢你”；Sorry 是“对不起”，Good night 是“晚安”。" },
      { q: "“见到你很高兴”用英文怎么说？", options: ["How old are you?", "Nice to meet you", "What's this?"], answer: 1, explain: "Nice to meet you 用于初次见面，表示“见到你很高兴”。" },
      { q: "“现在几点？”用英文怎么说？", options: ["How are you?", "Where is it?", "What time is it?"], answer: 2, explain: "What time is it? 用来询问时间；How are you? 是问好。" },
      { q: "“我喜欢读书”用英文怎么说？", options: ["I like reading books", "I like singing songs", "I am reading a book"], answer: 0, explain: "like doing sth. 表示“喜欢做某事”，reading books 是读书。" },
      { q: "“图书馆在哪里？”用英文怎么说？", options: ["What is the library?", "Where is the library?", "Is this a library?"], answer: 1, explain: "Where 用来询问地点，Where is the library? 就是“图书馆在哪里？”。" },
    ],
  },
  "brick-sci": {
    subject: "science", title: "科学砖厂", subtitle: "击中正确的科学答案", grade: "小学高年级至初中",
    rounds: [
      { q: "植物光合作用释放的气体是？", options: ["氧气", "二氧化碳", "氮气"], answer: 0, explain: "光合作用吸收二氧化碳和水，制造有机物并释放氧气。" },
      { q: "标准大气压下水沸腾的温度是？", options: ["0℃", "100℃", "50℃"], answer: 1, explain: "标准大气压下水在 100℃ 沸腾，0℃ 时水会结冰。" },
      { q: "人体最大的器官是？", options: ["肝脏", "大脑", "皮肤"], answer: 2, explain: "皮肤覆盖全身，是人体面积最大、重量最重的器官。" },
      { q: "地球公转一周的时间是？", options: ["一年", "一天", "一个月"], answer: 0, explain: "地球绕太阳公转一周约 365 天，即一年；自转一周约一天。" },
      { q: "下列属于导体的是？", options: ["橡皮", "铁钉", "塑料尺"], answer: 1, explain: "铁钉是金属，容易导电，是导体；橡皮和塑料尺是绝缘体。" },
    ],
  },
  "brick-his": {
    subject: "history", title: "历史砖块", subtitle: "击中正确的历史答案", grade: "小学高年级至初中",
    rounds: [
      { q: "中国历史上第一个统一的王朝是？", options: ["秦朝", "汉朝", "商朝"], answer: 0, explain: "公元前 221 年秦始皇统一六国，建立秦朝，这是中国历史上第一个统一的王朝。" },
      { q: "张骞出使西域发生在哪个朝代？", options: ["东汉", "西汉", "唐朝"], answer: 1, explain: "张骞是西汉汉武帝时期的人物，两次出使西域。" },
      { q: "郑和下西洋发生在哪个朝代？", options: ["宋朝", "清朝", "明朝"], answer: 2, explain: "明成祖派郑和七下西洋，最远到达非洲东海岸和红海沿岸。" },
      { q: "“贞观之治”出现在哪个朝代？", options: ["唐朝", "隋朝", "宋朝"], answer: 0, explain: "“贞观之治”是唐太宗李世民统治时期出现的盛世局面。" },
      { q: "活字印刷术的发明者是？", options: ["蔡伦", "毕昇", "张衡"], answer: 1, explain: "北宋毕昇发明活字印刷术；蔡伦改进造纸术，张衡发明地动仪。" },
    ],
  },

  // ================= 6. 泡泡龙 =================
  "bubble-cn": {
    subject: "chinese", title: "近反义词", subtitle: "找出三个同义的泡泡", grade: "小学三至六年级",
    rounds: [
      { prompt: "击破 3 个正确答案泡泡：和“高兴”意思相近的词", correct: ["快乐", "欢喜", "愉快"], decoys: ["难过", "生气", "伤心", "平静", "焦急", "失望"], explain: "快乐、欢喜、愉快都和“高兴”意思相近；难过、伤心是反义词。" },
      { prompt: "击破 3 个正确答案泡泡：和“美丽”意思相近的词", correct: ["漂亮", "好看", "俊俏"], decoys: ["丑陋", "难看", "普通", "平凡", "奇怪", "粗糙"], explain: "漂亮、好看、俊俏都和“美丽”意思相近；丑陋、难看是反义词。" },
      { prompt: "击破 3 个正确答案泡泡：和“热闹”意思相反的词", correct: ["冷清", "安静", "寂静"], decoys: ["喧闹", "嘈杂", "繁华", "热情", "欢乐", "拥挤"], explain: "冷清、安静、寂静都和“热闹”意思相反；喧闹、嘈杂是近义词。" },
      { prompt: "击破 3 个正确答案泡泡：和“勇敢”意思相反的词", correct: ["胆怯", "懦弱", "畏惧"], decoys: ["英勇", "无畏", "坚强", "果断", "鲁莽", "大胆"], explain: "胆怯、懦弱、畏惧都和“勇敢”意思相反；英勇、无畏是近义词。" },
      { prompt: "击破 3 个正确答案泡泡：和“立刻”意思相近的词", correct: ["马上", "立即", "顿时"], decoys: ["慢慢", "渐渐", "很久", "偶尔", "常常", "终于"], explain: "马上、立即、顿时都表示时间很短、紧接着发生。" },
    ],
  },
  "bubble-en": {
    subject: "english", title: "英语泡泡", subtitle: "找出三个同类的英文单词", grade: "小学三至六年级",
    rounds: [
      { prompt: "击破 3 个正确答案泡泡：表示“开心”的单词", correct: ["happy", "glad", "joyful"], decoys: ["sad", "angry", "tired", "bored", "hungry", "afraid"], explain: "happy、glad、joyful 都表示开心；sad 伤心，angry 生气。" },
      { prompt: "击破 3 个正确答案泡泡：表示“大”的单词", correct: ["big", "large", "huge"], decoys: ["small", "tiny", "little", "short", "thin", "low"], explain: "big、large、huge 都表示大；small、tiny、little 表示小。" },
      { prompt: "击破 3 个正确答案泡泡：表示“跑”的单词", correct: ["run", "jog", "sprint"], decoys: ["walk", "sit", "sleep", "eat", "read", "jump"], explain: "run 跑、jog 慢跑、sprint 冲刺，都和跑有关；walk 是走，jump 是跳。" },
      { prompt: "击破 3 个正确答案泡泡：表示“漂亮”的单词", correct: ["beautiful", "pretty", "lovely"], decoys: ["ugly", "plain", "dirty", "noisy", "lazy", "silly"], explain: "beautiful、pretty、lovely 都表示漂亮；ugly 是丑陋的。" },
      { prompt: "击破 3 个正确答案泡泡：表示“聪明”的单词", correct: ["clever", "smart", "wise"], decoys: ["foolish", "silly", "stupid", "lazy", "slow", "careless"], explain: "clever、smart、wise 都表示聪明；foolish、silly、stupid 表示愚蠢。" },
    ],
  },
  "bubble-math": {
    subject: "math", title: "算式泡泡", subtitle: "找出三个得数正确的算式", grade: "小学二至五年级",
    rounds: [
      { prompt: "击破 3 个正确答案泡泡：得数是 24 的算式", correct: ["4×6", "3×8", "20+4"], decoys: ["5×5", "30−5", "12+10", "6×5", "18+4", "40−18"], explain: "4×6=24，3×8=24，20+4=24；5×5=25，30−5=25，40−18=22。" },
      { prompt: "击破 3 个正确答案泡泡：得数是 36 的算式", correct: ["6×6", "4×9", "30+6"], decoys: ["5×7", "40−6", "18+20", "6×5", "4×8", "50−15"], explain: "6×6=36，4×9=36，30+6=36；5×7=35，40−6=34，18+20=38。" },
      { prompt: "击破 3 个正确答案泡泡：得数是 12 的算式", correct: ["3×4", "6+6", "24÷2"], decoys: ["4×4", "15−4", "10+3", "5×2", "18−7", "36÷4"], explain: "3×4=12，6+6=12，24÷2=12；4×4=16，15−4=11，36÷4=9。" },
      { prompt: "击破 3 个正确答案泡泡：得数是 50 的算式", correct: ["5×10", "25×2", "100÷2"], decoys: ["6×8", "45+6", "70−18", "7×7", "40+9", "60−9"], explain: "5×10=50，25×2=50，100÷2=50；6×8=48，7×7=49，60−9=51。" },
      { prompt: "击破 3 个正确答案泡泡：得数是 0.5 的算式", correct: ["1÷2", "0.25+0.25", "1−0.5"], decoys: ["0.2+0.2", "1÷5", "0.6−0.2", "2÷5", "0.3+0.1", "1.5−0.8"], explain: "1÷2=0.5，0.25+0.25=0.5，1−0.5=0.5；0.2+0.2=0.4，1÷5=0.2。" },
    ],
  },

  // ================= 7. 拼字方块 =================
  "tetris-en": {
    subject: "english", title: "单词方块", subtitle: "拼出完整英文单词", grade: "小学三至五年级",
    rounds: [
      { target: "CAT", hint: "小猫", explain: "c-a-t 拼成 cat，意思是小猫。" },
      { target: "BOOK", hint: "书", explain: "b-o-o-k 拼成 book，意思是书。" },
      { target: "FISH", hint: "鱼", explain: "f-i-s-h 拼成 fish，意思是鱼。" },
      { target: "MILK", hint: "牛奶", explain: "m-i-l-k 拼成 milk，意思是牛奶。" },
      { target: "TREE", hint: "树", explain: "t-r-e-e 拼成 tree，意思是树。" },
    ],
  },
  "tetris-cn": {
    subject: "chinese", title: "诗句方块", subtitle: "拼出一句完整古诗", grade: "小学必背古诗",
    rounds: [
      { target: "春眠不觉晓", hint: "《春晓》第一句", explain: "“春眠不觉晓”出自孟浩然的《春晓》。" },
      { target: "床前明月光", hint: "《静夜思》第一句", explain: "“床前明月光”出自李白的《静夜思》。" },
      { target: "白日依山尽", hint: "《登鹳雀楼》第一句", explain: "“白日依山尽”出自王之涣的《登鹳雀楼》。" },
      { target: "锄禾日当午", hint: "《悯农》第一句", explain: "“锄禾日当午”出自李绅的《悯农》。" },
      { target: "举头望明月", hint: "《静夜思》第三句", explain: "“举头望明月，低头思故乡”是《静夜思》的后两句。" },
    ],
  },
  "tetris-math": {
    subject: "math", title: "算式方块", subtitle: "拼出一个正确算式", grade: "小学二至四年级",
    rounds: [
      { target: "3+4=7", hint: "7 的加法", explain: "3 + 4 = 7，拼成完整算式即可消除。" },
      { target: "8-2=6", hint: "8 减 2", explain: "8 − 2 = 6。" },
      { target: "2×5=10", hint: "2 乘 5", explain: "2 × 5 = 10。" },
      { target: "9+6=15", hint: "9 加 6", explain: "9 + 6 = 15。" },
      { target: "12-5=7", hint: "12 减 5", explain: "12 − 5 = 7。" },
    ],
  },

  // ================= 8. 贪吃蛇 =================
  "snake-his": {
    subject: "history", title: "朝代顺序", subtitle: "按时间先后吃朝代", grade: "小学高年级至初中",
    rounds: [
      { seq: ["秦", "汉", "唐"], decoys: ["宋", "明", "清"], explain: "按时间顺序：秦朝 → 汉朝 → 唐朝。" },
      { seq: ["夏", "商", "周"], decoys: ["秦", "汉", "唐"], explain: "中国早期王朝顺序：夏 → 商 → 周。" },
      { seq: ["隋", "唐", "宋"], decoys: ["汉", "元", "明"], explain: "隋朝统一南北，之后是唐朝，再之后是宋朝。" },
      { seq: ["元", "明", "清"], decoys: ["唐", "宋", "汉"], explain: "元朝之后是明朝，明朝之后是清朝。" },
    ],
  },
  "snake-en": {
    subject: "english", title: "单词拼写", subtitle: "按字母顺序吃出单词", grade: "小学三至五年级",
    rounds: [
      { seq: ["C", "A", "T"], decoys: ["B", "D", "O"], explain: "C → A → T 拼成 cat，小猫。" },
      { seq: ["B", "O", "O", "K"], decoys: ["A", "K", "P", "R"], explain: "B → O → O → K 拼成 book，书。" },
      { seq: ["F", "I", "S", "H"], decoys: ["A", "E", "T", "R"], explain: "F → I → S → H 拼成 fish，鱼。" },
      { seq: ["T", "R", "E", "E"], decoys: ["A", "M", "S", "K"], explain: "T → R → E → E 拼成 tree，树。" },
    ],
  },
  "snake-sci": {
    subject: "science", title: "过程排序", subtitle: "按科学过程的先后顺序吃", grade: "小学高年级至初中",
    rounds: [
      { seq: ["种子", "发芽", "幼苗", "开花"], decoys: ["结果", "落叶", "枯萎"], explain: "植物生长过程：种子 → 发芽 → 幼苗 → 开花 → 结果。" },
      { seq: ["卵", "幼虫", "蛹", "成虫"], decoys: ["受精", "孵化", "蜕皮"], explain: "蝴蝶的完全变态发育：卵 → 幼虫 → 蛹 → 成虫。" },
      { seq: ["水", "水蒸气", "云", "雨"], decoys: ["雪", "冰", "雾"], explain: "水循环：水蒸发成水蒸气，升空遇冷凝结成云，最终以雨等形式降落。" },
      { seq: ["水星", "金星", "地球", "火星"], decoys: ["木星", "土星", "月球"], explain: "离太阳由近到远的前四颗行星：水星 → 金星 → 地球 → 火星。" },
    ],
  },
  "snake-cn": {
    subject: "chinese", title: "诗句接龙", subtitle: "按顺序吃出一首古诗", grade: "小学必背古诗",
    rounds: [
      { seq: ["床前明月光", "疑是地上霜", "举头望明月", "低头思故乡"], decoys: ["春眠不觉晓", "白日依山尽"], explain: "《静夜思》：床前明月光 → 疑是地上霜 → 举头望明月 → 低头思故乡。" },
      { seq: ["春眠不觉晓", "处处闻啼鸟", "夜来风雨声", "花落知多少"], decoys: ["锄禾日当午", "更上一层楼"], explain: "《春晓》：春眠不觉晓 → 处处闻啼鸟 → 夜来风雨声 → 花落知多少。" },
      { seq: ["白日依山尽", "黄河入海流", "欲穷千里目", "更上一层楼"], decoys: ["床前明月光", "粒粒皆辛苦"], explain: "《登鹳雀楼》：白日依山尽 → 黄河入海流 → 欲穷千里目 → 更上一层楼。" },
      { seq: ["锄禾日当午", "汗滴禾下土", "谁知盘中餐", "粒粒皆辛苦"], decoys: ["处处闻啼鸟", "低头思故乡"], explain: "《悯农》：锄禾日当午 → 汗滴禾下土 → 谁知盘中餐 → 粒粒皆辛苦。" },
    ],
  },

  // ================= 9. 连连看 =================
  "match-cn": {
    subject: "chinese", title: "诗人称号", subtitle: "把诗人和他的称号连起来", grade: "小学高年级至初中",
    pairs: [
      { l: "杜甫", r: "诗圣", e: "杜甫忧国忧民，诗作被称为“诗史”，他被尊为“诗圣”。" },
      { l: "李白", r: "诗仙", e: "李白想象奇绝、诗风豪放，被贺知章称为“谪仙人”，后世称“诗仙”。" },
      { l: "白居易", r: "诗魔", e: "白居易写诗刻苦入迷，被称为“诗魔”，主张“文章合为时而著”。" },
      { l: "王维", r: "诗佛", e: "王维的诗画富有禅意，苏轼称赞他“诗中有画，画中有诗”，人称“诗佛”。" },
      { l: "李贺", r: "诗鬼", e: "李贺诗风奇诡瑰丽、想象独特，被称为“诗鬼”。" },
      { l: "刘禹锡", r: "诗豪", e: "刘禹锡诗风豪迈刚健，白居易称他为“诗豪”。" },
      { l: "孟郊", r: "诗囚", e: "孟郊作诗苦吟，困于苦思，元好问称他为“诗囚”。" },
      { l: "贾岛", r: "诗奴", e: "贾岛作诗反复推敲、刻苦自苦，被称为“诗奴”。" },
    ],
  },
  "match-his": {
    subject: "history", title: "人物与成就", subtitle: "把历史人物和成就连起来", grade: "小学高年级至初中",
    pairs: [
      { l: "秦始皇", r: "统一六国", e: "公元前 221 年，秦始皇完成统一，建立中国第一个统一的中央集权王朝。" },
      { l: "汉武帝", r: "罢黜百家，尊崇儒术", e: "汉武帝接受董仲舒建议，尊崇儒术，使儒家思想成为封建社会的正统思想。" },
      { l: "张骞", r: "出使西域", e: "西汉张骞两次出使西域，促进了汉朝与西域的交流，为丝绸之路开辟奠定基础。" },
      { l: "蔡伦", r: "改进造纸术", e: "东汉蔡伦改进造纸术，用树皮、麻头等原料造纸，使纸张更易普及。" },
      { l: "毕昇", r: "发明活字印刷术", e: "北宋毕昇发明泥活字印刷术，大大提高了印刷效率。" },
      { l: "郑和", r: "七下西洋", e: "明朝郑和七次率船队下西洋，最远到达非洲东海岸和红海沿岸。" },
      { l: "司马迁", r: "著《史记》", e: "西汉司马迁写成《史记》，是中国第一部纪传体通史。" },
      { l: "玄奘", r: "西行取经", e: "唐朝玄奘西行天竺求取佛经，口述《大唐西域记》。" },
    ],
  },
  "match-geo": {
    subject: "geography", title: "国家与首都", subtitle: "把国家和它的首都连起来", grade: "小学高年级至初中",
    pairs: [
      { l: "法国", r: "巴黎", e: "法国首都巴黎，是著名的艺术与时尚之都，塞纳河穿城而过。" },
      { l: "日本", r: "东京", e: "日本首都东京，位于本州岛关东平原，是世界上人口最多的都市圈之一。" },
      { l: "英国", r: "伦敦", e: "英国首都伦敦，位于泰晤士河畔，是著名的国际金融中心。" },
      { l: "意大利", r: "罗马", e: "意大利首都罗马，是古罗马文明的发源地，城中有梵蒂冈。" },
      { l: "加拿大", r: "渥太华", e: "加拿大首都渥太华，位于安大略省；多伦多和温哥华不是首都。" },
      { l: "澳大利亚", r: "堪培拉", e: "澳大利亚首都堪培拉，是专门规划建设的首都，不是悉尼或墨尔本。" },
      { l: "埃及", r: "开罗", e: "埃及首都开罗，位于尼罗河三角洲，是非洲最大的城市之一。" },
      { l: "巴西", r: "巴西利亚", e: "巴西首都巴西利亚是一座规划新建的首都，不是里约热内卢。" },
    ],
  },
  "match-en": {
    subject: "english", title: "单词与释义", subtitle: "把英文单词和中文意思连起来", grade: "小学三至六年级",
    pairs: [
      { l: "apple", r: "苹果", e: "apple 苹果，an apple 一个苹果。" },
      { l: "library", r: "图书馆", e: "library 图书馆，复数 libraries。" },
      { l: "teacher", r: "老师", e: "teacher 老师，teach 是“教”。" },
      { l: "rainy", r: "下雨的", e: "rainy 下雨的，由 rain（雨）加 -y 构成。" },
      { l: "Wednesday", r: "星期三", e: "Wednesday 星期三，是一周中的第三天。" },
      { l: "bicycle", r: "自行车", e: "bicycle 自行车，常简写为 bike。" },
      { l: "delicious", r: "美味的", e: "delicious 美味的，用来形容食物。" },
      { l: "dictionary", r: "词典", e: "dictionary 词典，复数 dictionaries。" },
    ],
  },
  "match-sci": {
    subject: "science", title: "科学家与发现", subtitle: "把科学家和他们的贡献连起来", grade: "小学高年级至初中",
    pairs: [
      { l: "牛顿", r: "万有引力定律", e: "牛顿总结出万有引力定律和牛顿运动定律，奠定经典力学基础。" },
      { l: "达尔文", r: "生物进化论", e: "达尔文提出以自然选择为核心的生物进化论，著有《物种起源》。" },
      { l: "爱迪生", r: "发明实用电灯", e: "爱迪生改进灯丝材料，发明了可长时间使用的实用白炽电灯。" },
      { l: "居里夫人", r: "发现镭", e: "居里夫人发现放射性元素钋和镭，是两次获得诺贝尔奖的科学家。" },
      { l: "爱因斯坦", r: "相对论", e: "爱因斯坦提出相对论，改变了人们对时间、空间和引力的认识。" },
      { l: "哥白尼", r: "日心说", e: "哥白尼提出日心说，认为地球围绕太阳运动。" },
      { l: "瓦特", r: "改良蒸汽机", e: "瓦特改良蒸汽机，使其效率大幅提高，推动工业革命。" },
      { l: "张衡", r: "发明地动仪", e: "东汉张衡发明候风地动仪，用来测定地震方向。" },
    ],
  },

  // ================= 10. 祖玛 =================
  "zuma-math": {
    subject: "math", title: "计算神庙", subtitle: "找到正确的计算结果", grade: "小学二至五年级",
    rounds: [
      { q: "12 × 8 = ？", answer: "96", decoys: ["86", "92", "98", "104", "88"], explain: "12 × 8 = 96，可以想成 10×8=80，2×8=16，80+16=96。" },
      { q: "72 ÷ 9 = ？", answer: "8", decoys: ["6", "7", "9", "12", "64"], explain: "八九七十二，所以 72 ÷ 9 = 8。" },
      { q: "25 × 4 = ？", answer: "100", decoys: ["75", "90", "110", "125", "80"], explain: "25 × 4 = 100，25 和 4 是一对巧算好朋友。" },
      { q: "96 − 48 = ？", answer: "48", decoys: ["38", "42", "52", "58", "44"], explain: "96 − 48 = 48，因为 48 + 48 = 96。" },
      { q: "0.5 + 0.25 = ？", answer: "0.75", decoys: ["0.3", "0.55", "0.7", "0.8", "1.0"], explain: "0.5 就是 0.50，0.50 + 0.25 = 0.75。" },
      { q: "20 的 3/4 是多少？", answer: "15", decoys: ["12", "16", "10", "18", "5"], explain: "把 20 平均分成 4 份，每份是 5，取 3 份就是 15。" },
    ],
  },
  "zuma-en": {
    subject: "english", title: "拼写神庙", subtitle: "找到拼写正确的单词", grade: "小学三至六年级",
    rounds: [
      { q: "“图书馆”的正确拼写是？", answer: "library", decoys: ["libary", "labrary", "librery", "liberry", "libraly"], explain: "library 图书馆，注意中间是 bra，不要漏掉 r。" },
      { q: "“星期三”的正确拼写是？", answer: "Wednesday", decoys: ["Wensday", "Wednsday", "Wednesdey", "Wendsday", "Wedensday"], explain: "Wednesday 星期三，中间的 d 不发音，但拼写不能漏。" },
      { q: "“美味的”正确拼写是？", answer: "delicious", decoys: ["delicios", "delicous", "delitious", "delisious", "delicius"], explain: "delicious 美味的，结尾是 -cious。" },
      { q: "“自行车”的正确拼写是？", answer: "bicycle", decoys: ["bycicle", "bicyle", "bicycal", "bicecle", "bickcle"], explain: "bicycle 自行车，前缀 bi- 表示“两个”，词根 cycle 表示“轮”。" },
      { q: "“朋友”的正确拼写是？", answer: "friend", decoys: ["freind", "firend", "frend", "friand", "frient"], explain: "friend 朋友，记住口诀：fri-end，结尾是 end。" },
      { q: "“天气”的正确拼写是？", answer: "weather", decoys: ["whether", "wether", "weathar", "weater", "wheather"], explain: "weather 天气；whether 是“是否”，两个词发音相近但拼写不同。" },
    ],
  },
  "zuma-cn": {
    subject: "chinese", title: "成语神庙", subtitle: "找到成语缺少的字", grade: "小学三至六年级",
    rounds: [
      { q: "画龙点（ ）", answer: "睛", decoys: ["晴", "精", "青", "清", "情"], explain: "“画龙点睛”点的是眼睛，用目字旁的“睛”。" },
      { q: "守株待（ ）", answer: "兔", decoys: ["免", "龟", "虎", "猫", "羊"], explain: "“守株待兔”讲农夫守在树桩旁等兔子撞上来。" },
      { q: "亡羊补（ ）", answer: "牢", decoys: ["栏", "圈", "房", "门", "网"], explain: "“亡羊补牢”中的“牢”指牲口圈，出了问题及时补救。" },
      { q: "掩耳盗（ ）", answer: "铃", decoys: ["钟", "鼓", "钱", "宝", "灯"], explain: "“掩耳盗铃”指捂住耳朵偷铃铛，比喻自欺欺人。" },
      { q: "刻舟求（ ）", answer: "剑", decoys: ["刀", "箭", "宝", "鱼", "舟"], explain: "“刻舟求剑”讲的是在船上刻记号找掉进江里的剑。" },
      { q: "对牛弹（ ）", answer: "琴", decoys: ["筝", "笛", "歌", "曲", "弦"], explain: "“对牛弹琴”比喻对不懂道理的人讲道理，白费口舌。" },
    ],
  },

  // ================= 11. 下100层 =================
  "down-cn": {
    subject: "chinese", title: "文学常识", subtitle: "选对平台，向文学深处下潜", grade: "小学高年级至初中",
    rounds: [
      { q: "《静夜思》的作者是？", options: ["李白", "杜甫", "白居易"], answer: 0, explain: "《静夜思》是唐代诗人李白的作品。" },
      { q: "被称为“诗圣”的诗人是？", options: ["李白", "杜甫", "王维"], answer: 1, explain: "杜甫被尊称为“诗圣”，他的诗被称为“诗史”。" },
      { q: "《西游记》的作者是？", options: ["曹雪芹", "施耐庵", "吴承恩"], answer: 2, explain: "《西游记》是明代吴承恩创作的长篇神魔小说。" },
      { q: "“床前明月光”的下一句是？", options: ["疑是地上霜", "低头思故乡", "举头望明月"], answer: 0, explain: "“床前明月光，疑是地上霜。举头望明月，低头思故乡。”" },
      { q: "“画龙点睛”比喻什么？", options: ["做事多此一举", "在关键处点明要害", "只顾眼前利益"], answer: 1, explain: "“画龙点睛”比喻在关键处加上一笔，使内容更加传神。" },
      { q: "“三人行，必有我师焉”出自？", options: ["《孟子》", "《庄子》", "《论语》"], answer: 2, explain: "这句话出自《论语·述而》，是孔子的名言。" },
    ],
  },
  "down-math": {
    subject: "math", title: "数学深井", subtitle: "选对答案，继续下探", grade: "小学三至六年级",
    rounds: [
      { q: "小明有 5 盒铅笔，每盒 8 支，一共多少支？", options: ["40 支", "35 支", "45 支"], answer: 0, explain: "5 × 8 = 40（支）。" },
      { q: "长方形长 7 厘米、宽 4 厘米，周长是多少？", options: ["28 厘米", "22 厘米", "11 厘米"], answer: 1, explain: "周长 = (长 + 宽) × 2 = (7 + 4) × 2 = 22 厘米；28 厘米是面积。" },
      { q: "1 小时 15 分钟等于多少分钟？", options: ["65 分钟", "90 分钟", "75 分钟"], answer: 2, explain: "1 小时 = 60 分钟，60 + 15 = 75 分钟。" },
      { q: "找规律：2，4，8，16，（ ）", options: ["32", "24", "20"], answer: 0, explain: "每个数都是前一个数的 2 倍，16 × 2 = 32。" },
      { q: "把 3/4 化成百分数是？", options: ["34%", "75%", "43%"], answer: 1, explain: "3/4 = 0.75 = 75%。" },
      { q: "一个数的 5 倍是 45，这个数是多少？", options: ["8", "40", "9"], answer: 2, explain: "45 ÷ 5 = 9。" },
    ],
  },
  "down-en": {
    subject: "english", title: "英语电梯", subtitle: "选对语法，直达底层", grade: "小学三至六年级",
    rounds: [
      { q: "I ___ a student.", options: ["am", "is", "are"], answer: 0, explain: "主语是 I 时，be 动词用 am。" },
      { q: "She ___ to school every day.", options: ["go", "goes", "going"], answer: 1, explain: "主语 she 是第三人称单数，一般现在时动词加 -es，用 goes。" },
      { q: "There ___ two apples on the table.", options: ["is", "be", "are"], answer: 2, explain: "There be 句型中，be 动词与后面的名词一致；two apples 是复数，用 are。" },
      { q: "“book”的复数形式是？", options: ["books", "bookes", "book"], answer: 0, explain: "book 的复数直接加 -s，变成 books。" },
      { q: "My father is a doctor. He works in a ___.", options: ["school", "hospital", "library"], answer: 1, explain: "doctor 是医生，医生在医院 hospital 工作。" },
      { q: "Which word means “快乐的”？", options: ["angry", "tired", "happy"], answer: 2, explain: "happy 是快乐的；angry 生气的，tired 疲倦的。" },
    ],
  },
  "down-sci": {
    subject: "science", title: "科学矿井", subtitle: "用科学知识选择落点", grade: "小学高年级至初中",
    rounds: [
      { q: "植物进行光合作用的主要场所是？", options: ["叶绿体", "细胞核", "液泡"], answer: 0, explain: "叶绿体是光合作用的场所，能把光能转化成化学能。" },
      { q: "人体呼吸系统的主要器官是？", options: ["心脏", "肺", "胃"], answer: 1, explain: "肺是气体交换的主要器官；心脏属于循环系统。" },
      { q: "地球自转一周大约需要？", options: ["365 天", "30 天", "24 小时"], answer: 2, explain: "地球自转一周约 24 小时，产生昼夜交替；公转一周约 365 天。" },
      { q: "下列属于绝缘体的是？", options: ["塑料", "铜线", "铁钉"], answer: 0, explain: "塑料不容易导电，是绝缘体；铜线和铁钉是导体。" },
      { q: "月相变化的周期大约是？", options: ["一天", "一个月", "一年"], answer: 1, explain: "月相从新月到下一次新月约 29.5 天，大约是一个月。" },
      { q: "太阳系中体积最大的行星是？", options: ["地球", "火星", "木星"], answer: 2, explain: "木星是太阳系中体积和质量最大的行星。" },
    ],
  },
  "down-geo": {
    subject: "geography", title: "世界地理", subtitle: "从世界之最一路向下", grade: "小学高年级至初中",
    rounds: [
      { q: "世界最高的山峰是？", options: ["珠穆朗玛峰", "乞力马扎罗山", "富士山"], answer: 0, explain: "珠穆朗玛峰位于中国和尼泊尔边界，是世界最高峰。" },
      { q: "世界最长的河流是？", options: ["长江", "尼罗河", "亚马孙河"], answer: 1, explain: "尼罗河全长约 6650 千米，通常被认为是世界最长的河流。" },
      { q: "世界最大的热带沙漠是？", options: ["戈壁沙漠", "塔克拉玛干沙漠", "撒哈拉沙漠"], answer: 2, explain: "撒哈拉沙漠位于非洲北部，是世界上最大的热带沙漠。" },
      { q: "世界最大的大洋是？", options: ["太平洋", "大西洋", "印度洋"], answer: 0, explain: "太平洋面积约占世界海洋总面积的一半，是最大的大洋。" },
      { q: "澳大利亚的首都是？", options: ["悉尼", "堪培拉", "墨尔本"], answer: 1, explain: "澳大利亚首都是堪培拉，不是悉尼或墨尔本。" },
      { q: "中国最大的岛屿是？", options: ["海南岛", "崇明岛", "台湾岛"], answer: 2, explain: "台湾岛面积约 3.6 万平方千米，是中国最大的岛屿。" },
    ],
  },

  // ================= 12. 知识扫雷 =================
  "mine-math": {
    subject: "math", title: "质数雷区", subtitle: "标出所有不是质数的数", grade: "小学高年级至初中",
    prompt: "标记所有“不是质数”的格子",
    good: ["2", "3", "5", "7", "11", "13", "17", "19", "23", "29", "31", "37", "41", "43", "47", "53", "59", "61", "67", "71", "73", "79", "83", "89", "97"],
    bad: ["1", "4", "6", "8", "9", "10", "12", "14", "15", "16", "18", "20", "21", "22", "24", "25", "26", "27", "28", "30"],
    explain: "质数只有 1 和它本身两个因数；1 既不是质数也不是合数，4、6、8、9 等都是合数。",
  },
  "mine-bio": {
    subject: "biology", title: "哺乳动物雷区", subtitle: "标出所有不是哺乳动物的动物", grade: "小学高年级至初中",
    prompt: "标记所有“不是哺乳动物”的格子",
    good: ["鲸", "海豚", "蝙蝠", "老鼠", "大象", "狮子", "老虎", "熊猫", "兔子", "鹿", "长颈鹿", "猴子", "海豹", "海牛", "袋鼠", "狼", "狐狸", "马", "牛", "羊", "猪", "狗", "猫", "刺猬", "穿山甲"],
    bad: ["鲨鱼", "企鹅", "鳄鱼", "蜥蜴", "青蛙", "蛇", "海龟", "鸵鸟", "孔雀", "金鱼", "章鱼", "螃蟹", "蜜蜂", "蝴蝶", "蜗牛", "蚯蚓", "水母", "海星", "蜻蜓", "鲨鱼"],
    explain: "鲸、海豚、蝙蝠都用肺呼吸、胎生哺乳，是哺乳动物；鲨鱼是鱼，企鹅是鸟，青蛙是两栖动物。",
  },
  "mine-geo": {
    subject: "geography", title: "内陆省份雷区", subtitle: "标出所有不临海的省级行政区", grade: "小学高年级至初中",
    prompt: "标记所有“不临海”的省级行政区",
    good: ["四川", "云南", "贵州", "湖南", "湖北", "江西", "安徽", "河南", "陕西", "山西", "甘肃", "青海", "宁夏", "新疆", "西藏", "内蒙古", "吉林", "黑龙江", "重庆", "北京", "上海?"],
    bad: ["辽宁", "河北", "天津", "山东", "江苏", "上海", "浙江", "福建", "广东", "广西", "海南", "台湾", "香港", "澳门"],
    explain: "辽宁、河北、山东、江苏、浙江、福建、广东、广西、海南等临海；四川、云南、贵州、湖南、湖北、江西、安徽、河南、陕西、山西、甘肃、青海、宁夏、新疆、西藏、内蒙古、吉林、黑龙江、重庆、北京不临海。",
  },
  "mine-his": {
    subject: "history", title: "唐代诗人雷区", subtitle: "标出所有不是唐代诗人的格子", grade: "小学高年级至初中",
    prompt: "标记所有“不是唐代诗人”的格子",
    good: ["李白", "杜甫", "白居易", "王维", "孟浩然", "王昌龄", "贺知章", "岑参", "高适", "刘禹锡", "柳宗元", "韩愈", "李商隐", "杜牧", "张继", "王之涣", "陈子昂", "李贺", "温庭筠", "元稹", "张若虚", "王勃"],
    bad: ["苏轼", "王安石", "陆游", "辛弃疾", "李清照", "曹操", "屈原", "陶渊明", "纳兰性德", "龚自珍", "杨万里", "范仲淹", "欧阳修", "关汉卿", "马致远", "柳永", "晏殊", "周邦彦"],
    explain: "李白、杜甫、白居易、王维等都是唐代诗人；苏轼、辛弃疾是宋代词人，曹操是东汉末年人物，屈原是战国时期楚国人。",
  },
  "mine-sci": {
    subject: "science", title: "绝缘体雷区", subtitle: "标出所有属于绝缘体的物品", grade: "小学高年级至初中",
    prompt: "标记所有“属于绝缘体”的格子",
    good: ["铁钉", "铜线", "铝箔", "石墨", "盐水", "人体", "大地", "湿木", "硬币", "钢尺", "水银", "碳棒", "钥匙", "回形针", "电线芯", "金属勺", "锡纸", "金戒指", "银手镯", "不锈钢"],
    bad: ["塑料尺", "橡皮", "干木", "玻璃", "陶瓷", "干布", "纸张", "橡胶", "食用油", "蒸馏水", "空气", "干毛巾", "泡沫", "蜡", "尼龙绳", "干燥的木头", "塑料瓶", "玻璃杯", "干抹布", "气球"],
    explain: "金属、石墨、盐水、人体和大地都能导电，是导体；塑料、橡皮、干木头、玻璃、陶瓷等不容易导电，是绝缘体。",
  },
  "mine-en": {
    subject: "english", title: "可数名词雷区", subtitle: "标出所有不可数名词", grade: "小学高年级至初中",
    prompt: "标记所有“不可数名词”的格子",
    good: ["apple", "book", "pen", "cat", "dog", "chair", "table", "student", "idea", "egg", "cup", "car", "tree", "friend", "city", "orange", "bag", "watch", "child", "tomato", "flower", "bottle", "window", "teacher"],
    bad: ["water", "milk", "rice", "bread", "music", "information", "advice", "news", "money", "air", "soup", "cheese", "homework", "furniture", "luggage", "weather", "tea", "juice", "sugar", "paper"],
    explain: "apple、book 等可以直接用 a/an 或加 -s 变复数；water、milk、information、advice 等通常不可数，没有复数形式。",
  },
  "mine-cn": {
    subject: "chinese", title: "错别字雷区", subtitle: "标出所有写错的词语", grade: "小学高年级至初中",
    prompt: "标记所有“写错”的词语",
    good: ["迫不及待", "再接再厉", "一如既往", "兴高采烈", "变本加厉", "走投无路", "甘拜下风", "天翻地覆", "谈笑风生", "委曲求全", "世外桃源", "金榜题名", "一筹莫展", "不胫而走", "出其不意", "按部就班", "墨守成规", "川流不息", "张灯结彩", "栩栩如生", "破釜沉舟", "脍炙人口"],
    bad: ["迫不急待", "再接再励", "一如继往", "兴高彩烈", "变本加利", "走头无路", "甘败下风", "天翻地复", "谈笑风声", "委屈求全", "世外桃园", "金榜提名", "一愁莫展", "不径而走", "出奇不意", "按步就班", "默守成规", "穿流不息", "张灯结采", "栩栩如声", "破斧沉舟", "脍灸人口"],
    explain: "正确写法：迫不及待、再接再厉、一如既往、兴高采烈、变本加厉、走投无路、甘拜下风、天翻地覆、谈笑风生、委曲求全、世外桃源、金榜题名、一筹莫展、不胫而走、出其不意、按部就班、墨守成规、川流不息、张灯结彩、栩栩如生、破釜沉舟、脍炙人口。",
  },
};

// 兼容性清理：去掉占位项（例如误写的 "上海?"）
delete BANKS["mine-geo"].good.splice(BANKS["mine-geo"].good.indexOf("上海?"), 1);
