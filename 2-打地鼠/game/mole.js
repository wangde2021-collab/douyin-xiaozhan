import {
  buildLevelPool,
  buildStepQuestion,
  getLevelConfig,
  getTierMeta,
  pickReplacementWord,
  TIERS,
  TOTAL_LEVELS,
  VOCAB_BY_TIER,
} from '../data/vocab.js';
import {
  playBombBoom,
  playCorrect,
  playFail,
  playFeverStart,
  playGoldBonus,
  playLevelClear,
  playPopUp,
  playTick,
  playWhack,
  playWrong,
  speakWord,
  unlockAudio,
} from '../lib/audio.js';
import {
  drawBurrowStamp,
  drawGoldHaloStamp,
  drawMalletStamp,
  drawMoleSprite,
  roundRectPath,
} from './sprites.js';

export const MAX_HEARTS = 3;
export const FEVER_DURATION = 8.0;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// 共享局内状态（Feed 玩到一半进详情页无缝接续）
export const game = {
  level: 1,
  bestScore: 0,
  tierProgress: { school: 1, cet: 6, kaoyan: 11, ielts: 447 },
  cfg: getLevelConfig(1),
  pool: [],
  stepIdx: 0,
  stepTag: 1,
  question: null,
  wrongWords: [],
  correctWords: [],

  score: 0,
  hearts: MAX_HEARTS,
  combo: 0,
  maxCombo: 0,
  hits: 0,
  attempts: 0,
  timeLeft: 45,
  lastTickSec: -1,
  feverLeft: 0,

  ended: false,
  won: false,
  reasonText: '',
  feedbackMsg: '',
  feedbackErr: false,

  pendingDeathTimer: 0,
  shakeTimer: 0,
  shakeAmp: 0,
  hitstopTimer: 0,
  redFlashTimer: 0,
  bombSpawnTimer: 2.6,
  hasTappedOnce: false,
  roundTapped: false,
  animTime: 0,

  holes: Array.from({ length: 9 }, (_, i) => ({
    holeIdx: i,
    stepTag: 0,
    phase: 'hidden',
    rumbleTimer: 0,
    pop: 0,
    stayTimer: 0,
    maxStay: 3,
    squash: 0,
    blinkTimer: 1.0 + Math.random() * 2.4,
    blinkDur: 0,
    kind: 'normal',
    mood: 'normal',
    flash: 'none',
    flashTimer: 0,
    label: '',
    isCorrect: false,
    word: null,
  })),
  pendingRelocates: [],
  activeMallet: null,
  particles: [],
  comics: [],
  rings: [],
  petals: Array.from({ length: 10 }, (_, i) => ({
    x: ((i * 73) % 420),
    y: 110 + ((i * 67) % 420),
    vx: 14 + (i % 4) * 4,
    vy: 8 + (i % 3) * 4,
    phase: i * 0.9,
    size: 2.6 + (i % 3) * 0.7,
    color: ['#fff1f2', '#fef08a', '#fed7aa', '#ffffff'][i % 4],
  })),
  butterflies: [
    { x: 65, baseY: 220, y: 220, vx: 22, phase: 0, color: '#fde047' },
    { x: 310, baseY: 290, y: 290, vx: -18, phase: 2.1, color: '#fb923c' },
    { x: 180, baseY: 610, y: 610, vx: 19, phase: 4.2, color: '#f9a8d4' },
  ],
};

// 安全区计算：扣除宿主避让区后优先按画面中轴对称居中
function centeredSpan(width, safe, avoids, y0, y1, minPad) {
  let left = Math.max(minPad, safe.left);
  let right = Math.min(width - minPad, safe.right);
  for (let i = 0; i < avoids.length; i++) {
    const a = avoids[i];
    if (a.bottom <= y0 || a.top >= y1) continue;
    if (a.left <= width * 0.5 && a.right < width * 0.65) {
      left = Math.max(left, a.right + 4);
    } else if (a.right >= width * 0.5 && a.left > width * 0.35) {
      right = Math.min(right, a.left - 4);
    }
  }
  const cx = width * 0.5;
  if (left < cx && right > cx) {
    const half = Math.max(118, Math.min(cx - left, right - cx));
    return { left: cx - half, right: cx + half, width: half * 2, cx };
  }
  return { left, right, width: Math.max(200, right - left), cx: (left + right) * 0.5 };
}

function boardSpanBounds(width, safe, avoids, y0, y1, minPad) {
  let left = Math.max(minPad, safe.left);
  let right = Math.min(width - minPad, safe.right);
  for (let i = 0; i < avoids.length; i++) {
    const a = avoids[i];
    if (a.bottom <= y0 || a.top >= y1) continue;
    if (a.left <= width * 0.45 && a.right < width * 0.65) {
      left = Math.max(left, a.right + 4);
    } else if (a.right >= width * 0.55 && a.left > width * 0.35) {
      right = Math.min(right, a.left - 4);
    }
  }
  const w = Math.max(220, right - left);
  return { left, right, width: w, cx: (left + right) * 0.5 };
}

export function computeLayout(width, height, snapshot, isDetail) {
  const avoids = (snapshot && Array.isArray(snapshot.avoidAreas)) ? snapshot.avoidAreas : [];
  const defaultSafe = isDetail
    ? { left: 14, top: Math.round(height * 0.08), right: width - 44, bottom: Math.round(height * 0.93) }
    : { left: 14, top: Math.round(height * 0.065), right: width - 14, bottom: Math.round(height * 0.815) };
  const safe = (snapshot && snapshot.safeArea) ? snapshot.safeArea : defaultSafe;

  let topLimit = safe.top;
  let botLimit = isDetail ? safe.bottom : Math.round(height * 0.815);
  for (let i = 0; i < avoids.length; i++) {
    const a = avoids[i];
    const spansCenter = a.left < width * 0.72 && a.right > width * 0.28;
    if (!spansCenter) continue;
    if (a.top <= height * 0.2 && a.bottom < height * 0.35) {
      topLimit = Math.max(topLimit, a.bottom + 4);
    } else if (isDetail && a.bottom >= height * 0.7 && a.top > height * 0.5) {
      botLimit = Math.min(botLimit, a.top - 6);
    }
  }
  const isCompactH = height < 640;
  topLimit = Math.max(topLimit, isDetail ? (isCompactH ? 42 : 58) : (isCompactH ? 38 : 50));
  botLimit = Math.min(botLimit, isDetail ? height - 20 : Math.round(height * 0.815));

  const hudSpan = centeredSpan(width, safe, avoids, topLimit, topLimit + 132, 12);
  const hudW = Math.min(400, hudSpan.width);
  const hudLeft = hudSpan.cx - hudW * 0.5;
  const hudTop = topLimit + 3;

  const row1H = isCompactH ? 30 : 34;
  const barY = hudTop + row1H + 6;
  const promptY = barY + (isCompactH ? 15 : 18);
  const promptH = isCompactH ? 62 : clamp(Math.round(height * 0.095), 72, 86);

  // 3×3 洞口与地鼠区：大屏下探至 ~70% 屏高，320×568 小屏按可用高度自适应缩放避免底部横幅遮挡末排词牌
  const horizonGap = isCompactH ? 30 : (isDetail ? 48 : 54);
  const gridTopMin = promptY + promptH + horizonGap;
  const bannerY = isDetail
    ? botLimit - 22
    : Math.min(Math.round(height * 0.805) - (isCompactH ? 12 : 16), botLimit - (isCompactH ? 14 : 18));
  const bannerClear = isDetail ? 10 : (isCompactH ? 28 : 38);
  const playBot = isDetail ? botLimit - 10 : Math.min(Math.round(height * 0.745), bannerY - bannerClear);
  const gridBot = Math.max(gridTopMin + 136, playBot);
  const boardSpan = isDetail
    ? centeredSpan(width, safe, avoids, gridTopMin - 24, gridBot, 14)
    : boardSpanBounds(width, safe, avoids, gridTopMin - 24, botLimit, 12);
  const availW = Math.min(400, boardSpan.width);
  const colGap = clamp(availW / 3, 82, 130);
  const rowGap = clamp((gridBot - gridTopMin) / 2.68, 66, 134);
  const firstRowY = gridTopMin + rowGap * 0.44;

  const cols = [boardSpan.cx - colGap, boardSpan.cx, boardSpan.cx + colGap];
  const rows = [firstRowY, firstRowY + rowGap, firstRowY + rowGap * 2];
  const placardW = clamp(colGap - 4, 78, 114);
  const placardH = clamp(Math.round(rowGap * 0.36), 30, 42);
  const holeScale = clamp(Math.min(colGap / 114, rowGap / 90), 0.66, 1.0);
  const horizonY = Math.max(promptY + promptH + (isCompactH ? 8 : 14), firstRowY - 56 * holeScale);

  const centers = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      centers.push({ x: cols[c], y: rows[r], r, c });
    }
  }

  return {
    width,
    height,
    isDetail,
    topLimit,
    botLimit,
    horizonY,
    bannerY,
    hud: { left: hudLeft, top: hudTop, w: hudW, cx: hudSpan.cx, row1H, barY },
    prompt: { left: hudLeft, top: promptY, w: hudW, h: promptH, cx: hudSpan.cx },
    board: {
      cx: boardSpan.cx,
      left: boardSpan.left,
      right: boardSpan.right,
      top: gridTopMin - 20,
      bottom: Math.min(bannerY - (isCompactH ? 18 : 26), Math.max(gridBot, rows[2] + 24 * holeScale)),
      colGap,
      rowGap,
      placardW,
      placardH,
      holeScale,
      centers,
    },
  };
}

// 静态 2.5D 背景缓存（只在尺寸/DPR/狂热切换时重绘，每帧直接 drawImage）
let bgCache = null;
let bgKey = '';

function makeTree(ctx, x, baseY, h, r, pine, color) {
  ctx.fillStyle = color;
  if (pine) {
    ctx.beginPath();
    ctx.moveTo(x, baseY - h);
    ctx.lineTo(x - r, baseY);
    ctx.lineTo(x + r, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, baseY - h - 10);
    ctx.lineTo(x - r * 0.75, baseY - 16);
    ctx.lineTo(x + r * 0.75, baseY - 16);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, baseY - h * 0.55, r * 0.85, 0, Math.PI * 2);
    ctx.arc(x - r * 0.45, baseY - h * 0.35, r * 0.6, 0, Math.PI * 2);
    ctx.arc(x + r * 0.45, baseY - h * 0.35, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDaisy(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#fffdf5';
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 4, Math.sin(ang) * 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintFullBackground(ctx, canvas, layout) {
  const pw = canvas.width;
  const ph = canvas.height;
  const isFever = game.feverLeft > 0;
  const hy = Math.round(layout.horizonY);
  const key = pw + 'x' + ph + 'x' + hy + 'x' + (isFever ? '1' : '0');

  if (!bgCache || bgKey !== key) {
    if (!bgCache) bgCache = document.createElement('canvas');
    bgCache.width = pw;
    bgCache.height = ph;
    bgKey = key;

    const bctx = bgCache.getContext('2d');
    const sx = pw / layout.width;
    const sy = ph / layout.height;
    bctx.setTransform(sx, 0, 0, sy, 0, 0);

    const w = layout.width;
    const h = layout.height;

    // 1. 全屏天空渐变（铺满顶部到地平线）
    const sky = bctx.createLinearGradient(0, 0, 0, hy + 16);
    if (isFever) {
      sky.addColorStop(0, '#d97706');
      sky.addColorStop(0.35, '#fbbf24');
      sky.addColorStop(0.75, '#fde68a');
      sky.addColorStop(1, '#fef9c3');
    } else {
      sky.addColorStop(0, '#1e5b47');
      sky.addColorStop(0.28, '#54b7d6');
      sky.addColorStop(0.68, '#b9ebff');
      sky.addColorStop(1, '#ecfce5');
    }
    bctx.fillStyle = sky;
    bctx.fillRect(0, 0, w, hy + 20);

    // 2. 暖阳 + 光晕（放在地平线上方偏右但避开顶部按钮）
    const sunX = w * 0.82;
    const sunY = Math.max(48, hy - 78);
    const sunGlow = bctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 56);
    sunGlow.addColorStop(0, 'rgba(255, 224, 115, 0.95)');
    sunGlow.addColorStop(0.55, 'rgba(255, 214, 102, 0.34)');
    sunGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    bctx.fillStyle = sunGlow;
    bctx.beginPath();
    bctx.arc(sunX, sunY, 56, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = '#ffd54f';
    bctx.beginPath();
    bctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = '#fef08a';
    bctx.beginPath();
    bctx.arc(sunX - 3, sunY - 3, 11, 0, Math.PI * 2);
    bctx.fill();

    // 3. 2.5D 远景浅色山丘
    bctx.fillStyle = isFever ? '#d4e982' : '#9ad8a7';
    bctx.beginPath();
    bctx.moveTo(0, hy + 2);
    bctx.quadraticCurveTo(w * 0.22, hy - 48, w * 0.48, hy - 14);
    bctx.quadraticCurveTo(w * 0.74, hy - 50, w, hy - 16);
    bctx.lineTo(w, hy + 16);
    bctx.lineTo(0, hy + 16);
    bctx.closePath();
    bctx.fill();

    // 4. 木栅栏后树木剪影（松树 + 圆冠树）
    const treeCount = 7;
    for (let i = 0; i < treeCount; i++) {
      const tx = ((i + 0.5) / treeCount) * w;
      const pine = i % 2 === 1;
      makeTree(bctx, tx, hy - 4, pine ? 50 : 38, pine ? 18 : 20, pine, isFever ? '#8ec957' : '#58a85e');
    }

    // 5. 近景向阳坡地
    const hillGrad = bctx.createLinearGradient(0, hy - 26, 0, hy + 14);
    hillGrad.addColorStop(0, isFever ? '#bce867' : '#8dd75f');
    hillGrad.addColorStop(1, isFever ? '#9fd34d' : '#6ec247');
    bctx.fillStyle = hillGrad;
    bctx.beginPath();
    bctx.moveTo(0, hy + 4);
    bctx.quadraticCurveTo(w * 0.32, hy - 28, w * 0.6, hy - 6);
    bctx.quadraticCurveTo(w * 0.84, hy - 24, w, hy - 4);
    bctx.lineTo(w, hy + 16);
    bctx.lineTo(0, hy + 16);
    bctx.closePath();
    bctx.fill();

    // 6. 木栅栏
    bctx.fillStyle = '#cf985a';
    bctx.fillRect(0, hy - 13, w, 4);
    bctx.fillRect(0, hy - 4, w, 4);
    for (let fx = 12; fx < w; fx += 34) {
      roundRectPath(bctx, fx, hy - 22, 9, 26, 3.5);
      bctx.fillStyle = '#f8dcb4';
      bctx.fill();
      bctx.strokeStyle = '#b97e3f';
      bctx.lineWidth = 1.1;
      bctx.stroke();
    }

    // 7. 2.5D 渐变草地直通最底部，并从上浅下深自然压暗为深森林绿（保证抖音底部白字清晰）
    const grass = bctx.createLinearGradient(0, hy, 0, h);
    if (isFever) {
      grass.addColorStop(0, '#9ae252');
      grass.addColorStop(0.35, '#72c53b');
      grass.addColorStop(0.7, '#276822');
      grass.addColorStop(1, '#091f10');
    } else {
      grass.addColorStop(0, '#85d654');
      grass.addColorStop(0.35, '#59b23a');
      grass.addColorStop(0.68, '#1e5a2c');
      grass.addColorStop(0.86, '#0d311b');
      grass.addColorStop(1, '#05140b');
    }
    bctx.fillStyle = grass;
    bctx.fillRect(0, hy, w, h - hy);

    // 地平线高光草边
    bctx.fillStyle = '#aff072';
    bctx.fillRect(0, hy - 1, w, 3);

    // 草丛点缀与盛开野花丛（烘托下半部草地氛围，底部 18% 保持深绿暗底色确保白字清晰）
    bctx.strokeStyle = 'rgba(22, 82, 24, 0.55)';
    bctx.lineWidth = 1.8;
    bctx.lineCap = 'round';
    for (let i = 0; i < 20; i++) {
      const gx = 18 + ((i * 89) % (w - 36));
      const gy = hy + 24 + ((i * 67) % Math.max(80, Math.round(h * 0.79) - hy));
      bctx.beginPath();
      bctx.moveTo(gx - 3.5, gy + 3);
      bctx.lineTo(gx - 5, gy - 2.5);
      bctx.moveTo(gx, gy + 3);
      bctx.lineTo(gx, gy - 4);
      bctx.moveTo(gx + 3.5, gy + 3);
      bctx.lineTo(gx + 5, gy - 2);
      bctx.stroke();
      if (i % 2 === 0 && gy < h * 0.79) {
        drawDaisy(bctx, Math.min(w - 18, gx + 15), gy + 7, 0.85);
      }
    }

    // 下半部前景花丛群落（贴合安全区上沿两侧，不抢词牌焦点）
    const clusterSpots = [
      { x: 34, y: Math.round(h * 0.725), petal: '#f9a8d4', s: 0.96 },
      { x: 54, y: Math.round(h * 0.742), petal: '#fffdf5', s: 0.82 },
      { x: 96, y: Math.round(h * 0.748), petal: '#fde047', s: 0.76 },
      { x: Math.round(w * 0.72), y: Math.round(h * 0.735), petal: '#fffdf5', s: 0.92 },
      { x: Math.round(w * 0.79), y: Math.round(h * 0.748), petal: '#f9a8d4', s: 0.84 },
      { x: Math.round(w * 0.86), y: Math.round(h * 0.726), petal: '#fde68a', s: 0.74 },
    ];
    for (let i = 0; i < clusterSpots.length; i++) {
      const fl = clusterSpots[i];
      bctx.fillStyle = '#2d7a2b';
      bctx.beginPath();
      bctx.ellipse(fl.x, fl.y + 4, 15 * fl.s, 6 * fl.s, 0, 0, Math.PI * 2);
      bctx.fill();
      bctx.save();
      bctx.translate(fl.x, fl.y);
      bctx.scale(fl.s, fl.s);
      bctx.fillStyle = fl.petal;
      for (let k = 0; k < 5; k++) {
        const ang = (k * Math.PI * 2) / 5;
        bctx.beginPath();
        bctx.arc(Math.cos(ang) * 4.4, Math.sin(ang) * 4.4, 2.7, 0, Math.PI * 2);
        bctx.fill();
      }
      bctx.fillStyle = '#f59e0b';
      bctx.beginPath();
      bctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();
    }

    // 8. 暖色斜向阳光光束滤镜（静态烘焙进背景，无运行期渐变耗时）
    const beam = bctx.createLinearGradient(w, 0, w * 0.15, h * 0.65);
    beam.addColorStop(0, 'rgba(255, 244, 194, 0.16)');
    beam.addColorStop(0.55, 'rgba(255, 244, 194, 0.04)');
    beam.addColorStop(1, 'rgba(255, 244, 194, 0)');
    bctx.fillStyle = beam;
    bctx.fillRect(0, 0, w, h);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCache, 0, 0);
}

// ---------- 核心规则逻辑 ----------
function getStayDuration(isCorrect, kind) {
  if (kind === 'bomb') return 1.65 + Math.random() * 0.45;
  const speedFactor = Math.min(0.6, game.level * 0.014) + (game.feverLeft > 0 ? 0.18 : 0);
  const base = isCorrect ? 3.65 : 3.0;
  return Math.max(1.85, base - speedFactor + Math.random() * 0.55);
}

function spawnIntoHole(slot, tag, word, label, isCorrect, kind, extraDelay) {
  slot.stepTag = tag;
  slot.phase = 'rumble';
  slot.rumbleTimer = 0.2 + extraDelay;
  slot.pop = 0;
  slot.squash = 0;
  slot.mood = 'normal';
  slot.flash = 'none';
  slot.flashTimer = 0;
  slot.kind = kind;
  slot.word = word;
  slot.label = label;
  slot.isCorrect = isCorrect;
  slot.maxStay = getStayDuration(isCorrect, kind);
  slot.stayTimer = slot.maxStay;
}

export function startLevel(level, store) {
  game.level = clamp(level, 1, TOTAL_LEVELS);
  game.cfg = getLevelConfig(game.level);
  const meta = getTierMeta(game.cfg.tier);
  if (game.level > (game.tierProgress[game.cfg.tier] || meta.startLevel)) {
    game.tierProgress[game.cfg.tier] = game.level;
  }
  game.pool = buildLevelPool(game.cfg.tier, game.cfg.steps, game.level);
  game.stepIdx = 0;
  game.score = 0;
  game.hearts = MAX_HEARTS;
  game.combo = 0;
  game.maxCombo = 0;
  game.hits = 0;
  game.attempts = 0;
  game.wrongWords = [];
  game.correctWords = [];
  game.timeLeft = game.cfg.timeLimitSec;
  game.lastTickSec = -1;
  game.feverLeft = 0;
  game.roundTapped = false;
  game.ended = false;
  game.won = false;
  game.reasonText = '';
  game.feedbackMsg = '';
  game.feedbackErr = false;
  game.pendingDeathTimer = 0;
  game.redFlashTimer = 0;
  game.bombSpawnTimer = 2.6;
  game.pendingRelocates = [];
  game.activeMallet = null;
  game.particles = [];
  game.comics = [];
  game.rings = [];

  for (let i = 0; i < game.holes.length; i++) {
    const h = game.holes[i];
    h.phase = 'hidden';
    h.pop = 0;
    h.word = null;
    h.label = '';
    h.isCorrect = false;
    h.mood = 'normal';
    h.flash = 'none';
    h.squash = 0;
  }
  loadStep(true);
  if (store) store.changed();
}

export function restoreInRound(inRound) {
  if (!inRound || typeof inRound !== 'object') return false;
  const lv = typeof inRound.level === 'number' ? clamp(inRound.level, 1, TOTAL_LEVELS) : 0;
  if (!lv) return false;
  startLevel(lv, null);

  const tierWords = VOCAB_BY_TIER[game.cfg.tier] || [];
  const wordMap = new Map();
  for (let i = 0; i < tierWords.length; i++) {
    wordMap.set(tierWords[i].en, tierWords[i]);
  }
  if (Array.isArray(inRound.poolEn) && inRound.poolEn.length > 0) {
    const rebuilt = inRound.poolEn.map((en) => wordMap.get(en)).filter(Boolean);
    if (rebuilt.length >= game.cfg.steps) game.pool = rebuilt.slice(0, game.cfg.steps);
  }
  if (typeof inRound.stepIdx === 'number') {
    game.stepIdx = clamp(Math.floor(inRound.stepIdx), 0, Math.max(0, game.pool.length - 1));
  }
  if (typeof inRound.score === 'number' && inRound.score >= 0) game.score = Math.floor(inRound.score);
  if (typeof inRound.hearts === 'number') game.hearts = clamp(Math.floor(inRound.hearts), 1, MAX_HEARTS);
  if (typeof inRound.combo === 'number' && inRound.combo >= 0) game.combo = Math.floor(inRound.combo);
  if (typeof inRound.maxCombo === 'number' && inRound.maxCombo >= 0) game.maxCombo = Math.floor(inRound.maxCombo);
  if (typeof inRound.hits === 'number' && inRound.hits >= 0) game.hits = Math.floor(inRound.hits);
  if (typeof inRound.attempts === 'number' && inRound.attempts >= 0) game.attempts = Math.floor(inRound.attempts);
  if (typeof inRound.timeLeft === 'number' && inRound.timeLeft > 0) {
    game.timeLeft = clamp(inRound.timeLeft, 1, game.cfg.timeLimitSec + 10);
  }
  if (typeof inRound.feverLeft === 'number' && inRound.feverLeft > 0) {
    game.feverLeft = Math.min(FEVER_DURATION, inRound.feverLeft);
  }
  game.roundTapped = Boolean(inRound.roundTapped);
  if (Array.isArray(inRound.wrongEn)) {
    game.wrongWords = inRound.wrongEn.map((en) => wordMap.get(en)).filter(Boolean);
  }
  if (Array.isArray(inRound.correctEn)) {
    game.correctWords = inRound.correctEn.map((en) => wordMap.get(en)).filter(Boolean);
  }
  loadStep(true);
  return true;
}

export function loadStep(instantStart) {
  const target = game.pool[game.stepIdx] || game.pool[0];
  game.question = buildStepQuestion(target, game.cfg.options);
  game.stepTag += 1;
  const tag = game.stepTag;

  game.pendingRelocates = [];
  for (let i = 0; i < game.holes.length; i++) {
    const h = game.holes[i];
    if (h.phase === 'rumble' || h.phase === 'rise' || h.phase === 'up') {
      if (h.mood === 'normal') h.phase = 'duck';
    }
  }

  const hiddenIndices = game.holes.filter((h) => h.phase === 'hidden').map((h) => h.holeIdx);
  const duckingIndices = game.holes.filter((h) => h.phase !== 'hidden').map((h) => h.holeIdx);
  const shuf = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
  };
  shuf(hiddenIndices);
  shuf(duckingIndices);
  const ordered = hiddenIndices.concat(duckingIndices);
  const isFever = game.feverLeft > 0;

  game.question.options.forEach((opt, idx) => {
    const slot = game.holes[ordered[idx % ordered.length]];
    const isGold = opt.isCorrect && (isFever || Math.random() < 0.28);
    const kind = isGold ? 'gold' : 'normal';
    const stagger = instantStart ? idx * 0.06 : 0.06 + idx * 0.05;

    if (slot.phase === 'hidden') {
      spawnIntoHole(slot, tag, opt.word, opt.label, opt.isCorrect, kind, stagger);
    } else {
      game.pendingRelocates.push({
        stepTag: tag,
        word: opt.word,
        label: opt.label,
        isCorrect: opt.isCorrect,
        kind,
        delay: 0.18 + idx * 0.04,
        avoidHoleIdx: -1,
      });
    }
  });

  if (game.question.mode === 'en2zh') {
    speakWord(game.question.target.en);
  }
}

function spawnParticles(x, y, color, count, shape) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
    const spd = shape === 'clod' ? 32 + Math.random() * 58 : 60 + Math.random() * 118;
    game.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 48,
      r: shape === 'star' ? 5 + Math.random() * 3.5 : 2.8 + Math.random() * 2.5,
      life: 0.44 + Math.random() * 0.24,
      maxLife: 0.68,
      color,
      shape,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 14,
    });
  }
}

function finishRound(won, reasonText, store) {
  if (game.ended) return;
  game.ended = true;
  game.won = won;
  game.reasonText = reasonText;
  if (game.score > game.bestScore) game.bestScore = game.score;

  if (won) {
    playLevelClear();
    const nextLv = Math.min(TOTAL_LEVELS, game.level + 1);
    const nextMeta = getTierMeta(getLevelConfig(nextLv).tier);
    if (nextLv > (game.tierProgress[nextMeta.id] || nextMeta.startLevel)) {
      game.tierProgress[nextMeta.id] = nextLv;
    }
  } else {
    playFail();
  }
  if (store) {
    if (typeof store.flushNow === 'function') store.flushNow(true);
    else store.changed();
  }
}

export function whackHoleAt(layout, point, store) {
  if (game.ended || game.pendingDeathTimer > 0) return false;
  unlockAudio();
  game.hasTappedOnce = true;

  const { centers, placardW, placardH, holeScale } = layout.board;
  let hitIdx = -1;
  for (let i = 0; i < game.holes.length; i++) {
    const h = game.holes[i];
    if ((h.phase !== 'rise' && h.phase !== 'up') || h.pop < 0.18 || h.mood !== 'normal') continue;
    const c = centers[i];
    const inPlacard =
      Math.abs(point.x - c.x) <= placardW * 0.56 &&
      point.y >= c.y - 44 * holeScale &&
      point.y <= c.y + placardH * 0.35;
    const inHead =
      Math.abs(point.x - c.x) <= 44 * holeScale &&
      point.y >= c.y - 84 * holeScale &&
      point.y <= c.y + 12;
    if (inPlacard || inHead) {
      hitIdx = i;
      break;
    }
  }

  if (hitIdx < 0) {
    // 空洞点击：土块反馈，不扣心
    for (let i = 0; i < centers.length; i++) {
      const c = centers[i];
      const dx = (point.x - c.x) / (52 * holeScale);
      const dy = (point.y - c.y) / (26 * holeScale);
      if (dx * dx + dy * dy <= 1.28) {
        playWhack();
        game.activeMallet = { targetX: c.x, targetY: c.y - 4, elapsed: 0, duration: 0.38, hitKind: 'empty' };
        spawnParticles(c.x, c.y + 2, '#c8a77b', 6, 'clod');
        return true;
      }
    }
    return false;
  }

  const slot = game.holes[hitIdx];
  const center = centers[hitIdx];

  if (slot.kind === 'bomb') {
    game.roundTapped = true;
    playBombBoom();
    game.attempts += 1;
    game.combo = 0;
    game.feverLeft = 0;
    game.hearts = Math.max(0, game.hearts - 1);
    slot.mood = 'dizzy';
    slot.flash = 'bad';
    slot.flashTimer = 0.45;
    slot.squash = 1;
    slot.phase = 'duck';

    game.activeMallet = { targetX: center.x, targetY: center.y - 36, elapsed: 0, duration: 0.4, hitKind: 'bad' };
    game.hitstopTimer = 0.055;
    game.shakeTimer = 0.34;
    game.shakeAmp = 8;
    game.redFlashTimer = 0.32;
    game.rings.push({ x: center.x, y: center.y - 20, r: 12, maxR: 72, color: '#ef4444', life: 0.38, maxLife: 0.38 });
    spawnParticles(center.x, center.y - 28, '#ef4444', 14, 'star');
    spawnParticles(center.x, center.y - 24, '#374151', 10, 'clod');
    game.comics.push({
      x: center.x,
      y: center.y - 60,
      vy: -34,
      text: 'BOOM!',
      sub: '炸弹 -1♥',
      color: '#dc2626',
      stroke: '#ffffff',
      life: 0.88,
      maxLife: 0.88,
      scale: 1.15,
    });
    game.feedbackMsg = '💣 敲到炸弹地鼠啦！下次避开红头巾地鼠';
    game.feedbackErr = true;
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({});
    if (game.hearts <= 0) game.pendingDeathTimer = 0.42;
    else if (store) store.changed();
    return true;
  }

  if (!slot.word || !game.question) return false;

  game.roundTapped = true;
  playWhack();
  game.attempts += 1;

  if (slot.isCorrect && slot.stepTag === game.stepTag) {
    game.hits += 1;
    game.combo += 1;
    game.maxCombo = Math.max(game.maxCombo, game.combo);
    if (!game.correctWords.some((w) => w.en === slot.word.en)) {
      game.correctWords.push(slot.word);
    }

    const wasFever = game.feverLeft > 0;
    const isGold = slot.kind === 'gold';
    const mult = (wasFever ? 2 : 1) * (isGold ? 2 : 1);
    const pts = (100 + (game.combo - 1) * 25) * mult;
    game.score += pts;
    if (game.score > game.bestScore) game.bestScore = game.score;

    if (isGold) {
      game.timeLeft = Math.min(game.cfg.timeLimitSec + 10, game.timeLeft + 2);
    }

    let startedFever = false;
    if (game.combo >= 3 && game.combo % 3 === 0) {
      if (game.feverLeft <= 0) startedFever = true;
      game.feverLeft = FEVER_DURATION;
    }

    slot.mood = 'dizzy';
    slot.flash = 'good';
    slot.flashTimer = 0.32;
    slot.squash = 1;
    slot.phase = 'duck';

    game.activeMallet = { targetX: center.x, targetY: center.y - 36, elapsed: 0, duration: 0.4, hitKind: isGold ? 'gold' : 'good' };
    game.hitstopTimer = 0.04;
    game.shakeTimer = isGold || startedFever ? 0.16 : 0.09;
    game.shakeAmp = isGold || startedFever ? 4.2 : 2.5;
    game.rings.push({ x: center.x, y: center.y - 20, r: 12, maxR: isGold ? 72 : 58, color: isGold ? '#facc15' : '#4ade80', life: 0.34, maxLife: 0.34 });

    const starCount = Math.min(26, 8 + game.combo * 3 + (isGold ? 6 : 0));
    spawnParticles(center.x, center.y - 28, isGold ? '#facc15' : '#fbbf24', starCount, 'star');
    spawnParticles(center.x, center.y - 22, '#4ade80', 5 + Math.min(6, game.combo), 'circle');

    const headline = startedFever ? 'FEVER!!' : isGold ? 'GOLD ×2!' : game.combo >= 4 ? 'SUPER!' : game.combo >= 2 ? 'NICE!' : 'POW!';
    game.comics.push({
      x: center.x,
      y: center.y - 60,
      vy: -40,
      text: headline,
      sub: isGold ? '+' + pts + '  +2s' : '+' + pts,
      color: isGold || startedFever ? '#ea580c' : '#16a34a',
      stroke: '#ffffff',
      life: 0.85,
      maxLife: 0.85,
      scale: isGold || startedFever ? 1.2 : 1.04,
    });

    if (startedFever) playFeverStart();
    else if (isGold) playGoldBonus();
    else playCorrect(game.combo, wasFever);

    speakWord(slot.word.en);
    game.feedbackMsg = '';
    game.feedbackErr = false;
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({});

    if (game.stepIdx + 1 >= game.cfg.steps) {
      finishRound(true, '过关！', store);
      return true;
    }

    game.stepIdx += 1;
    loadStep(false);
    if (store) store.changed();
  } else {
    game.combo = 0;
    game.feverLeft = 0;
    game.hearts = Math.max(0, game.hearts - 1);

    const target = game.question.target;
    if (!game.wrongWords.some((w) => w.en === target.en)) {
      game.wrongWords.push(target);
    }

    slot.mood = 'dizzy';
    slot.flash = 'bad';
    slot.flashTimer = 0.45;
    slot.squash = 0.95;
    slot.phase = 'duck';

    game.activeMallet = { targetX: center.x, targetY: center.y - 36, elapsed: 0, duration: 0.4, hitKind: 'bad' };
    game.hitstopTimer = 0.045;
    game.shakeTimer = 0.24;
    game.shakeAmp = 5.5;
    game.redFlashTimer = 0.26;
    game.rings.push({ x: center.x, y: center.y - 20, r: 10, maxR: 52, color: '#ef4444', life: 0.32, maxLife: 0.32 });
    spawnParticles(center.x, center.y - 24, '#f87171', 10, 'circle');
    game.comics.push({
      x: center.x,
      y: center.y - 58,
      vy: -32,
      text: 'MISS!',
      sub: '敲错 ♥-1',
      color: '#dc2626',
      stroke: '#ffffff',
      life: 0.85,
      maxLife: 0.85,
      scale: 1.04,
    });

    playWrong();
    game.feedbackMsg = '误敲「' + slot.word.en + '」· 正确：' + target.en + ' (' + target.fullZh + ')';
    game.feedbackErr = true;
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({});

    if (game.hearts <= 0) {
      game.pendingDeathTimer = 0.42;
    } else {
      if (slot.stepTag === game.stepTag) {
        const exclude = new Set([target.en]);
        for (let i = 0; i < game.holes.length; i++) {
          const hh = game.holes[i];
          if (hh.word && hh.stepTag === game.stepTag) exclude.add(hh.word.en);
        }
        const fresh = pickReplacementWord(game.cfg.tier, exclude);
        const label =
          game.question.mode === 'en2zh'
            ? fresh.zh
            : fresh.en.length > 11
              ? fresh.en.slice(0, 10) + '…'
              : fresh.en;
        game.pendingRelocates.push({
          stepTag: game.stepTag,
          word: fresh,
          label,
          isCorrect: false,
          kind: 'normal',
          delay: 0.25,
          avoidHoleIdx: slot.holeIdx,
        });
      }
      if (store) store.changed();
    }
  }
  return true;
}

export function tickGame(dt, store, freezeTimers) {
  game.animTime += dt;

  // 环境蝴蝶与花瓣
  for (let i = 0; i < game.petals.length; i++) {
    const pt = game.petals[i];
    pt.x += (pt.vx + Math.sin(game.animTime * 2 + pt.phase) * 7) * dt;
    pt.y += pt.vy * dt;
    if (pt.x > 440) pt.x = -12;
    if (pt.y > 860) pt.y = 140;
  }
  for (let i = 0; i < game.butterflies.length; i++) {
    const bf = game.butterflies[i];
    bf.x += bf.vx * dt;
    bf.y = bf.baseY + Math.sin(game.animTime * 3.5 + bf.phase) * 12;
    if (bf.vx > 0 && bf.x > 430) bf.x = -20;
    if (bf.vx < 0 && bf.x < -20) bf.x = 430;
  }

  if (game.redFlashTimer > 0) game.redFlashTimer = Math.max(0, game.redFlashTimer - dt);
  if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - dt);

  if (game.hitstopTimer > 0) {
    game.hitstopTimer = Math.max(0, game.hitstopTimer - dt);
  } else if (!freezeTimers && !game.ended) {
    if (game.pendingDeathTimer > 0) {
      game.pendingDeathTimer -= dt;
      if (game.pendingDeathTimer <= 0) {
        finishRound(false, '爱心用光啦！', store);
      }
    } else if (game.roundTapped) {
      game.timeLeft = Math.max(0, game.timeLeft - dt);
      const sec = Math.ceil(game.timeLeft);
      if (sec > 0 && sec <= 10 && sec !== game.lastTickSec) {
        game.lastTickSec = sec;
        playTick();
      }
      if (game.timeLeft <= 0) {
        finishRound(false, '时间到啦！', store);
      } else {
        if (game.feverLeft > 0) game.feverLeft = Math.max(0, game.feverLeft - dt);

        game.bombSpawnTimer -= dt;
        if (game.bombSpawnTimer <= 0) {
          game.bombSpawnTimer = 3.2 + Math.random() * 2.2;
          const free = game.holes.filter((h) => h.phase === 'hidden');
          const hasBomb = game.holes.some((h) => h.kind === 'bomb' && h.phase !== 'hidden');
          if (!hasBomb && free.length >= 2) {
            const pick = free[Math.floor(Math.random() * free.length)];
            spawnIntoHole(pick, game.stepTag, null, '别敲! 💣', false, 'bomb', 0);
          }
        }
      }
    }

    for (let i = game.pendingRelocates.length - 1; i >= 0; i--) {
      const pr = game.pendingRelocates[i];
      if (pr.stepTag !== game.stepTag) {
        game.pendingRelocates.splice(i, 1);
        continue;
      }
      pr.delay -= dt;
      if (pr.delay <= 0) {
        const cand = game.holes.filter((h) => h.phase === 'hidden' && h.holeIdx !== pr.avoidHoleIdx);
        const fallback = game.holes.filter((h) => h.phase === 'hidden');
        const pool = cand.length > 0 ? cand : fallback;
        if (pool.length > 0) {
          const slot = pool[Math.floor(Math.random() * pool.length)];
          spawnIntoHole(slot, pr.stepTag, pr.word, pr.label, pr.isCorrect, pr.kind, 0);
          game.pendingRelocates.splice(i, 1);
        }
      }
    }

    for (let i = 0; i < game.holes.length; i++) {
      const h = game.holes[i];
      if (h.phase === 'rumble') {
        h.rumbleTimer -= dt;
        if (h.rumbleTimer <= 0) {
          h.phase = 'rise';
          h.pop = 0.02;
          playPopUp();
        }
      } else if (h.phase === 'rise') {
        h.pop = Math.min(1, h.pop + dt * 7.2);
        if (h.pop >= 1) h.phase = 'up';
      } else if (h.phase === 'up') {
        h.stayTimer -= dt;
        if (h.stayTimer <= 0) {
          h.phase = 'duck';
          if (h.stepTag === game.stepTag && h.kind !== 'bomb' && h.word) {
            const nextKind = h.isCorrect && (game.feverLeft > 0 || Math.random() < 0.3) ? 'gold' : 'normal';
            game.pendingRelocates.push({
              stepTag: game.stepTag,
              word: h.word,
              label: h.label,
              isCorrect: h.isCorrect,
              kind: nextKind,
              delay: 0.22,
              avoidHoleIdx: h.holeIdx,
            });
          }
        }
      } else if (h.phase === 'duck') {
        const duckSpd = h.mood === 'normal' ? 6.5 : 4.8;
        h.pop = Math.max(0, h.pop - dt * duckSpd);
        if (h.pop <= 0) {
          h.phase = 'hidden';
          h.word = null;
          h.label = '';
          h.isCorrect = false;
          h.kind = 'normal';
          h.mood = 'normal';
          h.flash = 'none';
        }
      }

      if (h.squash > 0) h.squash = Math.max(0, h.squash - dt * 4.5);
      if (h.flashTimer > 0) {
        h.flashTimer = Math.max(0, h.flashTimer - dt);
        if (h.flashTimer <= 0) h.flash = 'none';
      }

      if ((h.phase === 'up' || h.phase === 'rise') && h.mood === 'normal') {
        if (h.blinkDur > 0) h.blinkDur -= dt;
        else {
          h.blinkTimer -= dt;
          if (h.blinkTimer <= 0) {
            h.blinkDur = 0.12;
            h.blinkTimer = 1.8 + Math.random() * 2.5;
          }
        }
      }
    }
  }

  // 特效推进
  if (game.activeMallet) {
    game.activeMallet.elapsed += dt;
    if (game.activeMallet.elapsed >= game.activeMallet.duration) game.activeMallet = null;
  }
  for (let i = game.rings.length - 1; i >= 0; i--) {
    const rw = game.rings[i];
    rw.life -= dt;
    if (rw.life <= 0) game.rings.splice(i, 1);
    else rw.r = 12 + (rw.maxR - 12) * (1 - rw.life / rw.maxLife);
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
    else {
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }
  for (let i = game.comics.length - 1; i >= 0; i--) {
    const fl = game.comics[i];
    fl.life -= dt;
    if (fl.life <= 0) game.comics.splice(i, 1);
    else fl.y += fl.vy * dt;
  }
}

// ---------- 共享绘制组件（全 Canvas 绘制，零 DOM 元素） ----------
function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

export function drawPlayfieldWorld(ctx, layout, font) {
  // 1. 飘动云朵与蝴蝶/花瓣（严格使用基础矢量填充）
  const w = layout.width;
  const hy = layout.horizonY;
  const drawCloud = (cx, cy, s) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(-16, 4, 11, 0, Math.PI * 2);
    ctx.arc(0, -2, 15, 0, Math.PI * 2);
    ctx.arc(17, 4, 12, 0, Math.PI * 2);
    ctx.arc(2, 7, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const c1 = ((game.animTime * 9) % (w + 110)) - 55;
  const c2 = ((game.animTime * 5.5 + w * 0.52) % (w + 110)) - 55;
  if (hy > 120) {
    drawCloud(c1, hy - 58, 0.82);
    drawCloud(c2, hy - 34, 0.65);
  }

  // 2. 逐行绘制 3×3 洞口与地鼠（按深度从上到下，词牌在草边后绘制永不遮挡）
  const { centers, holeScale, placardW, placardH } = layout.board;
  for (let r = 0; r < 3; r++) {
    // 洞背
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const slot = game.holes[idx];
      const pos = centers[idx];
      const rdx = slot.phase === 'rumble' ? Math.sin(game.animTime * 68 + idx) * 2.8 : 0;
      const hx = pos.x + rdx;
      const hyHole = pos.y;

      drawBurrowStamp(ctx, hx, hyHole, holeScale);

      if (slot.pop > 0.1) {
        ctx.fillStyle = 'rgba(10, 5, 2, ' + (0.42 * slot.pop).toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(hx, hyHole + 5 * holeScale, 30 * holeScale * slot.pop, 9 * holeScale * slot.pop, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (slot.phase === 'rumble') {
        ctx.fillStyle = slot.kind === 'bomb' ? '#ef4444' : '#b77f4c';
        for (const mx of [-14 * holeScale, 0, 14 * holeScale]) {
          ctx.beginPath();
          ctx.arc(hx + mx, hyHole + 3 + Math.sin(game.animTime * 40 + mx) * 2, 5.2 * holeScale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 裁剪区内的地鼠本体
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const slot = game.holes[idx];
      if (slot.pop <= 0.01) continue;
      const pos = centers[idx];
      const p = easeOutBack(clamp(slot.pop, 0, 1));
      const offsetY = (1 - p) * 80 * holeScale;
      const bob = slot.phase === 'up' && slot.mood === 'normal' ? Math.sin(game.animTime * 7 + idx) * 2 : 0;
      const urgent = (slot.phase === 'up' && slot.stayTimer <= 0.7 && slot.mood === 'normal') || (slot.phase === 'duck' && slot.mood === 'normal');
      const warnShake = urgent ? Math.sin(game.animTime * 54) * 2.2 : 0;
      const expr = slot.mood === 'dizzy' ? 'dizzy' : urgent ? 'flee' : 'peek';

      ctx.save();
      ctx.beginPath();
      ctx.rect(pos.x - 62 * holeScale, pos.y - 122 * holeScale, 124 * holeScale, 130 * holeScale);
      ctx.clip();

      ctx.translate(pos.x + warnShake, pos.y + offsetY + bob);
      ctx.scale(holeScale * (1 + slot.squash * 0.22), holeScale * (1 - slot.squash * 0.28));

      if (slot.kind === 'gold') {
        drawGoldHaloStamp(ctx, 0, -45, 56, 0.52 + Math.sin(game.animTime * 10) * 0.2);
      }
      drawMoleSprite(ctx, slot.kind, expr, slot.blinkDur > 0, font);

      if (expr === 'flee') {
        const dyDrop = -58 + ((game.animTime * 24) % 9);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(26, dyDrop, 3.4, 0, Math.PI * 2);
        ctx.moveTo(22.6, dyDrop);
        ctx.lineTo(26, dyDrop - 6.5);
        ctx.lineTo(29.4, dyDrop);
        ctx.fill();
      } else if (expr === 'dizzy') {
        ctx.fillStyle = '#facc15';
        for (let k = 0; k < 3; k++) {
          const a = game.animTime * 12 + (k * Math.PI * 2) / 3;
          drawStar(ctx, Math.cos(a) * 20, -75 + Math.sin(a) * 4.5, 5, 4.8, 2.1);
        }
      }
      ctx.restore();
    }

    // 洞口前草边
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const slot = game.holes[idx];
      const pos = centers[idx];
      const rdx = slot.phase === 'rumble' ? Math.sin(game.animTime * 68 + idx) * 2.8 : 0;
      const hx = pos.x + rdx;
      const hyHole = pos.y;

      ctx.save();
      ctx.strokeStyle = '#7e5028';
      ctx.lineWidth = 4 * holeScale;
      ctx.beginPath();
      ctx.ellipse(hx, hyHole + 6 * holeScale, 44 * holeScale, 13 * holeScale, 0, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();

      ctx.fillStyle = '#4aa832';
      ctx.beginPath();
      ctx.ellipse(hx, hyHole + 12 * holeScale, 49 * holeScale, 9.5 * holeScale, 0, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = '#6ec84c';
      for (const bx of [-32, -16, 0, 16, 32]) {
        const rx = bx * holeScale;
        ctx.beginPath();
        ctx.moveTo(hx + rx - 3.5 * holeScale, hyHole + 14 * holeScale);
        ctx.lineTo(hx + rx, hyHole + 7 * holeScale);
        ctx.lineTo(hx + rx + 3.5 * holeScale, hyHole + 14 * holeScale);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 词牌绘制（位于洞口草边之后，永不裁字）
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const slot = game.holes[idx];
      if (slot.pop <= 0.08) continue;
      const pos = centers[idx];
      const p = easeOutBack(clamp(slot.pop, 0, 1));
      const offsetY = (1 - p) * 80 * holeScale;
      const bob = slot.phase === 'up' && slot.mood === 'normal' ? Math.sin(game.animTime * 7 + idx) * 2 : 0;
      const urgent = (slot.phase === 'up' && slot.stayTimer <= 0.7 && slot.mood === 'normal') || (slot.phase === 'duck' && slot.mood === 'normal');
      const warnShake = urgent ? Math.sin(game.animTime * 54) * 2.2 : 0;
      const alpha = clamp((slot.pop - 0.08) / 0.22, 0, 1);

      const pw = placardW;
      const ph = placardH;
      const cx = pos.x + warnShake;
      const cy = pos.y - 16 * holeScale + offsetY + bob;
      const px = cx - pw * 0.5;
      const py = cy - ph * 0.5;

      ctx.save();
      ctx.globalAlpha = alpha;

      if (slot.kind === 'bomb') {
        const bw = pw - 10;
        const bx = cx - bw * 0.5;
        roundRectPath(ctx, bx, py + 3, bw, ph, 10);
        ctx.fillStyle = '#991b1b';
        ctx.fill();
        roundRectPath(ctx, bx, py, bw, ph, 10);
        ctx.fillStyle = '#fef2f2';
        ctx.fill();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        const sparkR = 3 + Math.sin(game.animTime * 28) * 1.4;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bx + 14, cy - 9, sparkR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(bx + 14, cy - 9, sparkR * 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = 'bold 14px ' + font;
        ctx.fillStyle = '#dc2626';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💣 别敲！', cx + 4, cy + 1, bw - 10);
        ctx.restore();
        continue;
      }

      const isGold = slot.kind === 'gold';
      // 抓牌小爪
      ctx.fillStyle = isGold ? '#d97706' : '#a86437';
      for (const pax of [cx - pw * 0.34, cx + pw * 0.34]) {
        ctx.beginPath();
        ctx.ellipse(pax, py + 2.5, 6.8 * holeScale, 5 * holeScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isGold ? '#92400e' : '#5b2e12';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // 投影 + 3D 底座（无 shadowBlur）
      roundRectPath(ctx, px + 1, py + 5, pw, ph, 10);
      ctx.fillStyle = 'rgba(10, 28, 16, 0.28)';
      ctx.fill();

      roundRectPath(ctx, px, py + 3, pw, ph, 10);
      ctx.fillStyle = slot.flash === 'good' ? '#16a34a' : slot.flash === 'bad' ? '#dc2626' : isGold ? '#d97706' : '#c7a479';
      ctx.fill();

      roundRectPath(ctx, px, py, pw, ph, 10);
      ctx.fillStyle = slot.flash === 'good' ? '#dcfce7' : slot.flash === 'bad' ? '#fee2e2' : isGold ? '#fef9c3' : '#fffdf7';
      ctx.fill();
      ctx.strokeStyle = slot.flash === 'good' ? '#22c55e' : slot.flash === 'bad' ? '#ef4444' : isGold ? '#f59e0b' : '#6b4222';
      ctx.lineWidth = isGold ? 2.3 : 2;
      ctx.stroke();

      if (isGold && slot.flash === 'none') {
        roundRectPath(ctx, px + pw - 28, py - 8, 30, 14, 7);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.font = 'bold 9.5px ' + font;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×2 +2s', px + pw - 13, py - 1);
      }

      const text = slot.label;
      ctx.fillStyle = slot.flash === 'good' ? '#15803d' : slot.flash === 'bad' ? '#b91c1c' : isGold ? '#92400e' : '#1e293b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const hasCjk = /[\u4e00-\u9fa5]/.test(text);
      if (hasCjk) {
        if (text.length <= 5) {
          ctx.font = 'bold 16px ' + font;
          ctx.fillText(text, cx, cy + 0.5, pw - 8);
        } else if (text.length <= 7) {
          ctx.font = 'bold 14px ' + font;
          ctx.fillText(text, cx, cy + 0.5, pw - 6);
        } else {
          const mid = Math.ceil(text.length / 2);
          ctx.font = 'bold 12.5px ' + font;
          ctx.fillText(text.slice(0, mid), cx, cy - 7, pw - 6);
          ctx.fillText(text.slice(mid), cx, cy + 7, pw - 6);
        }
      } else {
        const fs = text.length > 9 ? 15 : text.length > 7 ? 17 : 19;
        ctx.font = 'bold ' + fs + 'px ' + font;
        ctx.fillText(text, cx, cy + 0.5, pw - 8);
      }
      ctx.restore();
    }
  }

  // 3. 漂浮花瓣与振翅蝴蝶（分布在远景栅栏与下半部花丛上空，不遮挡词牌文字）
  for (let i = 0; i < game.petals.length; i++) {
    const pt = game.petals[i];
    const px = ((pt.x / 420) * w);
    const py = clamp(pt.y, hy - 10, layout.botLimit);
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.translate(px, py);
    ctx.rotate(game.animTime * 2 + pt.phase);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < game.butterflies.length; i++) {
    const bf = game.butterflies[i];
    const bx = (bf.x / 420) * w;
    const isLower = i >= 2;
    const minY = isLower ? Math.min(layout.bannerY - 26, layout.board.bottom + 4) : hy - 20;
    const maxY = isLower ? layout.bannerY - 12 : hy + 16;
    const by = minY + (maxY - minY) * (0.5 + 0.45 * Math.sin(game.animTime * 3.1 + bf.phase));
    const flap = Math.abs(Math.sin(game.animTime * 13 + bf.phase));
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(bf.vx > 0 ? 1 : -1, 1);
    ctx.fillStyle = bf.color;
    ctx.strokeStyle = 'rgba(36,48,74,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-3, -2, 4.2, 2.8 + flap * 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(3, -2, 4.2, 2.8 + flap * 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. 冲击波、星星粒子、漫画爆发飘字
  for (let i = 0; i < game.rings.length; i++) {
    const rw = game.rings[i];
    ctx.save();
    ctx.globalAlpha = clamp(rw.life / rw.maxLife, 0, 1) * 0.9;
    ctx.strokeStyle = rw.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(rw.x, rw.y, rw.r, rw.r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < game.particles.length; i++) {
    const p = game.particles[i];
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 'star') drawStar(ctx, 0, 0, 5, p.r, p.r * 0.45);
    else if (p.shape === 'clod') {
      roundRectPath(ctx, -p.r, -p.r * 0.8, p.r * 2, p.r * 1.5, 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < game.comics.length; i++) {
    const fl = game.comics[i];
    const progress = 1 - fl.life / fl.maxLife;
    const sc = progress < 0.2 ? 0.72 + (progress / 0.2) * 0.42 : 1.14 - progress * 0.14;
    ctx.save();
    ctx.globalAlpha = clamp(fl.life < 0.22 ? fl.life / 0.22 : 1, 0, 1);
    ctx.translate(fl.x, fl.y);
    ctx.scale(fl.scale * sc, fl.scale * sc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px ' + font;
    ctx.lineWidth = 4;
    ctx.strokeStyle = fl.stroke;
    ctx.strokeText(fl.text, 0, 0);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, 0, 0);
    if (fl.sub) {
      ctx.font = 'bold 12px ' + font;
      ctx.lineWidth = 3;
      ctx.strokeText(fl.sub, 0, 16);
      ctx.fillStyle = '#1e293b';
      ctx.fillText(fl.sub, 0, 16);
    }
    ctx.restore();
  }

  // 5. 待命或挥舞中的玩具大木槌
  if (game.activeMallet) {
    const mal = game.activeMallet;
    const t = clamp(mal.elapsed / mal.duration, 0, 1);
    let angle = 0.72;
    let sc = 1.0;
    if (t < 0.18) {
      const k = t / 0.18;
      angle = 0.72 + (-0.58 - 0.72) * (k * k);
      sc = 1.08 - k * 0.06;
    } else if (t < 0.42) {
      const k = (t - 0.18) / 0.24;
      angle = -0.58 + 0.34 * Math.sin(k * Math.PI * 0.5);
    } else {
      const k = (t - 0.42) / 0.58;
      angle = -0.24 + k * 0.45;
      sc = 1.02 - k * 0.12;
    }
    const px = mal.targetX + 42;
    const py = mal.targetY + 8;
    if (t < 0.32) {
      ctx.save();
      ctx.globalAlpha = (1 - t / 0.32) * 0.75;
      ctx.strokeStyle = mal.hitKind === 'gold' ? '#fde047' : '#ffffff';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py, 50, Math.PI * 0.85, Math.PI * 1.48);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.scale(sc, sc);
    drawMalletStamp(ctx, mal.hitKind === 'bad');
    ctx.restore();
  } else {
    const isShort = layout.height < 640;
    const rx = layout.board.right - (isShort ? 16 : 22);
    const ry = layout.bannerY - (isShort ? 20 : 26) + Math.sin(game.animTime * 3.4) * 3;
    const rot = 0.32 + Math.sin(game.animTime * 2.1) * 0.06;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rot);
    ctx.scale(isShort ? 0.56 : 0.76, isShort ? 0.56 : 0.76);
    drawMalletStamp(ctx, false);
    ctx.restore();
  }

  // 5b. Feed 下半部氛围吉祥物（空间充足时左下角探头挥爪，避免在小屏贴碰末排洞口）
  const row3Bot = layout.board.centers[6].y + 18 * layout.board.holeScale;
  if (!layout.isDetail && !game.ended && layout.bannerY - 18 - row3Bot >= 34) {
    const mx = layout.board.left + 32;
    const my = layout.bannerY - 20;
    const wave = Math.sin(game.animTime * 6.2) * 0.34;
    const mascotBlink = Math.sin(game.animTime * 1.35) > 0.94;
    ctx.save();
    drawBurrowStamp(ctx, mx, my, 0.56);
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx - 38, my - 72, 76, 75);
    ctx.clip();
    ctx.translate(mx, my + 4 + Math.sin(game.animTime * 2.5) * 1.8);
    ctx.scale(0.56, 0.56);
    drawMoleSprite(ctx, 'normal', 'peek', mascotBlink, font);
    // 挥动的小爪子
    ctx.save();
    ctx.translate(32, -26);
    ctx.rotate(-0.45 + wave);
    ctx.fillStyle = '#c8804a';
    ctx.strokeStyle = '#5b2e12';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -8, 8, 12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#3f992b';
    ctx.beginPath();
    ctx.ellipse(mx, my + 6, 27, 5.5, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  }

  // 6. 狂热模式金色边光 / 敲错红闪（仅在动画触发时绘制）
  if (game.feverLeft > 0) {
    const pulse = 0.24 + Math.sin(game.animTime * 10) * 0.09;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, ' + (pulse + 0.45).toFixed(2) + ')';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, layout.height - 8);
    ctx.restore();
  }
  if (game.redFlashTimer > 0) {
    const a = clamp(game.redFlashTimer / 0.32, 0, 1) * 0.32;
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, ' + a.toFixed(2) + ')';
    ctx.fillRect(0, 0, w, layout.height);
    ctx.restore();
  }
}

export function drawTopHudAndPrompt(ctx, layout, font, isMutedFlag) {
  const { left, top, w, row1H, barY } = layout.hud;
  const meta = getTierMeta(game.cfg.tier);
  const buttons = [];
  const isNarrow = w < 245;

  // 1. 顶部胶囊行：窄屏自动收窄左右胶囊，给中间「分数 · 爱心 · 时间」留足间距避免重叠
  const tierW = isNarrow
    ? clamp(Math.round(w * 0.36), 74, 92)
    : clamp(Math.round(w * 0.35), 110, 148);
  roundRectPath(ctx, left, top + 2, tierW, row1H, 11);
  ctx.fillStyle = 'rgba(10, 28, 18, 0.28)';
  ctx.fill();
  roundRectPath(ctx, left, top, tierW, row1H, 11);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = meta.colorHex;
  ctx.beginPath();
  ctx.arc(left + (isNarrow ? 9 : 12), top + row1H * 0.5, isNarrow ? 3.8 : 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold ' + (isNarrow ? 10.5 : 12) + 'px ' + font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tierTxt = meta.shortName + '第' + game.level + '关' + (layout.isDetail ? ' ▾' : '');
  const tierTextX = left + (isNarrow ? 16 : 22);
  ctx.fillText(tierTxt, tierTextX, top + row1H * 0.5, tierW - (isNarrow ? 20 : 28));
  if (layout.isDetail) {
    buttons.push({ id: 'tier', x: left, y: top - 5, w: Math.max(tierW, 88), h: 44 });
  }

  // 右侧：静音按钮（>= 44×44 点击热区）
  const soundW = isNarrow ? 30 : 36;
  const soundX = left + w - soundW;
  roundRectPath(ctx, soundX, top + 2, soundW, row1H, 11);
  ctx.fillStyle = 'rgba(10, 28, 18, 0.28)';
  ctx.fill();
  roundRectPath(ctx, soundX, top, soundW, row1H, 11);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = isMutedFlag ? '#94a3b8' : '#1e293b';
  ctx.font = 'bold ' + (isNarrow ? 13 : 15) + 'px ' + font;
  ctx.textAlign = 'center';
  ctx.fillText(isMutedFlag ? '🔇' : '🔊', soundX + soundW * 0.5, top + row1H * 0.5 + 1);
  buttons.push({ id: 'mute', x: soundX - 6, y: top - 5, w: 46, h: 44 });

  // 中间状态胶囊：得分 · 爱心 · 时间（全加 maxWidth，小屏自动降字号不重叠）
  const gapPx = isNarrow ? 4 : 6;
  const statX = left + tierW + gapPx;
  const statW = Math.max(76, soundX - gapPx - statX);
  roundRectPath(ctx, statX, top + 2, statW, row1H, 11);
  ctx.fillStyle = 'rgba(10, 28, 18, 0.28)';
  ctx.fill();
  roundRectPath(ctx, statX, top, statW, row1H, 11);
  ctx.fillStyle = !game.roundTapped ? '#ecfdf5' : game.timeLeft <= 10 ? '#ffe4e6' : '#ffffff';
  ctx.fill();

  const statFs = statW < 106 ? 10 : 12;
  ctx.textAlign = 'center';
  ctx.font = 'bold ' + statFs + 'px ' + font;
  ctx.fillStyle = '#1e293b';
  const heartsStr = '♥'.repeat(game.hearts) + '♡'.repeat(Math.max(0, MAX_HEARTS - game.hearts));
  const sec = Math.max(0, Math.ceil(game.timeLeft));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  ctx.fillText(game.score + '分', statX + statW * 0.20, top + row1H * 0.5, statW * 0.33);

  ctx.fillStyle = '#ef4444';
  ctx.fillText(heartsStr, statX + statW * 0.52, top + row1H * 0.5 + 0.5, statW * 0.28);

  ctx.fillStyle = !game.roundTapped ? '#0f766e' : sec <= 10 ? '#dc2626' : '#1e293b';
  ctx.fillText(mm + ':' + ss, statX + statW * 0.83, top + row1H * 0.5, statW * 0.31);

  // 2. 进度条 + 连击狂热徽章
  const feverBadgeW = isNarrow ? clamp(Math.round(w * 0.39), 76, 92) : 92;
  const trackW = w - feverBadgeW - 8;
  roundRectPath(ctx, left, barY, trackW, 7, 3.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fill();
  const pct = clamp(game.stepIdx / Math.max(1, game.cfg.steps), 0, 1);
  if (pct > 0) {
    roundRectPath(ctx, left, barY, Math.max(8, trackW * pct), 7, 3.5);
    ctx.fillStyle = '#ff9a3c';
    ctx.fill();
  }

  const fbX = left + w - feverBadgeW;
  roundRectPath(ctx, fbX, barY - 4, feverBadgeW, 15, 7.5);
  ctx.fillStyle = game.feverLeft > 0 ? '#f59e0b' : 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.font = 'bold ' + (isNarrow ? 9.5 : 10) + 'px ' + font;
  ctx.fillStyle = game.feverLeft > 0 ? '#ffffff' : '#24304a';
  ctx.textAlign = 'center';
  const feverLabel =
    game.feverLeft > 0
      ? '🔥 FEVER ×2 (' + Math.ceil(game.feverLeft) + 's)'
      : game.combo >= 2
        ? '🔥 连击 ×' + game.combo
        : '🔥 3连击狂热×2';
  ctx.fillText(feverLabel, fbX + feverBadgeW * 0.5, barY + 4, feverBadgeW - 6);

  // 3. 题目板卡片（清晰醒目的英文/中文提示 + 发音按钮）
  const pr = layout.prompt;
  const isCompactPr = pr.h < 68;
  roundRectPath(ctx, pr.left, pr.top + 3, pr.w, pr.h, 14);
  ctx.fillStyle = 'rgba(10, 28, 18, 0.30)';
  ctx.fill();
  roundRectPath(ctx, pr.left, pr.top, pr.w, pr.h, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 左侧橙色装饰条
  roundRectPath(ctx, pr.left, pr.top, 6, pr.h, 3);
  ctx.fillStyle = '#ff8a3d';
  ctx.fill();

  const q = game.question;
  if (q) {
    const topLineY = pr.top + (isCompactPr ? 11 : 14);
    const midLineY = pr.top + Math.round(pr.h * 0.50);
    const botLineY = pr.top + pr.h - (isCompactPr ? 10 : 14);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + (isCompactPr ? 10 : 11) + 'px ' + font;
    ctx.fillStyle = game.roundTapped ? '#ea580c' : '#0f766e';
    const roundTitle = game.roundTapped
      ? '第 ' + (game.stepIdx + 1) + '/' + game.cfg.steps + ' 轮 · 快准狠！'
      : '第 ' + (game.stepIdx + 1) + '/' + game.cfg.steps + ' 轮 · 首击后计时';
    ctx.fillText(roundTitle, pr.left + 13, topLineY, pr.w * 0.58);

    if (q.target.tag) {
      ctx.font = 'bold 10px ' + font;
      ctx.fillStyle = '#7c8599';
      ctx.textAlign = 'right';
      ctx.fillText(q.target.tag, pr.left + pr.w - 10, topLineY, pr.w * 0.34);
    }

    const isEn2Zh = q.mode === 'en2zh';
    const speakW = isEn2Zh ? (isNarrow ? 54 : 62) : 0;
    const textAvail = pr.w - 24 - (speakW > 0 ? speakW + 8 : 0);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold ' + (isCompactPr ? 13 : 15) + 'px ' + font;
    const prefix = isEn2Zh ? '只敲：' : '只敲英文：';
    ctx.fillText(prefix, pr.left + 13, midLineY);
    const pwPx = ctx.measureText(prefix).width;

    const tLen = q.promptText.length;
    const baseFs = isCompactPr ? 19 : 22;
    const targetFs = tLen > 12 ? baseFs - 5 : tLen > 8 ? baseFs - 2 : baseFs;
    ctx.font = 'bold ' + targetFs + 'px ' + font;
    ctx.fillStyle = '#ff6d1a';
    ctx.fillText(q.promptText, pr.left + 13 + pwPx, midLineY - 0.5, Math.max(70, textAvail - pwPx));

    if (isEn2Zh) {
      const spX = pr.left + pr.w - speakW - 10;
      const spH = isCompactPr ? 24 : 28;
      const spY = midLineY - spH * 0.5;
      roundRectPath(ctx, spX, spY + 2, speakW, spH, spH * 0.5);
      ctx.fillStyle = '#c2540c';
      ctx.fill();
      roundRectPath(ctx, spX, spY, speakW, spH, spH * 0.5);
      ctx.fillStyle = '#ff8a3d';
      ctx.fill();
      ctx.font = 'bold ' + (isNarrow ? 11 : 12) + 'px ' + font;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('🔊 发音', spX + speakW * 0.5, spY + spH * 0.5);
      buttons.push({ id: 'speak', x: spX - 4, y: spY - 8, w: Math.max(speakW + 8, 56), h: 44 });
    }

    ctx.textAlign = 'left';
    ctx.font = 'bold ' + (isCompactPr ? 10 : 11) + 'px ' + font;
    ctx.fillStyle = game.feedbackErr ? '#e11d48' : '#64748b';
    const subLine = game.feedbackMsg
      ? game.feedbackMsg
      : isEn2Zh
        ? q.promptSub + '  ·  👑 金鼠×2+2秒  💣 炸弹别敲'
        : q.promptSub + '  ·  👑 金鼠×2  💣 炸弹别敲';
    ctx.fillText(subLine, pr.left + 13, botLineY, pr.w - 22);
  }

  return buttons;
}
