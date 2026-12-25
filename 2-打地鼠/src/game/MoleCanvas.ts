import { MAX_HEARTS } from '../config';
import { platform } from '../platform';
import {
  isBgmMuted,
  isMuted,
  playBombBoom,
  playCorrect,
  playFail,
  playFeverStart,
  playLevelClear,
  playPopUp,
  playTick,
  playWhack,
  playWrong,
  resumeAudio,
  setBgmMuted,
  setMuted,
  speakWord,
  suspendAudio,
  unlockAudio,
} from '../audio';
import {
  buildLevelPool,
  buildStepQuestion,
  getLevelConfig,
  getTierMeta,
  pickReplacementWord,
  TIERS,
  TOTAL_LEVELS,
  type LevelConfig,
  type StepQuestion,
  type TierId,
  type WordEntry,
} from '../data/vocab';
import { MoleUI } from '../ui/MoleUI';
import { drawMoleSprite, type MoleExpression, type MoleKind } from './MoleSprites';

const LOGICAL_W = 420;
const LOGICAL_H = 560;

// 宽裕 3×3 洞口间距，确保 3 排词牌绝不被草边或相邻洞口遮挡
const COLS = [78, 210, 342];
const ROWS = [258, 368, 478];

const STORAGE_LEVEL = 'mole_level_v1';
const STORAGE_SCORE = 'mole_score_v1';
const STORAGE_MUTED = 'mole_muted_v1';
const STORAGE_BGM_MUTED = 'mole_bgm_muted_v1';
const STORAGE_PROGRESS = 'mole_tier_progress_v1';

const FEVER_DURATION = 8.0;

type HolePhase = 'hidden' | 'rumble' | 'rise' | 'up' | 'duck';
type MoleMood = 'normal' | 'whacked' | 'dizzy';

interface HoleSlot {
  holeIdx: number;
  x: number;
  y: number;
  stepTag: number;
  phase: HolePhase;
  rumbleTimer: number;
  pop: number;
  stayTimer: number;
  maxStay: number;
  squash: number;
  blinkTimer: number;
  blinkDur: number;
  kind: MoleKind;
  mood: MoleMood;
  flash: 'none' | 'good' | 'bad';
  flashTimer: number;
  label: string;
  isCorrect: boolean;
  word: WordEntry | null;
}

interface PendingRelocate {
  stepTag: number;
  word: WordEntry | null;
  label: string;
  isCorrect: boolean;
  kind: MoleKind;
  delay: number;
  avoidHoleIdx: number;
}

interface MalletSwing {
  targetX: number;
  targetY: number;
  elapsed: number;
  duration: number;
  hitKind: 'good' | 'gold' | 'bad' | 'empty';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'star' | 'circle' | 'clod';
  rot: number;
  vrot: number;
}

interface ComicPop {
  x: number;
  y: number;
  vy: number;
  text: string;
  sub?: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface RingWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  color: string;
}

interface Butterfly {
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
  color: string;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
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

export class MoleGame {
  private ui: MoleUI;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private dpr = 1;
  private rafId = 0;
  private lastTs = 0;
  private animTime = 0;

  private currentLevel = 1;
  private tierProgress: Record<TierId, number> = {
    school: 1,
    cet: 6,
    kaoyan: 11,
    ielts: 447,
  };
  private cfg: LevelConfig = getLevelConfig(1);
  private levelPool: WordEntry[] = [];
  private stepIdx = 0;
  private stepTag = 0;
  private currentQuestion: StepQuestion | null = null;
  private wrongWords: WordEntry[] = [];

  private score = 0;
  private hearts = MAX_HEARTS;
  private combo = 0;
  private maxCombo = 0;
  private hits = 0;
  private attempts = 0;
  private timeRemaining = 45;
  private lastTickSec = -1;
  private feverTimer = 0;
  private lastFeverHudSec = -1;

  private paused = false;
  private ended = false;
  private pendingDeathTimer = 0;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private hitstopTimer = 0;
  private redFlashTimer = 0;
  private hasTappedOnce = false;
  private bombSpawnTimer = 2.4;

  private holes: HoleSlot[] = [];
  private pendingRelocates: PendingRelocate[] = [];
  private activeMallet: MalletSwing | null = null;
  private particles: Particle[] = [];
  private comics: ComicPop[] = [];
  private rings: RingWave[] = [];
  private petals: Petal[] = [];
  private butterflies: Butterfly[] = [];

  private readonly treeSilhouettes = [
    { x: 34, h: 46, r: 22, pine: false },
    { x: 78, h: 58, r: 20, pine: true },
    { x: 132, h: 42, r: 24, pine: false },
    { x: 192, h: 54, r: 19, pine: true },
    { x: 256, h: 46, r: 24, pine: false },
    { x: 318, h: 60, r: 21, pine: true },
    { x: 382, h: 48, r: 23, pine: false },
  ];

  private readonly daisies = [
    { x: 40, y: 205, s: 0.86 },
    { x: 146, y: 208, s: 0.78 },
    { x: 274, y: 204, s: 0.85 },
    { x: 382, y: 210, s: 0.86 },
    { x: 142, y: 318, s: 0.8 },
    { x: 278, y: 320, s: 0.78 },
    { x: 36, y: 424, s: 0.82 },
    { x: 144, y: 430, s: 0.74 },
    { x: 278, y: 426, s: 0.82 },
    { x: 386, y: 432, s: 0.78 },
    { x: 145, y: 530, s: 0.84 },
    { x: 276, y: 532, s: 0.8 },
  ];

  private readonly tufts = [
    { x: 30, y: 222 },
    { x: 138, y: 282 },
    { x: 284, y: 274 },
    { x: 388, y: 236 },
    { x: 38, y: 342 },
    { x: 144, y: 398 },
    { x: 274, y: 394 },
    { x: 388, y: 356 },
    { x: 30, y: 516 },
    { x: 140, y: 512 },
    { x: 282, y: 516 },
    { x: 386, y: 508 },
  ];

  constructor(mountEl: HTMLElement) {
    const savedMuted = platform.getItem<boolean>(STORAGE_MUTED, false);
    const savedBgmMuted = platform.getItem<boolean>(STORAGE_BGM_MUTED, false);
    setMuted(savedMuted);
    setBgmMuted(savedBgmMuted);

    this.currentLevel = clamp(platform.getItem<number>(STORAGE_LEVEL, 1), 1, TOTAL_LEVELS);
    this.score = Math.max(0, platform.getItem<number>(STORAGE_SCORE, 0));
    const savedProg = platform.getItem<Partial<Record<TierId, number>>>(STORAGE_PROGRESS, {});
    for (const t of TIERS) {
      const val = savedProg[t.id];
      this.tierProgress[t.id] =
        typeof val === 'number' ? clamp(val, t.startLevel, t.endLevel) : t.startLevel;
    }

    this.ui = new MoleUI(
      mountEl,
      {
        onOpenTierModal: () => {
          this.paused = true;
          this.ui.openTierModal(this.cfg.tier, this.tierProgress);
        },
        onCloseModal: () => {
          if (!this.ended) this.paused = false;
        },
        onSelectLevel: (lv) => {
          this.startLevel(lv);
        },
        onRandomTierLevel: (tier) => {
          const meta = getTierMeta(tier);
          const lv =
            meta.startLevel + Math.floor(Math.random() * (meta.endLevel - meta.startLevel + 1));
          this.startLevel(lv);
        },
        onToggleMute: () => {
          unlockAudio();
          const next = !isMuted();
          setMuted(next);
          platform.setItem(STORAGE_MUTED, next);
          return next;
        },
        onToggleBgm: () => {
          unlockAudio();
          const next = !isBgmMuted();
          setBgmMuted(next);
          platform.setItem(STORAGE_BGM_MUTED, next);
          return next;
        },
        onSpeakCurrent: () => {
          unlockAudio();
          if (this.currentQuestion) {
            speakWord(this.currentQuestion.target.en);
          }
        },
        onSpeakWord: (en) => {
          unlockAudio();
          speakWord(en);
        },
        onShare: async () => {
          const meta = getTierMeta(this.cfg.tier);
          const acc = this.attempts > 0 ? Math.round((this.hits / this.attempts) * 100) : 100;
          return platform.share({
            title: `英文极速打地鼠 · ${meta.shortName}第${this.currentLevel}关`,
            text: `我在抖音小站「英文打地鼠」${meta.name}第${this.currentLevel}关狂砍 ${this.score} 分，准确率 ${acc}%！快来比比手速！`,
          });
        },
      },
      savedMuted,
      savedBgmMuted,
    );

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'w-full h-full block touch-none select-none cursor-pointer';
    this.canvas.style.touchAction = 'none';
    this.ui.canvasHost.appendChild(this.canvas);
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = context;

    this.initHoles();
    this.initAtmosphere();
    this.bindInput();
    this.resizeCanvas();

    window.addEventListener('resize', this.handleResize);
    platform.onPause(() => {
      this.paused = true;
      suspendAudio();
    });
    platform.onResume(() => {
      resumeAudio();
      if (!this.ended) this.paused = false;
    });

    this.startLevel(this.currentLevel);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private initHoles(): void {
    this.holes = [];
    for (let r = 0; r < ROWS.length; r++) {
      for (let c = 0; c < COLS.length; c++) {
        this.holes.push({
          holeIdx: r * 3 + c,
          x: COLS[c],
          y: ROWS[r],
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
        });
      }
    }
  }

  private initAtmosphere(): void {
    const petalColors = ['#fff1f2', '#fef08a', '#fed7aa', '#ffffff'];
    this.petals = Array.from({ length: 9 }, (_, i) => ({
      x: Math.random() * LOGICAL_W,
      y: 120 + Math.random() * 380,
      vx: 14 + Math.random() * 14,
      vy: 9 + Math.random() * 10,
      phase: i * 0.9,
      size: 2.6 + Math.random() * 2,
      color: petalColors[i % petalColors.length],
    }));

    this.butterflies = [
      { x: 60, y: 175, vx: 22, baseY: 175, phase: 0, color: '#fde047' },
      { x: 280, y: 222, vx: -18, baseY: 222, phase: 2.1, color: '#fb923c' },
    ];
  }

  private handleResize = (): void => {
    this.resizeCanvas();
  };

  private resizeCanvas(): void {
    const rect = this.ui.canvasHost.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || LOGICAL_W);
    const cssH = Math.max(1, rect.height || LOGICAL_H);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
  }

  private bindInput(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlockAudio();
      if (this.paused || this.ended || this.pendingDeathTimer > 0) return;

      const rect = this.canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W;
      const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H;
      this.handleTap(lx, ly);
    });
  }

  public startLevel(level: number): void {
    this.currentLevel = clamp(level, 1, TOTAL_LEVELS);
    this.cfg = getLevelConfig(this.currentLevel);
    const meta = getTierMeta(this.cfg.tier);

    platform.setItem(STORAGE_LEVEL, this.currentLevel);
    if (this.currentLevel > (this.tierProgress[this.cfg.tier] ?? meta.startLevel)) {
      this.tierProgress[this.cfg.tier] = this.currentLevel;
      platform.setItem(STORAGE_PROGRESS, this.tierProgress);
    }

    this.levelPool = buildLevelPool(this.cfg.tier, this.cfg.steps, this.currentLevel);
    this.stepIdx = 0;
    this.stepTag = 1;
    this.hearts = MAX_HEARTS;
    this.combo = 0;
    this.maxCombo = 0;
    this.hits = 0;
    this.attempts = 0;
    this.wrongWords = [];
    this.timeRemaining = this.cfg.timeLimitSec;
    this.lastTickSec = -1;
    this.feverTimer = 0;
    this.lastFeverHudSec = -1;
    this.redFlashTimer = 0;
    this.paused = false;
    this.ended = false;
    this.pendingDeathTimer = 0;
    this.bombSpawnTimer = 2.6;
    this.pendingRelocates = [];
    this.activeMallet = null;
    this.particles = [];
    this.comics = [];
    this.rings = [];

    for (const h of this.holes) {
      h.phase = 'hidden';
      h.pop = 0;
      h.word = null;
      h.label = '';
      h.isCorrect = false;
      h.mood = 'normal';
      h.flash = 'none';
      h.squash = 0;
    }

    this.ui.closeModal();
    this.ui.setFeedbackError('');
    this.loadCurrentStep(true);
    this.syncHud();
  }

  private getStayDuration(isCorrect: boolean, kind: MoleKind): number {
    if (kind === 'bomb') return 1.6 + Math.random() * 0.45;
    const speedFactor = Math.min(0.65, this.currentLevel * 0.015) + (this.feverTimer > 0 ? 0.2 : 0);
    const base = isCorrect ? 3.55 : 2.95;
    return Math.max(1.75, base - speedFactor + Math.random() * 0.55);
  }

  private loadCurrentStep(instantStart = false): void {
    const target = this.levelPool[this.stepIdx] || this.levelPool[0];
    this.currentQuestion = buildStepQuestion(target, this.cfg.options);
    this.stepTag++;
    const tag = this.stepTag;

    this.pendingRelocates = [];
    for (const h of this.holes) {
      if (h.phase === 'rumble' || h.phase === 'rise' || h.phase === 'up') {
        if (h.mood === 'normal') {
          h.phase = 'duck';
        }
      }
    }

    const meta = getTierMeta(this.cfg.tier);
    this.ui.setPrompt({
      mode: this.currentQuestion.mode,
      promptText: this.currentQuestion.promptText,
      promptSub: this.currentQuestion.promptSub,
      unitTag: target.tag,
      step: this.stepIdx + 1,
      totalSteps: this.cfg.steps,
      tierName: meta.shortName,
    });

    const hiddenIndices = this.holes.filter((h) => h.phase === 'hidden').map((h) => h.holeIdx);
    const duckingIndices = this.holes.filter((h) => h.phase !== 'hidden').map((h) => h.holeIdx);
    const shuffleArr = (arr: number[]) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    };
    shuffleArr(hiddenIndices);
    shuffleArr(duckingIndices);
    const orderedSlots = [...hiddenIndices, ...duckingIndices];

    const isFever = this.feverTimer > 0;

    this.currentQuestion.options.forEach((opt, idx) => {
      const holeIdx = orderedSlots[idx % orderedSlots.length];
      const slot = this.holes[holeIdx];
      const isGold = opt.isCorrect && (isFever || Math.random() < 0.28);
      const kind: MoleKind = isGold ? 'gold' : 'normal';
      const stagger = instantStart ? idx * 0.065 : 0.07 + idx * 0.055;

      if (slot.phase === 'hidden') {
        this.spawnIntoHole(slot, tag, opt.word, opt.label, opt.isCorrect, kind, stagger);
      } else {
        this.pendingRelocates.push({
          stepTag: tag,
          word: opt.word,
          label: opt.label,
          isCorrect: opt.isCorrect,
          kind,
          delay: 0.18 + idx * 0.045,
          avoidHoleIdx: -1,
        });
      }
    });

    if (this.currentQuestion.mode === 'en2zh') {
      speakWord(this.currentQuestion.target.en);
    }
    this.syncHud();
  }

  private spawnIntoHole(
    slot: HoleSlot,
    tag: number,
    word: WordEntry | null,
    label: string,
    isCorrect: boolean,
    kind: MoleKind,
    delayRumbleExtra = 0,
  ): void {
    slot.stepTag = tag;
    slot.phase = 'rumble';
    slot.rumbleTimer = 0.2 + delayRumbleExtra;
    slot.pop = 0;
    slot.squash = 0;
    slot.mood = 'normal';
    slot.flash = 'none';
    slot.flashTimer = 0;
    slot.kind = kind;
    slot.word = word;
    slot.label = label;
    slot.isCorrect = isCorrect;
    slot.maxStay = this.getStayDuration(isCorrect, kind);
    slot.stayTimer = slot.maxStay;
  }

  private syncHud(): void {
    this.ui.setHud({
      tier: getTierMeta(this.cfg.tier),
      level: this.currentLevel,
      step: this.stepIdx + 1,
      totalSteps: this.cfg.steps,
      hearts: this.hearts,
      maxHearts: MAX_HEARTS,
      score: this.score,
      combo: this.combo,
      timeSec: this.timeRemaining,
      isFever: this.feverTimer > 0,
      feverSec: this.feverTimer,
    });
  }

  private handleTap(lx: number, ly: number): void {
    this.hasTappedOnce = true;

    let hitSlot: HoleSlot | null = null;
    for (const h of this.holes) {
      if ((h.phase !== 'rise' && h.phase !== 'up') || h.pop < 0.2 || h.mood !== 'normal') {
        continue;
      }
      const inPlacard = Math.abs(lx - h.x) <= 60 && ly >= h.y - 45 && ly <= h.y + 8;
      const inHead = Math.abs(lx - h.x) <= 44 && ly >= h.y - 84 && ly <= h.y + 12;
      if (inPlacard || inHead) {
        hitSlot = h;
        break;
      }
    }

    if (hitSlot) {
      this.onWhackHole(hitSlot);
      return;
    }

    for (const h of this.holes) {
      const dx = (lx - h.x) / 54;
      const dy = (ly - (h.y + 2)) / 28;
      if (dx * dx + dy * dy <= 1.25) {
        playWhack();
        this.triggerMallet(h.x, h.y - 6, 'empty');
        this.spawnParticles(h.x, h.y + 2, '#c8a77b', 6, 'clod');
        return;
      }
    }
  }

  private onWhackHole(slot: HoleSlot): void {
    if (!this.currentQuestion) return;

    if (slot.kind === 'bomb') {
      playBombBoom();
      this.attempts++;
      this.combo = 0;
      this.feverTimer = 0;
      this.hearts = Math.max(0, this.hearts - 1);

      slot.mood = 'dizzy';
      slot.flash = 'bad';
      slot.flashTimer = 0.48;
      slot.squash = 1;
      slot.phase = 'duck';

      this.triggerMallet(slot.x, slot.y - 42, 'bad');
      this.hitstopTimer = 0.06;
      this.shakeTimer = 0.36;
      this.shakeAmp = 8.5;
      this.redFlashTimer = 0.32;
      this.rings.push({
        x: slot.x,
        y: slot.y - 26,
        r: 14,
        maxR: 82,
        color: '#ef4444',
        life: 0.4,
        maxLife: 0.4,
      });
      this.spawnParticles(slot.x, slot.y - 34, '#ef4444', 14, 'star');
      this.spawnParticles(slot.x, slot.y - 30, '#374151', 12, 'clod');
      this.comics.push({
        x: slot.x,
        y: slot.y - 74,
        vy: -34,
        text: 'BOOM!',
        sub: '炸弹 -1♥',
        color: '#dc2626',
        stroke: '#ffffff',
        life: 0.9,
        maxLife: 0.9,
        scale: 1.2,
      });

      platform.vibrate(75);
      this.ui.setFeedbackError('💣 敲到炸弹地鼠啦！下次避开红头巾地鼠');
      this.syncHud();

      if (this.hearts <= 0) {
        this.pendingDeathTimer = 0.42;
      }
      return;
    }

    if (!slot.word) return;

    playWhack();
    this.attempts++;

    if (slot.isCorrect && slot.stepTag === this.stepTag) {
      this.hits++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);

      const wasFever = this.feverTimer > 0;
      const isGold = slot.kind === 'gold';
      const mult = (wasFever ? 2 : 1) * (isGold ? 2 : 1);
      const pts = (100 + (this.combo - 1) * 25) * mult;
      this.score += pts;
      platform.setItem(STORAGE_SCORE, this.score);

      if (isGold) {
        this.timeRemaining = Math.min(this.cfg.timeLimitSec + 10, this.timeRemaining + 2);
      }

      let startedFeverNow = false;
      if (this.combo >= 3 && this.combo % 3 === 0) {
        if (this.feverTimer <= 0) startedFeverNow = true;
        this.feverTimer = FEVER_DURATION;
      }

      // Show hilarious dizzy spiral/star eyes when bonked!
      slot.mood = 'dizzy';
      slot.flash = 'good';
      slot.flashTimer = 0.34;
      slot.squash = 1;
      slot.phase = 'duck';

      this.triggerMallet(slot.x, slot.y - 44, isGold ? 'gold' : 'good');
      this.hitstopTimer = 0.045;
      this.shakeTimer = isGold || startedFeverNow ? 0.18 : 0.1;
      this.shakeAmp = isGold || startedFeverNow ? 4.5 : 2.8;

      this.rings.push({
        x: slot.x,
        y: slot.y - 24,
        r: 14,
        maxR: isGold ? 78 : 64,
        color: isGold ? '#facc15' : '#4ade80',
        life: 0.36,
        maxLife: 0.36,
      });

      // Combo-scaled particle burst (denser as combo grows!)
      const starCount = Math.min(26, 8 + this.combo * 3 + (isGold ? 6 : 0));
      this.spawnParticles(slot.x, slot.y - 36, isGold ? '#facc15' : '#fbbf24', starCount, 'star');
      this.spawnParticles(slot.x, slot.y - 28, '#4ade80', 5 + Math.min(6, this.combo), 'circle');

      const headline = startedFeverNow
        ? 'FEVER!!'
        : isGold
          ? 'GOLD ×2!'
          : this.combo >= 4
            ? 'SUPER!'
            : this.combo >= 2
              ? 'NICE!'
              : 'POW!';
      const subTxt = isGold ? `+${pts}  +2s` : `+${pts}`;
      this.comics.push({
        x: slot.x,
        y: slot.y - 72,
        vy: -42,
        text: headline,
        sub: subTxt,
        color: isGold || startedFeverNow ? '#ea580c' : '#16a34a',
        stroke: '#ffffff',
        life: 0.85,
        maxLife: 0.85,
        scale: isGold || startedFeverNow ? 1.24 : 1.04,
      });

      if (startedFeverNow) {
        playFeverStart();
        this.ui.showToast('🔥 狂热模式开启！金鼠加倍 +2秒！');
      } else {
        playCorrect(this.combo, this.feverTimer > 0);
      }
      speakWord(slot.word.en);
      this.ui.setFeedbackError('');

      if (this.stepIdx + 1 >= this.cfg.steps) {
        this.syncHud();
        this.finishLevel(true, '过关！');
        return;
      }

      this.stepIdx++;
      this.loadCurrentStep(false);
    } else {
      // Wrong mole -> red screen flash + deep wrong SFX + dizzy stars
      this.combo = 0;
      this.feverTimer = 0;
      this.hearts = Math.max(0, this.hearts - 1);

      const target = this.currentQuestion.target;
      if (!this.wrongWords.some((w) => w.en === target.en)) {
        this.wrongWords.push(target);
      }

      slot.mood = 'dizzy';
      slot.flash = 'bad';
      slot.flashTimer = 0.48;
      slot.squash = 0.95;
      slot.phase = 'duck';

      this.triggerMallet(slot.x, slot.y - 44, 'bad');
      this.hitstopTimer = 0.05;
      this.shakeTimer = 0.26;
      this.shakeAmp = 6;
      this.redFlashTimer = 0.26;
      this.rings.push({
        x: slot.x,
        y: slot.y - 24,
        r: 12,
        maxR: 56,
        color: '#ef4444',
        life: 0.34,
        maxLife: 0.34,
      });
      this.spawnParticles(slot.x, slot.y - 30, '#f87171', 10, 'circle');
      this.comics.push({
        x: slot.x,
        y: slot.y - 70,
        vy: -34,
        text: 'MISS!',
        sub: '敲错 ♥-1',
        color: '#dc2626',
        stroke: '#ffffff',
        life: 0.85,
        maxLife: 0.85,
        scale: 1.05,
      });

      playWrong();
      platform.vibrate(45);

      this.ui.setFeedbackError(
        `误敲「${slot.word.en} (${slot.word.zh})」 · 正确：${target.en} (${target.fullZh})`,
      );
      this.syncHud();

      if (this.hearts <= 0) {
        this.pendingDeathTimer = 0.42;
      } else if (slot.stepTag === this.stepTag) {
        const exclude = new Set<string>([target.en]);
        for (const h of this.holes) {
          if (h.word && h.stepTag === this.stepTag) exclude.add(h.word.en);
        }
        const fresh = pickReplacementWord(this.cfg.tier, exclude);
        const label =
          this.currentQuestion.mode === 'en2zh'
            ? fresh.zh
            : fresh.en.length > 11
              ? `${fresh.en.slice(0, 10)}…`
              : fresh.en;
        this.pendingRelocates.push({
          stepTag: this.stepTag,
          word: fresh,
          label,
          isCorrect: false,
          kind: 'normal',
          delay: 0.25,
          avoidHoleIdx: slot.holeIdx,
        });
      }
    }
  }

  private triggerMallet(x: number, y: number, hitKind: 'good' | 'gold' | 'bad' | 'empty'): void {
    this.activeMallet = {
      targetX: x,
      targetY: y,
      elapsed: 0,
      duration: 0.42,
      hitKind,
    };
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: 'star' | 'circle' | 'clod',
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const spd = shape === 'clod' ? 35 + Math.random() * 65 : 65 + Math.random() * 125;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 50,
        r: shape === 'star' ? 5.5 + Math.random() * 4 : 3 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private finishLevel(won: boolean, reasonText: string): void {
    if (this.ended) return;
    this.ended = true;
    this.paused = true;

    const meta = getTierMeta(this.cfg.tier);
    const acc = this.attempts > 0 ? Math.round((this.hits / this.attempts) * 100) : 100;

    if (won) {
      this.ui.setProgressDone();
      playLevelClear();
      const nextLv = Math.min(TOTAL_LEVELS, this.currentLevel + 1);
      const nextMeta = getTierMeta(getLevelConfig(nextLv).tier);
      if (nextLv > (this.tierProgress[nextMeta.id] ?? nextMeta.startLevel)) {
        this.tierProgress[nextMeta.id] = nextLv;
        platform.setItem(STORAGE_PROGRESS, this.tierProgress);
      }
      if (this.currentLevel < TOTAL_LEVELS) {
        platform.setItem(STORAGE_LEVEL, nextLv);
      }
    } else {
      playFail();
    }

    platform.reportScore(this.score, {
      level: this.currentLevel,
      tier: this.cfg.tier,
      accuracy: acc,
      won,
    });

    this.ui.openResultModal({
      won,
      reasonText,
      level: this.currentLevel,
      tier: meta,
      score: this.score,
      accuracy: acc,
      maxCombo: this.maxCombo,
      wrongWords: this.wrongWords,
    });
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.animTime += dt;

    // Update ambient 2.5D petals & butterflies
    for (const pt of this.petals) {
      pt.x += (pt.vx + Math.sin(this.animTime * 2 + pt.phase) * 8) * dt;
      pt.y += pt.vy * dt;
      if (pt.x > LOGICAL_W + 16) pt.x = -14;
      if (pt.y > LOGICAL_H - 12) pt.y = 120;
    }
    for (const bf of this.butterflies) {
      bf.x += bf.vx * dt;
      bf.y = bf.baseY + Math.sin(this.animTime * 3.5 + bf.phase) * 14;
      if (bf.vx > 0 && bf.x > LOGICAL_W + 24) bf.x = -24;
      if (bf.vx < 0 && bf.x < -24) bf.x = LOGICAL_W + 24;
    }

    if (this.redFlashTimer > 0) this.redFlashTimer = Math.max(0, this.redFlashTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateFx(dt);
      return;
    }

    if (!this.paused && !this.ended) {
      if (this.pendingDeathTimer > 0) {
        this.pendingDeathTimer -= dt;
        if (this.pendingDeathTimer <= 0) {
          this.finishLevel(false, '爱心用光啦！');
          return;
        }
      } else {
        const prevSec = Math.ceil(this.timeRemaining);
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        const curSec = Math.ceil(this.timeRemaining);
        if (curSec !== prevSec) {
          this.syncHud();
          if (curSec > 0 && curSec <= 10 && curSec !== this.lastTickSec) {
            this.lastTickSec = curSec;
            playTick();
          }
        }
        if (this.timeRemaining <= 0) {
          this.finishLevel(false, '时间到啦！');
          return;
        }

        if (this.feverTimer > 0) {
          this.feverTimer = Math.max(0, this.feverTimer - dt);
          const fSec = Math.ceil(this.feverTimer);
          if (fSec !== this.lastFeverHudSec || this.feverTimer === 0) {
            this.lastFeverHudSec = fSec;
            this.syncHud();
          }
        }

        this.bombSpawnTimer -= dt;
        if (this.bombSpawnTimer <= 0) {
          this.bombSpawnTimer = 3.2 + Math.random() * 2.2;
          const hiddenFree = this.holes.filter((h) => h.phase === 'hidden');
          const hasBombAlready = this.holes.some((h) => h.kind === 'bomb' && h.phase !== 'hidden');
          if (!hasBombAlready && hiddenFree.length >= 2) {
            const pick = hiddenFree[Math.floor(Math.random() * hiddenFree.length)];
            this.spawnIntoHole(pick, this.stepTag, null, '别敲! 💣', false, 'bomb', 0);
          }
        }
      }

      for (let i = this.pendingRelocates.length - 1; i >= 0; i--) {
        const pr = this.pendingRelocates[i];
        if (pr.stepTag !== this.stepTag) {
          this.pendingRelocates.splice(i, 1);
          continue;
        }
        pr.delay -= dt;
        if (pr.delay <= 0) {
          const candidates = this.holes.filter(
            (h) => h.phase === 'hidden' && h.holeIdx !== pr.avoidHoleIdx,
          );
          const fallback = this.holes.filter((h) => h.phase === 'hidden');
          const pool = candidates.length > 0 ? candidates : fallback;
          if (pool.length > 0) {
            const slot = pool[Math.floor(Math.random() * pool.length)];
            this.spawnIntoHole(slot, pr.stepTag, pr.word, pr.label, pr.isCorrect, pr.kind, 0);
            this.pendingRelocates.splice(i, 1);
          }
        }
      }

      for (const h of this.holes) {
        if (h.phase === 'rumble') {
          h.rumbleTimer -= dt;
          if (Math.random() < dt * 18) {
            this.spawnParticles(h.x + (Math.random() - 0.5) * 32, h.y + 4, '#9a6537', 1, 'clod');
          }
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
            if (h.stepTag === this.stepTag && h.kind !== 'bomb' && h.word) {
              const nextKind: MoleKind =
                h.isCorrect && (this.feverTimer > 0 || Math.random() < 0.3) ? 'gold' : 'normal';
              this.pendingRelocates.push({
                stepTag: this.stepTag,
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
          const duckSpeed = h.mood === 'normal' ? 6.5 : 4.8;
          h.pop = Math.max(0, h.pop - dt * duckSpeed);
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
          if (h.blinkDur > 0) {
            h.blinkDur -= dt;
          } else {
            h.blinkTimer -= dt;
            if (h.blinkTimer <= 0) {
              h.blinkDur = 0.12;
              h.blinkTimer = 1.8 + Math.random() * 2.5;
            }
          }
        }
      }
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.updateFx(dt);
  }

  private updateFx(dt: number): void {
    if (this.activeMallet) {
      this.activeMallet.elapsed += dt;
      if (this.activeMallet.elapsed >= this.activeMallet.duration) {
        this.activeMallet = null;
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rw = this.rings[i];
      rw.life -= dt;
      if (rw.life <= 0) {
        this.rings.splice(i, 1);
      } else {
        const p = 1 - rw.life / rw.maxLife;
        rw.r = 12 + (rw.maxR - 12) * p;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      } else {
        p.vy += 280 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }
    }

    for (let i = this.comics.length - 1; i >= 0; i--) {
      const fl = this.comics[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        this.comics.splice(i, 1);
      } else {
        fl.y += fl.vy * dt;
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    const scaleX = cw / LOGICAL_W;
    const scaleY = ch / LOGICAL_H;
    ctx.scale(scaleX, scaleY);

    if (this.shakeTimer > 0) {
      const ox = (Math.random() - 0.5) * this.shakeAmp * 2;
      const oy = (Math.random() - 0.5) * this.shakeAmp * 1.4;
      ctx.translate(ox, oy);
    }

    this.drawSkyAndMeadow(ctx);

    // 3 rows back-to-front
    for (let r = 0; r < ROWS.length; r++) {
      for (let c = 0; c < COLS.length; c++) {
        this.drawHoleBack(ctx, this.holes[r * 3 + c]);
      }
      for (let c = 0; c < COLS.length; c++) {
        const slot = this.holes[r * 3 + c];
        if (slot.pop > 0.01) {
          this.drawMoleBodyClipped(ctx, slot);
        }
      }
      for (let c = 0; c < COLS.length; c++) {
        this.drawHoleFrontLip(ctx, this.holes[r * 3 + c]);
      }
      for (let c = 0; c < COLS.length; c++) {
        const slot = this.holes[r * 3 + c];
        if (slot.pop > 0.08) {
          this.drawMolePlacard(ctx, slot);
        }
      }
    }

    // Butterflies & drifting petals in foreground
    this.drawAtmosphere(ctx);

    // Rings
    for (const rw of this.rings) {
      const alpha = clamp(rw.life / rw.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = rw.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(rw.x, rw.y, rw.r, rw.r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'star') {
        this.drawStar(ctx, 0, 0, 5, p.r, p.r * 0.45);
      } else if (p.shape === 'clod') {
        drawRoundedRect(ctx, -p.r, -p.r * 0.8, p.r * 2, p.r * 1.5, 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Comic impact popups
    for (const fl of this.comics) {
      const progress = 1 - fl.life / fl.maxLife;
      const popScale = progress < 0.2 ? 0.7 + (progress / 0.2) * 0.45 : 1.15 - progress * 0.15;
      const alpha = fl.life < 0.22 ? fl.life / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(fl.x, fl.y);
      ctx.scale(fl.scale * popScale, fl.scale * popScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 18px "Nunito","PingFang SC",sans-serif';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = fl.stroke;
      ctx.strokeText(fl.text, 0, 0);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, 0, 0);
      if (fl.sub) {
        ctx.font = '800 12.5px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.lineWidth = 3.5;
        ctx.strokeText(fl.sub, 0, 17);
        ctx.fillStyle = '#24304a';
        ctx.fillText(fl.sub, 0, 17);
      }
      ctx.restore();
    }

    this.drawMalletSystem(ctx);

    // Warm sunlight rays + Fever full-screen golden glow + Wrong/Bomb red flash
    this.drawLightingOverlays(ctx);

    this.drawArcadeBezel(ctx);

    if (!this.hasTappedOnce && this.currentLevel === 1 && this.stepIdx === 0) {
      const pulse = 0.88 + Math.sin(this.animTime * 5) * 0.12;
      ctx.save();
      ctx.globalAlpha = pulse;
      drawRoundedRect(ctx, 108, 524, 204, 24, 12);
      ctx.fillStyle = 'rgba(20, 36, 26, 0.84)';
      ctx.fill();
      ctx.font = '800 12px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = '#fffaf0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔨 看到目标词牌，趁地鼠没缩回快敲！', LOGICAL_W / 2, 536);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSkyAndMeadow(ctx: CanvasRenderingContext2D): void {
    const isFever = this.feverTimer > 0;

    // 1. Multi-stop sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 196);
    if (isFever) {
      sky.addColorStop(0, '#fbbf24');
      sky.addColorStop(0.55, '#fde68a');
      sky.addColorStop(1, '#fef9c3');
    } else {
      sky.addColorStop(0, '#7dd3fc');
      sky.addColorStop(0.58, '#c7ecff');
      sky.addColorStop(1, '#eefbe6');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, 202);

    // 2. Glowing Sun
    const sunPulse = Math.sin(this.animTime * 2.2) * 3;
    ctx.save();
    const sunGlow = ctx.createRadialGradient(356, 56, 12, 356, 56, 54 + sunPulse);
    sunGlow.addColorStop(0, 'rgba(255, 224, 115, 0.96)');
    sunGlow.addColorStop(0.5, 'rgba(255, 214, 102, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(356, 56, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(356, 56, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(352, 52, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Slow drifting 2.5D clouds
    const c1 = ((this.animTime * 9) % (LOGICAL_W + 130)) - 65;
    const c2 = ((this.animTime * 5.5 + 210) % (LOGICAL_W + 130)) - 65;
    this.drawCloud(ctx, c1, 56, 0.94);
    this.drawCloud(ctx, c2, 88, 0.72);

    // 4. Far misty mountain/hill layer (2.5D depth #1)
    ctx.fillStyle = isFever ? '#d4e982' : '#a7deb0';
    ctx.beginPath();
    ctx.moveTo(0, 178);
    ctx.quadraticCurveTo(85, 116, 195, 154);
    ctx.quadraticCurveTo(305, 112, 420, 152);
    ctx.lineTo(420, 196);
    ctx.lineTo(0, 196);
    ctx.closePath();
    ctx.fill();

    // 5. Tree silhouettes behind the fence (2.5D depth #2)
    for (const tr of this.treeSilhouettes) {
      const baseY = 176;
      ctx.fillStyle = isFever ? '#8ec957' : '#6cb967';
      if (tr.pine) {
        ctx.beginPath();
        ctx.moveTo(tr.x, baseY - tr.h);
        ctx.lineTo(tr.x - tr.r, baseY);
        ctx.lineTo(tr.x + tr.r, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(tr.x, baseY - tr.h - 10);
        ctx.lineTo(tr.x - tr.r * 0.75, baseY - 18);
        ctx.lineTo(tr.x + tr.r * 0.75, baseY - 18);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(tr.x, baseY - tr.h * 0.55, tr.r * 0.85, 0, Math.PI * 2);
        ctx.arc(tr.x - tr.r * 0.45, baseY - tr.h * 0.35, tr.r * 0.6, 0, Math.PI * 2);
        ctx.arc(tr.x + tr.r * 0.45, baseY - tr.h * 0.35, tr.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Midground sunlit rolling hill (2.5D depth #3)
    const hillGrad = ctx.createLinearGradient(0, 146, 0, 200);
    hillGrad.addColorStop(0, isFever ? '#bce867' : '#96db64');
    hillGrad.addColorStop(1, isFever ? '#9fd34d' : '#7ac84c');
    ctx.fillStyle = hillGrad;
    ctx.beginPath();
    ctx.moveTo(0, 192);
    ctx.quadraticCurveTo(130, 148, 250, 176);
    ctx.quadraticCurveTo(355, 152, 420, 180);
    ctx.lineTo(420, 202);
    ctx.lineTo(0, 202);
    ctx.closePath();
    ctx.fill();

    // 7. Wooden fence with light/shadow shading
    ctx.fillStyle = '#cf985a';
    ctx.fillRect(0, 173, LOGICAL_W, 5);
    ctx.fillRect(0, 185, LOGICAL_W, 5);
    for (let fx = 16; fx < LOGICAL_W; fx += 38) {
      drawRoundedRect(ctx, fx, 162, 11, 32, 4);
      ctx.fillStyle = '#f8dcb4';
      ctx.fill();
      ctx.strokeStyle = '#b97e3f';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 8. Rich 2.5D gradient meadow grass
    const grass = ctx.createLinearGradient(0, 190, 0, LOGICAL_H);
    if (isFever) {
      grass.addColorStop(0, '#a8e65a');
      grass.addColorStop(0.5, '#83cf44');
      grass.addColorStop(1, '#4c9c2c');
    } else {
      grass.addColorStop(0, '#90dc5c');
      grass.addColorStop(0.42, '#6ec346');
      grass.addColorStop(1, '#44922b');
    }
    ctx.fillStyle = grass;
    ctx.fillRect(0, 190, LOGICAL_W, LOGICAL_H - 190);

    // Sunlit meadow patches for depth
    ctx.fillStyle = 'rgba(232, 255, 170, 0.16)';
    ctx.beginPath();
    ctx.ellipse(295, 290, 130, 55, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(115, 440, 110, 48, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b7f27a';
    ctx.fillRect(0, 188, LOGICAL_W, 4);

    ctx.strokeStyle = '#3b8225';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const tf of this.tufts) {
      ctx.beginPath();
      ctx.moveTo(tf.x - 4, tf.y + 4);
      ctx.lineTo(tf.x - 6, tf.y - 3);
      ctx.moveTo(tf.x, tf.y + 4);
      ctx.lineTo(tf.x, tf.y - 5);
      ctx.moveTo(tf.x + 4, tf.y + 4);
      ctx.lineTo(tf.x + 6, tf.y - 2);
      ctx.stroke();
    }

    for (const ds of this.daisies) {
      this.drawDaisy(ctx, ds.x, ds.y, ds.s);
    }
  }

  private drawAtmosphere(ctx: CanvasRenderingContext2D): void {
    // Drifting petals
    for (const pt of this.petals) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(this.animTime * 2 + pt.phase);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Flapping butterflies
    for (const bf of this.butterflies) {
      const flap = Math.abs(Math.sin(this.animTime * 13 + bf.phase));
      ctx.save();
      ctx.translate(bf.x, bf.y);
      ctx.scale(bf.vx > 0 ? 1 : -1, 1);
      ctx.fillStyle = bf.color;
      ctx.strokeStyle = 'rgba(36, 48, 74, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(-3, -2, 4.5, 3 + flap * 3.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(3, -2, 4.5, 3 + flap * 3.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLightingOverlays(ctx: CanvasRenderingContext2D): void {
    // Warm diagonal sunlight beams from top-right
    ctx.save();
    const beam = ctx.createLinearGradient(LOGICAL_W, 0, 90, 420);
    beam.addColorStop(0, 'rgba(255, 244, 194, 0.17)');
    beam.addColorStop(0.6, 'rgba(255, 244, 194, 0.04)');
    beam.addColorStop(1, 'rgba(255, 244, 194, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Fever mode full-screen golden aura!
    if (this.feverTimer > 0) {
      const pulse = 0.22 + Math.sin(this.animTime * 10) * 0.08;
      const aura = ctx.createRadialGradient(
        LOGICAL_W / 2,
        LOGICAL_H / 2,
        120,
        LOGICAL_W / 2,
        LOGICAL_H / 2,
        340,
      );
      aura.addColorStop(0, 'rgba(250, 204, 21, 0)');
      aura.addColorStop(1, `rgba(245, 158, 11, ${pulse})`);
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    // Wrong / Bomb red flash overlay!
    if (this.redFlashTimer > 0) {
      const a = clamp(this.redFlashTimer / 0.32, 0, 1) * 0.36;
      ctx.fillStyle = `rgba(239, 68, 68, ${a})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
    ctx.restore();
  }

  private drawArcadeBezel(ctx: CanvasRenderingContext2D): void {
    const isFever = this.feverTimer > 0;
    ctx.save();
    ctx.strokeStyle = isFever ? '#f59e0b' : '#7c4519';
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.strokeStyle = isFever ? '#fde047' : '#d89b56';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, LOGICAL_W - 12, LOGICAL_H - 12);

    drawRoundedRect(ctx, 74, 6, 272, 24, 12);
    ctx.fillStyle = isFever ? '#dc2626' : '#5b3114';
    ctx.fill();
    ctx.strokeStyle = isFever ? '#fde047' : '#eab676';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let i = 0; i < 9; i++) {
      const bx = 92 + i * 29.5;
      const by = 18;
      const chase = Math.floor(this.animTime * (isFever ? 12 : 4)) % 3;
      const lit = i % 3 === chase;
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fillStyle = lit
        ? isFever
          ? '#fef08a'
          : '#ffd54f'
        : isFever
          ? '#f97316'
          : '#8c5126';
      ctx.fill();
    }

    if (isFever) {
      drawRoundedRect(ctx, 148, 8, 124, 20, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.font = '900 11px "Nunito","PingFang SC",sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔥 FEVER ×2 🔥', LOGICAL_W / 2, 18.5);
    }
    ctx.restore();
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(-18, 4, 13, 0, Math.PI * 2);
    ctx.arc(0, -2, 18, 0, Math.PI * 2);
    ctx.arc(20, 4, 14, 0, Math.PI * 2);
    ctx.arc(2, 8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawDaisy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#fffdf5';
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 4.2, Math.sin(ang) * 4.2, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHoleBack(ctx: CanvasRenderingContext2D, slot: HoleSlot): void {
    const rumbleDx =
      slot.phase === 'rumble' ? Math.sin(this.animTime * 68 + slot.holeIdx) * 3 : 0;
    const hx = slot.x + rumbleDx;
    const hy = slot.y;

    // Outer ambient grass shadow
    ctx.fillStyle = 'rgba(24, 62, 16, 0.34)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 8.5, 53, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dirt mound rim
    ctx.fillStyle = '#9a6537';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 4, 48, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep recessed burrow shadow (ambient occlusion)
    const holeGrad = ctx.createRadialGradient(hx, hy + 3, 4, hx, hy + 5, 45);
    holeGrad.addColorStop(0, '#140a04');
    holeGrad.addColorStop(0.7, '#27150a');
    holeGrad.addColorStop(1, '#4a2d19');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 5, 42, 13.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mole base drop shadow inside burrow when popped
    if (slot.pop > 0.1) {
      ctx.fillStyle = `rgba(10, 5, 2, ${0.42 * slot.pop})`;
      ctx.beginPath();
      ctx.ellipse(hx, hy + 6, 32 * slot.pop, 10 * slot.pop, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (slot.phase === 'rumble') {
      ctx.fillStyle = slot.kind === 'bomb' ? '#ef4444' : '#b77f4c';
      for (const mx of [-16, 0, 16]) {
        ctx.beginPath();
        ctx.arc(hx + mx, hy + 4 + Math.sin(this.animTime * 40 + mx) * 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawMoleBodyClipped(ctx: CanvasRenderingContext2D, slot: HoleSlot): void {
    const hx = slot.x;
    const hy = slot.y;
    const p = easeOutBack(clamp(slot.pop, 0, 1));
    const offsetY = (1 - p) * 82;

    const bob =
      slot.phase === 'up' && slot.mood === 'normal'
        ? Math.sin(this.animTime * 7 + slot.holeIdx) * 2.2
        : 0;
    const urgentWarn =
      (slot.phase === 'up' && slot.stayTimer <= 0.7 && slot.mood === 'normal') ||
      (slot.phase === 'duck' && slot.mood === 'normal');
    const warnShake = urgentWarn ? Math.sin(this.animTime * 54) * 2.5 : 0;

    // Select 1 of 3 expressions: peek / dizzy / flee
    const expr: MoleExpression =
      slot.mood === 'dizzy' ? 'dizzy' : urgentWarn ? 'flee' : 'peek';

    ctx.save();
    ctx.beginPath();
    ctx.rect(hx - 68, hy - 130, 136, 139);
    ctx.clip();

    ctx.translate(hx + warnShake, hy + offsetY + bob);

    const sqX = 1 + slot.squash * 0.24;
    const sqY = 1 - slot.squash * 0.3;
    ctx.scale(sqX, sqY);

    // Golden sparkle halo behind Gold Mole
    if (slot.kind === 'gold') {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(this.animTime * 10) * 0.22;
      const glow = ctx.createRadialGradient(0, -45, 8, 0, -45, 56);
      glow.addColorStop(0, '#fef08a');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -45, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawMoleSprite(ctx, slot.kind, expr, slot.blinkDur > 0);

    // Sweat drop on fleeing mole
    if (expr === 'flee') {
      const dropY = -58 + ((this.animTime * 24) % 9);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(26, dropY, 3.4, 0, Math.PI * 2);
      ctx.moveTo(22.6, dropY);
      ctx.lineTo(26, dropY - 6.5);
      ctx.lineTo(29.4, dropY);
      ctx.fill();
    }

    // Spinning dizzy stars over bonked mole
    if (expr === 'dizzy') {
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 3; i++) {
        const a = this.animTime * 12 + (i * Math.PI * 2) / 3;
        this.drawStar(ctx, Math.cos(a) * 20, -75 + Math.sin(a) * 4.5, 5, 4.8, 2.1);
      }
    }

    ctx.restore();
  }

  private drawHoleFrontLip(ctx: CanvasRenderingContext2D, slot: HoleSlot): void {
    const rumbleDx =
      slot.phase === 'rumble' ? Math.sin(this.animTime * 68 + slot.holeIdx) * 3 : 0;
    const hx = slot.x + rumbleDx;
    const hy = slot.y;

    ctx.save();
    ctx.strokeStyle = '#7e5028';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 6.5, 44, 13.5, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#5bb33b';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 13, 49, 10, 0, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = '#76ca52';
    for (const bx of [-34, -18, 0, 18, 34]) {
      ctx.beginPath();
      ctx.moveTo(hx + bx - 4, hy + 16);
      ctx.lineTo(hx + bx, hy + 8);
      ctx.lineTo(hx + bx + 4, hy + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMolePlacard(ctx: CanvasRenderingContext2D, slot: HoleSlot): void {
    const p = easeOutBack(clamp(slot.pop, 0, 1));
    const offsetY = (1 - p) * 82;
    const bob =
      slot.phase === 'up' && slot.mood === 'normal'
        ? Math.sin(this.animTime * 7 + slot.holeIdx) * 2.2
        : 0;
    const urgentWarn =
      (slot.phase === 'up' && slot.stayTimer <= 0.7 && slot.mood === 'normal') ||
      (slot.phase === 'duck' && slot.mood === 'normal');
    const warnShake = urgentWarn ? Math.sin(this.animTime * 54) * 2.5 : 0;
    const alpha = clamp((slot.pop - 0.08) / 0.22, 0, 1);

    const w = 114;
    const h = 39;
    const cx = slot.x + warnShake;
    const cy = slot.y - 18 + offsetY + bob;
    const px = cx - w / 2;
    const py = cy - h / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Subtle placard drop shadow for crisp depth
    ctx.shadowColor = 'rgba(15, 36, 20, 0.34)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;

    if (slot.kind === 'bomb') {
      drawRoundedRect(ctx, px + 8, py + 3, w - 16, h, 12);
      ctx.fillStyle = '#991b1b';
      ctx.fill();

      ctx.shadowColor = 'transparent';
      drawRoundedRect(ctx, px + 8, py, w - 16, h, 12);
      ctx.fillStyle = '#fef2f2';
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const sparkR = 3.5 + Math.sin(this.animTime * 28) * 1.5;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(cx - 28, cy - 11, sparkR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx - 28, cy - 11, sparkR * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '900 15px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = '#dc2626';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💣 别敲！', cx + 4, cy + 1);
      ctx.restore();
      return;
    }

    const isGold = slot.kind === 'gold';

    // Tiny paws gripping placard
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = isGold ? '#d97706' : '#a86437';
    for (const pawX of [cx - 38, cx + 38]) {
      ctx.beginPath();
      ctx.ellipse(pawX, py + 3, 7.8, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isGold ? '#92400e' : '#5b2e12';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 3D bottom bevel shadow
    ctx.shadowColor = 'rgba(15, 36, 20, 0.34)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    drawRoundedRect(ctx, px, py + 3.5, w, h, 12);
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#16a34a'
        : slot.flash === 'bad'
          ? '#dc2626'
          : isGold
            ? '#d97706'
            : '#c7a479';
    ctx.fill();

    // Main placard face
    ctx.shadowColor = 'transparent';
    drawRoundedRect(ctx, px, py, w, h, 12);
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#dcfce7'
        : slot.flash === 'bad'
          ? '#fee2e2'
          : isGold
            ? '#fef9c3'
            : '#fffdf7';
    ctx.fill();
    ctx.strokeStyle =
      slot.flash === 'good'
        ? '#22c55e'
        : slot.flash === 'bad'
          ? '#ef4444'
          : isGold
            ? '#f59e0b'
            : '#6b4222';
    ctx.lineWidth = isGold ? 2.5 : 2.2;
    ctx.stroke();

    if (isGold && slot.flash === 'none') {
      drawRoundedRect(ctx, px + w - 28, py - 8, 30, 14, 7);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.font = '900 9.5px "Nunito",sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2 +2s', px + w - 13, py - 1);
    }

    const text = slot.label;
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#15803d'
        : slot.flash === 'bad'
          ? '#b91c1c'
          : isGold
            ? '#92400e'
            : '#1e293b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const hasCjk = /[\u4e00-\u9fa5]/.test(text);
    if (hasCjk) {
      if (text.length <= 5) {
        ctx.font = '800 15.5px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(text, cx, cy + 0.5, w - 10);
      } else if (text.length <= 7) {
        ctx.font = '800 13.5px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(text, cx, cy + 0.5, w - 8);
      } else {
        const mid = Math.ceil(text.length / 2);
        const l1 = text.slice(0, mid);
        const l2 = text.slice(mid);
        ctx.font = '800 12.5px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(l1, cx, cy - 6.5, w - 10);
        ctx.fillText(l2, cx, cy + 7.5, w - 10);
      }
    } else {
      // Large crisp English lettering
      const fs = text.length > 9 ? 14 : text.length > 7 ? 16 : 18;
      ctx.font = `900 ${fs}px "Nunito","PingFang SC",sans-serif`;
      ctx.fillText(text, cx, cy + 0.5, w - 10);
    }

    ctx.restore();
  }

  private drawMalletSystem(ctx: CanvasRenderingContext2D): void {
    if (this.activeMallet) {
      const mal = this.activeMallet;
      const t = clamp(mal.elapsed / mal.duration, 0, 1);

      let angle = 0.72;
      let scale = 1.08;
      if (t < 0.18) {
        const k = t / 0.18;
        angle = 0.72 + (-0.58 - 0.72) * (k * k);
        scale = 1.15 - k * 0.08;
      } else if (t < 0.42) {
        const k = (t - 0.18) / 0.24;
        angle = -0.58 + 0.34 * Math.sin(k * Math.PI * 0.5);
      } else {
        const k = (t - 0.42) / 0.58;
        angle = -0.24 + k * 0.45;
        scale = 1.07 - k * 0.12;
      }

      const pivotX = mal.targetX + 46;
      const pivotY = mal.targetY + 8;

      if (t < 0.34) {
        ctx.save();
        ctx.globalAlpha = (1 - t / 0.34) * 0.75;
        ctx.strokeStyle = mal.hitKind === 'gold' ? '#fde047' : '#ffffff';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 54, Math.PI * 0.85, Math.PI * 1.48);
        ctx.stroke();
        ctx.restore();
      }

      this.renderMalletGraphic(ctx, pivotX, pivotY, angle, scale, mal.hitKind === 'bad');
      return;
    }

    const idleBob = Math.sin(this.animTime * 3.4) * 3.5;
    const idleRot = 0.35 + Math.sin(this.animTime * 2.1) * 0.06;
    this.renderMalletGraphic(ctx, 378, 520 + idleBob, idleRot, 0.82, false);
  }

  private renderMalletGraphic(
    ctx: CanvasRenderingContext2D,
    pivotX: number,
    pivotY: number,
    angle: number,
    scale: number,
    dangerRed: boolean,
  ): void {
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    drawRoundedRect(ctx, -50, -5.5, 62, 11, 5.5);
    ctx.fillStyle = '#f5cfa0';
    ctx.fill();
    ctx.strokeStyle = '#7c3f12';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundedRect(ctx, 4, -7.5, 11, 15, 4.5);
    ctx.fillStyle = dangerRed ? '#dc2626' : '#ef4444';
    ctx.fill();
    ctx.stroke();

    drawRoundedRect(ctx, -64, -27, 34, 48, 9);
    const headGrad = ctx.createLinearGradient(-64, -27, -30, 21);
    headGrad.addColorStop(0, '#ef4444');
    headGrad.addColorStop(0.5, '#dc2626');
    headGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = '#681414';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawRoundedRect(ctx, -62, -29, 30, 8, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.stroke();

    drawRoundedRect(ctx, -62, 15, 30, 8, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(-62, -5, 30, 7);

    ctx.restore();
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number,
  ): void {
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

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
  }
}
