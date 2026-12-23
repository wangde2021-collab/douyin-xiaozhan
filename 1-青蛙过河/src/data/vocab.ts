export type TierId = 'school' | 'cet' | 'kaoyan' | 'ielts';

export type QuestionMode = 'en2zh' | 'zh2en';

export interface WordEntry {
  en: string;
  zh: string;
  pos: 'v.' | 'n.' | 'adj.' | 'adv.';
  ipa: string;
  tier: TierId;
}

export interface TierMeta {
  id: TierId;
  name: string;
  shortName: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
  color: number;
  colorHex: string;
  padStyle: 'leaf' | 'plank';
  waterTop: string;
  waterMid: string;
  waterBot: string;
  bankGrass: number;
  bankRim: number;
}

export const TIERS: TierMeta[] = [
  {
    id: 'school',
    name: '中学浅溪',
    shortName: '中学',
    subtitle: '初高中高频基础词',
    startLevel: 1,
    endLevel: 5,
    color: 0x22c55e,
    colorHex: '#22c55e',
    padStyle: 'leaf',
    waterTop: '#0d8a9e',
    waterMid: '#15a7b4',
    waterBot: '#095f75',
    bankGrass: 0x22a648,
    bankRim: 0x86efac,
  },
  {
    id: 'cet',
    name: '四六级长河',
    shortName: '四六级',
    subtitle: '大学核心高频词',
    startLevel: 6,
    endLevel: 10,
    color: 0x38bdf8,
    colorHex: '#38bdf8',
    padStyle: 'plank',
    waterTop: '#0e6d8a',
    waterMid: '#16859b',
    waterBot: '#0a4760',
    bankGrass: 0x2b9348,
    bankRim: 0x7dd3fc,
  },
  {
    id: 'kaoyan',
    name: '考研激流',
    shortName: '考研',
    subtitle: '考研重点易混词',
    startLevel: 11,
    endLevel: 15,
    color: 0xf59e0b,
    colorHex: '#f59e0b',
    padStyle: 'leaf',
    waterTop: '#165278',
    waterMid: '#1b6d8f',
    waterBot: '#0d3252',
    bankGrass: 0x1e7a46,
    bankRim: 0xfcd34d,
  },
  {
    id: 'ielts',
    name: '雅思深海',
    shortName: '雅思',
    subtitle: '雅思高阶学术词',
    startLevel: 16,
    endLevel: 20,
    color: 0xc084fc,
    colorHex: '#c084fc',
    padStyle: 'plank',
    waterTop: '#1c3b72',
    waterMid: '#1f5388',
    waterBot: '#0f2049',
    bankGrass: 0x1b6b58,
    bankRim: 0xd8b4fe,
  },
];

export interface LevelConfig {
  level: number;
  tier: TierId;
  steps: number;
  options: 2 | 3;
  timeLimitSec: number;
}

export const TOTAL_LEVELS = 20;

export function getLevelConfig(level: number): LevelConfig {
  const lv = Math.max(1, Math.min(TOTAL_LEVELS, level));
  if (lv <= 5) {
    return {
      level: lv,
      tier: 'school',
      steps: lv <= 2 ? 5 : 6,
      options: lv <= 2 ? 2 : 3,
      timeLimitSec: 5.5,
    };
  }
  if (lv <= 10) {
    return {
      level: lv,
      tier: 'cet',
      steps: 7,
      options: 3,
      timeLimitSec: 5.0,
    };
  }
  if (lv <= 15) {
    return {
      level: lv,
      tier: 'kaoyan',
      steps: 8,
      options: 3,
      timeLimitSec: 4.5,
    };
  }
  return {
    level: lv,
    tier: 'ielts',
    steps: lv >= 19 ? 10 : 9,
    options: 3,
    timeLimitSec: 4.0,
  };
}

export function getTierMeta(tier: TierId): TierMeta {
  return TIERS.find((t) => t.id === tier) ?? TIERS[0];
}

const w = (
  en: string,
  zh: string,
  pos: WordEntry['pos'],
  ipa: string,
  tier: TierId,
): WordEntry => ({ en, zh, pos, ipa, tier });

export const VOCAB: WordEntry[] = [
  // ================= 中学浅溪 (45) =================
  w('achieve', '实现；达到', 'v.', '/əˈtʃiːv/', 'school'),
  w('active', '积极的', 'adj.', '/ˈæktɪv/', 'school'),
  w('advice', '建议；忠告', 'n.', '/ədˈvaɪs/', 'school'),
  w('afford', '负担得起', 'v.', '/əˈfɔːd/', 'school'),
  w('agree', '同意；赞成', 'v.', '/əˈɡriː/', 'school'),
  w('allow', '允许；准许', 'v.', '/əˈlaʊ/', 'school'),
  w('ancient', '古老的', 'adj.', '/ˈeɪnʃənt/', 'school'),
  w('appear', '出现；显得', 'v.', '/əˈpɪə/', 'school'),
  w('avoid', '避免；避开', 'v.', '/əˈvɔɪd/', 'school'),
  w('brave', '勇敢的', 'adj.', '/breɪv/', 'school'),
  w('bridge', '桥梁', 'n.', '/brɪdʒ/', 'school'),
  w('bright', '明亮的', 'adj.', '/braɪt/', 'school'),
  w('cancel', '取消', 'v.', '/ˈkænsl/', 'school'),
  w('chance', '机会；概率', 'n.', '/tʃɑːns/', 'school'),
  w('choose', '选择', 'v.', '/tʃuːz/', 'school'),
  w('clever', '聪明的', 'adj.', '/ˈklevə/', 'school'),
  w('common', '常见的', 'adj.', '/ˈkɒmən/', 'school'),
  w('compare', '比较；对比', 'v.', '/kəmˈpeə/', 'school'),
  w('create', '创造；创作', 'v.', '/kriˈeɪt/', 'school'),
  w('danger', '危险', 'n.', '/ˈdeɪndʒə/', 'school'),
  w('decide', '决定', 'v.', '/dɪˈsaɪd/', 'school'),
  w('depend', '取决于', 'v.', '/dɪˈpend/', 'school'),
  w('develop', '发展；培养', 'v.', '/dɪˈveləp/', 'school'),
  w('divide', '划分；分配', 'v.', '/dɪˈvaɪd/', 'school'),
  w('effort', '努力；尽力', 'n.', '/ˈefət/', 'school'),
  w('encourage', '鼓励', 'v.', '/ɪnˈkʌrɪdʒ/', 'school'),
  w('energy', '能量；精力', 'n.', '/ˈenədʒi/', 'school'),
  w('expect', '期待；预料', 'v.', '/ɪkˈspekt/', 'school'),
  w('explain', '解释；说明', 'v.', '/ɪkˈspleɪn/', 'school'),
  w('famous', '著名的', 'adj.', '/ˈfeɪməs/', 'school'),
  w('forest', '森林', 'n.', '/ˈfɒrɪst/', 'school'),
  w('forget', '忘记', 'v.', '/fəˈɡet/', 'school'),
  w('habit', '习惯', 'n.', '/ˈhæbɪt/', 'school'),
  w('honest', '诚实的', 'adj.', '/ˈɒnɪst/', 'school'),
  w('improve', '改善；提高', 'v.', '/ɪmˈpruːv/', 'school'),
  w('invent', '发明；创造', 'v.', '/ɪnˈvent/', 'school'),
  w('journey', '旅程；旅行', 'n.', '/ˈdʒɜːni/', 'school'),
  w('manage', '管理；设法', 'v.', '/ˈmænɪdʒ/', 'school'),
  w('memory', '记忆；回忆', 'n.', '/ˈmeməri/', 'school'),
  w('nature', '自然；天性', 'n.', '/ˈneɪtʃə/', 'school'),
  w('patient', '耐心的', 'adj.', '/ˈpeɪʃnt/', 'school'),
  w('protect', '保护', 'v.', '/prəˈtekt/', 'school'),
  w('provide', '提供', 'v.', '/prəˈvaɪd/', 'school'),
  w('remain', '保持；剩余', 'v.', '/rɪˈmeɪn/', 'school'),
  w('silent', '安静的', 'adj.', '/ˈsaɪlənt/', 'school'),

  // ================= 四六级长河 (45) =================
  w('abandon', '放弃；抛弃', 'v.', '/əˈbændən/', 'cet'),
  w('absorb', '吸收；吸引', 'v.', '/əbˈzɔːb/', 'cet'),
  w('abundant', '丰富的', 'adj.', '/əˈbʌndənt/', 'cet'),
  w('accurate', '准确的', 'adj.', '/ˈækjərət/', 'cet'),
  w('adapt', '适应；改编', 'v.', '/əˈdæpt/', 'cet'),
  w('adequate', '足够的', 'adj.', '/ˈædɪkwət/', 'cet'),
  w('adopt', '采用；收养', 'v.', '/əˈdɒpt/', 'cet'),
  w('affect', '影响；感动', 'v.', '/əˈfekt/', 'cet'),
  w('analyze', '分析', 'v.', '/ˈænəlaɪz/', 'cet'),
  w('annual', '每年的', 'adj.', '/ˈænjuəl/', 'cet'),
  w('approach', '接近；方法', 'v.', '/əˈprəʊtʃ/', 'cet'),
  w('arise', '出现；产生', 'v.', '/əˈraɪz/', 'cet'),
  w('assume', '假定；承担', 'v.', '/əˈsjuːm/', 'cet'),
  w('attach', '附着；依恋', 'v.', '/əˈtætʃ/', 'cet'),
  w('attempt', '尝试；企图', 'v.', '/əˈtempt/', 'cet'),
  w('attract', '吸引', 'v.', '/əˈtrækt/', 'cet'),
  w('available', '可用的', 'adj.', '/əˈveɪləbl/', 'cet'),
  w('balance', '平衡', 'n.', '/ˈbæləns/', 'cet'),
  w('benefit', '益处；获益', 'n.', '/ˈbenɪfɪt/', 'cet'),
  w('brief', '简短的', 'adj.', '/briːf/', 'cet'),
  w('capable', '有能力的', 'adj.', '/ˈkeɪpəbl/', 'cet'),
  w('capture', '捕获；夺取', 'v.', '/ˈkæptʃə/', 'cet'),
  w('category', '类别；范畴', 'n.', '/ˈkætəɡəri/', 'cet'),
  w('challenge', '挑战', 'n.', '/ˈtʃælɪndʒ/', 'cet'),
  w('claim', '声称；索赔', 'v.', '/kleɪm/', 'cet'),
  w('collapse', '倒塌；崩溃', 'v.', '/kəˈlæps/', 'cet'),
  w('combine', '结合；联合', 'v.', '/kəmˈbaɪn/', 'cet'),
  w('commit', '承诺；犯错', 'v.', '/kəˈmɪt/', 'cet'),
  w('complex', '复杂的', 'adj.', '/ˈkɒmpleks/', 'cet'),
  w('concern', '关心；涉及', 'n.', '/kənˈsɜːn/', 'cet'),
  w('confirm', '确认；证实', 'v.', '/kənˈfɜːm/', 'cet'),
  w('conflict', '冲突；矛盾', 'n.', '/ˈkɒnflɪkt/', 'cet'),
  w('consume', '消耗；消费', 'v.', '/kənˈsjuːm/', 'cet'),
  w('contain', '包含；容纳', 'v.', '/kənˈteɪn/', 'cet'),
  w('contrast', '对比；反差', 'n.', '/ˈkɒntrɑːst/', 'cet'),
  w('convince', '说服；使信服', 'v.', '/kənˈvɪns/', 'cet'),
  w('crucial', '至关重要的', 'adj.', '/ˈkruːʃl/', 'cet'),
  w('decline', '下降；婉拒', 'v.', '/dɪˈklaɪn/', 'cet'),
  w('define', '定义；界定', 'v.', '/dɪˈfaɪn/', 'cet'),
  w('demand', '要求；需求', 'n.', '/dɪˈmɑːnd/', 'cet'),
  w('derive', '源于；导出', 'v.', '/dɪˈraɪv/', 'cet'),
  w('deserve', '值得；应得', 'v.', '/dɪˈzɜːv/', 'cet'),
  w('detect', '探测；发觉', 'v.', '/dɪˈtekt/', 'cet'),
  w('distinct', '明显的；不同的', 'adj.', '/dɪˈstɪŋkt/', 'cet'),
  w('diverse', '多样的', 'adj.', '/daɪˈvɜːs/', 'cet'),

  // ================= 考研激流 (45) =================
  w('abstract', '抽象的；摘要', 'adj.', '/ˈæbstrækt/', 'kaoyan'),
  w('accelerate', '加速', 'v.', '/əkˈseləreɪt/', 'kaoyan'),
  w('accessible', '易接近的', 'adj.', '/əkˈsesəbl/', 'kaoyan'),
  w('accommodate', '容纳；适应', 'v.', '/əˈkɒmədeɪt/', 'kaoyan'),
  w('acknowledge', '承认；致谢', 'v.', '/əkˈnɒlɪdʒ/', 'kaoyan'),
  w('acquire', '获得；学到', 'v.', '/əˈkwaɪə/', 'kaoyan'),
  w('advocate', '提倡；拥护', 'v.', '/ˈædvəkeɪt/', 'kaoyan'),
  w('allocate', '分配；拨出', 'v.', '/ˈæləkeɪt/', 'kaoyan'),
  w('ambiguous', '模棱两可的', 'adj.', '/æmˈbɪɡjuəs/', 'kaoyan'),
  w('anticipate', '预期；预料', 'v.', '/ænˈtɪsɪpeɪt/', 'kaoyan'),
  w('apparent', '明显的', 'adj.', '/əˈpærənt/', 'kaoyan'),
  w('arbitrary', '武断的；任意的', 'adj.', '/ˈɑːbɪtrəri/', 'kaoyan'),
  w('attribute', '归因于；属性', 'v.', '/əˈtrɪbjuːt/', 'kaoyan'),
  w('authentic', '真实的；正宗的', 'adj.', '/ɔːˈθentɪk/', 'kaoyan'),
  w('bias', '偏见；倾向', 'n.', '/ˈbaɪəs/', 'kaoyan'),
  w('cease', '停止；终止', 'v.', '/siːs/', 'kaoyan'),
  w('coherent', '连贯的', 'adj.', '/kəʊˈhɪərənt/', 'kaoyan'),
  w('coincide', '巧合；一致', 'v.', '/ˌkəʊɪnˈsaɪd/', 'kaoyan'),
  w('compel', '强迫；迫使', 'v.', '/kəmˈpel/', 'kaoyan'),
  w('compensate', '补偿；弥补', 'v.', '/ˈkɒmpenseɪt/', 'kaoyan'),
  w('competent', '胜任的', 'adj.', '/ˈkɒmpɪtənt/', 'kaoyan'),
  w('compile', '汇编；编译', 'v.', '/kəmˈpaɪl/', 'kaoyan'),
  w('complement', '补充；补足', 'v.', '/ˈkɒmplɪment/', 'kaoyan'),
  w('compliment', '赞美；恭维', 'n.', '/ˈkɒmplɪmənt/', 'kaoyan'),
  w('compromise', '妥协；折中', 'n.', '/ˈkɒmprəmaɪz/', 'kaoyan'),
  w('conceal', '隐藏；隐瞒', 'v.', '/kənˈsiːl/', 'kaoyan'),
  w('conceive', '构想；怀有', 'v.', '/kənˈsiːv/', 'kaoyan'),
  w('condemn', '谴责；判刑', 'v.', '/kənˈdem/', 'kaoyan'),
  w('conform', '遵守；符合', 'v.', '/kənˈfɔːm/', 'kaoyan'),
  w('confront', '面对；对抗', 'v.', '/kənˈfrʌnt/', 'kaoyan'),
  w('consensus', '共识；一致', 'n.', '/kənˈsensəs/', 'kaoyan'),
  w('conserve', '保护；保存', 'v.', '/kənˈsɜːv/', 'kaoyan'),
  w('consistent', '一致的；一贯的', 'adj.', '/kənˈsɪstənt/', 'kaoyan'),
  w('constitute', '构成；组成', 'v.', '/ˈkɒnstɪtjuːt/', 'kaoyan'),
  w('constrain', '约束；限制', 'v.', '/kənˈstreɪn/', 'kaoyan'),
  w('contempt', '轻蔑；鄙视', 'n.', '/kənˈtempt/', 'kaoyan'),
  w('contradict', '反驳；矛盾', 'v.', '/ˌkɒntrəˈdɪkt/', 'kaoyan'),
  w('controversy', '争议；争论', 'n.', '/ˈkɒntrəvɜːsi/', 'kaoyan'),
  w('converge', '汇聚；趋同', 'v.', '/kənˈvɜːdʒ/', 'kaoyan'),
  w('correlate', '相关；关联', 'v.', '/ˈkɒrəleɪt/', 'kaoyan'),
  w('credible', '可信的', 'adj.', '/ˈkredəbl/', 'kaoyan'),
  w('deduce', '推断；演绎', 'v.', '/dɪˈdjuːs/', 'kaoyan'),
  w('deficit', '赤字；逆差', 'n.', '/ˈdefɪsɪt/', 'kaoyan'),
  w('deliberate', '故意的；深思的', 'adj.', '/dɪˈlɪbərət/', 'kaoyan'),
  w('diminish', '减少；削弱', 'v.', '/dɪˈmɪnɪʃ/', 'kaoyan'),

  // ================= 雅思深海 (45) =================
  w('alleviate', '缓解；减轻', 'v.', '/əˈliːvieɪt/', 'ielts'),
  w('ambivalent', '矛盾的', 'adj.', '/æmˈbɪvələnt/', 'ielts'),
  w('ameliorate', '改善；改良', 'v.', '/əˈmiːliəreɪt/', 'ielts'),
  w('anomaly', '异常；反常', 'n.', '/əˈnɒməli/', 'ielts'),
  w('bolster', '支持；巩固', 'v.', '/ˈbəʊlstə/', 'ielts'),
  w('candid', '坦率的', 'adj.', '/ˈkændɪd/', 'ielts'),
  w('catalyst', '催化剂', 'n.', '/ˈkætəlɪst/', 'ielts'),
  w('chronic', '慢性的；长期的', 'adj.', '/ˈkrɒnɪk/', 'ielts'),
  w('cogent', '有说服力的', 'adj.', '/ˈkəʊdʒənt/', 'ielts'),
  w('conjecture', '推测；猜测', 'n.', '/kənˈdʒektʃə/', 'ielts'),
  w('contentious', '有争议的', 'adj.', '/kənˈtenʃəs/', 'ielts'),
  w('corroborate', '证实；佐证', 'v.', '/kəˈrɒbəreɪt/', 'ielts'),
  w('culminate', '达到顶点', 'v.', '/ˈkʌlmɪneɪt/', 'ielts'),
  w('curtail', '缩减；削减', 'v.', '/kɜːˈteɪl/', 'ielts'),
  w('dearth', '缺乏；稀缺', 'n.', '/dɜːθ/', 'ielts'),
  w('detrimental', '有害的', 'adj.', '/ˌdetrɪˈmentl/', 'ielts'),
  w('disseminate', '传播；散布', 'v.', '/dɪˈsemɪneɪt/', 'ielts'),
  w('divergent', '分歧的', 'adj.', '/daɪˈvɜːdʒənt/', 'ielts'),
  w('eclectic', '兼收并蓄的', 'adj.', '/ɪˈklektɪk/', 'ielts'),
  w('eloquent', '雄辩的', 'adj.', '/ˈeləkwənt/', 'ielts'),
  w('elusive', '难懂的；逃避的', 'adj.', '/ɪˈluːsɪv/', 'ielts'),
  w('empirical', '实证的；经验的', 'adj.', '/ɪmˈpɪrɪkl/', 'ielts'),
  w('ephemeral', '短暂的', 'adj.', '/ɪˈfemərəl/', 'ielts'),
  w('eradicate', '根除；消灭', 'v.', '/ɪˈrædɪkeɪt/', 'ielts'),
  w('exacerbate', '恶化；加剧', 'v.', '/ɪɡˈzæsəbeɪt/', 'ielts'),
  w('feasible', '可行的', 'adj.', '/ˈfiːzəbl/', 'ielts'),
  w('fluctuate', '波动；起伏', 'v.', '/ˈflʌktʃueɪt/', 'ielts'),
  w('foster', '培养；促进', 'v.', '/ˈfɒstə/', 'ielts'),
  w('futile', '徒劳的', 'adj.', '/ˈfjuːtaɪl/', 'ielts'),
  w('hamper', '妨碍；阻碍', 'v.', '/ˈhæmpə/', 'ielts'),
  w('imminent', '即将发生的', 'adj.', '/ˈɪmɪnənt/', 'ielts'),
  w('impede', '阻碍；妨碍', 'v.', '/ɪmˈpiːd/', 'ielts'),
  w('incentive', '激励；动机', 'n.', '/ɪnˈsentɪv/', 'ielts'),
  w('induce', '诱发；引起', 'v.', '/ɪnˈdjuːs/', 'ielts'),
  w('inherent', '固有的；内在的', 'adj.', '/ɪnˈherənt/', 'ielts'),
  w('inhibit', '抑制；阻止', 'v.', '/ɪnˈhɪbɪt/', 'ielts'),
  w('intricate', '错综复杂的', 'adj.', '/ˈɪntrɪkət/', 'ielts'),
  w('lucrative', '有利可图的', 'adj.', '/ˈluːkrətɪv/', 'ielts'),
  w('mitigate', '缓和；减轻', 'v.', '/ˈmɪtɪɡeɪt/', 'ielts'),
  w('nuance', '细微差别', 'n.', '/ˈnjuːɑːns/', 'ielts'),
  w('obsolete', '过时的；淘汰的', 'adj.', '/ˌɒbsəˈliːt/', 'ielts'),
  w('paradox', '悖论；矛盾', 'n.', '/ˈpærədɒks/', 'ielts'),
  w('pragmatic', '务实的', 'adj.', '/præɡˈmætɪk/', 'ielts'),
  w('resilient', '有韧性的', 'adj.', '/rɪˈzɪliənt/', 'ielts'),
  w('ubiquitous', '无处不在的', 'adj.', '/juːˈbɪkwɪtəs/', 'ielts'),
];

export interface StepQuestion {
  target: WordEntry;
  mode: QuestionMode;
  promptText: string;
  promptSub: string;
  options: {
    label: string;
    isCorrect: boolean;
    word: WordEntry;
  }[];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildLevelPool(tier: TierId, count: number): WordEntry[] {
  const tierWords = shuffle(VOCAB.filter((v) => v.tier === tier));
  if (tierWords.length >= count) return tierWords.slice(0, count);
  const rest = shuffle(VOCAB.filter((v) => v.tier !== tier));
  return [...tierWords, ...rest].slice(0, count);
}

/**
 * 为单步生成题目（支持随机双向模式 + 荷叶英文长度保护）
 */
export function buildStepQuestion(target: WordEntry, optionCount: 2 | 3): StepQuestion {
  const sameTier = VOCAB.filter((v) => v.en !== target.en && v.zh !== target.zh && v.tier === target.tier);
  const samePos = sameTier.filter((v) => v.pos === target.pos);
  const pool = shuffle(samePos.length >= optionCount - 1 ? samePos : sameTier);
  const distractors = pool.slice(0, optionCount - 1);

  const allWords = shuffle([target, ...distractors]);
  const maxEnLen = Math.max(...allWords.map((item) => item.en.length));

  // 随机双向：若荷叶需显示英文且有超过 10 字母的长词，自动切换为“底卡英→荷叶中”防溢出
  let mode: QuestionMode = Math.random() < 0.5 ? 'en2zh' : 'zh2en';
  if (mode === 'zh2en' && maxEnLen > 10) {
    mode = 'en2zh';
  }

  return {
    target,
    mode,
    promptText: mode === 'en2zh' ? target.en : target.zh,
    promptSub: mode === 'en2zh' ? `${target.pos}  ${target.ipa}` : `${target.pos} · 选出对应英文单词`,
    options: allWords.map((item) => ({
      label: mode === 'en2zh' ? item.zh : item.en,
      isCorrect: item.en === target.en,
      word: item,
    })),
  };
}
