import { VOCAB_FULL } from './vocab-data.js';

export function shortenZh(zh) {
  const raw = String(zh || '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/\([^)]*\)|（[^）]*）/g, '').trim() || raw;
  const parts = cleaned.split(/[；;，,\/]/).map((s) => s.trim()).filter(Boolean);
  let best = parts[0] || cleaned;
  if (best.length > 7) {
    best = best.slice(0, 6) + '…';
  }
  return best;
}

const w = (en, zh, pos, ipa, tier, tag) => ({
  en,
  zh: shortenZh(zh),
  fullZh: zh,
  pos,
  ipa,
  tier,
  tag,
});

const SCHOOL_WORDS = [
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

const CET_WORDS = [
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

const KAOYAN_WORDS = VOCAB_FULL.kaoyan.map(([en, zh, pos, ipa, fullZh, tag]) => ({
  en,
  zh: shortenZh(zh),
  pos,
  ipa,
  fullZh: fullZh || zh,
  tier: 'kaoyan',
  tag,
}));

const IELTS_WORDS = VOCAB_FULL.ielts.map(([en, zh, pos, ipa, fullZh, tag]) => ({
  en,
  zh: shortenZh(zh),
  pos,
  ipa,
  fullZh: fullZh || zh,
  tier: 'ielts',
  tag,
}));

export const VOCAB_BY_TIER = {
  school: SCHOOL_WORDS,
  cet: CET_WORDS,
  kaoyan: KAOYAN_WORDS,
  ielts: IELTS_WORDS,
};

export const KAOYAN_START_LEVEL = 11;
export const KAOYAN_CORE_START_LEVEL = 261;
export const IELTS_START_LEVEL = 447;
export const TOTAL_LEVELS = 809;

export const TIERS = [
  {
    id: 'school',
    name: '中学 · 厦门大学',
    shortName: '中学',
    subtitle: '芙蓉湖 · 嘉庚楼群（初高中高频）',
    wordCount: SCHOOL_WORDS.length,
    startLevel: 1,
    endLevel: 5,
    colorHex: '#38bdf8',
  },
  {
    id: 'cet',
    name: '四六级 · 武汉大学',
    shortName: '四六级',
    subtitle: '珞珈山 · 樱花大道（大学核心词）',
    wordCount: CET_WORDS.length,
    startLevel: 6,
    endLevel: 10,
    colorHex: '#f472b6',
  },
  {
    id: 'kaoyan',
    name: '考研 · 北大/清华',
    shortName: '考研',
    subtitle: '未名湖 / 二校门 · 4,356 词',
    wordCount: KAOYAN_WORDS.length,
    startLevel: KAOYAN_START_LEVEL,
    endLevel: IELTS_START_LEVEL - 1,
    colorHex: '#f59e0b',
  },
  {
    id: 'ielts',
    name: '雅思 · 复旦/浙大',
    shortName: '雅思',
    subtitle: '光华大道 / 求是园 · 3,627 词',
    wordCount: IELTS_WORDS.length,
    startLevel: IELTS_START_LEVEL,
    endLevel: TOTAL_LEVELS,
    colorHex: '#a78bfa',
  },
];

export function getLevelConfig(level) {
  const lv = Math.max(1, Math.min(TOTAL_LEVELS, level));
  if (lv <= 5) {
    return {
      level: lv,
      tier: 'school',
      steps: 6,
      options: 3,
      baseSpeed: 0.36 + (lv - 1) * 0.008,
    };
  }
  if (lv <= 10) {
    return {
      level: lv,
      tier: 'cet',
      steps: 8,
      options: 3,
      baseSpeed: 0.39 + (lv - 6) * 0.006,
    };
  }
  if (lv < IELTS_START_LEVEL) {
    return {
      level: lv,
      tier: 'kaoyan',
      steps: 10,
      options: 3,
      baseSpeed: 0.42,
    };
  }
  return {
    level: lv,
    tier: 'ielts',
    steps: 10,
    options: 3,
    baseSpeed: 0.44,
  };
}

export function getTierMeta(tier) {
  return TIERS.find((t) => t.id === tier) || TIERS[0];
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

export function buildLevelPool(tier, count, level) {
  const words = VOCAB_BY_TIER[tier] || SCHOOL_WORDS;
  const meta = getTierMeta(tier);
  if (level === undefined) {
    const out = [];
    const seen = new Set();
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
  const startOffset = (indexInTier * count) % words.length;
  const slice = [];
  for (let i = 0; i < count; i++) {
    slice.push(words[(startOffset + i) % words.length]);
  }
  return shuffle(slice);
}

export function pickReplacementWord(tier, excludeEn) {
  const words = VOCAB_BY_TIER[tier] || SCHOOL_WORDS;
  for (let i = 0; i < 40; i++) {
    const candidate = words[Math.floor(Math.random() * words.length)];
    if (!excludeEn.has(candidate.en)) return candidate;
  }
  return words[Math.floor(Math.random() * words.length)];
}

export function buildGateQuestion(target, combo = 0, isRevenge = false) {
  const pool = VOCAB_BY_TIER[target.tier] || SCHOOL_WORDS;
  const distractors = [];
  const usedEn = new Set([target.en.toLowerCase()]);
  const usedZh = new Set([target.zh]);
  const targetFirst = (target.en || '').slice(0, 1).toLowerCase();
  const targetLen = (target.en || '').length;

  const tryAdd = (cand) => {
    const enLow = (cand.en || '').toLowerCase();
    if (!enLow || usedEn.has(enLow) || usedZh.has(cand.zh)) return false;
    usedEn.add(enLow);
    usedZh.add(cand.zh);
    distractors.push(cand);
    return true;
  };

  // 高连击时优先挑同词性 + 长度接近或首字母相同的干扰项，平滑提升挑战
  if (combo >= 4) {
    for (let attempt = 0; attempt < 90 && distractors.length < 2; attempt++) {
      const cand = pool[Math.floor(Math.random() * pool.length)];
      const samePos = cand.pos === target.pos;
      const similarForm =
        (cand.en || '').slice(0, 1).toLowerCase() === targetFirst ||
        Math.abs((cand.en || '').length - targetLen) <= 2;
      if (samePos && similarForm) tryAdd(cand);
    }
  }

  // 常规优先同词性干扰项
  for (let attempt = 0; attempt < 80 && distractors.length < 2; attempt++) {
    const cand = pool[Math.floor(Math.random() * pool.length)];
    if (cand.pos === target.pos) tryAdd(cand);
  }

  // 兜底补齐至 2 个干扰项（共 3 轨）
  for (let attempt = 0; attempt < 160 && distractors.length < 2; attempt++) {
    const cand = pool[Math.floor(Math.random() * pool.length)];
    tryAdd(cand);
  }

  const allWords = shuffle([target].concat(distractors));
  const maxEnLen = Math.max.apply(null, allWords.map((item) => item.en.length));
  const hasSpace = allWords.some((item) => item.en.indexOf(' ') >= 0);

  let mode = 'en2zh';
  if (!isRevenge && combo >= 2 && !hasSpace && maxEnLen <= 8 && Math.random() < 0.2) {
    mode = 'zh2en';
  }

  return {
    target,
    mode,
    isRevenge: Boolean(isRevenge),
    promptText: mode === 'en2zh' ? target.en : target.fullZh,
    promptSub:
      mode === 'en2zh'
        ? target.pos + (target.ipa ? '  ' + target.ipa : '')
        : target.pos + ' · 冲入正确英文轨道',
    options: allWords.map((item) => ({
      label: mode === 'en2zh' ? item.zh : item.en,
      fullZh: item.fullZh,
      isCorrect: item.en === target.en,
      word: item,
    })),
  };
}
