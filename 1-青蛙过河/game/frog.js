import {
  TOTAL_LEVELS,
  buildLevelPool,
  buildStepQuestion,
  getLevelConfig,
  getTierMeta,
} from '../data/vocab.js';
import { drawAspectImage, drawCoverImage, getImage, roundRectPath } from './sprites.js';
import {
  playCorrect,
  playFail,
  playJump,
  playLevelClear,
  playSplash,
  playTick,
  playWrong,
  speakWord,
} from '../lib/audio.js';

export const game = {
  level: 1,
  tier: 'school',
  config: getLevelConfig(1),
  words: [],
  stepIndex: 0,
  score: 0,
  bestScore: 0,
  hearts: 3,
  combo: 0,
  bestCombo: 0,
  correctCount: 0,
  tierProgress: { school: 0, cet: 0, kaoyan: 0, ielts: 0 },
  wrongWords: [],
  question: null,
  nextQuestion: null,
  stepRemaining: 5.5,
  isFirstStepFreeze: true,
  hasTappedOnce: false,
  activeRow: { y: 360, pads: [] },
  previewRow: { y: 225, pads: [] },
  ridingPad: { x: 195, y: 515, vx: 26, kind: 'leaf', variant: 0, warn: false },
  scrollState: null, // { t, dur, landedIdx, oldRiding, incomingPads, oldWasDock }
  frog: {
    x: 195,
    y: 515,
    startX: 195,
    startY: 515,
    targetX: 195,
    targetY: 515,
    state: 'idle', // 'idle' | 'jump' | 'landed' | 'scroll' | 'fall'
    jumpT: 0,
    jumpDur: 0.24,
    landedT: 0,
    landedDur: 0.26,
    pendingOptionIdx: -1,
    fallT: 0,
    blinkT: 0,
    blinkOpen: true,
  },
  ripples: [],
  particles: [],
  popups: [],
  waterPhase: 0,
  shakeT: 0,
  shakeMag: 0,
  flashAlpha: 0,
  flashColor: '#ef4444',
  ended: false,
  won: false,
  endReason: '',
  lastTickSec: -1,
};

const bgCache = {
  key: '',
  canvas: null,
};

const causticNodes = [
  { rx: 0.18, ry: 0.34, w: 68, h: 16, speed: 14, phase: 0.2 },
  { rx: 0.66, ry: 0.41, w: 86, h: 18, speed: -11, phase: 1.5 },
  { rx: 0.35, ry: 0.57, w: 74, h: 15, speed: 16, phase: 2.8 },
  { rx: 0.74, ry: 0.66, w: 62, h: 14, speed: -15, phase: 4.1 },
  { rx: 0.22, ry: 0.74, w: 92, h: 18, speed: 10, phase: 5.0 },
];

function padBounds(layout, padW) {
  const { riverLeft, riverRight } = layout;
  const minX = riverLeft + padW / 2 + 4;
  const maxX = Math.max(minX + 10, riverRight - padW / 2 - 4);
  return { minX, maxX };
}

function buildRowPads(question, stepNum, layoutWidth) {
  if (!question) return [];
  const count = question.options.length;
  const padW = count === 2 ? 124 : 92;
  const padH = count === 2 ? 68 : 62;
  const gapPx = count === 2 ? 22 : 12;
  const groupW = count * padW + (count - 1) * gapPx;
  const startLeft = Math.max(18, (Math.min(340, layoutWidth) - groupW) / 2);
  const baseSpeed = game.config.padSpeed;
  const dir = stepNum % 2 === 0 ? 1 : -1;

  return question.options.map((opt, idx) => {
    const cx = startLeft + padW / 2 + idx * (padW + gapPx);
    const isMixedPlank = stepNum % 3 === 1 && idx % 2 === 1;
    return {
      index: idx,
      x: cx,
      vx: baseSpeed * dir,
      w: padW,
      h: padH,
      kind: isMixedPlank ? 'plank' : 'leaf',
      variant: (stepNum + idx) % 3,
      state: 'normal',
      option: opt,
      bobPhase: idx * 1.45 + stepNum * 0.7,
    };
  });
}

function recordWrongWord(word) {
  if (!word) return;
  const exists = game.wrongWords.some((item) => item.en === word.en);
  if (!exists) {
    game.wrongWords.push({
      en: word.en,
      zh: word.zh,
      pos: word.pos || '',
      ipa: word.ipa || '',
    });
  }
}

function spawnRipple(x, y, maxR = 46, color = '#a5f3fc') {
  game.ripples.push({
    x,
    y,
    r: 10,
    maxR,
    alpha: 0.72,
    color,
  });
}

function spawnParticles(x, y, count, palette, speedScale = 1) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const spd = (48 + Math.random() * 115) * speedScale;
    game.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 36,
      r: 2.6 + Math.random() * 3.4,
      color: palette[i % palette.length],
      life: 0,
      maxLife: 0.48 + Math.random() * 0.34,
    });
  }
}

function spawnPopup(x, y, text, color) {
  game.popups.push({
    x,
    y,
    vy: -42,
    text,
    color,
    life: 0,
    maxLife: 0.95,
  });
}

function alignRowFormation(row, layout) {
  if (!row || !row.pads.length || !layout) return;
  const pads = row.pads;
  const count = pads.length;
  const riverW = Math.max(180, layout.riverRight - layout.riverLeft - 8);
  const maxPadW = count === 2 ? 124 : 92;
  const padW = Math.min(maxPadW, Math.floor((riverW - (count - 1) * 10) / count));
  const gapPx = count === 2 ? Math.min(26, riverW - count * padW) : Math.min(14, (riverW - count * padW) / Math.max(1, count - 1));
  const groupW = count * padW + (count - 1) * gapPx;
  const midX = (layout.riverLeft + layout.riverRight) / 2;
  const leftEdge = midX - groupW / 2;
  for (let i = 0; i < count; i++) {
    pads[i].w = padW;
    pads[i].x = leftEdge + padW / 2 + i * (padW + gapPx);
  }
}

function syncPadPositions(layout) {
  if (!layout) return;
  const midX = (layout.riverLeft + layout.riverRight) / 2;
  game.activeRow.y = layout.activeY;
  game.previewRow.y = layout.previewY;
  game.ridingPad.y = layout.frogY;
  if (game.stepIndex === 0) {
    game.ridingPad.x = midX;
  } else {
    const b = padBounds(layout, 96);
    game.ridingPad.x = Math.max(b.minX, Math.min(b.maxX, game.ridingPad.x || midX));
  }
  if (game.frog.state === 'idle') {
    game.frog.x = game.ridingPad.x;
    game.frog.y = game.ridingPad.y - 14;
  }

  alignRowFormation(game.activeRow, layout);
  alignRowFormation(game.previewRow, layout);
}

export function startLevel(levelNum, store, layout) {
  const lv = Math.max(1, Math.min(TOTAL_LEVELS, levelNum));
  const cfg = getLevelConfig(lv);
  game.level = lv;
  game.tier = cfg.tier;
  game.config = cfg;
  game.words = buildLevelPool(cfg.tier, cfg.steps, lv);
  game.stepIndex = 0;
  game.score = 0;
  game.hearts = 3;
  game.combo = 0;
  game.bestCombo = 0;
  game.correctCount = 0;
  game.wrongWords = [];
  game.stepRemaining = cfg.timeLimitSec;
  game.isFirstStepFreeze = true;
  game.ended = false;
  game.won = false;
  game.endReason = '';
  game.lastTickSec = -1;
  game.ripples = [];
  game.particles = [];
  game.popups = [];
  game.shakeT = 0;
  game.flashAlpha = 0;

  game.question = buildStepQuestion(game.words[0], cfg.options);
  game.nextQuestion = game.words.length > 1 ? buildStepQuestion(game.words[1], cfg.options) : null;

  const wHint = layout ? layout.width : 340;
  game.activeRow.pads = buildRowPads(game.question, 0, wHint);
  game.previewRow.pads = buildRowPads(game.nextQuestion, 1, wHint);

  game.ridingPad.kind = 'leaf';
  game.ridingPad.variant = 0;
  game.ridingPad.vx = 28;
  game.ridingPad.warn = false;

  game.scrollState = null;
  game.frog.state = 'idle';
  game.frog.jumpT = 0;
  game.frog.landedT = 0;
  game.frog.fallT = 0;
  game.frog.pendingOptionIdx = -1;
  game.frog.blinkT = 0;
  game.frog.blinkOpen = true;

  if (layout) syncPadPositions(layout);
  if (store) store.changed();
}

export function startRandomChallenge(store, layout) {
  const lv = 1 + Math.floor(Math.random() * TOTAL_LEVELS);
  startLevel(lv, store, layout);
}

export function restoreRound(inRound, layout) {
  if (!inRound || typeof inRound !== 'object') return false;
  const lv = typeof inRound.level === 'number' ? Math.max(1, Math.min(TOTAL_LEVELS, Math.round(inRound.level))) : 1;
  startLevel(lv, null, layout);

  const maxStep = Math.max(0, game.config.steps - 1);
  const step = typeof inRound.stepIndex === 'number' ? Math.max(0, Math.min(maxStep, Math.round(inRound.stepIndex))) : 0;
  game.stepIndex = step;
  game.score = typeof inRound.score === 'number' ? Math.max(0, Math.round(inRound.score)) : 0;
  if (game.score > game.bestScore) game.bestScore = game.score;
  game.hearts = typeof inRound.hearts === 'number' ? Math.max(1, Math.min(3, Math.round(inRound.hearts))) : 3;
  game.combo = typeof inRound.combo === 'number' ? Math.max(0, Math.round(inRound.combo)) : 0;
  game.bestCombo = typeof inRound.bestCombo === 'number' ? Math.max(game.combo, Math.round(inRound.bestCombo)) : game.combo;
  game.correctCount = typeof inRound.correctCount === 'number' ? Math.max(0, Math.round(inRound.correctCount)) : step;
  game.wrongWords = Array.isArray(inRound.wrongWords) ? inRound.wrongWords.slice(0, 12) : [];
  game.isFirstStepFreeze = step === 0;
  game.stepRemaining = game.config.timeLimitSec;
  game.lastTickSec = -1;

  game.question = buildStepQuestion(game.words[step], game.config.options);
  game.nextQuestion = step + 1 < game.words.length ? buildStepQuestion(game.words[step + 1], game.config.options) : null;
  const wHint = layout ? layout.width : 340;
  game.activeRow.pads = buildRowPads(game.question, step, wHint);
  game.previewRow.pads = buildRowPads(game.nextQuestion, step + 1, wHint);
  if (layout) syncPadPositions(layout);
  return true;
}

export function computeLayout(width, height, snapshot, isDetail) {
  const avoids = (snapshot && Array.isArray(snapshot.avoidAreas)) ? snapshot.avoidAreas : [];
  const sa = (snapshot && snapshot.safeArea) || {
    left: 12,
    top: isDetail ? 56 : 48,
    right: isDetail ? width - 44 : width - 12,
    bottom: height - 20,
  };
  let safeLeft = Math.max(10, sa.left || 10);
  let safeTop = Math.max(isDetail ? 50 : 42, sa.top || 44);
  let safeRight = Math.min(isDetail ? width - 44 : width - 10, sa.right || width - 10);
  let safeBottom = Math.min(height - 16, sa.bottom || height - 18);

  for (let i = 0; i < avoids.length; i++) {
    const a = avoids[i];
    if (!a) continue;
    const spansCenterX = a.left < width * 0.72 && a.right > width * 0.28;
    const spansPlayY = a.bottom > safeTop && a.top < safeBottom;
    if (spansCenterX) {
      if (a.top <= height * 0.22 && a.bottom < height * 0.36) {
        safeTop = Math.max(safeTop, a.bottom + 4);
      } else if (a.bottom >= height * 0.7 && a.top > height * 0.5) {
        safeBottom = Math.min(safeBottom, a.top - 6);
      }
    }
    if (spansPlayY) {
      if (a.left <= width * 0.45 && a.right < width * 0.65) {
        safeLeft = Math.max(safeLeft, a.right + 4);
      } else if (a.right >= width * 0.55 && a.left > width * 0.35) {
        safeRight = Math.min(safeRight, a.left - 4);
      }
    }
  }

  const playRight = isDetail ? safeRight - 4 : Math.min(safeRight - 4, width * 0.855);
  const playBottom = isDetail ? safeBottom - 10 : Math.min(safeBottom - 10, height * 0.765);

  const hudY = safeTop + 2;
  const hudH = 34;
  const promptX = safeLeft;
  const promptY = hudY + hudH + 8;
  const promptW = Math.max(220, playRight - promptX);
  const promptH = 82;

  const riverTop = promptY + promptH + 14;
  const riverBottom = Math.max(riverTop + 260, playBottom - 8);
  const riverH = riverBottom - riverTop;

  const previewY = Math.round(riverTop + riverH * 0.14);
  const activeY = Math.round(riverTop + riverH * 0.48);
  const frogY = Math.round(riverTop + riverH * 0.82);

  const out = {
    width,
    height,
    isDetail,
    safeLeft,
    safeTop,
    safeRight,
    safeBottom,
    playRight,
    playBottom,
    hudRect: { x: safeLeft, y: hudY, w: playRight - safeLeft, h: hudH },
    promptRect: { x: promptX, y: promptY, w: promptW, h: promptH },
    riverLeft: safeLeft,
    riverRight: playRight,
    riverTop,
    riverBottom,
    previewY,
    activeY,
    frogY,
  };

  syncPadPositions(out);
  return out;
}

function ensureBgCache(layout) {
  const key = `${layout.width}:${layout.height}:${Math.round(layout.riverTop)}:${Math.round(layout.riverBottom)}`;
  if (bgCache.key === key && bgCache.canvas) return bgCache.canvas;

  const c = document.createElement('canvas');
  c.width = layout.width;
  c.height = layout.height;
  const ctx = c.getContext('2d');
  const w = layout.width;
  const h = layout.height;

  // 1) 首层全屏深海青翠渐变底色（底部压深至 #03131b 确保平台白字高对比度）
  const riverGrad = ctx.createLinearGradient(0, 0, 0, h);
  riverGrad.addColorStop(0, '#0a3843');
  riverGrad.addColorStop(0.24, '#0f5e66');
  riverGrad.addColorStop(0.54, '#0b4752');
  riverGrad.addColorStop(0.76, '#062630');
  riverGrad.addColorStop(1, '#03131b');
  ctx.fillStyle = riverGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) 远岸柔光青翠草坡（顶部安全区后方点缀，增加 2.5D 纵深层次）
  const topShoreY = Math.max(120, layout.riverTop - 16);
  ctx.fillStyle = '#0c4a3c';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, topShoreY);
  ctx.quadraticCurveTo(w * 0.72, topShoreY + 20, w * 0.5, topShoreY + 8);
  ctx.quadraticCurveTo(w * 0.24, topShoreY - 6, 0, topShoreY + 12);
  ctx.closePath();
  ctx.fill();

  // 远岸金色阳光缘线
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, topShoreY + 12);
  ctx.quadraticCurveTo(w * 0.24, topShoreY - 6, w * 0.5, topShoreY + 8);
  ctx.quadraticCurveTo(w * 0.72, topShoreY + 20, w, topShoreY);
  ctx.stroke();

  // 3) 河岸两侧芦苇与水草剪影（仅在左右边缘外框，不遮挡玩法区）
  for (const side of [0, 1]) {
    const baseX = side === 0 ? 0 : w;
    const dir = side === 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(5, 46, 36, 0.72)';
    for (let i = 0; i < 6; i++) {
      const y = layout.riverTop + 40 + i * 72;
      if (y > layout.riverBottom + 30) break;
      ctx.beginPath();
      ctx.moveTo(baseX, y + 28);
      ctx.quadraticCurveTo(baseX + dir * (16 + (i % 2) * 8), y, baseX + dir * 6, y - 24);
      ctx.quadraticCurveTo(baseX + dir * 2, y + 8, baseX, y + 28);
      ctx.fill();
    }
  }

  // 4) 河道中心透亮水面反光光束（椭圆形路径填充）
  const sunGlow = ctx.createRadialGradient(w * 0.45, layout.riverTop + 80, 10, w * 0.45, layout.riverTop + 130, w * 0.58);
  sunGlow.addColorStop(0, 'rgba(94, 234, 212, 0.14)');
  sunGlow.addColorStop(0.6, 'rgba(45, 212, 191, 0.05)');
  sunGlow.addColorStop(1, 'rgba(6, 38, 48, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.ellipse(w * 0.45, layout.riverTop + 130, w * 0.58, 220, 0, 0, Math.PI * 2);
  ctx.fill();

  bgCache.key = key;
  bgCache.canvas = c;
  return c;
}

export function paintFullBackground(ctx, layout) {
  const bgImg = getImage('bg');
  if (bgImg && drawCoverImage(ctx, bgImg, layout.width, layout.height)) {
    return;
  }
  const bg = ensureBgCache(layout);
  ctx.drawImage(bg, 0, 0);
}

function handleMistake(reasonText, store, layout, shouldRecordWrong = true) {
  game.combo = 0;
  game.hearts = Math.max(0, game.hearts - 1);
  if (shouldRecordWrong && game.question) recordWrongWord(game.question.target);
  playWrong();
  playSplash();
  if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
    try { dy.vibrateShort('medium'); } catch (_e) {}
  }

  game.shakeT = 0.28;
  game.shakeMag = 7;
  game.flashColor = '#ef4444';
  game.flashAlpha = 0.34;
  game.frog.state = 'fall';
  game.frog.fallT = 0;

  spawnRipple(game.frog.x, game.frog.y + 8, 60, '#bae6fd');
  spawnParticles(game.frog.x, game.frog.y, 16, ['#e0f2fe', '#7dd3fc', '#f87171', '#ffffff'], 1.15);
  spawnPopup(game.frog.x, game.frog.y - 24, reasonText, '#fca5a5');

  if (game.hearts <= 0) {
    game.ended = true;
    game.won = false;
    game.endReason = 'hearts';
    playFail();
    if (store) store.changed();
  } else {
    game.stepRemaining = game.config.timeLimitSec;
    game.lastTickSec = -1;
    if (layout) {
      const midX = (layout.riverLeft + layout.riverRight) / 2;
      game.ridingPad.x = midX;
      game.ridingPad.warn = false;
    }
    if (store) store.changed();
  }
}

function startScrollTransition(landedIdx, store, layout) {
  const pads = game.activeRow.pads;
  const landedPad = pads[landedIdx];
  const nextStep = game.stepIndex + 1;

  game.question = game.nextQuestion || buildStepQuestion(game.words[nextStep], game.config.options);
  game.nextQuestion =
    nextStep + 1 < game.words.length
      ? buildStepQuestion(game.words[nextStep + 1], game.config.options)
      : null;

  const wHint = layout ? layout.width : 340;
  const incomingPads = buildRowPads(game.nextQuestion, nextStep + 1, wHint);
  if (layout && incomingPads.length) {
    // 水平居中对齐新传入的远景行
    const count = incomingPads.length;
    const gap = count === 2 ? 22 : 12;
    const pW = incomingPads[0].w;
    const groupW = count * pW + (count - 1) * gap;
    const midX = (layout.riverLeft + layout.riverRight) / 2;
    const startLeft = midX - groupW / 2;
    for (let i = 0; i < count; i++) {
      incomingPads[i].x = startLeft + pW / 2 + i * (pW + gap);
    }
  }

  game.scrollState = {
    t: 0,
    dur: 0.36,
    landedIdx,
    oldWasDock: game.stepIndex === 0,
    oldRiding: { ...game.ridingPad },
    incomingPads,
    landedPadSnap: landedPad ? { ...landedPad } : null,
  };
  game.frog.state = 'scroll';
  game.stepIndex = nextStep;
  if (store) store.changed();
}

function finishScrollTransition(store, layout) {
  const ss = game.scrollState;
  game.scrollState = null;
  if (!ss) {
    game.frog.state = 'idle';
    return;
  }

  const landedPad = game.activeRow.pads[ss.landedIdx] || ss.landedPadSnap;
  if (landedPad) {
    game.ridingPad.x = landedPad.x;
    game.ridingPad.kind = landedPad.kind;
    game.ridingPad.variant = landedPad.variant;
    const midX = layout ? (layout.riverLeft + layout.riverRight) / 2 : 170;
    const awayDir = landedPad.x <= midX ? 1 : -1;
    game.ridingPad.vx = (24 + game.config.padSpeed * 0.14) * awayDir;
    game.ridingPad.warn = false;
  }

  const wHint = layout ? layout.width : 340;
  game.activeRow.pads = game.previewRow.pads.length
    ? game.previewRow.pads.map((p) => ({ ...p, state: 'normal' }))
    : buildRowPads(game.question, game.stepIndex, wHint);
  game.previewRow.pads = ss.incomingPads || [];

  game.frog.state = 'idle';
  game.frog.pendingOptionIdx = -1;
  game.frog.x = game.ridingPad.x;
  game.frog.y = (layout ? layout.frogY : game.ridingPad.y) - 14;

  game.stepRemaining = game.config.timeLimitSec;
  game.lastTickSec = -1;
  if (layout) syncPadPositions(layout);
  if (store) store.changed();
}

function completeLanding(optionIdx, store, layout) {
  const pads = game.activeRow.pads;
  const pad = pads[optionIdx];
  if (!pad) {
    game.frog.state = 'idle';
    return;
  }

  if (pad.option.isCorrect) {
    pad.state = 'correct';
    const wasFreeze = game.isFirstStepFreeze;
    game.isFirstStepFreeze = false;
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    game.correctCount += 1;

    const timeBonus = wasFreeze ? 2 : Math.max(0, Math.round(game.stepRemaining * 2));
    const comboBonus = Math.min(18, (game.combo - 1) * 3);
    const pts = 10 + comboBonus + timeBonus;
    game.score += pts;
    if (game.score > game.bestScore) game.bestScore = game.score;

    playCorrect(game.combo);
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      try { dy.vibrateShort('light'); } catch (_e) {}
    }

    spawnRipple(pad.x, game.activeRow.y + 4, 56, '#fde047');
    spawnParticles(
      pad.x,
      game.activeRow.y - 6,
      game.combo >= 3 ? 18 : 12,
      ['#fde047', '#4ade80', '#38bdf8', '#ffffff'],
      1.05,
    );
    const popMsg = game.combo >= 3 ? `+${pts} 连击x${game.combo}!` : `+${pts}`;
    spawnPopup(pad.x, game.activeRow.y - 30, popMsg, '#fde047');

    // 先稳稳停在命中的荷叶上缓冲（不再瞬间瞬移回底部）
    game.frog.x = pad.x;
    game.frog.y = game.activeRow.y - 14;
    game.frog.pendingOptionIdx = optionIdx;
    game.frog.landedT = 0;

    if (game.stepIndex + 1 >= game.config.steps) {
      game.stepIndex += 1;
      game.ended = true;
      game.won = true;
      game.endReason = 'win';
      const prevCleared = game.tierProgress[game.tier] || 0;
      const tierLocal = game.level - getTierMeta(game.tier).startLevel + 1;
      if (tierLocal > prevCleared) game.tierProgress[game.tier] = tierLocal;
      playLevelClear();
      game.frog.state = 'idle';
      if (store) store.changed();
      return;
    }

    game.frog.state = 'landed';
    if (store) store.changed();
  } else {
    pad.state = 'wrong';
    // 首步答错仍保留不限时，直到玩家成功跳上第一片正确荷叶
    game.frog.x = pad.x;
    game.frog.y = game.activeRow.y - 10;
    handleMistake('选错啦！-1❤️', store, layout, true);
  }
}

export function jumpToPadAt(layout, point, store) {
  if (!layout || !point || game.ended || game.frog.state !== 'idle') return false;
  game.hasTappedOnce = true;

  const pads = game.activeRow.pads;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    const bob = Math.sin(game.waterPhase * 2.6 + p.bobPhase) * 2.8;
    const py = layout.activeY + bob;
    if (Math.abs(point.x - p.x) <= p.w * 0.65 && Math.abs(point.y - py) <= p.h * 0.78) {
      game.frog.state = 'jump';
      game.frog.jumpT = 0;
      game.frog.startX = game.frog.x;
      game.frog.startY = game.frog.y;
      game.frog.targetX = p.x;
      game.frog.targetY = layout.activeY - 14;
      game.frog.pendingOptionIdx = i;

      spawnRipple(game.frog.x, game.frog.y + 10, 38, '#7dd3fc');
      playJump();
      if (game.question && game.question.target) {
        speakWord(game.question.target.en);
      }
      return true;
    }
  }
  return false;
}

export function tickGame(dt, store, freeze, layout) {
  game.waterPhase += dt;

  // 眨眼动画
  game.frog.blinkT += dt;
  if (game.frog.blinkOpen && game.frog.blinkT > 2.8) {
    game.frog.blinkOpen = false;
    game.frog.blinkT = 0;
  } else if (!game.frog.blinkOpen && game.frog.blinkT > 0.14) {
    game.frog.blinkOpen = true;
    game.frog.blinkT = 0;
  }

  // 波纹、粒子、飘字始终流畅消散
  for (let i = game.ripples.length - 1; i >= 0; i--) {
    const r = game.ripples[i];
    r.r += 58 * dt;
    r.alpha -= 1.05 * dt;
    if (r.alpha <= 0 || r.r >= r.maxR) game.ripples.splice(i, 1);
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 240 * dt;
    if (pt.life >= pt.maxLife) game.particles.splice(i, 1);
  }
  for (let i = game.popups.length - 1; i >= 0; i--) {
    const pp = game.popups[i];
    pp.life += dt;
    pp.y += pp.vy * dt;
    if (pp.life >= pp.maxLife) game.popups.splice(i, 1);
  }
  if (game.shakeT > 0) game.shakeT = Math.max(0, game.shakeT - dt);
  if (game.flashAlpha > 0) game.flashAlpha = Math.max(0, game.flashAlpha - dt * 1.4);

  if (freeze || game.ended) return;

  // 1) 目标荷叶/木板整排同步左右浮游漂移（严格不重叠且保留在可点击安全范围内）
  if (layout) {
    const leftLim = layout.riverLeft + 4;
    const rightLim = layout.riverRight - 4;
    const rows = [game.activeRow, game.previewRow];
    if (game.scrollState && game.scrollState.incomingPads.length) {
      rows.push({ pads: game.scrollState.incomingPads });
    }
    for (const row of rows) {
      if (!row.pads.length) continue;
      let minLeft = Infinity;
      let maxRight = -Infinity;
      for (const pad of row.pads) {
        pad.x += pad.vx * dt;
        minLeft = Math.min(minLeft, pad.x - pad.w / 2);
        maxRight = Math.max(maxRight, pad.x + pad.w / 2);
      }
      if (minLeft < leftLim) {
        const shift = leftLim - minLeft;
        for (const pad of row.pads) {
          pad.x += shift;
          pad.vx = Math.abs(pad.vx);
        }
      } else if (maxRight > rightLim) {
        const shift = maxRight - rightLim;
        for (const pad of row.pads) {
          pad.x -= shift;
          pad.vx = -Math.abs(pad.vx);
        }
      }
    }
  }

  // 2) 青蛙跳跃抛物线插值（实时追踪漂移荷叶中心）
  if (game.frog.state === 'jump') {
    const activePad = game.activeRow.pads[game.frog.pendingOptionIdx];
    if (activePad) {
      game.frog.targetX = activePad.x;
      if (layout) game.frog.targetY = layout.activeY - 14;
    }
    game.frog.jumpT += dt;
    const t = Math.min(1, game.frog.jumpT / game.frog.jumpDur);
    const arc = Math.sin(t * Math.PI) * 52;
    game.frog.x = game.frog.startX + (game.frog.targetX - game.frog.startX) * t;
    game.frog.y = game.frog.startY + (game.frog.targetY - game.frog.startY) * t - arc;
    if (t >= 1) {
      completeLanding(game.frog.pendingOptionIdx, store, layout);
    }
    return;
  }

  // 3) 落地缓冲停顿：青蛙稳稳站在刚才跳中的那片荷叶上随波漂移
  if (game.frog.state === 'landed') {
    const landedPad = game.activeRow.pads[game.frog.pendingOptionIdx];
    if (landedPad && layout) {
      game.frog.x = landedPad.x;
      game.frog.y = layout.activeY - 14;
    }
    game.frog.landedT += dt;
    if (game.frog.landedT >= game.frog.landedDur) {
      startScrollTransition(game.frog.pendingOptionIdx, store, layout);
    }
    return;
  }

  // 4) 河道整体顺滑向下滚动推进：脚下荷叶带青蛙一起滑到底部，远景荷叶滑入当前行
  if (game.frog.state === 'scroll' && game.scrollState) {
    game.scrollState.t += dt;
    const t = Math.min(1, game.scrollState.t / game.scrollState.dur);
    const ease = 1 - Math.pow(1 - t, 3);
    const landedPad = game.activeRow.pads[game.scrollState.landedIdx];
    if (landedPad && layout) {
      const curY = layout.activeY + (layout.frogY - layout.activeY) * ease;
      game.frog.x = landedPad.x;
      game.frog.y = curY - 14;
    }
    if (t >= 1) {
      finishScrollTransition(store, layout);
    }
    return;
  }

  // 5) 青蛙落水恢复状态
  if (game.frog.state === 'fall') {
    game.frog.fallT += dt;
    if (game.frog.fallT >= 0.56) {
      game.frog.state = 'idle';
      game.frog.x = game.ridingPad.x;
      game.frog.y = (layout ? layout.frogY : game.ridingPad.y) - 14;
      for (const p of game.activeRow.pads) p.state = 'normal';
    }
    return;
  }

  // 6) 首步起跳前不扣时、脚下岸台稳固；一旦起跳后进入单步限时与荷叶漂移碰岸判定
  if (!game.isFirstStepFreeze) {
    if (layout && game.stepIndex >= 1) {
      game.ridingPad.x += game.ridingPad.vx * dt;
      const b = padBounds(layout, 96);
      game.ridingPad.warn = game.ridingPad.x < b.minX + 18 || game.ridingPad.x > b.maxX - 18;
      game.frog.x = game.ridingPad.x;
      game.frog.y = layout.frogY - 14;
      if (game.ridingPad.x <= b.minX || game.ridingPad.x >= b.maxX) {
        handleMistake('荷叶碰岸落水！', store, layout, false);
        return;
      }
    }

    game.stepRemaining -= dt;
    const secCeil = Math.ceil(game.stepRemaining);
    if (secCeil > 0 && secCeil <= 2 && secCeil !== game.lastTickSec) {
      game.lastTickSec = secCeil;
      playTick();
    }
    if (game.stepRemaining <= 0) {
      handleMistake('超时落水！-1❤️', store, layout, false);
    }
  }
}

const KOI_LIST = [
  { baseY: 0.24, speed: 18, dir: 1, phase: 0.2, len: 20, color: 'rgba(251, 146, 60, 0.34)', fin: 'rgba(254, 215, 170, 0.28)' },
  { baseY: 0.56, speed: 13, dir: -1, phase: 2.3, len: 16, color: 'rgba(248, 113, 113, 0.28)', fin: 'rgba(254, 226, 226, 0.22)' },
  { baseY: 0.78, speed: 21, dir: 1, phase: 4.1, len: 14, color: 'rgba(253, 224, 71, 0.26)', fin: 'rgba(254, 249, 195, 0.2)' },
];

const FIREFLIES = [
  { rx: 0.08, ry: 0.18, driftX: 10, driftY: 8, speed: 0.9, phase: 0.5, r: 2.3 },
  { rx: 0.92, ry: 0.24, driftX: 9, driftY: 11, speed: 1.1, phase: 1.8, r: 2.1 },
  { rx: 0.06, ry: 0.48, driftX: 11, driftY: 9, speed: 0.85, phase: 3.1, r: 2.5 },
  { rx: 0.94, ry: 0.52, driftX: 8, driftY: 10, speed: 1.05, phase: 4.4, r: 2.2 },
  { rx: 0.11, ry: 0.76, driftX: 12, driftY: 7, speed: 0.95, phase: 2.2, r: 2.0 },
  { rx: 0.89, ry: 0.82, driftX: 9, driftY: 8, speed: 1.2, phase: 5.0, r: 2.4 },
];

function drawSwimmingKoi(ctx, layout) {
  const spanY = layout.riverBottom - layout.riverTop;
  for (let i = 0; i < KOI_LIST.length; i++) {
    const k = KOI_LIST[i];
    const spanW = layout.width + 90;
    const raw = (game.waterPhase * k.speed + k.phase * 70) % spanW;
    const x = k.dir > 0 ? raw - 45 : layout.width + 45 - raw;
    const y = layout.riverTop + spanY * k.baseY + Math.sin(game.waterPhase * 1.4 + k.phase) * 9;
    const wag = Math.sin(game.waterPhase * 6.5 + k.phase) * 0.26;

    ctx.save();
    ctx.translate(x, y);
    if (k.dir < 0) ctx.scale(-1, 1);

    // 柔和尾鳍摆动
    ctx.fillStyle = k.fin;
    ctx.beginPath();
    ctx.moveTo(-k.len * 0.65, 0);
    ctx.lineTo(-k.len * 1.25, -k.len * 0.34 + wag * 12);
    ctx.lineTo(-k.len * 1.12, k.len * 0.34 + wag * 12);
    ctx.closePath();
    ctx.fill();

    // 侧鳍
    ctx.beginPath();
    ctx.ellipse(k.len * 0.08, -k.len * 0.34, k.len * 0.24, k.len * 0.14, -0.45, 0, Math.PI * 2);
    ctx.ellipse(k.len * 0.08, k.len * 0.34, k.len * 0.24, k.len * 0.14, 0.45, 0, Math.PI * 2);
    ctx.fill();

    // 鱼身
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, k.len * 0.72, k.len * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFireflies(ctx, layout) {
  const spanY = layout.riverBottom - layout.riverTop;
  for (let i = 0; i < FIREFLIES.length; i++) {
    const ff = FIREFLIES[i];
    const t = game.waterPhase * ff.speed + ff.phase;
    const fx = ff.rx * layout.width + Math.sin(t) * ff.driftX;
    const fy = layout.riverTop + spanY * ff.ry + Math.cos(t * 0.85) * ff.driftY;
    const glow = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.1));

    ctx.save();
    ctx.globalAlpha = glow * 0.34;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(fx, fy, ff.r * 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(fx, fy, ff.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPadFallback(ctx, x, y, w, h, kind, state) {
  ctx.save();
  if (kind === 'raft') {
    roundRectPath(ctx, x - w * 0.48, y - h * 0.36, w * 0.96, h * 0.72, 10);
    ctx.fillStyle = state === 'wrong' ? '#991b1b' : '#b45309';
    ctx.fill();
    ctx.strokeStyle = state === 'correct' ? '#86efac' : '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.48, h * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = state === 'wrong' ? '#991b1b' : '#15803d';
    ctx.fill();
    ctx.strokeStyle = state === 'correct' ? '#bbf7d0' : '#86efac';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function isRaftKind(kind) {
  return kind === 'raft' || kind === 'plank';
}

function drawIllustratedPad(ctx, x, y, w, h, kind, state, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const raft = isRaftKind(kind);

  // 水下柔影，增加漂浮悬浮纵深
  ctx.fillStyle = 'rgba(2, 20, 24, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + h * 0.24, w * 0.46, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // 答对/答错状态光环
  if (state === 'correct' || state === 'wrong') {
    ctx.strokeStyle = state === 'correct' ? '#4ade80' : '#f87171';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    if (raft) {
      roundRectPath(ctx, x - w * 0.51, y - h * 0.41, w * 1.02, h * 0.82, 14);
    } else {
      ctx.ellipse(x, y + 1, w * 0.52, h * 0.43, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
  }

  const key = raft ? 'padRaft' : 'padLeaf';
  const img = getImage(key);
  const drawW = raft ? w * 1.06 : w * 1.06;
  const drawH = raft ? h * 1.12 : h * 1.18;
  const ok = img && drawAspectImage(ctx, img, x, y, drawW, drawH, 0.5);
  if (!ok) {
    drawPadFallback(ctx, x, y, w, h, raft ? 'raft' : 'leaf', state);
  }
  ctx.restore();
}

function drawPadText(ctx, pad, y, fontFamily, alpha = 1) {
  const label = pad.option ? pad.option.label : '';
  if (!label || alpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const maxW = pad.w * 0.82;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let lines = [label];
  if (label.includes('；') && label.length > 5) {
    const parts = label.split('；');
    if (parts.length >= 2 && parts[0].length <= 6 && parts[1].length <= 6) {
      lines = [parts[0], parts[1]];
    }
  }

  let fontSize = lines.length > 1 ? 12.2 : 14.8;
  let widest = 0;
  while (fontSize >= 10) {
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    widest = Math.max(...lines.map((ln) => ctx.measureText(ln).width));
    if (widest <= maxW) break;
    fontSize -= 0.7;
  }

  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  const lineGap = fontSize * 1.18;
  const pillW = Math.min(pad.w * 0.94, Math.max(54, widest + 16));
  const pillH = lines.length > 1 ? fontSize * 2.55 + 6 : fontSize + 10;
  const pillX = pad.x - pillW / 2;
  const pillY = y - pillH / 2;

  // 高对比深色磨砂药丸底板，保证精绘荷叶叶脉与木纹上的词汇一眼看清
  roundRectPath(ctx, pillX, pillY, pillW, pillH, Math.min(12, pillH / 2));
  ctx.fillStyle =
    pad.state === 'wrong'
      ? 'rgba(127, 29, 29, 0.92)'
      : pad.state === 'correct'
        ? 'rgba(20, 83, 45, 0.92)'
        : 'rgba(5, 28, 25, 0.88)';
  ctx.fill();
  ctx.strokeStyle =
    pad.state === 'wrong'
      ? '#fca5a5'
      : pad.state === 'correct'
        ? '#86efac'
        : 'rgba(254, 243, 199, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const startY = lines.length > 1 ? y - lineGap * 0.5 : y + 0.5;
  for (let i = 0; i < lines.length; i++) {
    const ly = startY + i * lineGap;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillText(lines[i], pad.x, ly + 1);
    ctx.fillStyle = '#fefce8';
    ctx.fillText(lines[i], pad.x, ly);
  }
  ctx.restore();
}

function drawDockAt(ctx, x, y, fontFamily, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const dockW = 166;
  const dockH = 68;
  const dyDock = y + 12;

  ctx.fillStyle = 'rgba(2, 20, 24, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, dyDock + 18, dockW * 0.46, dockH * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  const dockImg = getImage('dock');
  const drewDock = dockImg && drawAspectImage(ctx, dockImg, x, dyDock, dockW, dockH, 0.5);
  if (!drewDock) {
    ctx.fillStyle = '#b45309';
    roundRectPath(ctx, x - 68, dyDock - 24, 136, 48, 12);
    ctx.fill();
  }

  const lblW = 88;
  const lblH = 20;
  roundRectPath(ctx, x - lblW / 2, dyDock + 18, lblW, lblH, 10);
  ctx.fillStyle = 'rgba(5, 28, 25, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `700 10.5px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fefce8';
  ctx.fillText('安全起跳岸台', x, dyDock + 28.5);
  ctx.restore();
}

export function drawRiverWorld(ctx, layout, fontFamily) {
  ctx.save();
  if (game.shakeT > 0) {
    const amt = (game.shakeT / 0.28) * game.shakeMag;
    ctx.translate((Math.random() - 0.5) * amt * 2, (Math.random() - 0.5) * amt * 2);
  }

  const ss = game.frog.state === 'scroll' && game.scrollState ? game.scrollState : null;
  const scrollEase = ss ? 1 - Math.pow(1 - Math.min(1, ss.t / ss.dur), 3) : 0;
  const rowGap = layout.activeY - layout.previewY;

  // 1) 水下悠游锦鲤剪影（在荷叶下方流动）
  drawSwimmingKoi(ctx, layout);

  // 2) 河面柔和流动水波光纹（随河道推进一起微微向下流动）
  const causticShift = ss ? scrollEase * rowGap : 0;
  ctx.fillStyle = 'rgba(224, 242, 254, 0.11)';
  for (let i = 0; i < causticNodes.length; i++) {
    const cn = causticNodes[i];
    const cx =
      ((cn.rx * layout.width + game.waterPhase * cn.speed + layout.width * 2) % (layout.width + 80)) - 40;
    const rawCy =
      layout.riverTop +
      ((layout.riverBottom - layout.riverTop) * (cn.ry - 0.22) + causticShift) %
        Math.max(120, layout.riverBottom - layout.riverTop);
    const pulse = 1 + Math.sin(game.waterPhase * 2.2 + cn.phase) * 0.1;
    ctx.beginPath();
    ctx.ellipse(cx, rawCy, (cn.w * pulse) / 2, cn.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 接近终点时在河道上方提示对岸终点横幅
  const stepsLeft = Math.max(0, game.config.steps - game.stepIndex);
  if (stepsLeft <= 2) {
    const midX = (layout.riverLeft + layout.riverRight) / 2;
    const bannerY = layout.riverTop + 14;
    ctx.save();
    roundRectPath(ctx, midX - 58, bannerY - 11, 116, 22, 11);
    ctx.fillStyle = 'rgba(20, 83, 45, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = `700 11px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(stepsLeft === 0 ? '🎉 抵达对岸！' : `🏁 距对岸 ${stepsLeft} 步`, midX, bannerY + 0.5);
    ctx.restore();
  }

  // 3) 水花扩散波纹
  for (let i = 0; i < game.ripples.length; i++) {
    const r = game.ripples[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 4) 推进动画中新传入的远景预备行
  if (ss && ss.incomingPads && ss.incomingPads.length) {
    const inY = layout.previewY - rowGap * (1 - scrollEase);
    for (let i = 0; i < ss.incomingPads.length; i++) {
      const p = ss.incomingPads[i];
      const bob = Math.sin(game.waterPhase * 2.1 + p.bobPhase) * 2.0;
      drawIllustratedPad(
        ctx,
        p.x,
        inY + bob,
        p.w * 0.64,
        p.h * 0.62,
        p.kind,
        'normal',
        0.44 * scrollEase,
      );
    }
  }

  // 5) 预备行（远景明显缩小降透明，避免误以为可点击；推进时平滑放大显现词牌）
  const prevScale = ss ? 0.64 + 0.36 * scrollEase : 0.64;
  const prevAlpha = ss ? 0.44 + 0.56 * scrollEase : 0.44;
  const prevBaseY = ss ? layout.previewY + (layout.activeY - layout.previewY) * scrollEase : layout.previewY;
  for (let i = 0; i < game.previewRow.pads.length; i++) {
    const p = game.previewRow.pads[i];
    const bob = Math.sin(game.waterPhase * 2.1 + p.bobPhase) * 2.0;
    const py = prevBaseY + bob;
    drawIllustratedPad(
      ctx,
      p.x,
      py,
      p.w * prevScale,
      p.h * (0.62 + 0.38 * (ss ? scrollEase : 0)),
      p.kind,
      'normal',
      prevAlpha,
    );
    if (ss && scrollEase > 0.28) {
      drawPadText(ctx, p, py - 1, fontFamily, Math.min(1, (scrollEase - 0.28) / 0.72));
    }
  }

  // 6) 当前待选词牌荷叶 / 木板（或推进中滑向脚下的已命中荷叶）
  const activeBaseY = ss ? layout.activeY + (layout.frogY - layout.activeY) * scrollEase : layout.activeY;
  const landDip =
    game.frog.state === 'landed'
      ? Math.sin(Math.min(1, game.frog.landedT / game.frog.landedDur) * Math.PI) * 7
      : 0;
  for (let i = 0; i < game.activeRow.pads.length; i++) {
    const p = game.activeRow.pads[i];
    const bob = Math.sin(game.waterPhase * 2.6 + p.bobPhase) * 2.8;
    const isLandedPad = (game.frog.state === 'landed' || ss) && i === (ss ? ss.landedIdx : game.frog.pendingOptionIdx);
    const padAlpha = ss && !isLandedPad ? Math.max(0, 1 - scrollEase * 1.15) : 1;
    if (padAlpha <= 0.02) continue;

    const py = activeBaseY + bob + (isLandedPad ? landDip + (ss ? 6 * scrollEase : 0) : 0);
    const padState = ss && isLandedPad ? 'normal' : p.state;
    drawIllustratedPad(ctx, p.x, py, p.w, p.h, p.kind, padState, padAlpha);
    // 命中的荷叶在开始滚动后淡出文字，腾出干净荷叶给青蛙踩稳
    const textAlpha = ss ? (isLandedPad ? Math.max(0, 1 - scrollEase * 1.8) : padAlpha) : 1;
    drawPadText(ctx, p, py - 1, fontFamily, textAlpha);
  }

  // 7) 脚下始发木栈台或落脚荷叶（推进时旧垫脚石向下淡出滑离屏幕）
  const rp = ss ? ss.oldRiding : game.ridingPad;
  const rBaseY = ss ? layout.frogY + (layout.frogY - layout.activeY) * scrollEase : layout.frogY;
  const rAlpha = ss ? Math.max(0, 1 - scrollEase * 1.35) : 1;
  const rBob = (!ss && game.stepIndex === 0) || (ss && ss.oldWasDock) ? 0 : Math.sin(game.waterPhase * 2.4) * 2.4;

  if ((!ss && game.stepIndex === 0) || (ss && ss.oldWasDock)) {
    drawDockAt(ctx, rp.x, rBaseY, fontFamily, rAlpha);
  } else if (rAlpha > 0.02) {
    const padState = !ss && rp.warn && Math.floor(game.waterPhase * 8) % 2 === 0 ? 'wrong' : 'normal';
    drawIllustratedPad(ctx, rp.x, rBaseY + rBob + 6, 108, 66, rp.kind, padState, rAlpha);
    if (!ss && rp.warn) {
      roundRectPath(ctx, rp.x - 42, rBaseY + rBob + 28, 84, 18, 9);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
      ctx.fill();
      ctx.font = `700 10.5px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.fillText('⚠️ 靠近河岸', rp.x, rBaseY + rBob + 37.5);
    }
  }

  // 8) 宫崎骏手绘小青蛙精灵（含起跳拉伸、落地缓冲挤压、呼吸弹性与投影）
  const f = game.frog;
  const spriteKey = f.state === 'jump' ? 'frogJump' : f.state === 'fall' ? 'frogFall' : 'frogIdle';
  const fImg = getImage(spriteKey);
  const fyOffset = f.state === 'idle' ? rBob : f.state === 'landed' ? landDip : 0;

  let scaleX = 1;
  let scaleY = 1;
  if (f.state === 'idle') {
    const breath = Math.sin(game.waterPhase * 3.2) * 0.032;
    scaleX = 1 - breath * 0.8;
    scaleY = 1 + breath;
  } else if (f.state === 'jump') {
    const jt = Math.min(1, f.jumpT / f.jumpDur);
    const stretch = Math.sin(jt * Math.PI) * 0.14;
    scaleX = 1 - stretch * 0.7;
    scaleY = 1 + stretch;
  } else if (f.state === 'landed') {
    const lt = Math.min(1, f.landedT / f.landedDur);
    const squash = Math.sin(lt * Math.PI) * 0.18;
    scaleX = 1 + squash;
    scaleY = 1 - squash * 0.85;
  }
  const drawSize = f.state === 'jump' ? 88 : f.state === 'fall' ? 86 : 82;

  ctx.save();
  ctx.translate(f.x, f.y + fyOffset + 6);
  // 脚下接地投影
  const shadowScale = f.state === 'jump' ? 0.62 : 1;
  ctx.fillStyle = 'rgba(2, 24, 24, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 22 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(scaleX, scaleY);
  if (!(fImg && drawAspectImage(ctx, fImg, 0, 12, drawSize, drawSize, 0.88))) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0, -10, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 8) 岸边漂浮暖黄萤火虫（柔和绘本氛围）
  drawFireflies(ctx, layout);

  // 9) 飞溅粒子 & 飘字反馈
  for (let i = 0; i < game.particles.length; i++) {
    const pt = game.particles[i];
    const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < game.popups.length; i++) {
    const pp = game.popups[i];
    const alpha = Math.max(0, 1 - pp.life / pp.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 17px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(pp.text, pp.x, pp.y + 1.5);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, pp.x, pp.y);
    ctx.restore();
  }

  if (game.flashAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = game.flashAlpha;
    ctx.fillStyle = game.flashColor;
    ctx.fillRect(0, 0, layout.width, layout.height);
    ctx.restore();
  }

  ctx.restore();
}

export function drawTopHudAndPrompt(ctx, layout, fontFamily, opts) {
  const { isDetail, muted } = opts;
  const { hudRect, promptRect } = layout;
  const tierMeta = getTierMeta(game.tier);
  const buttons = [];

  // 1) 顶部状态栏：词库徽章 / 分数 / 爱心 / 静音按钮
  const tierText = isDetail
    ? `${tierMeta.shortName} · ${game.level}/${TOTAL_LEVELS}关 ▾`
    : `${tierMeta.shortName} · 第${game.level}关`;
  ctx.font = `700 12.5px ${fontFamily}`;
  const tierW = Math.min(138, Math.max(92, ctx.measureText(tierText).width + 20));
  roundRectPath(ctx, hudRect.x, hudRect.y + 2, tierW, 30, 15);
  ctx.fillStyle = 'rgba(6, 28, 36, 0.88)';
  ctx.fill();
  ctx.strokeStyle = tierMeta.colorHex;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(tierText, hudRect.x + tierW / 2, hudRect.y + 17);
  if (isDetail) {
    buttons.push({ id: 'tier', x: hudRect.x, y: hudRect.y + 2, w: tierW, h: 30 });
  }

  // 右侧静音开关
  const muteSize = 32;
  const muteX = hudRect.x + hudRect.w - muteSize;
  roundRectPath(ctx, muteX, hudRect.y + 1, muteSize, muteSize, 16);
  ctx.fillStyle = 'rgba(6, 28, 36, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `700 14px ${fontFamily}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(muted ? '🔇' : '🔊', muteX + muteSize / 2, hudRect.y + 17);
  buttons.push({ id: 'mute', x: muteX, y: hudRect.y + 1, w: muteSize, h: muteSize });

  // 中央分数与连击、生命值胶囊
  const statusLeft = hudRect.x + tierW + 6;
  const statusW = Math.max(90, muteX - 6 - statusLeft);
  roundRectPath(ctx, statusLeft, hudRect.y + 2, statusW, 30, 15);
  ctx.fillStyle = 'rgba(6, 28, 36, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const heartsStr = '❤️'.repeat(game.hearts) + '🖤'.repeat(Math.max(0, 3 - game.hearts));
  const comboStr = game.combo >= 2 ? ` 🔥x${game.combo}` : '';
  ctx.font = `700 12px ${fontFamily}`;
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'left';
  ctx.fillText(`${game.score}分${comboStr}`, statusLeft + 10, hudRect.y + 17);
  ctx.textAlign = 'right';
  ctx.fillText(heartsStr, statusLeft + statusW - 8, hudRect.y + 17);

  // 2) 目标词卡片（清晰居中、含进度条与一键英文发音按钮）
  roundRectPath(ctx, promptRect.x, promptRect.y, promptRect.w, promptRect.h, 16);
  ctx.fillStyle = 'rgba(6, 28, 36, 0.92)';
  ctx.fill();
  ctx.strokeStyle = game.isFirstStepFreeze ? '#34d399' : '#2dd4bf';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 单步倒计时条（底部嵌入）
  const barPad = 14;
  const barW = promptRect.w - barPad * 2;
  const barY = promptRect.y + promptRect.h - 9;
  roundRectPath(ctx, promptRect.x + barPad, barY, barW, 4, 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();

  const ratio = game.isFirstStepFreeze
    ? 1
    : Math.max(0, Math.min(1, game.stepRemaining / game.config.timeLimitSec));
  roundRectPath(ctx, promptRect.x + barPad, barY, Math.max(6, barW * ratio), 4, 2);
  ctx.fillStyle = game.isFirstStepFreeze
    ? '#4ade80'
    : ratio < 0.35
      ? '#f87171'
      : '#2dd4bf';
  ctx.fill();

  // 卡片顶部小标签（窄屏自动缩短文案避免与步数重叠）
  ctx.font = `700 11px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5eead4';
  const stepText = `第 ${Math.min(game.stepIndex + 1, game.config.steps)}/${game.config.steps} 步`;
  const stepW = ctx.measureText(stepText).width;
  const fullFreezeLabel = '首步不限时 · 点击荷叶起跳';
  const availRight = promptRect.w - 78 - 14 - stepW - 10;
  const timerLabel = game.isFirstStepFreeze
    ? (promptRect.w >= 290 && ctx.measureText(fullFreezeLabel).width <= availRight ? fullFreezeLabel : '首步不限时')
    : `⏳ ${Math.max(0, game.stepRemaining).toFixed(1)}s`;
  ctx.fillText(stepText, promptRect.x + 14, promptRect.y + 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = game.isFirstStepFreeze ? '#86efac' : ratio < 0.35 ? '#fca5a5' : '#cbd5e1';
  ctx.fillText(timerLabel, promptRect.x + promptRect.w - 78, promptRect.y + 15);

  // 发音按钮
  const spkW = 60;
  const spkH = 34;
  const spkX = promptRect.x + promptRect.w - spkW - 10;
  const spkY = promptRect.y + 12;
  roundRectPath(ctx, spkX, spkY, spkW, spkH, 12);
  ctx.fillStyle = 'rgba(20, 83, 45, 0.9)';
  ctx.fill();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.font = `700 12px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ecfdf5';
  ctx.fillText('🔊 读音', spkX + spkW / 2, spkY + spkH / 2 + 0.5);
  buttons.push({ id: 'speak', x: spkX, y: spkY, w: spkW, h: spkH });

  // 核心大字目标词（英文或中文释义）
  if (game.question) {
    const textMaxW = promptRect.w - spkW - 36;
    const pText = game.question.promptText;
    let pSize = pText.length <= 10 ? 27 : pText.length <= 15 ? 22 : 18;
    while (pSize > 14) {
      ctx.font = `800 ${pSize}px ${fontFamily}`;
      if (ctx.measureText(pText).width <= textMaxW) break;
      pSize -= 1;
    }
    ctx.font = `800 ${pSize}px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(pText, promptRect.x + 14, promptRect.y + 41);

    ctx.font = `600 12px ${fontFamily}`;
    ctx.fillStyle = '#99f6e4';
    let subText = String(game.question.promptSub || '').replace(/\s{2,}/g, ' ').trim();
    const subMaxW = promptRect.w - 28;
    if (ctx.measureText(subText).width > subMaxW) {
      while (subText.length > 2 && ctx.measureText(subText + '…').width > subMaxW) {
        subText = subText.slice(0, -1);
      }
      subText = subText.trimEnd() + '…';
    }
    ctx.fillText(subText, promptRect.x + 14, promptRect.y + 62);
  }

  return buttons;
}
