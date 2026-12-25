import fullData from './vocab-full.json';

export type TierId = 'school' | 'cet' | 'kaoyan' | 'ielts';
export type QuestionMode = 'en2zh' | 'zh2en';

export interface WordEntry {
  en: string;
  zh: string; // 荷叶/木筏选项上的中文提示或释义
  fullZh: string; // 错题复盘用的中文内容
  pos: string;
  ipa: string;
  tier: TierId;
  tag?: string; // 单元/课时标签
}

export interface TierMeta {
  id: TierId;
  name: string;
  shortName: string;
  subtitle: string;
  wordCount: number;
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

type CompactRow = [string, string, string, string, string, string];
const rawFull = fullData as { kaoyan: CompactRow[]; ielts: CompactRow[] };

const w = (
  en: string,
  zh: string,
  pos: string,
  ipa: string,
  tier: TierId,
  tag?: string,
): WordEntry => ({ en, zh, fullZh: zh, pos, ipa, tier, tag });

const SCHOOL_WORDS: WordEntry[] = [
  w('achieve', '实现；达到', 'v.', '/əˈtʃiːv/', 'school', '中学高频'),
  w('active', '积极的', 'adj.', '/ˈæktɪv/', 'school', '中学高频'),
  w('advice', '建议；忠告', 'n.', '/ədˈvaɪs/', 'school', '中学高频'),
  w('afford', '负担得起', 'v.', '/əˈfɔːd/', 'school', '中学高频'),
  w('agree', '同意；赞成', 'v.', '/əˈɡriː/', 'school', '中学高频'),
  w('allow', '允许；准许', 'v.', '/əˈlaʊ/', 'school', '中学高频'),
  w('ancient', '古老的', 'adj.', '/ˈeɪnʃənt/', 'school', '中学高频'),
  w('appear', '出现；显得', 'v.', '/əˈpɪə/', 'school', '中学高频'),
  w('avoid', '避免；避开', 'v.', '/əˈvɔɪd/', 'school', '中学高频'),
  w('brave', '勇敢的', 'adj.', '/breɪv/', 'school', '中学高频'),
  w('bridge', '桥梁', 'n.', '/brɪdʒ/', 'school', '中学高频'),
  w('bright', '明亮的', 'adj.', '/braɪt/', 'school', '中学高频'),
  w('cancel', '取消', 'v.', '/ˈkænsl/', 'school', '中学高频'),
  w('chance', '机会；概率', 'n.', '/tʃɑːns/', 'school', '中学高频'),
  w('choose', '选择', 'v.', '/tʃuːz/', 'school', '中学高频'),
  w('clever', '聪明的', 'adj.', '/ˈklevə/', 'school', '中学高频'),
  w('common', '常见的', 'adj.', '/ˈkɒmən/', 'school', '中学高频'),
  w('compare', '比较；对比', 'v.', '/kəmˈpeə/', 'school', '中学高频'),
  w('create', '创造；创作', 'v.', '/kriˈeɪt/', 'school', '中学高频'),
  w('danger', '危险', 'n.', '/ˈdeɪndʒə/', 'school', '中学高频'),
  w('decide', '决定', 'v.', '/dɪˈsaɪd/', 'school', '中学高频'),
  w('depend', '取决于', 'v.', '/dɪˈpend/', 'school', '中学高频'),
  w('develop', '发展；培养', 'v.', '/dɪˈveləp/', 'school', '中学高频'),
  w('divide', '划分；分配', 'v.', '/dɪˈvaɪd/', 'school', '中学高频'),
  w('effort', '努力；尽力', 'n.', '/ˈefət/', 'school', '中学高频'),
  w('encourage', '鼓励', 'v.', '/ɪnˈkʌrɪdʒ/', 'school', '中学高频'),
  w('energy', '能量；精力', 'n.', '/ˈenədʒi/', 'school', '中学高频'),
  w('expect', '期待；预料', 'v.', '/ɪkˈspekt/', 'school', '中学高频'),
  w('explain', '解释；说明', 'v.', '/ɪkˈspleɪn/', 'school', '中学高频'),
  w('famous', '著名的', 'adj.', '/ˈfeɪməs/', 'school', '中学高频'),
  w('forest', '森林', 'n.', '/ˈfɒrɪst/', 'school', '中学高频'),
  w('forget', '忘记', 'v.', '/fəˈɡet/', 'school', '中学高频'),
  w('habit', '习惯', 'n.', '/ˈhæbɪt/', 'school', '中学高频'),
  w('honest', '诚实的', 'adj.', '/ˈɒnɪst/', 'school', '中学高频'),
  w('improve', '改善；提高', 'v.', '/ɪmˈpruːv/', 'school', '中学高频'),
  w('invent', '发明；创造', 'v.', '/ɪnˈvent/', 'school', '中学高频'),
  w('journey', '旅程；旅行', 'n.', '/ˈdʒɜːni/', 'school', '中学高频'),
  w('manage', '管理；设法', 'v.', '/ˈmænɪdʒ/', 'school', '中学高频'),
  w('memory', '记忆；回忆', 'n.', '/ˈmeməri/', 'school', '中学高频'),
  w('nature', '自然；天性', 'n.', '/ˈneɪtʃə/', 'school', '中学高频'),
  w('patient', '耐心的', 'adj.', '/ˈpeɪʃnt/', 'school', '中学高频'),
  w('protect', '保护', 'v.', '/prəˈtekt/', 'school', '中学高频'),
  w('provide', '提供', 'v.', '/prəˈvaɪd/', 'school', '中学高频'),
  w('remain', '保持；剩余', 'v.', '/rɪˈmeɪn/', 'school', '中学高频'),
  w('silent', '安静的', 'adj.', '/ˈsaɪlənt/', 'school', '中学高频'),
];

const CET_WORDS: WordEntry[] = [
  w('abandon', '放弃；抛弃', 'v.', '/əˈbændən/', 'cet', '四六级核心'),
  w('absorb', '吸收；吸引', 'v.', '/əbˈzɔːb/', 'cet', '四六级核心'),
  w('abundant', '丰富的', 'adj.', '/əˈbʌndənt/', 'cet', '四六级核心'),
  w('accurate', '准确的', 'adj.', '/ˈækjərət/', 'cet', '四六级核心'),
  w('adapt', '适应；改编', 'v.', '/əˈdæpt/', 'cet', '四六级核心'),
  w('adequate', '足够的', 'adj.', '/ˈædɪkwət/', 'cet', '四六级核心'),
  w('adopt', '采用；收养', 'v.', '/əˈdɒpt/', 'cet', '四六级核心'),
  w('affect', '影响；感动', 'v.', '/əˈfekt/', 'cet', '四六级核心'),
  w('analyze', '分析', 'v.', '/ˈænəlaɪz/', 'cet', '四六级核心'),
  w('annual', '每年的', 'adj.', '/ˈænjuəl/', 'cet', '四六级核心'),
  w('approach', '接近；方法', 'v.', '/əˈprəʊtʃ/', 'cet', '四六级核心'),
  w('arise', '出现；产生', 'v.', '/əˈraɪz/', 'cet', '四六级核心'),
  w('assume', '假定；承担', 'v.', '/əˈsjuːm/', 'cet', '四六级核心'),
  w('attach', '附着；依恋', 'v.', '/əˈtætʃ/', 'cet', '四六级核心'),
  w('attempt', '尝试；企图', 'v.', '/əˈtempt/', 'cet', '四六级核心'),
  w('attract', '吸引', 'v.', '/əˈtrækt/', 'cet', '四六级核心'),
  w('available', '可用的', 'adj.', '/əˈveɪləbl/', 'cet', '四六级核心'),
  w('balance', '平衡', 'n.', '/ˈbæləns/', 'cet', '四六级核心'),
  w('benefit', '益处；获益', 'n.', '/ˈbenɪfɪt/', 'cet', '四六级核心'),
  w('brief', '简短的', 'adj.', '/briːf/', 'cet', '四六级核心'),
  w('capable', '有能力的', 'adj.', '/ˈkeɪpəbl/', 'cet', '四六级核心'),
  w('capture', '捕获；夺取', 'v.', '/ˈkæptʃə/', 'cet', '四六级核心'),
  w('category', '类别；范畴', 'n.', '/ˈkætəɡəri/', 'cet', '四六级核心'),
  w('challenge', '挑战', 'n.', '/ˈtʃælɪndʒ/', 'cet', '四六级核心'),
  w('claim', '声称；索赔', 'v.', '/kleɪm/', 'cet', '四六级核心'),
  w('collapse', '倒塌；崩溃', 'v.', '/kəˈlæps/', 'cet', '四六级核心'),
  w('combine', '结合；联合', 'v.', '/kəmˈbaɪn/', 'cet', '四六级核心'),
  w('commit', '承诺；犯错', 'v.', '/kəˈmɪt/', 'cet', '四六级核心'),
  w('complex', '复杂的', 'adj.', '/ˈkɒmpleks/', 'cet', '四六级核心'),
  w('concern', '关心；涉及', 'n.', '/kənˈsɜːn/', 'cet', '四六级核心'),
  w('confirm', '确认；证实', 'v.', '/kənˈfɜːm/', 'cet', '四六级核心'),
  w('conflict', '冲突；矛盾', 'n.', '/ˈkɒnflɪkt/', 'cet', '四六级核心'),
  w('consume', '消耗；消费', 'v.', '/kənˈsjuːm/', 'cet', '四六级核心'),
  w('contain', '包含；容纳', 'v.', '/kənˈteɪn/', 'cet', '四六级核心'),
  w('contrast', '对比；反差', 'n.', '/ˈkɒntrɑːst/', 'cet', '四六级核心'),
  w('convince', '说服；使信服', 'v.', '/kənˈvɪns/', 'cet', '四六级核心'),
  w('crucial', '至关重要的', 'adj.', '/ˈkruːʃl/', 'cet', '四六级核心'),
  w('decline', '下降；婉拒', 'v.', '/dɪˈklaɪn/', 'cet', '四六级核心'),
  w('define', '定义；界定', 'v.', '/dɪˈfaɪn/', 'cet', '四六级核心'),
  w('demand', '要求；需求', 'n.', '/dɪˈmɑːnd/', 'cet', '四六级核心'),
  w('derive', '源于；导出', 'v.', '/dɪˈraɪv/', 'cet', '四六级核心'),
  w('deserve', '值得；应得', 'v.', '/dɪˈzɜːv/', 'cet', '四六级核心'),
  w('detect', '探测；发觉', 'v.', '/dɪˈtekt/', 'cet', '四六级核心'),
  w('distinct', '明显的；不同的', 'adj.', '/dɪˈstɪŋkt/', 'cet', '四六级核心'),
  w('diverse', '多样的', 'adj.', '/daɪˈvɜːs/', 'cet', '四六级核心'),
];

const KAOYAN_WORDS: WordEntry[] = rawFull.kaoyan.map(([en, zh, pos, ipa, fullZh, tag]) => ({
  en,
  zh,
  pos,
  ipa,
  fullZh,
  tier: 'kaoyan',
  tag,
}));

const IELTS_WORDS: WordEntry[] = rawFull.ielts.map(([en, zh, pos, ipa, fullZh, tag]) => ({
  en,
  zh,
  pos,
  ipa,
  fullZh,
  tier: 'ielts',
  tag,
}));
export const WORDS_PER_LEVEL = 10;
const levelCount = (words: WordEntry[]) => Math.ceil(words.length / WORDS_PER_LEVEL);
export const SCHOOL_START_LEVEL = 1;
export const SCHOOL_LEVEL_COUNT = levelCount(SCHOOL_WORDS);
export const CET_START_LEVEL = SCHOOL_START_LEVEL + SCHOOL_LEVEL_COUNT;
export const CET_LEVEL_COUNT = levelCount(CET_WORDS);
export const KAOYAN_START_LEVEL = CET_START_LEVEL + CET_LEVEL_COUNT;
export const KAOYAN_LEVEL_COUNT = levelCount(KAOYAN_WORDS);
export const KAOYAN_BASE_WORDS = 2500;
export const KAOYAN_CORE_START_LEVEL = KAOYAN_START_LEVEL + Math.ceil(KAOYAN_BASE_WORDS / WORDS_PER_LEVEL);
export const IELTS_START_LEVEL = KAOYAN_START_LEVEL + KAOYAN_LEVEL_COUNT;
export const IELTS_LEVEL_COUNT = levelCount(IELTS_WORDS);
export const TOTAL_LEVELS = IELTS_START_LEVEL + IELTS_LEVEL_COUNT - 1;

export const VOCAB_BY_TIER: Record<TierId, WordEntry[]> = {
  school: SCHOOL_WORDS,
  cet: CET_WORDS,
  kaoyan: KAOYAN_WORDS,
  ielts: IELTS_WORDS,
};

export const TIERS: TierMeta[] = [
  {
    id: 'school',
    name: '中学浅溪',
    shortName: '中学',
    subtitle: '从常见词开始 · 逐关练习',
    wordCount: SCHOOL_WORDS.length,
    startLevel: SCHOOL_START_LEVEL,
    endLevel: SCHOOL_START_LEVEL + SCHOOL_LEVEL_COUNT - 1,
    color: 0x22c55e,
    colorHex: '#22c55e',
    padStyle: 'leaf',
    waterTop: '#0b5665',
    waterMid: '#086979',
    waterBot: '#073b4e',
    bankGrass: 0x22a648,
    bankRim: 0x86efac,
  },
  {
    id: 'cet',
    name: '四六级长河',
    shortName: '四六级',
    subtitle: '大学核心词汇 · 逐关练习',
    wordCount: CET_WORDS.length,
    startLevel: CET_START_LEVEL,
    endLevel: CET_START_LEVEL + CET_LEVEL_COUNT - 1,
    color: 0x38bdf8,
    colorHex: '#38bdf8',
    padStyle: 'plank',
    waterTop: '#0b5067',
    waterMid: '#0c6074',
    waterBot: '#08384b',
    bankGrass: 0x2b9348,
    bankRim: 0x7dd3fc,
  },
  {
    id: 'kaoyan',
    name: '考研激流',
    shortName: '考研',
    subtitle: '基础段接必考段 · 课程顺序闯关',
    wordCount: KAOYAN_WORDS.length,
    startLevel: KAOYAN_START_LEVEL,
    endLevel: KAOYAN_START_LEVEL + KAOYAN_LEVEL_COUNT - 1,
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
    subtitle: '按原课程顺序逐关练习',
    wordCount: IELTS_WORDS.length,
    startLevel: IELTS_START_LEVEL,
    endLevel: IELTS_START_LEVEL + IELTS_LEVEL_COUNT - 1,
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

export function getLevelConfig(level: number): LevelConfig {
  const lv = Math.max(1, Math.min(TOTAL_LEVELS, level));
  const tier = TIERS.find((candidate) => lv >= candidate.startLevel && lv <= candidate.endLevel) ?? TIERS[0];
  const localIndex = lv - tier.startLevel;
  const steps = Math.min(WORDS_PER_LEVEL, tier.wordCount - localIndex * WORDS_PER_LEVEL);
  const timeLimitSec = tier.id === 'school' ? 5.5 : tier.id === 'cet' ? 5 : tier.id === 'kaoyan' ? 4.5 : 4.2;
  return {
    level: lv,
    tier: tier.id,
    steps,
    options: tier.id === 'school' && localIndex < 2 ? 2 : 3,
    timeLimitSec,
  };
}

export function getTierMeta(tier: TierId): TierMeta {
  return TIERS.find((t) => t.id === tier) ?? TIERS[0];
}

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

/** 按每关10词稳定切片；考研/雅思沿用原课程顺序 */
export function buildLevelPool(tier: TierId, count: number, level?: number): WordEntry[] {
  const words = VOCAB_BY_TIER[tier];
  const meta = getTierMeta(tier);
  if (level === undefined) {
    // 随机抽一词或随机取样
    const out: WordEntry[] = [];
    const seen = new Set<string>();
    let guard = 0;
    while (out.length < count && guard < count * 20) {
      guard++;
      const pick = words[Math.floor(Math.random() * words.length)];
      if (!seen.has(pick.en)) {
        seen.add(pick.en);
        out.push(pick);
      }
    }
    return out;
  }

  const indexInTier = Math.max(0, level - meta.startLevel);
  const startOffset = indexInTier * WORDS_PER_LEVEL;
  return shuffle(words.slice(startOffset, startOffset + count));
}

export function pickReplacementWord(tier: TierId, excludeEn: Set<string>): WordEntry {
  const words = VOCAB_BY_TIER[tier];
  for (let i = 0; i < 40; i++) {
    const candidate = words[Math.floor(Math.random() * words.length)];
    if (!excludeEn.has(candidate.en)) return candidate;
  }
  return words[Math.floor(Math.random() * words.length)];
}

/** 同词库优先按词性选择干扰项，保证拼写和释义不重复 */
export function buildStepQuestion(target: WordEntry, optionCount: 2 | 3): StepQuestion {
  const pool = VOCAB_BY_TIER[target.tier];
  const distractors: WordEntry[] = [];
  const usedEn = new Set<string>([target.en.toLowerCase()]);
  const usedZh = new Set<string>([target.zh]);

  // 先尝试 35 次随机挑选同词性词
  for (let attempt = 0; attempt < 35 && distractors.length < optionCount - 1; attempt++) {
    const cand = pool[Math.floor(Math.random() * pool.length)];
    const enLow = cand.en.toLowerCase();
    if (cand.pos === target.pos && !usedEn.has(enLow) && !usedZh.has(cand.zh)) {
      usedEn.add(enLow);
      usedZh.add(cand.zh);
      distractors.push(cand);
    }
  }
  // 补齐剩余干扰项（不限词性）
  for (let attempt = 0; attempt < 80 && distractors.length < optionCount - 1; attempt++) {
    const cand = pool[Math.floor(Math.random() * pool.length)];
    const enLow = cand.en.toLowerCase();
    if (!usedEn.has(enLow) && !usedZh.has(cand.zh)) {
      usedEn.add(enLow);
      usedZh.add(cand.zh);
      distractors.push(cand);
    }
  }

  const allWords = shuffle([target, ...distractors]);
  const maxEnLen = Math.max(...allWords.map((item) => item.en.length));

  // 英语题随机双向
  let mode: QuestionMode = Math.random() < 0.5 ? 'en2zh' : 'zh2en';
  if (mode === 'zh2en' && (maxEnLen > 10 || allWords.some((item) => item.en.includes(' ')))) {
    mode = 'en2zh';
  }

  return {
    target,
    mode,
    promptText: mode === 'zh2en' ? target.fullZh : target.en,
    promptSub: mode === 'en2zh'
      ? `${target.pos}${target.ipa ? `  ${target.ipa}` : ''}`
      : `${target.pos} · 选出对应英文单词`,
    options: allWords.map((item) => ({
      label: mode === 'zh2en' ? item.en : item.zh,
      isCorrect: item.en === target.en,
      word: item,
    })),
  };
}
