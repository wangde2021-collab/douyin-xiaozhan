const MONTHS_EN = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

// 2027 年核心节气、法定节日与高校重要考试节点
const DAY_TAGS_2027 = {
  '1-1': { text: '元旦', holiday: true },
  '1-5': { text: '小寒' },
  '1-20': { text: '大寒' },
  '2-4': { text: '立春' },
  '2-5': { text: '除夕', holiday: true },
  '2-6': { text: '春节', holiday: true },
  '2-19': { text: '雨水' },
  '2-20': { text: '元宵', holiday: true },
  '3-6': { text: '惊蛰' },
  '3-21': { text: '春分' },
  '4-5': { text: '清明', holiday: true },
  '4-20': { text: '谷雨' },
  '5-1': { text: '劳动节', holiday: true },
  '5-4': { text: '青年节' },
  '5-6': { text: '立夏' },
  '5-21': { text: '小满' },
  '6-6': { text: '芒种' },
  '6-7': { text: '高考', exam: true },
  '6-9': { text: '端午', holiday: true },
  '6-12': { text: '四六级', exam: true },
  '6-21': { text: '夏至' },
  '7-7': { text: '小暑' },
  '7-23': { text: '大暑' },
  '8-7': { text: '立秋' },
  '8-8': { text: '七夕', holiday: true },
  '8-23': { text: '处暑' },
  '9-1': { text: '开学' },
  '9-8': { text: '白露' },
  '9-10': { text: '教师节' },
  '9-15': { text: '中秋', holiday: true },
  '9-23': { text: '秋分' },
  '10-1': { text: '国庆', holiday: true },
  '10-8': { text: '寒露' },
  '10-24': { text: '霜降' },
  '11-7': { text: '立冬' },
  '11-22': { text: '小雪' },
  '12-7': { text: '大雪' },
  '12-11': { text: '四六级', exam: true },
  '12-18': { text: '考研', exam: true },
  '12-19': { text: '考研', exam: true },
  '12-22': { text: '冬至' },
};

const THEMES = [
  {
    id: 'kaoyan',
    name: '考研上岸',
    short: '考研上岸',
    targetDate: '2027-12-18',
    highlightMatch: (m, d) => m === 11 && (d === 18 || d === 19),
    banner: () => `距 2027 考研初试还有 <b>${daysTo('2027-12-18')}</b> 天`,
  },
  {
    id: 'kaogong',
    name: '考公上岸',
    short: '考公上岸',
    targetDate: '',
    highlightMatch: () => false,
    banner: () => '行测申论 · <b>日日精进，一举上岸</b>',
  },
  {
    id: 'cet',
    name: '四六级高分',
    short: '四六级',
    targetDate: '2027-06-12',
    highlightMatch: (m, d) => (m === 5 && d === 12) || (m === 11 && d === 11),
    banner: () => `距 6 月四六级还有 <b>${daysTo('2027-06-12')}</b> 天`,
  },
  {
    id: 'gaokao',
    name: '高考圆梦',
    short: '金榜题名',
    targetDate: '2027-06-07',
    highlightMatch: (m, d) => m === 5 && (d === 7 || d === 8),
    banner: () => `距 2027 高考还有 <b>${daysTo('2027-06-07')}</b> 天`,
  },
  {
    id: 'gpa',
    name: '期末满绩',
    short: '学业精进',
    targetDate: '',
    highlightMatch: () => false,
    banner: () => '知行合一 · <b>不负热爱，满绩收官</b>',
  },
  {
    id: 'custom',
    name: '自定义日期',
    short: '专属倒计时',
    targetDate: '2027-12-18',
    highlightMatch: (m, d, customStr) => {
      if (!customStr) return false;
      const parts = customStr.split('-').map(Number);
      return parts[0] === 2027 && parts[1] - 1 === m && parts[2] === d;
    },
    banner: (customStr) => `距目标日还有 <b>${daysTo(customStr || '2027-12-18')}</b> 天`,
  },
];

const PALETTES = [
  { id: 'navy', name: '藏青鎏金', bg: '#12294d', bg2: '#09162b', text: '#f8fafc', muted: 'rgba(248,250,252,0.72)', accent: '#f5d37c', pill: 'rgba(0,0,0,0.28)', border: 'rgba(255,255,255,0.16)' },
  { id: 'pku', name: '燕园绛红', bg: '#641720', bg2: '#390a10', text: '#fff8f6', muted: 'rgba(255,248,246,0.74)', accent: '#f7d88b', pill: 'rgba(0,0,0,0.26)', border: 'rgba(255,255,255,0.16)' },
  { id: 'thu', name: '清华紫韵', bg: '#4b2363', bg2: '#271036', text: '#faf5ff', muted: 'rgba(250,245,255,0.74)', accent: '#f5d37c', pill: 'rgba(0,0,0,0.26)', border: 'rgba(255,255,255,0.16)' },
  { id: 'pine', name: '松柏青绿', bg: '#113c2b', bg2: '#071f16', text: '#f0fdf4', muted: 'rgba(240,253,244,0.72)', accent: '#e9d387', pill: 'rgba(0,0,0,0.26)', border: 'rgba(255,255,255,0.16)' },
  { id: 'sakura', name: '珞珈樱粉', bg: '#f6e7ea', bg2: '#ead0d7', text: '#3d1e27', muted: 'rgba(61,30,39,0.72)', accent: '#a82c4f', pill: 'rgba(168,44,79,0.1)', border: 'rgba(168,44,79,0.22)' },
  { id: 'paper', name: '宣纸米白', bg: '#f5eedc', bg2: '#e9dec2', text: '#2c2314', muted: 'rgba(44,35,20,0.7)', accent: '#8e4214', pill: 'rgba(142,66,20,0.09)', border: 'rgba(142,66,20,0.22)' },
  { id: 'sky', name: '青瓷天蓝', bg: '#dbeafe', bg2: '#bfdbfe', text: '#162d4c', muted: 'rgba(22,45,76,0.7)', accent: '#1d4ed8', pill: 'rgba(29,78,216,0.1)', border: 'rgba(29,78,216,0.2)' },
  { id: 'obsidian', name: '玄墨夜金', bg: '#1c1d24', bg2: '#0d0e13', text: '#f8fafc', muted: 'rgba(248,250,252,0.68)', accent: '#f5c451', pill: 'rgba(255,255,255,0.07)', border: 'rgba(255,255,255,0.14)' },
];

const CAL_STYLES = [
  { id: '', name: '经典雅致' },
  { id: 'cal-round', name: '圆角胶囊' },
  { id: 'cal-grid', name: '古风线框' },
  { id: 'cal-min', name: '极简轻盈' },
];

const FONTS = [
  { id: 'font-hei', name: '现代黑体', stack: '"PingFang SC", "Microsoft YaHei", sans-serif' },
  { id: 'font-song', name: '人文宋体', stack: '"Songti SC", "SimSun", Georgia, serif' },
  { id: 'font-kai', name: '书卷楷体', stack: '"Kaiti SC", "KaiTi", serif' },
];

const RATIOS = [
  { id: 'ratio-poster', name: '竖版海报 3:4', cw: 1080, ch: 1440 },
  { id: 'ratio-wallpaper', name: '手机壁纸 9:16', cw: 1080, ch: 1920 },
  { id: 'ratio-postcard', name: '明信片 4:5', cw: 1080, ch: 1350 },
];

const TIER_FILTERS = [
  { id: 'all', name: '全部院校' },
  { id: 'hasImg', name: '📷 校园实景' },
  { id: '985', name: '985' },
  { id: '211', name: '211' },
  { id: 'dfc', name: '双一流' },
  { id: 'ug', name: '本科' },
  { id: 'mil', name: '军校' },
];

const PHOTO_MODES = [
  { id: 'auto', name: '优先学校地标（无则城市风光）' },
  { id: 'province', name: '切换所在省市代表风光' },
];

const state = {
  db: null,
  filtered: [],
  schoolId: 1,
  search: '',
  tierFilter: 'all',
  provinceCode: 'all',
  photoMode: 'auto',
  customPhotoUrl: '',
  customPhotoName: '',
  cleanPhoto: true,
  ratioIdx: 0,
  themeIdx: 0,
  customDate: '2027-12-18',
  motto: '星光不问赶路人，时光不负有心人',
  month: 0,
  paletteIdx: 0,
  calStyleIdx: 0,
  fontIdx: 0,
};

function daysTo(dateStr) {
  const t = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (Number.isNaN(t.getTime())) return 0;
  return Math.max(0, Math.round((t - now) / 86400000));
}

function getCurrentSchool() {
  if (!state.db) return null;
  return state.db.s.find((s) => s.id === state.schoolId) || state.db.s[0];
}

function getCurrentImageInfo(school) {
  if (!school || !state.db) return { src: '', caption: '', isCampus: false };
  const prov = state.db.p[school.p] || {};
  if (state.customPhotoUrl) {
    return {
      src: state.customPhotoUrl,
      caption: state.customPhotoName || '自定义校园风景',
      isCampus: true,
      isCustom: true,
    };
  }
  if (state.photoMode === 'auto' && school.img) {
    return {
      src: school.img,
      caption: school.land || `${school.c || school.pName} · 校园地标`,
      isCampus: true,
    };
  }
  return {
    src: prov.img || '',
    caption: prov.label || `${school.c || ''} · 城市风光`,
    isCampus: false,
  };
}

function applyFilters() {
  if (!state.db) return;
  const q = state.search.trim().toLowerCase();
  const tf = state.tierFilter;
  const pc = state.provinceCode;

  state.filtered = state.db.s.filter((s) => {
    if (pc !== 'all' && s.p !== pc) return false;
    if (tf === 'hasImg' && !s.img) return false;
    if (tf === '985' && !s.f985) return false;
    if (tf === '211' && !s.f211) return false;
    if (tf === 'dfc' && !s.fdfc) return false;
    if (tf === 'ug' && s.lvl !== '本科') return false;
    if (tf === 'mil' && s.typ !== '军队院校') return false;
    if (q) {
      const hay = `${s.n} ${s.c || ''} ${s.pName} ${s.land || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderSchoolControls() {
  const pill = document.getElementById('matchCountPill');
  pill.textContent = `匹配 ${state.filtered.length} / ${state.db.s.length} 所`;

  const tfWrap = document.getElementById('tierFilters');
  tfWrap.innerHTML = '';
  for (const tf of TIER_FILTERS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip mini${state.tierFilter === tf.id ? ' on' : ''}`;
    b.textContent = tf.name;
    b.onclick = () => {
      state.tierFilter = tf.id;
      applyFilters();
      renderSchoolControls();
    };
    tfWrap.appendChild(b);
  }

  const provWrap = document.getElementById('provinceStrip');
  provWrap.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `chip mini${state.provinceCode === 'all' ? ' on' : ''}`;
  allBtn.textContent = '全国';
  allBtn.onclick = () => {
    state.provinceCode = 'all';
    applyFilters();
    renderSchoolControls();
  };
  provWrap.appendChild(allBtn);

  const provList = Object.entries(state.db.p).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [code, info] of provList) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip mini${state.provinceCode === code ? ' on' : ''}`;
    b.textContent = info.short;
    b.onclick = () => {
      state.provinceCode = code;
      applyFilters();
      renderSchoolControls();
    };
    provWrap.appendChild(b);
  }

  const grid = document.getElementById('schoolGrid');
  grid.innerHTML = '';
  const showCap = 120;
  const list = state.filtered.slice(0, showCap);
  if (!list.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:#94a3b8;font-size:13px">未找到匹配高校，可清空搜索词或切换省份试试</div>';
    return;
  }

  const frag = document.createDocumentFragment();
  for (const sc of list) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `school-item${sc.id === state.schoolId ? ' on' : ''}`;
    const badges = [];
    if (sc.f985) badges.push('985');
    else if (sc.f211) badges.push('211');
    else if (sc.fdfc) badges.push('双一流');
    else if (sc.typ === '军队院校') badges.push('军校');
    else if (sc.lvl) badges.push(sc.lvl);

    const icon = sc.img ? '📷 实景' : '🏞️ 城市';
    item.innerHTML = `
      <span class="school-item-name">${escapeHtml(sc.n)}</span>
      <span class="school-item-meta">
        <span>${escapeHtml((sc.c || sc.pName).replace(/[省市]$/, ''))} · ${escapeHtml(badges.join('/'))}</span>
        <span class="tag-dot">${icon}</span>
      </span>
    `;
    item.onclick = () => {
      state.schoolId = sc.id;
      renderAll();
    };
    frag.appendChild(item);
  }
  if (state.filtered.length > showCap) {
    const note = document.createElement('div');
    note.style.cssText = 'grid-column:1/-1;text-align:center;padding:8px;color:#94a3b8;font-size:12px;';
    note.textContent = `当前仅展示前 ${showCap} 所，继续输入校名关键词可精确直达（共 ${state.filtered.length} 所）`;
    frag.appendChild(note);
  }
  grid.appendChild(frag);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderPosterPreview() {
  const school = getCurrentSchool();
  if (!school) return;
  const theme = THEMES[state.themeIdx];
  const palette = PALETTES[state.paletteIdx];
  const font = FONTS[state.fontIdx];
  const ratio = RATIOS[state.ratioIdx];
  const imgInfo = getCurrentImageInfo(school);

  const card = document.getElementById('posterCard');
  card.className = `poster ${ratio.id} ${font.id}${state.cleanPhoto ? ' clean-photo' : ''}`;
  card.style.setProperty('--card-bg', palette.bg);
  card.style.setProperty('--card-bg-2', palette.bg2);
  card.style.setProperty('--card-text', palette.text);
  card.style.setProperty('--card-muted', palette.muted);
  card.style.setProperty('--card-accent', palette.accent);
  card.style.setProperty('--card-pill-bg', palette.pill);
  card.style.setProperty('--card-border', palette.border);

  const imgEl = document.getElementById('posterImg');
  const provImg = (state.db.p[school.p] && state.db.p[school.p].img) || '';
  imgEl.onerror = () => {
    if (provImg && imgEl.getAttribute('src') !== provImg) {
      imgEl.src = provImg;
    }
  };
  if (imgEl.getAttribute('src') !== imgInfo.src) {
    imgEl.src = imgInfo.src;
  }
  document.getElementById('mediaCornerTag').textContent = imgInfo.caption;

  document.getElementById('posterSchoolName').textContent = school.n;
  const badgeWrap = document.getElementById('posterBadges');
  const tags = [];
  if (school.f985) tags.push('985');
  if (school.f211) tags.push('211');
  if (school.fdfc) tags.push('双一流');
  if (!tags.length && school.typ === '军队院校') tags.push('军事院校');
  if (!tags.length && school.lvl) tags.push(school.lvl);
  badgeWrap.innerHTML = tags.map((t) => `<span class="badge-mini">${t}</span>`).join('');

  const provName = school.pName.replace(/(省|市|自治区|壮族自治区|回族自治区|维吾尔自治区)$/, '');
  const cityLabel = school.c && school.c !== school.pName ? `${provName}·${school.c}` : provName;
  document.getElementById('posterLandmarkSub').textContent = `${cityLabel} · ${imgInfo.caption}`;
  document.getElementById('sealThemeShort').textContent = theme.short;

  // 日历渲染
  const calEl = document.getElementById('posterCalendar');
  calEl.className = `poster-calendar ${CAL_STYLES[state.calStyleIdx].id}`;
  document.getElementById('calMonthCn').textContent = `${state.month + 1}月`;
  document.getElementById('calMonthEn').textContent = MONTHS_EN[state.month];

  const m = state.month;
  const daysInMonth = new Date(2027, m + 1, 0).getDate();
  const firstDow = new Date(2027, m, 1).getDay();
  const monthHighlights = [];

  let html = '<tr>' + ['日', '一', '二', '三', '四', '五', '六'].map((d) => `<th>${d}</th>`).join('') + '</tr><tr>';
  for (let i = 0; i < firstDow; i++) html += '<td></td>';

  for (let d = 1; d <= daysInMonth; d++) {
    const wd = (firstDow + d - 1) % 7;
    const key = `${m + 1}-${d}`;
    const tag = DAY_TAGS_2027[key];
    if (tag) monthHighlights.push(tag.text);

    const isExam = theme.highlightMatch(m, d, state.customDate) || (tag && tag.exam);
    const cls = [
      wd === 0 || wd === 6 ? 'weekend' : '',
      tag && tag.holiday ? 'holiday' : '',
      isExam ? 'exam-day' : '',
    ]
      .filter(Boolean)
      .join(' ');
    html += `<td class="${cls}"><span class="day-num">${d}</span>${
      tag ? `<span class="day-tag">${tag.text}</span>` : '<span class="day-tag">&nbsp;</span>'
    }</td>`;
    if (wd === 6 && d < daysInMonth) html += '</tr><tr>';
  }
  const tailEmpty = (7 - ((firstDow + daysInMonth) % 7)) % 7;
  for (let i = 0; i < tailEmpty; i++) html += '<td></td>';
  html += '</tr>';
  document.getElementById('calTable').innerHTML = html;
  document.getElementById('calSolarSummary').textContent = monthHighlights.slice(0, 3).join(' · ') || '2027 · 笃行致远';

  document.getElementById('posterCountdown').innerHTML = theme.banner(state.customDate);
  document.getElementById('posterMotto').textContent = state.motto.trim() || '星光不问赶路人，时光不负有心人';

  // 更新图源提示
  const hint = document.getElementById('photoSourceHint');
  if (state.customPhotoUrl) {
    hint.textContent = '当前使用自定义上传照片';
  } else if (school.img && state.photoMode === 'auto') {
    hint.textContent = `已匹配校内实景：${school.land}`;
  } else {
    hint.textContent = `已自动匹配城市风光：${imgInfo.caption}`;
  }
  document.getElementById('resetPhotoBtn').hidden = !state.customPhotoUrl;
}

function renderCustomizers() {
  // 比例切换
  const rp = document.getElementById('ratioPills');
  rp.innerHTML = '';
  RATIOS.forEach((r, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip mini${state.ratioIdx === idx ? ' on' : ''}`;
    b.textContent = r.name;
    b.onclick = () => {
      state.ratioIdx = idx;
      renderCustomizers();
      renderPosterPreview();
    };
    rp.appendChild(b);
  });

  // 图片来源模式
  const pm = document.getElementById('photoModeRow');
  pm.innerHTML = '';
  PHOTO_MODES.forEach((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip${state.photoMode === m.id && !state.customPhotoUrl ? ' on' : ''}`;
    b.textContent = m.name;
    b.onclick = () => {
      state.customPhotoUrl = '';
      state.photoMode = m.id;
      renderCustomizers();
      renderPosterPreview();
    };
    pm.appendChild(b);
  });

  // 主题目标
  const tr = document.getElementById('themeRow');
  tr.innerHTML = '';
  THEMES.forEach((th, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip${state.themeIdx === idx ? ' on' : ''}`;
    b.textContent = th.name;
    b.onclick = () => {
      state.themeIdx = idx;
      document.getElementById('customDateGroup').hidden = th.id !== 'custom';
      renderCustomizers();
      renderPosterPreview();
    };
    tr.appendChild(b);
  });

  // 12 个月网格
  const mg = document.getElementById('monthGrid');
  mg.innerHTML = '';
  for (let i = 0; i < 12; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `month-btn${state.month === i ? ' on' : ''}`;
    b.textContent = `${i + 1}月`;
    b.onclick = () => {
      state.month = i;
      renderCustomizers();
      renderPosterPreview();
    };
    mg.appendChild(b);
  }

  // 配色板
  const pr = document.getElementById('paletteRow');
  pr.innerHTML = '';
  PALETTES.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch${state.paletteIdx === idx ? ' on' : ''}`;
    btn.innerHTML = `<span class="swatch-box" style="background:linear-gradient(135deg,${p.bg},${p.accent})"></span><span>${p.name}</span>`;
    btn.onclick = () => {
      state.paletteIdx = idx;
      renderCustomizers();
      renderPosterPreview();
    };
    pr.appendChild(btn);
  });

  // 日历样式
  const cr = document.getElementById('calStyleRow');
  cr.innerHTML = '';
  CAL_STYLES.forEach((cs, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip mini${state.calStyleIdx === idx ? ' on' : ''}`;
    b.textContent = cs.name;
    b.onclick = () => {
      state.calStyleIdx = idx;
      renderCustomizers();
      renderPosterPreview();
    };
    cr.appendChild(b);
  });

  // 字体
  const fr = document.getElementById('fontRow');
  fr.innerHTML = '';
  FONTS.forEach((fn, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip mini${state.fontIdx === idx ? ' on' : ''}`;
    b.textContent = fn.name;
    b.onclick = () => {
      state.fontIdx = idx;
      renderCustomizers();
      renderPosterPreview();
    };
    fr.appendChild(b);
  });
}

function renderAll() {
  renderSchoolControls();
  renderCustomizers();
  renderPosterPreview();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

async function exportPosterPng() {
  const school = getCurrentSchool();
  if (!school) return;
  const ratio = RATIOS[state.ratioIdx];
  const palette = PALETTES[state.paletteIdx];
  const theme = THEMES[state.themeIdx];
  const fontStack = FONTS[state.fontIdx].stack;
  const calStyle = CAL_STYLES[state.calStyleIdx].id;
  const imgInfo = getCurrentImageInfo(school);

  const W = ratio.cw;
  const H = ratio.ch;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1) 背景渐变
  const bgGrad = ctx.createLinearGradient(0, 0, W * 0.25, H);
  bgGrad.addColorStop(0, palette.bg);
  bgGrad.addColorStop(1, palette.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2) 顶部地标风景图（cover 裁剪）
  const photoH = ratio.id === 'ratio-wallpaper' ? 740 : ratio.id === 'ratio-postcard' ? 560 : 620;
  try {
    const domImg = document.getElementById('posterImg');
    let img = null;
    if (domImg && domImg.complete && domImg.naturalWidth > 0) {
      img = domImg;
    } else {
      img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = imgInfo.src;
      });
    }
    const scale = Math.max(W / img.naturalWidth, photoH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, photoH);
    ctx.clip();
    ctx.drawImage(img, (W - dw) / 2, (photoH - dh) / 2, dw, dh);
    // 底部极细微衔接渐隐
    const fade = ctx.createLinearGradient(0, photoH - 64, 0, photoH);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, photoH - 64, W, 64);
    ctx.restore();
  } catch (_e) {
    ctx.fillStyle = palette.bg2;
    ctx.fillRect(0, 0, W, photoH);
  }

  // 可选右下角小水印标签
  if (!state.cleanPhoto && imgInfo.caption) {
    ctx.font = `600 22px ${fontStack}`;
    const tw = ctx.measureText(imgInfo.caption).width + 36;
    drawRoundedRect(ctx, W - tw - 24, photoH - 58, tw, 38, 19);
    ctx.fillStyle = 'rgba(5, 12, 24, 0.68)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(imgInfo.caption, W - tw / 2 - 24, photoH - 39);
  }

  // 3) 校名与地标说明横条
  const stripY = photoH;
  const stripH = 148;
  ctx.fillStyle = palette.pill;
  ctx.fillRect(0, stripY, W, stripH);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, stripY + stripH);
  ctx.lineTo(W, stripY + stripH);
  ctx.stroke();

  const padX = 48;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let nameSize = school.n.length > 10 ? 44 : 52;
  ctx.font = `800 ${nameSize}px ${fontStack}`;
  while (nameSize > 32 && ctx.measureText(school.n).width > W - padX * 2 - 200) {
    nameSize -= 2;
    ctx.font = `800 ${nameSize}px ${fontStack}`;
  }
  ctx.fillStyle = palette.accent;
  ctx.fillText(school.n, padX, stripY + 52);

  const provName = school.pName.replace(/(省|市|自治区|壮族自治区|回族自治区|维吾尔自治区)$/, '');
  const cityLabel = school.c && school.c !== school.pName ? `${provName}·${school.c}` : provName;
  const badges = [];
  if (school.f985) badges.push('985');
  if (school.f211) badges.push('211');
  if (school.fdfc) badges.push('双一流');
  const badgePrefix = badges.length ? `[${badges.join('·')}] ` : '';
  ctx.font = `600 24px ${fontStack}`;
  ctx.fillStyle = palette.muted;
  ctx.fillText(`${badgePrefix}${cityLabel} · ${imgInfo.caption}`, padX, stripY + 106);

  // 右侧年份印章
  drawRoundedRect(ctx, W - padX - 148, stripY + 28, 148, 92, 18);
  ctx.fillStyle = palette.pill;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `900 36px ${fontStack}`;
  ctx.fillStyle = palette.accent;
  ctx.fillText('2027', W - padX - 74, stripY + 60);
  ctx.font = `700 20px ${fontStack}`;
  ctx.fillStyle = palette.muted;
  ctx.fillText(theme.short, W - padX - 74, stripY + 97);

  // 4) 月历区
  const calTop = stripY + stripH + 28;
  const footerH = 156;
  const calBottom = H - footerH;
  const m = state.month;
  ctx.textAlign = 'left';
  ctx.font = `800 58px ${fontStack}`;
  ctx.fillStyle = palette.text;
  ctx.fillText(`${m + 1}月`, padX, calTop + 34);
  const mWidth = ctx.measureText(`${m + 1}月`).width;
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillStyle = palette.muted;
  ctx.fillText(MONTHS_EN[m], padX + mWidth + 20, calTop + 40);

  const daysInMonth = new Date(2027, m + 1, 0).getDate();
  const firstDow = new Date(2027, m, 1).getDay();
  const rowsCount = Math.ceil((firstDow + daysInMonth) / 7);
  const gridTop = calTop + 86;
  const colW = (W - padX * 2) / 7;
  const headH = 44;
  const rowH = Math.min(92, (calBottom - gridTop - headH - 12) / rowsCount);

  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  ctx.font = `700 24px ${fontStack}`;
  ctx.textAlign = 'center';
  for (let c = 0; c < 7; c++) {
    ctx.fillStyle = c === 0 || c === 6 ? '#f87171' : palette.muted;
    ctx.fillText(weeks[c], padX + colW * (c + 0.5), gridTop + 20);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const slot = firstDow + d - 1;
    const col = slot % 7;
    const row = Math.floor(slot / 7);
    const cx = padX + colW * (col + 0.5);
    const cy = gridTop + headH + rowH * (row + 0.5);
    const cellX = padX + colW * col + 4;
    const cellY = gridTop + headH + rowH * row + 4;
    const cellW = colW - 8;
    const cellH = rowH - 8;
    const key = `${m + 1}-${d}`;
    const tag = DAY_TAGS_2027[key];
    const isExam = theme.highlightMatch(m, d, state.customDate) || (tag && tag.exam);

    if (calStyle === 'cal-grid') {
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX + colW * col, gridTop + headH + rowH * row, colW, rowH);
    }

    if (isExam) {
      drawRoundedRect(ctx, cellX, cellY, cellW, cellH, calStyle === 'cal-round' ? cellH / 2 : 14);
      ctx.fillStyle = palette.accent;
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.font = `700 ${calStyle === 'cal-min' ? 28 : 31}px ${fontStack}`;
    ctx.fillStyle = isExam ? '#1f1400' : col === 0 || col === 6 ? '#f87171' : palette.text;
    ctx.fillText(String(d), cx, tag ? cy - 10 : cy);

    if (tag) {
      ctx.font = `700 17px ${fontStack}`;
      ctx.fillStyle = isExam ? '#1f1400' : tag.holiday ? '#fbbf24' : palette.muted;
      ctx.fillText(tag.text, cx, cy + 20);
    }
  }

  // 5) 底部倒计时与寄语
  const pillY = H - footerH + 16;
  drawRoundedRect(ctx, padX, pillY, W - padX * 2, 62, 31);
  ctx.fillStyle = palette.pill;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const rawBanner = theme.banner(state.customDate).replace(/<[^>]+>/g, '');
  ctx.textAlign = 'center';
  ctx.font = `700 28px ${fontStack}`;
  ctx.fillStyle = palette.accent;
  ctx.fillText(rawBanner, W / 2, pillY + 32);

  ctx.font = `600 23px ${fontStack}`;
  ctx.fillStyle = palette.muted;
  ctx.fillText(state.motto.trim() || '星光不问赶路人，时光不负有心人', W / 2, pillY + 96);

  let lastExportUrl = window.__lastCalExportUrl || '';
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const exportUrl = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
  if (lastExportUrl && lastExportUrl.startsWith('blob:')) {
    try { URL.revokeObjectURL(lastExportUrl); } catch (_e) {}
  }
  window.__lastCalExportUrl = exportUrl;

  const filename = `${school.n}-2027年${state.month + 1}月挂历.png`;
  const link = document.getElementById('downloadLink');
  link.href = exportUrl;
  link.download = filename;
  document.getElementById('exportedPreviewImg').src = exportUrl;
  document.getElementById('exportModal').hidden = false;

  // 自动触发一次下载，手机浏览器若拦住仍可在弹窗里长按保存
  try {
    link.click();
  } catch (_e) {}
}

function bindEvents() {
  const searchInput = document.getElementById('schoolSearch');
  const clearBtn = document.getElementById('clearSearch');
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    clearBtn.hidden = !state.search;
    applyFilters();
    renderSchoolControls();
  });
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    clearBtn.hidden = true;
    applyFilters();
    renderSchoolControls();
  });

  document.getElementById('chkCleanPhoto').addEventListener('change', (e) => {
    state.cleanPhoto = e.target.checked;
    renderPosterPreview();
  });

  document.getElementById('customDateInput').addEventListener('input', (e) => {
    state.customDate = e.target.value;
    renderPosterPreview();
  });

  document.getElementById('mottoInput').addEventListener('input', (e) => {
    state.motto = e.target.value;
    renderPosterPreview();
  });

  document.getElementById('customPhotoInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.customPhotoUrl = String(reader.result || '');
      state.customPhotoName = file.name.replace(/\.[^.]+$/, '');
      renderCustomizers();
      renderPosterPreview();
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('resetPhotoBtn').addEventListener('click', () => {
    state.customPhotoUrl = '';
    state.customPhotoName = '';
    renderCustomizers();
    renderPosterPreview();
  });

  document.getElementById('btnRandom').addEventListener('click', () => {
    if (!state.db) return;
    const pool = state.db.s.filter((s) => s.img);
    const list = pool.length ? pool : state.db.s;
    const pick = list[Math.floor(Math.random() * list.length)];
    state.schoolId = pick.id;
    state.customPhotoUrl = '';
    renderAll();
  });

  document.getElementById('btnExportTop').addEventListener('click', exportPosterPng);
  document.getElementById('btnExportBottom').addEventListener('click', exportPosterPng);
  document.getElementById('modalCloseBtn').addEventListener('click', () => {
    document.getElementById('exportModal').hidden = true;
  });
  document.getElementById('modalCloseBg').addEventListener('click', () => {
    document.getElementById('exportModal').hidden = true;
  });
}

async function init() {
  bindEvents();
  const res = await fetch('data/universities.json');
  state.db = await res.json();
  for (const s of state.db.s) {
    s.pName = (state.db.p[s.p] && state.db.p[s.p].name) || '';
  }
  const imgCount = state.db.s.filter((s) => s.img).length;
  document.getElementById('datasetStats').textContent =
    `收录全国 31 省市 ${state.db.s.length} 所高校 · 含 ${imgCount} 处校内专属地标实景 & 31 省市城市风光`;
  applyFilters();
  renderAll();
}

init().catch((err) => {
  console.error(err);
  document.getElementById('matchCountPill').textContent = '数据加载失败';
});
