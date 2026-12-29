import {
  buildGateQuestion,
  buildLevelPool,
  getLevelConfig,
  getTierMeta,
  pickReplacementWord,
  TOTAL_LEVELS,
} from '../data/vocab.js';
import {
  playCoin,
  playCorrect,
  playCrash,
  playFail,
  playFeverStart,
  playJump,
  playLaneSwitch,
  playLevelClear,
  playShieldSave,
  playWrong,
  speakWord,
  unlockAudio,
} from '../lib/audio.js';

export const MAX_HEARTS = 3;
export const SHIELD_COMBO_GOAL = 5;
export const FEVER_COMBO_GOAL = 8;
export const FEVER_DURATION = 5.5;
export const MAGNET_DURATION = 7.0;
export const JUMP_DURATION = 0.62;
export const JUMP_HEIGHT = 1.0;

const PERSP_K = 0.48;
const GATE_HIT_Z = 0.055;
const OBS_HIT_Z_NEAR = -0.04;
const OBS_HIT_Z_FAR = 0.065;
const PICKUP_Z_NEAR = -0.06;
const PICKUP_Z_FAR = 0.1;

let nextEntityId = 1;

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dedupePushWord(list, word) {
  if (!word || !word.en) return;
  if (!list.some((item) => item.en === word.en)) {
    list.push(word);
  }
}

export const game = {
  level: 1,
  bestScore: 0,
  bestDistance: 0,
  tierProgress: { school: 1, cet: 6, kaoyan: 11, ielts: 447 },
  cfg: getLevelConfig(1),
  pool: [],
  poolIdx: 0,
  stepIdx: 0,
  gatesSpawned: 0,
  revengeQueue: [],
  question: null,
  wrongWords: [],
  correctWords: [],

  score: 0,
  distance: 0,
  coins: 0,
  hearts: MAX_HEARTS,
  shield: false,
  combo: 0,
  maxCombo: 0,
  hits: 0,
  attempts: 0,
  feverLeft: 0,
  magnetLeft: 0,
  pursuerProx: 0.1,

  lane: 1, // 0=left, 1=center, 2=right
  laneX: 0, // visual offset -1..+1
  lean: 0,
  jumpT: 0,
  jumpY: 0,
  jumpBuffer: 0,
  runPhase: 0,
  invulnTimer: 0,

  gateRows: [],
  obstacles: [],
  pickups: [],
  particles: [],
  popups: [],
  rings: [],
  speedLines: Array.from({ length: 18 }, (_, i) => ({
    xFrac: i % 2 === 0 ? (i * 0.031) % 0.22 : 1 - ((i * 0.029) % 0.22),
    yFrac: ((i * 0.173) % 1),
    len: 36 + (i % 5) * 18,
    speed: 1.4 + (i % 4) * 0.35,
  })),

  nextBeat: 'action', // 'gate' | 'action'
  spawnWaitZ: 0.56,

  correctionBanner: null,
  shakeTimer: 0,
  shakeAmp: 0,
  redFlashTimer: 0,
  greenFlashTimer: 0,
  hasTappedOnce: false,
  roundTapped: false,
  ended: false,
  won: false,
  reasonText: '',
  animTime: 0,
  trackScroll: 0,
  currentSpeed: 0.36,
};

function spawnGateRowAt(z, word, isRevenge) {
  const question = buildGateQuestion(word, game.combo, isRevenge);
  const gate = {
    id: nextEntityId++,
    z,
    question,
    resolved: false,
    chosenLane: -1,
    wasCorrect: false,
    burstTimer: 0,
    isRevenge: Boolean(isRevenge),
  };
  game.gateRows.push(gate);
  game.gatesSpawned++;
  return gate;
}

function syncActiveQuestion(autoSpeak) {
  let nearest = null;
  for (let i = 0; i < game.gateRows.length; i++) {
    const g = game.gateRows[i];
    if (g.resolved) continue;
    if (!nearest || g.z < nearest.z) {
      nearest = g;
    }
  }
  const prevId = game.question && game.question._gateId;
  if (nearest) {
    nearest.question._gateId = nearest.id;
    game.question = nearest.question;
    if (autoSpeak && nearest.id !== prevId && nearest.question.mode === 'en2zh') {
      speakWord(nearest.question.target.en);
    }
  }
}

export function startLevel(level, store) {
  const lv = clamp(Math.floor(level || 1), 1, TOTAL_LEVELS);
  const cfg = getLevelConfig(lv);
  game.level = lv;
  game.cfg = cfg;
  game.pool = buildLevelPool(cfg.tier, cfg.steps, lv);
  game.poolIdx = 0;
  game.stepIdx = 0;
  game.gatesSpawned = 0;
  game.revengeQueue = [];
  game.question = null;
  game.wrongWords = [];
  game.correctWords = [];

  game.score = 0;
  game.distance = 0;
  game.coins = 0;
  game.hearts = MAX_HEARTS;
  game.shield = false;
  game.combo = 0;
  game.maxCombo = 0;
  game.hits = 0;
  game.attempts = 0;
  game.feverLeft = 0;
  game.magnetLeft = 0;
  game.pursuerProx = 0.08;

  game.lane = 1;
  game.laneX = 0;
  game.lean = 0;
  game.jumpT = 0;
  game.jumpY = 0;
  game.jumpBuffer = 0;
  game.runPhase = 0;
  game.invulnTimer = 0;

  game.gateRows = [];
  game.obstacles = [];
  game.pickups = [];
  game.particles = [];
  game.popups = [];
  game.rings = [];

  game.correctionBanner = null;
  game.shakeTimer = 0;
  game.shakeAmp = 0;
  game.redFlashTimer = 0;
  game.greenFlashTimer = 0;
  game.roundTapped = false;
  game.ended = false;
  game.won = false;
  game.reasonText = '';
  game.currentSpeed = cfg.baseSpeed;

  // 第一道词门立即摆在中景，冷启动即可看清单词与三个中文选项
  const firstWord = game.pool[game.poolIdx++] || pickReplacementWord(cfg.tier, new Set());
  spawnGateRowAt(0.56, firstWord, false);
  // 后方先铺两条引导金币，不遮挡首题词牌
  game.pickups.push(
    { id: nextEntityId++, lane: 0, z: 0.86, kind: 'coin', air: false, collected: false, pullT: 0 },
    { id: nextEntityId++, lane: 2, z: 0.86, kind: 'coin', air: false, collected: false, pullT: 0 },
  );
  game.nextBeat = 'action';
  game.spawnWaitZ = 0.56;
  syncActiveQuestion(false);

  if (store && typeof store.changed === 'function') {
    store.changed();
  }
}

export function restoreInRound(snap) {
  if (!snap || typeof snap !== 'object' || typeof snap.level !== 'number') return false;
  const lv = clamp(Math.floor(snap.level), 1, TOTAL_LEVELS);
  const cfg = getLevelConfig(lv);
  if ((snap.stepIdx || 0) >= cfg.steps) return false;
  startLevel(lv, null);
  game.stepIdx = clamp(Math.floor(snap.stepIdx || 0), 0, cfg.steps - 1);
  game.poolIdx = Math.min(game.pool.length, game.stepIdx + 1);
  game.score = Math.max(0, Math.floor(snap.score || 0));
  game.distance = Math.max(0, Math.floor(snap.distance || 0));
  game.coins = Math.max(0, Math.floor(snap.coins || 0));
  game.hearts = clamp(Math.floor(snap.hearts ?? MAX_HEARTS), 1, MAX_HEARTS);
  game.shield = Boolean(snap.shield);
  game.combo = Math.max(0, Math.floor(snap.combo || 0));
  game.maxCombo = Math.max(game.combo, Math.floor(snap.maxCombo || 0));
  game.hits = Math.max(0, Math.floor(snap.hits || 0));
  game.attempts = Math.max(0, Math.floor(snap.attempts || 0));
  game.roundTapped = Boolean(snap.roundTapped);
  if (Array.isArray(snap.wrongEn) && snap.wrongEn.length > 0) {
    const byEn = new Map(game.pool.map((w) => [w.en, w]));
    for (const en of snap.wrongEn) {
      if (byEn.has(en)) dedupePushWord(game.wrongWords, byEn.get(en));
    }
  }
  return true;
}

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
    const half = Math.max(122, Math.min(cx - left, right - cx));
    return { left: cx - half, right: cx + half, width: half * 2, cx };
  }
  return { left, right, width: Math.max(216, right - left), cx: (left + right) * 0.5 };
}

export function computeLayout(width, height, snapshot, isDetail) {
  const avoids = snapshot && Array.isArray(snapshot.avoidAreas) ? snapshot.avoidAreas : [];
  const defaultSafe = isDetail
    ? { left: 12, top: Math.round(height * 0.065), right: width - 44, bottom: Math.round(height * 0.94) }
    : { left: 12, top: Math.round(height * 0.06), right: width - 12, bottom: Math.round(height * 0.815) };
  const safe = snapshot && snapshot.safeArea ? snapshot.safeArea : defaultSafe;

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
  topLimit = Math.max(topLimit, isDetail ? (isCompactH ? 38 : 48) : (isCompactH ? 34 : 46));
  botLimit = Math.min(botLimit, isDetail ? height - 18 : Math.round(height * 0.815));

  const hudSpan = centeredSpan(width, safe, avoids, topLimit, topLimit + 135, 10);
  const hudW = Math.min(410, hudSpan.width);
  const hudLeft = hudSpan.cx - hudW * 0.5;
  const hudTop = topLimit + 2;
  const row1H = isCompactH ? 28 : 32;
  const barY = hudTop + row1H + 6;
  const promptY = barY + (isCompactH ? 11 : 13);
  const promptH = isCompactH ? 60 : clamp(Math.round(height * 0.088), 68, 78);
  const promptBottom = promptY + promptH;

  const bannerY = isDetail
    ? botLimit - (isCompactH ? 16 : 20)
    : Math.min(Math.round(height * 0.802) - (isCompactH ? 12 : 16), botLimit - (isCompactH ? 12 : 16));

  const skyGap = isCompactH ? 52 : clamp(Math.round((bannerY - promptBottom) * 0.20), 78, 108);
  const horizonY = promptBottom + skyGap;
  const playerY = bannerY - (isCompactH ? 58 : isDetail ? 88 : 76);

  const trackCx = isDetail ? Math.min(width * 0.5, safe.right - Math.min(185, safe.right * 0.44)) : width * 0.5;
  const effectiveCx = isDetail ? clamp(trackCx, width * 0.42, width * 0.5) : width * 0.5;
  const maxRoadRight = isDetail ? Math.min(width - 44, safe.right) : width - 8;
  const maxHalfBySpace = Math.max(126, Math.min(effectiveCx - 8, maxRoadRight - effectiveCx));
  const botRoadHalfW = Math.min(isCompactH ? 156 : 186, Math.floor(Math.min(width * 0.465, maxHalfBySpace)));
  const topRoadHalfW = Math.max(24, Math.round(botRoadHalfW * 0.16));

  const jumpBtnW = isCompactH ? 58 : 66;
  const jumpBtnH = isCompactH ? 32 : 36;
  const jumpBtn = {
    x: clamp(effectiveCx + botRoadHalfW - jumpBtnW - 2, effectiveCx + 24, maxRoadRight - jumpBtnW - 2),
    y: bannerY - jumpBtnH - (isCompactH ? 18 : 24),
    w: jumpBtnW,
    h: jumpBtnH,
  };

  return {
    width,
    height,
    isDetail,
    isCompactH,
    topLimit,
    botLimit,
    bannerY,
    hud: {
      left: hudLeft,
      right: hudLeft + hudW,
      w: hudW,
      cx: hudSpan.cx,
      top: hudTop,
      row1H,
      barY,
      promptY,
      promptH,
      promptBottom,
      correctionY: promptBottom + 6,
    },
    track: {
      cx: effectiveCx,
      horizonY,
      playerY,
      topRoadHalfW,
      botRoadHalfW,
      leftEdge: effectiveCx - botRoadHalfW,
      rightEdge: effectiveCx + botRoadHalfW,
      playTop: promptBottom + 4,
      playBottom: bannerY - 16,
    },
    jumpBtn,
  };
}

export function project(layout, laneOffset, z) {
  const { cx, horizonY, playerY, topRoadHalfW, botRoadHalfW } = layout.track;
  const clampedZ = Math.max(-0.24, z);
  const raw = PERSP_K / (clampedZ + PERSP_K);
  const rawMin = PERSP_K / (1 + PERSP_K);
  const t = (raw - rawMin) / (1 - rawMin);
  const y = horizonY + (playerY - horizonY) * t;
  const roadHalfW = topRoadHalfW + (botRoadHalfW - topRoadHalfW) * t;
  const laneW = (roadHalfW * 2) / 3;
  const x = cx + laneOffset * laneW;
  const scale = roadHalfW / botRoadHalfW;
  return { x, y, scale, roadHalfW, laneW, t };
}

export function getLaneFromPoint(layout, x) {
  const { cx, botRoadHalfW } = layout.track;
  const laneW = (botRoadHalfW * 2) / 3;
  if (x < cx - laneW * 0.5) return 0;
  if (x > cx + laneW * 0.5) return 2;
  return 1;
}

function addBurst(laneOffset, z, color, count = 14, yBoost = 0) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = 70 + Math.random() * 145;
    game.particles.push({
      laneOffset,
      z,
      yBoost,
      ox: 0,
      oy: 0,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 45,
      size: 2.5 + Math.random() * 3.8,
      color,
      life: 0.42 + Math.random() * 0.25,
      maxLife: 0.67,
    });
  }
}

function addPopup(text, color, laneOffset, z, size = 16, yBoost = 24) {
  game.popups.push({
    text,
    color,
    laneOffset,
    z,
    yBoost,
    vy: 56,
    size,
    life: 0.92,
    maxLife: 0.92,
  });
}

function addRing(laneOffset, z, color, maxR = 62) {
  game.rings.push({
    laneOffset,
    z,
    color,
    r: 12,
    maxR,
    life: 0.42,
    maxLife: 0.42,
  });
}

export function triggerJump(store) {
  if (game.ended) return false;
  unlockAudio();
  game.hasTappedOnce = true;
  game.roundTapped = true;
  if (game.jumpT <= 0) {
    game.jumpT = 0.0001;
    game.jumpBuffer = 0;
    playJump();
    addBurst(game.lane - 1, 0, '#22d3ee', 8, 6);
    if (store && typeof store.changed === 'function') store.changed();
    return true;
  }
  if (game.jumpT > JUMP_DURATION * 0.58) {
    game.jumpBuffer = 0.16;
  }
  return false;
}

export function switchToLane(targetLane, store) {
  if (game.ended) return false;
  unlockAudio();
  const next = clamp(targetLane, 0, 2);
  game.hasTappedOnce = true;
  game.roundTapped = true;
  if (next === game.lane) {
    return triggerJump(store);
  }
  const delta = next - game.lane;
  game.lane = next;
  game.lean = clamp(delta * 0.34, -0.45, 0.45);
  playLaneSwitch();
  addBurst(game.lane - 1, 0, '#38bdf8', 5, 4);
  if (store && typeof store.changed === 'function') store.changed();
  return true;
}

export function shiftLane(delta, store) {
  if (game.ended) return false;
  unlockAudio();
  game.hasTappedOnce = true;
  game.roundTapped = true;
  const next = clamp(game.lane + (delta > 0 ? 1 : -1), 0, 2);
  if (next === game.lane) {
    game.lean = delta > 0 ? 0.18 : -0.18;
    return false;
  }
  game.lane = next;
  game.lean = delta > 0 ? 0.34 : -0.34;
  playLaneSwitch();
  addBurst(game.lane - 1, 0, '#38bdf8', 5, 4);
  if (store && typeof store.changed === 'function') store.changed();
  return true;
}

function recordBestAndEnd(won, reason, store) {
  game.ended = true;
  game.won = Boolean(won);
  game.reasonText = reason || '';
  if (game.score > game.bestScore) game.bestScore = game.score;
  const distInt = Math.floor(game.distance);
  if (distInt > game.bestDistance) game.bestDistance = distInt;
  if (won) {
    const meta = getTierMeta(game.cfg.tier);
    const nextLv = Math.min(meta.endLevel, game.level + 1);
    if (nextLv > (game.tierProgress[game.cfg.tier] || meta.startLevel)) {
      game.tierProgress[game.cfg.tier] = nextLv;
    }
    playLevelClear();
  } else {
    playFail();
  }
  if (store && typeof store.flushNow === 'function') {
    store.flushNow(true);
  }
}

function takeDamage(reason, store, wordForLog) {
  if (game.shield) {
    game.shield = false;
    game.combo = 0;
    game.invulnTimer = 0.65;
    game.shakeTimer = 0.18;
    game.shakeAmp = 5;
    playShieldSave();
    addRing(game.lane - 1, 0, '#38bdf8', 78);
    addBurst(game.lane - 1, 0, '#7dd3fc', 16, 18);
    addPopup('🛡 护盾挡下失误!', '#7dd3fc', game.lane - 1, 0.04, 15, 58);
    if (store && typeof store.changed === 'function') store.changed();
    return;
  }

  game.hearts = Math.max(0, game.hearts - 1);
  game.combo = 0;
  game.pursuerProx = clamp(game.pursuerProx + 0.34, 0, 1);
  game.invulnTimer = 0.8;
  game.shakeTimer = 0.25;
  game.shakeAmp = 7.5;
  game.redFlashTimer = 0.35;

  if (game.hearts <= 0) {
    if (wordForLog) dedupePushWord(game.wrongWords, wordForLog);
    recordBestAndEnd(false, reason || '体力耗尽，错词已整理', store);
  } else if (store && typeof store.changed === 'function') {
    store.changed();
  }
}

function spawnNextWave() {
  if (game.nextBeat === 'gate') {
    let targetWord = null;
    let isRevenge = false;

    if (
      game.revengeQueue.length > 0 &&
      game.gatesSpawned - game.revengeQueue[0].spawnedAtGate >= 2
    ) {
      const entry = game.revengeQueue.shift();
      targetWord = entry.word;
      isRevenge = true;
    } else if (game.poolIdx < game.pool.length) {
      targetWord = game.pool[game.poolIdx++];
    } else if (game.revengeQueue.length > 0) {
      const entry = game.revengeQueue.shift();
      targetWord = entry.word;
      isRevenge = true;
    } else {
      const used = new Set(game.correctWords.map((w) => w.en));
      targetWord = pickReplacementWord(game.cfg.tier, used);
    }

    spawnGateRowAt(1.0, targetWord, isRevenge);
    game.nextBeat = 'action';
    game.spawnWaitZ = 0.56;
    return;
  }

  // Action Stretch：与词门保持充足纵深间隔，不与读词打架
  const pattern = Math.random();
  const obsLane = Math.floor(Math.random() * 3);
  const openLanes = [0, 1, 2].filter((l) => l !== obsLane);
  const coinLane = openLanes[Math.floor(Math.random() * openLanes.length)];

  if (pattern < 0.55) {
    // 低矮激光路障 + 上空跳跃弧线金币 + 邻轨地面金币
    game.obstacles.push({
      id: nextEntityId++,
      lane: obsLane,
      z: 1.0,
      kind: 'low_barrier',
      resolved: false,
      jumpedOver: false,
    });
    game.pickups.push(
      { id: nextEntityId++, lane: obsLane, z: 0.94, kind: 'coin', air: true, collected: false, pullT: 0 },
      { id: nextEntityId++, lane: obsLane, z: 1.0, kind: 'coin', air: true, collected: false, pullT: 0 },
      { id: nextEntityId++, lane: obsLane, z: 1.06, kind: 'coin', air: true, collected: false, pullT: 0 },
      { id: nextEntityId++, lane: coinLane, z: 0.95, kind: 'coin', air: false, collected: false, pullT: 0 },
      { id: nextEntityId++, lane: coinLane, z: 1.02, kind: 'coin', air: false, collected: false, pullT: 0 },
    );
  } else {
    // 霓虹短列 + 邻轨金币线 + 小概率磁铁
    game.obstacles.push({
      id: nextEntityId++,
      lane: obsLane,
      z: 1.02,
      kind: 'train',
      resolved: false,
      jumpedOver: false,
    });
    game.pickups.push(
      { id: nextEntityId++, lane: coinLane, z: 0.92, kind: 'coin', air: false, collected: false, pullT: 0 },
      { id: nextEntityId++, lane: coinLane, z: 0.99, kind: 'coin', air: false, collected: false, pullT: 0 },
      { id: nextEntityId++, lane: coinLane, z: 1.06, kind: 'coin', air: false, collected: false, pullT: 0 },
    );
    if (game.magnetLeft <= 0 && Math.random() < 0.34) {
      const magLane = openLanes.find((l) => l !== coinLane) ?? coinLane;
      game.pickups.push({
        id: nextEntityId++,
        lane: magLane,
        z: 1.02,
        kind: 'magnet',
        air: false,
        collected: false,
        pullT: 0,
      });
    }
  }

  game.nextBeat = 'gate';
  game.spawnWaitZ = 0.54;
}

function resolveGateHit(gate, store) {
  gate.resolved = true;
  gate.chosenLane = game.lane;
  const opt = gate.question.options[game.lane];
  const target = gate.question.target;
  const isFever = game.feverLeft > 0;

  if (opt && opt.isCorrect) {
    gate.wasCorrect = true;
    game.hits++;
    game.attempts++;
    game.combo++;
    if (game.combo > game.maxCombo) game.maxCombo = game.combo;

    const base = 100 + game.combo * 15;
    const mult = (isFever ? 2 : 1) * (gate.isRevenge ? 1.5 : 1);
    const pts = Math.round(base * mult);
    game.score += pts;
    game.pursuerProx = clamp(game.pursuerProx - 0.16, 0.05, 1);
    game.greenFlashTimer = 0.22;
    dedupePushWord(game.correctWords, target);

    playCorrect(game.combo, isFever);
    addRing(game.lane - 1, 0.04, gate.isRevenge ? '#fbbf24' : '#34d399', 82);
    addBurst(game.lane - 1, 0.04, gate.isRevenge ? '#fde047' : '#34d399', 18, 22);
    addPopup(
      (gate.isRevenge ? '★ 复仇 +' : '+') + pts,
      gate.isRevenge ? '#fde047' : '#6ee7b7',
      game.lane - 1,
      0.06,
      19,
      62,
    );

    if (gate.isRevenge && !game.shield) {
      game.shield = true;
      addPopup('🛡 护盾回充!', '#7dd3fc', 0, 0.1, 15, 86);
    } else if (!game.shield && game.combo > 0 && game.combo % SHIELD_COMBO_GOAL === 0) {
      game.shield = true;
      addPopup('🛡 滑板护盾!', '#7dd3fc', 0, 0.1, 15, 86);
    }

    if (game.combo >= FEVER_COMBO_GOAL && game.feverLeft <= 0) {
      game.feverLeft = FEVER_DURATION;
      playFeverStart();
      addRing(0, 0.08, '#f0abfc', 120);
      addPopup('⚡ FEVER 极速冲刺!', '#f5d0fe', 0, 0.12, 18, 108);
    }

    game.stepIdx++;
    if (game.stepIdx >= game.cfg.steps) {
      recordBestAndEnd(true, '关卡冲刺完成！', store);
      return;
    }
    if (store && typeof store.changed === 'function') store.changed();
  } else {
    gate.wasCorrect = false;
    game.correctionBanner = {
      en: target.en,
      ipa: target.ipa || '',
      pos: target.pos || '',
      fullZh: target.fullZh || target.zh,
      timer: 1.7,
    };

    if (isFever) {
      // Fever 喷射保护：不扣血，只展示纠偏条
      addPopup('⚡ 护体纠偏', '#f0abfc', game.lane - 1, 0.05, 14, 58);
      dedupePushWord(game.wrongWords, target);
      if (store && typeof store.changed === 'function') store.changed();
      return;
    }

    game.attempts++;
    dedupePushWord(game.wrongWords, target);
    if (!gate.isRevenge && !game.revengeQueue.some((e) => e.word.en === target.en)) {
      game.revengeQueue.push({ word: target, spawnedAtGate: game.gatesSpawned });
    }
    playWrong();
    addBurst(game.lane - 1, 0.04, '#fb7185', 14, 18);
    addPopup('✗ 记错啦', '#fda4af', game.lane - 1, 0.05, 15, 58);
    takeDamage('体力耗尽，错词已整理', store, target);
  }
}

export function tickGame(dt, store, freeze) {
  game.animTime += dt;

  // 粒子、波纹、飘字在结算前持续衰减
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    p.ox += p.vx * dt;
    p.oy += p.vy * dt;
    p.vy += 260 * dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  for (let i = game.rings.length - 1; i >= 0; i--) {
    const r = game.rings[i];
    r.life -= dt;
    const prog = 1 - r.life / r.maxLife;
    r.r = 12 + (r.maxR - 12) * prog;
    if (r.life <= 0) game.rings.splice(i, 1);
  }
  for (let i = game.popups.length - 1; i >= 0; i--) {
    const pp = game.popups[i];
    pp.life -= dt;
    pp.yBoost += pp.vy * dt;
    pp.vy *= 0.94;
    if (pp.life <= 0) game.popups.splice(i, 1);
  }

  if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - dt);
  if (game.redFlashTimer > 0) game.redFlashTimer = Math.max(0, game.redFlashTimer - dt);
  if (game.greenFlashTimer > 0) game.greenFlashTimer = Math.max(0, game.greenFlashTimer - dt);
  if (game.invulnTimer > 0) game.invulnTimer = Math.max(0, game.invulnTimer - dt);
  if (game.correctionBanner) {
    game.correctionBanner.timer -= dt;
    if (game.correctionBanner.timer <= 0) game.correctionBanner = null;
  }

  if (freeze || game.ended) return;

  // 角色切轨缓动与侧倾回正
  const targetLaneOffset = game.lane - 1;
  game.laneX += (targetLaneOffset - game.laneX) * Math.min(1, dt * 15);
  game.lean += (0 - game.lean) * Math.min(1, dt * 9);

  // 跳跃抛物线
  if (game.jumpBuffer > 0) game.jumpBuffer = Math.max(0, game.jumpBuffer - dt);
  if (game.jumpT > 0) {
    game.jumpT += dt;
    if (game.jumpT >= JUMP_DURATION) {
      game.jumpT = 0;
      game.jumpY = 0;
      if (game.jumpBuffer > 0) {
        game.jumpBuffer = 0;
        game.jumpT = 0.0001;
        playJump();
      }
    } else {
      game.jumpY = Math.sin((Math.PI * game.jumpT) / JUMP_DURATION) * JUMP_HEIGHT;
    }
  } else {
    game.jumpY = 0;
  }

  // 道具倒计时
  if (game.feverLeft > 0) game.feverLeft = Math.max(0, game.feverLeft - dt);
  if (game.magnetLeft > 0) game.magnetLeft = Math.max(0, game.magnetLeft - dt);

  // 速度曲线：首题前平滑缓停，保护冷启动玩家零误死
  const distBonus = Math.min(0.06, game.distance * 0.00012);
  let speed = game.cfg.baseSpeed + distBonus;
  if (game.feverLeft > 0) speed *= 1.32;

  if (!game.hasTappedOnce) {
    const firstGate = game.gateRows.find((g) => !g.resolved);
    if (firstGate) {
      if (firstGate.z <= 0.28) {
        speed = 0.015;
      } else if (firstGate.z <= 0.44) {
        speed *= 0.28;
      } else {
        speed *= 0.52;
      }
    }
  }
  game.currentSpeed = speed;

  const dz = speed * dt;
  game.trackScroll = (game.trackScroll + dz * 4.5) % 1;
  game.runPhase += dt * (game.feverLeft > 0 ? 15 : 10.5) * (speed / game.cfg.baseSpeed);
  if (game.hasTappedOnce) {
    game.distance += dz * 52;
  }

  // 速度线滚动
  for (let i = 0; i < game.speedLines.length; i++) {
    const sl = game.speedLines[i];
    sl.yFrac += sl.speed * dt * (game.feverLeft > 0 ? 2.4 : 1.0);
    if (sl.yFrac > 1.2) sl.yFrac = -0.2;
  }

  // 推进门牌、障碍与道具
  for (let i = game.gateRows.length - 1; i >= 0; i--) {
    const g = game.gateRows[i];
    g.z -= dz;
    if (g.resolved) g.burstTimer += dt;
    if (!g.resolved && g.z <= GATE_HIT_Z) {
      resolveGateHit(g, store);
      if (game.ended) return;
      syncActiveQuestion(game.hasTappedOnce);
    }
    if (g.z < -0.22) game.gateRows.splice(i, 1);
  }

  for (let i = game.obstacles.length - 1; i >= 0; i--) {
    const obs = game.obstacles[i];
    obs.z -= dz;
    if (!obs.resolved && obs.z <= OBS_HIT_Z_FAR && obs.z >= OBS_HIT_Z_NEAR && obs.lane === game.lane) {
      if (game.feverLeft > 0) {
        obs.resolved = true;
        game.score += 40;
        addBurst(obs.lane - 1, obs.z, '#f0abfc', 12, 16);
        addPopup('+40 ⚡', '#f5d0fe', obs.lane - 1, obs.z, 14, 48);
        playCoin();
      } else if (obs.kind === 'low_barrier' && game.jumpY >= 0.34) {
        obs.resolved = true;
        obs.jumpedOver = true;
        game.score += 35;
        addRing(obs.lane - 1, 0, '#22d3ee', 48);
        addPopup('▲ 飞跃 +35', '#67e8f9', obs.lane - 1, 0.04, 14, 62);
        playCoin();
      } else if (game.invulnTimer <= 0) {
        obs.resolved = true;
        playCrash();
        addBurst(obs.lane - 1, obs.z, '#fb923c', 16, 16);
        addPopup('💥 撞障!', '#fdba74', obs.lane - 1, 0.04, 15, 52);
        takeDamage('撞到地铁障碍，体力耗尽', store, null);
        if (game.ended) return;
      }
    }
    if (obs.z < -0.22) game.obstacles.splice(i, 1);
  }

  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const p = game.pickups[i];
    p.z -= dz;
    if (!p.collected) {
      const magnetActive = game.magnetLeft > 0 && p.kind === 'coin' && p.z < 0.42 && p.z > -0.05;
      if (magnetActive) {
        p.pullT = Math.min(1, p.pullT + dt * 5.2);
      }
      const inHitZone = p.z <= PICKUP_Z_FAR && p.z >= PICKUP_Z_NEAR;
      const laneMatch = p.lane === game.lane || magnetActive;
      const airOk = !p.air || game.jumpY >= 0.24 || game.feverLeft > 0 || magnetActive;

      if (inHitZone && laneMatch && airOk) {
        p.collected = true;
        if (p.kind === 'coin') {
          game.coins++;
          const val = game.feverLeft > 0 ? 20 : 10;
          game.score += val;
          playCoin();
          addBurst(game.lane - 1, 0.03, '#fde047', 6, p.air ? 42 : 12);
        } else if (p.kind === 'magnet') {
          game.magnetLeft = MAGNET_DURATION;
          playShieldSave();
          addRing(game.lane - 1, 0.04, '#f472b6', 64);
          addPopup('🧲 磁铁吸金!', '#f9a8d4', game.lane - 1, 0.05, 15, 62);
        }
      }
    }
    if (p.collected || p.z < -0.2) game.pickups.splice(i, 1);
  }

  // 波次生成
  if (game.hasTappedOnce) {
    game.spawnWaitZ -= dz;
    if (game.spawnWaitZ <= 0) {
      spawnNextWave();
    }
  }
  syncActiveQuestion(false);
}
