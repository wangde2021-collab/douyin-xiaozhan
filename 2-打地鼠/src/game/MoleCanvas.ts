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
type MoleKind = 'normal' | 'gold' | 'bomb';
type MoleMood = 'normal' | 'happy' | 'dizzy';

interface HoleSlot {
  holeIdx: number;
  x: number;
  y: number;
  stepTag: number; // marks which step owns this occupant so old waves duck smoothly
  phase: HolePhase;
  rumbleTimer: number;
  pop: number; // 0 -> 1
  stayTimer: number;
  maxStay: number;
  respawnCooldown: number;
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

  // Game state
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
  private hasTappedOnce = false;
  private bombSpawnTimer = 2.4;

  private holes: HoleSlot[] = [];
  private pendingRelocates: PendingRelocate[] = [];
  private activeMallet: MalletSwing | null = null;
  private particles: Particle[] = [];
  private comics: ComicPop[] = [];
  private rings: RingWave[] = [];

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
          respawnCooldown: 0,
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
    if (kind === 'bomb') return 1.55 + Math.random() * 0.45;
    const speedFactor = Math.min(0.65, this.currentLevel * 0.015) + (this.feverTimer > 0 ? 0.2 : 0);
    const base = isCorrect ? 3.55 : 2.95;
    return Math.max(1.75, base - speedFactor + Math.random() * 0.55);
  }

  private loadCurrentStep(instantStart = false): void {
    const target = this.levelPool[this.stepIdx] || this.levelPool[0];
    this.currentQuestion = buildStepQuestion(target, this.cfg.options);
    this.stepTag++;
    const tag = this.stepTag;

    // Clear queued relocates from previous step and tell previous active moles to duck swiftly
    this.pendingRelocates = [];
    for (const h of this.holes) {
      if (h.phase === 'rumble' || h.phase === 'rise' || h.phase === 'up') {
        // Leave crushed/bonked mole to finish squishing down, speed-duck unhit ones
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

    // Pick randomized burrows, prioritizing completely hidden holes first so wave transitions look seamless!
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
        // Hole is still ducking old mole -> queue clean pop right after it ducks!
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

    // 1. Check active visible moles (normal/gold/bomb)
    let hitSlot: HoleSlot | null = null;
    for (const h of this.holes) {
      if ((h.phase !== 'rise' && h.phase !== 'up') || h.pop < 0.2 || h.mood !== 'normal') {
        continue;
      }
      const inPlacard = Math.abs(lx - h.x) <= 60 && ly >= h.y - 45 && ly <= h.y + 8;
      const inHead = Math.abs(lx - h.x) <= 44 && ly >= h.y - 82 && ly <= h.y + 12;
      if (inPlacard || inHead) {
        hitSlot = h;
        break;
      }
    }

    if (hitSlot) {
      this.onWhackHole(hitSlot);
      return;
    }

    // 2. Empty burrow tap -> lively dust & mallet smash without hurting hearts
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

    // Bomb mole trap!
    if (slot.kind === 'bomb') {
      playBombBoom();
      this.attempts++;
      this.combo = 0;
      this.feverTimer = 0;
      this.hearts = Math.max(0, this.hearts - 1);

      slot.mood = 'dizzy';
      slot.flash = 'bad';
      slot.flashTimer = 0.45;
      slot.squash = 1;
      slot.phase = 'duck';

      this.triggerMallet(slot.x, slot.y - 42, 'bad');
      this.hitstopTimer = 0.055;
      this.shakeTimer = 0.34;
      this.shakeAmp = 8;
      this.rings.push({
        x: slot.x,
        y: slot.y - 26,
        r: 14,
        maxR: 78,
        color: '#ef4444',
        life: 0.38,
        maxLife: 0.38,
      });
      this.spawnParticles(slot.x, slot.y - 34, '#ef4444', 12, 'star');
      this.spawnParticles(slot.x, slot.y - 30, '#374151', 10, 'clod');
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
        scale: 1.15,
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

      // Trigger FEVER every 3-combo streak if not already in Fever!
      let startedFeverNow = false;
      if (this.combo >= 3 && this.combo % 3 === 0) {
        if (this.feverTimer <= 0) startedFeverNow = true;
        this.feverTimer = FEVER_DURATION;
      }

      slot.mood = 'happy';
      slot.flash = 'good';
      slot.flashTimer = 0.32;
      slot.squash = 1;
      slot.phase = 'duck';

      this.triggerMallet(slot.x, slot.y - 44, isGold ? 'gold' : 'good');
      this.hitstopTimer = 0.04;
      this.shakeTimer = isGold || startedFeverNow ? 0.16 : 0.08;
      this.shakeAmp = isGold ? 4 : 2.5;

      this.rings.push({
        x: slot.x,
        y: slot.y - 24,
        r: 14,
        maxR: isGold ? 74 : 62,
        color: isGold ? '#f59e0b' : '#22c55e',
        life: 0.34,
        maxLife: 0.34,
      });
      this.spawnParticles(slot.x, slot.y - 36, isGold ? '#facc15' : '#fbbf24', isGold ? 14 : 9, 'star');
      this.spawnParticles(slot.x, slot.y - 28, '#4ade80', 6, 'circle');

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
        vy: -40,
        text: headline,
        sub: subTxt,
        color: isGold || startedFeverNow ? '#ea580c' : '#16a34a',
        stroke: '#ffffff',
        life: 0.82,
        maxLife: 0.82,
        scale: isGold || startedFeverNow ? 1.2 : 1.0,
      });

      if (startedFeverNow) {
        playFeverStart();
        this.ui.showToast('🔥 狂热模式开启！金鼠加倍 +2秒！');
      } else {
        playCorrect(this.combo, this.feverTimer > 0);
      }
      speakWord(slot.word.en);
      this.ui.setFeedbackError('');

      // Continuous arcade flow: immediately advance step without freezing the arena!
      if (this.stepIdx + 1 >= this.cfg.steps) {
        this.syncHud();
        this.finishLevel(true, '过关！');
        return;
      }

      this.stepIdx++;
      this.loadCurrentStep(false);
    } else {
      // Wrong word mole
      this.combo = 0;
      this.feverTimer = 0;
      this.hearts = Math.max(0, this.hearts - 1);

      const target = this.currentQuestion.target;
      if (!this.wrongWords.some((w) => w.en === target.en)) {
        this.wrongWords.push(target);
      }

      slot.mood = 'dizzy';
      slot.flash = 'bad';
      slot.flashTimer = 0.45;
      slot.squash = 0.95;
      slot.phase = 'duck';

      this.triggerMallet(slot.x, slot.y - 44, 'bad');
      this.hitstopTimer = 0.045;
      this.shakeTimer = 0.24;
      this.shakeAmp = 5.5;
      this.rings.push({
        x: slot.x,
        y: slot.y - 24,
        r: 12,
        maxR: 54,
        color: '#ef4444',
        life: 0.32,
        maxLife: 0.32,
      });
      this.spawnParticles(slot.x, slot.y - 30, '#f87171', 8, 'circle');
      this.comics.push({
        x: slot.x,
        y: slot.y - 70,
        vy: -34,
        text: 'MISS!',
        sub: '敲错 ♥-1',
        color: '#dc2626',
        stroke: '#ffffff',
        life: 0.82,
        maxLife: 0.82,
        scale: 1.0,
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
        // Queue replacement decoy mole into another hole so board stays full & energetic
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
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = shape === 'clod' ? 35 + Math.random() * 65 : 55 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        r: shape === 'star' ? 5.5 + Math.random() * 3.5 : 3 + Math.random() * 3,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.65,
        color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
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

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      // Still animate particles/mallet cleanly during hitstop; only pause game timers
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
        // Countdown timer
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

        // Fever timer
        if (this.feverTimer > 0) {
          this.feverTimer = Math.max(0, this.feverTimer - dt);
          const fSec = Math.ceil(this.feverTimer);
          if (fSec !== this.lastFeverHudSec || this.feverTimer === 0) {
            this.lastFeverHudSec = fSec;
            this.syncHud();
          }
        }

        // Occasional Trickster Bomb Mole on spare burrows!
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

      // Process pending relocations into free burrows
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

      // Update each burrow's arcade state machine independently
      for (const h of this.holes) {
        if (h.phase === 'rumble') {
          h.rumbleTimer -= dt;
          // Emit small dirt puff particles occasionally while rumbling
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
          if (h.pop >= 1) {
            h.phase = 'up';
          }
        } else if (h.phase === 'up') {
          h.stayTimer -= dt;
          if (h.stayTimer <= 0) {
            // Time's up for this mole — duck and re-emerge in a different hole!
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

    // Draw 3 rows back-to-front so overlapping depth looks solid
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

    // Particles (dirt clods, circles, spinning stars)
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

    // Comic impact popups ("POW!", "GOLD ×2!", "FEVER!!")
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

    // Resting or swinging Arcade Mallet
    this.drawMalletSystem(ctx);

    // Arcade cabinet wooden bezel + chasing marquee bulbs on top
    this.drawArcadeBezel(ctx);

    // First-play quick cue at bottom before first tap
    if (!this.hasTappedOnce && this.currentLevel === 1 && this.stepIdx === 0) {
      const pulse = 0.88 + Math.sin(this.animTime * 5) * 0.12;
      ctx.save();
      ctx.globalAlpha = pulse;
      drawRoundedRect(ctx, 108, 524, 204, 24, 12);
      ctx.fillStyle = 'rgba(36, 48, 74, 0.82)';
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

    // Sky (shifts to warm sunset gold during Fever Mode!)
    const sky = ctx.createLinearGradient(0, 0, 0, 195);
    if (isFever) {
      sky.addColorStop(0, '#ffd470');
      sky.addColorStop(0.65, '#ffedb3');
      sky.addColorStop(1, '#fff8dc');
    } else {
      sky.addColorStop(0, '#9be0ff');
      sky.addColorStop(0.65, '#d8f4ff');
      sky.addColorStop(1, '#f4fbe8');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, 200);

    // Sun
    const sunPulse = Math.sin(this.animTime * 2.2) * 3;
    ctx.save();
    const sunGlow = ctx.createRadialGradient(356, 56, 12, 356, 56, 48 + sunPulse);
    sunGlow.addColorStop(0, 'rgba(255, 224, 115, 0.95)');
    sunGlow.addColorStop(0.55, 'rgba(255, 214, 102, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(356, 56, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(356, 56, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(352, 52, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clouds
    const c1 = ((this.animTime * 11) % (LOGICAL_W + 120)) - 60;
    const c2 = ((this.animTime * 7 + 210) % (LOGICAL_W + 120)) - 60;
    this.drawCloud(ctx, c1, 56, 0.9);
    this.drawCloud(ctx, c2, 88, 0.72);

    // Hills
    ctx.fillStyle = isFever ? '#c8ea7a' : '#b9e88a';
    ctx.beginPath();
    ctx.moveTo(0, 185);
    ctx.quadraticCurveTo(95, 132, 215, 168);
    ctx.quadraticCurveTo(330, 126, 420, 166);
    ctx.lineTo(420, 200);
    ctx.lineTo(0, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isFever ? '#addc60' : '#9fdb6d';
    ctx.beginPath();
    ctx.moveTo(0, 192);
    ctx.quadraticCurveTo(130, 148, 250, 178);
    ctx.quadraticCurveTo(355, 152, 420, 180);
    ctx.lineTo(420, 202);
    ctx.lineTo(0, 202);
    ctx.closePath();
    ctx.fill();

    // Wooden fence
    ctx.fillStyle = '#e7b97c';
    ctx.fillRect(0, 173, LOGICAL_W, 5);
    ctx.fillRect(0, 185, LOGICAL_W, 5);
    for (let fx = 16; fx < LOGICAL_W; fx += 38) {
      drawRoundedRect(ctx, fx, 162, 11, 32, 4);
      ctx.fillStyle = '#f8dcb4';
      ctx.fill();
      ctx.strokeStyle = '#d39f5e';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Meadow playfield
    const grass = ctx.createLinearGradient(0, 190, 0, LOGICAL_H);
    grass.addColorStop(0, isFever ? '#a4e65d' : '#8dd85c');
    grass.addColorStop(0.45, isFever ? '#89d449' : '#72c54a');
    grass.addColorStop(1, '#58ad3a');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 190, LOGICAL_W, LOGICAL_H - 190);

    ctx.fillStyle = '#b4f07a';
    ctx.fillRect(0, 188, LOGICAL_W, 5);

    ctx.strokeStyle = '#4e9c33';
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

  private drawArcadeBezel(ctx: CanvasRenderingContext2D): void {
    const isFever = this.feverTimer > 0;
    // Wooden cabinet tray inner border
    ctx.save();
    ctx.strokeStyle = isFever ? '#f59e0b' : '#9c5a24';
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.strokeStyle = isFever ? '#fde047' : '#d89b56';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, LOGICAL_W - 12, LOGICAL_H - 12);

    // Top arcade marquee bar with 9 glowing lights!
    drawRoundedRect(ctx, 74, 6, 272, 24, 12);
    ctx.fillStyle = isFever ? '#dc2626' : '#6c3b1b';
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
          : '#9a5b2c';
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
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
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

    ctx.fillStyle = 'rgba(42, 95, 26, 0.28)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 8, 52, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Recessed dirt rim
    ctx.fillStyle = '#a47041';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 4, 48, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep dark burrow
    const holeGrad = ctx.createRadialGradient(hx, hy + 4, 6, hx, hy + 5, 44);
    holeGrad.addColorStop(0, '#24140a');
    holeGrad.addColorStop(1, '#4b2f1c');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 5, 42, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shaking dirt clod mound warning right before pop-up!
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
    const offsetY = (1 - p) * 80;

    // Lively bobbing + warning sweat jitter when about to duck!
    const bob = slot.phase === 'up' && slot.mood === 'normal' ? Math.sin(this.animTime * 7 + slot.holeIdx) * 2.2 : 0;
    const urgentWarn = slot.phase === 'up' && slot.stayTimer <= 0.7 && slot.mood === 'normal';
    const warnShake = urgentWarn ? Math.sin(this.animTime * 52) * 2.3 : 0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(hx - 64, hy - 125, 128, 134);
    ctx.clip();

    ctx.translate(hx + warnShake, hy + offsetY + bob);

    const sqX = 1 + slot.squash * 0.22;
    const sqY = 1 - slot.squash * 0.28;
    ctx.scale(sqX, sqY);

    const isGold = slot.kind === 'gold';
    const isBomb = slot.kind === 'bomb';

    // Golden sparkle halo behind Gold Mole
    if (isGold) {
      ctx.save();
      ctx.globalAlpha = 0.45 + Math.sin(this.animTime * 10) * 0.2;
      const glow = ctx.createRadialGradient(0, -45, 8, 0, -45, 52);
      glow.addColorStop(0, '#fef08a');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -45, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Wiggling Ears
    const earWiggle = slot.mood === 'normal' ? Math.sin(this.animTime * 9 + slot.holeIdx) * 1.4 : 0;
    const earOuter = isGold ? '#d97706' : isBomb ? '#4b5563' : '#995c34';
    const earInner = isGold ? '#fef08a' : isBomb ? '#fca5a5' : '#f5a99c';
    for (const ex of [-24, 24]) {
      ctx.fillStyle = earOuter;
      ctx.beginPath();
      ctx.arc(ex, -58 + earWiggle, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = earInner;
      ctx.beginPath();
      ctx.arc(ex, -58 + earWiggle, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Body + head
    const bodyGrad = ctx.createLinearGradient(0, -68, 0, 18);
    if (isGold) {
      bodyGrad.addColorStop(0, '#fde047');
      bodyGrad.addColorStop(0.55, '#f59e0b');
      bodyGrad.addColorStop(1, '#b45309');
    } else if (isBomb) {
      bodyGrad.addColorStop(0, '#6b7280');
      bodyGrad.addColorStop(0.55, '#4b5563');
      bodyGrad.addColorStop(1, '#1f2937');
    } else {
      bodyGrad.addColorStop(0, '#c68352');
      bodyGrad.addColorStop(0.55, '#a7663a');
      bodyGrad.addColorStop(1, '#7f4825');
    }
    ctx.fillStyle = bodyGrad;
    drawRoundedRect(ctx, -33, -67, 66, 86, 32);
    ctx.fill();
    ctx.strokeStyle = isGold ? '#92400e' : isBomb ? '#111827' : '#6c3b1b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Red danger bandana for Bomb Mole OR Golden Crown for Gold Mole
    if (isGold) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -64);
      ctx.lineTo(-17, -79);
      ctx.lineTo(-6, -71);
      ctx.lineTo(0, -82);
      ctx.lineTo(6, -71);
      ctx.lineTo(17, -79);
      ctx.lineTo(14, -64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -69, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (isBomb) {
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, -31, -65, 62, 12, 6);
      ctx.fill();
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Muzzle patch
    ctx.fillStyle = isGold ? '#fef9c3' : isBomb ? '#d1d5db' : '#f6dfc2';
    ctx.beginPath();
    ctx.ellipse(0, -34, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheeks
    ctx.fillStyle = isBomb ? 'rgba(239, 68, 68, 0.55)' : 'rgba(255, 130, 124, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-20, -40, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(20, -40, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyes
    const lookX = slot.mood === 'normal' ? Math.sin(this.animTime * 2.8 + slot.holeIdx) * 1.4 : 0;
    if (slot.mood === 'happy') {
      ctx.strokeStyle = '#24304a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const ex of [-13, 13]) {
        ctx.beginPath();
        ctx.arc(ex, -46, 4.5, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else if (slot.mood === 'dizzy') {
      ctx.strokeStyle = '#24304a';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const ex of [-13, 13]) {
        ctx.beginPath();
        ctx.moveTo(ex - 4, -50);
        ctx.lineTo(ex + 4, -42);
        ctx.moveTo(ex + 4, -50);
        ctx.lineTo(ex - 4, -42);
        ctx.stroke();
      }
    } else if (slot.blinkDur > 0) {
      ctx.strokeStyle = '#24304a';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const ex of [-13, 13]) {
        ctx.beginPath();
        ctx.moveTo(ex - 4.5, -46);
        ctx.lineTo(ex + 4.5, -46);
        ctx.stroke();
      }
    } else {
      for (const ex of [-13, 13]) {
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.arc(ex + lookX, -46, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookX - 1.4, -47.6, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Angry brows on Bomb Mole
    if (isBomb && slot.mood === 'normal') {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-19, -52);
      ctx.lineTo(-8, -49);
      ctx.moveTo(19, -52);
      ctx.lineTo(8, -49);
      ctx.stroke();
    }

    // Cute nose + grin + tiny tooth
    ctx.fillStyle = isBomb ? '#dc2626' : '#ef6f73';
    ctx.beginPath();
    ctx.ellipse(0, -39, 5.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6c3b1b';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -33);
    ctx.quadraticCurveTo(0, -29.5, 5, -33);
    ctx.stroke();

    // Cute buck tooth
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2.2, -31.5, 4.4, 3);

    // Urgent sweat drop when about to duck!
    if (urgentWarn) {
      const dropY = -56 + ((this.animTime * 22) % 8);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(24, dropY, 3.2, 0, Math.PI * 2);
      ctx.moveTo(21, dropY);
      ctx.lineTo(24, dropY - 6);
      ctx.lineTo(27, dropY);
      ctx.fill();
    }

    // Dizzy spinning stars over head when whacked wrong!
    if (slot.mood === 'dizzy') {
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 3; i++) {
        const a = this.animTime * 11 + (i * Math.PI * 2) / 3;
        this.drawStar(ctx, Math.cos(a) * 18, -71 + Math.sin(a) * 4, 5, 4.5, 2);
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
    ctx.strokeStyle = '#8b5a2f';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 6.5, 44, 13.5, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#6bc047';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 13, 49, 10, 0, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = '#82d45a';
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
    const offsetY = (1 - p) * 80;
    const bob = slot.phase === 'up' && slot.mood === 'normal' ? Math.sin(this.animTime * 7 + slot.holeIdx) * 2.2 : 0;
    const urgentWarn = slot.phase === 'up' && slot.stayTimer <= 0.7 && slot.mood === 'normal';
    const warnShake = urgentWarn ? Math.sin(this.animTime * 52) * 2.3 : 0;
    const alpha = clamp((slot.pop - 0.08) / 0.22, 0, 1);

    const w = 112;
    const h = 38;
    const cx = slot.x + warnShake;
    const cy = slot.y - 18 + offsetY + bob;
    const px = cx - w / 2;
    const py = cy - h / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Bomb mole holds an actual cartoon round bomb with sparking fuse right in front!
    if (slot.kind === 'bomb') {
      drawRoundedRect(ctx, px + 8, py + 3, w - 16, h, 12);
      ctx.fillStyle = '#991b1b';
      ctx.fill();

      drawRoundedRect(ctx, px + 8, py, w - 16, h, 12);
      ctx.fillStyle = '#fef2f2';
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Fuse spark pulsing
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

    // Tiny rounded paws gripping placard
    ctx.fillStyle = isGold ? '#d97706' : '#9e5d33';
    for (const pawX of [cx - 38, cx + 38]) {
      ctx.beginPath();
      ctx.ellipse(pawX, py + 3, 7.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isGold ? '#92400e' : '#6c3b1b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 3D bottom bevel shadow
    drawRoundedRect(ctx, px, py + 3, w, h, 12);
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#16a34a'
        : slot.flash === 'bad'
          ? '#dc2626'
          : isGold
            ? '#d97706'
            : '#d6b88e';
    ctx.fill();

    // Main placard face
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
            : '#7d5432';
    ctx.lineWidth = isGold ? 2.4 : 2;
    ctx.stroke();

    // Small ×2 badge on top-right of Gold Mole placard
    if (isGold && slot.flash === 'none') {
      drawRoundedRect(ctx, px + w - 26, py - 8, 28, 14, 7);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.font = '900 9.5px "Nunito",sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2 +2s', px + w - 12, py - 1);
    }

    const text = slot.label;
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#15803d'
        : slot.flash === 'bad'
          ? '#b91c1c'
          : isGold
            ? '#92400e'
            : '#24304a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const hasCjk = /[\u4e00-\u9fa5]/.test(text);
    if (hasCjk) {
      if (text.length <= 5) {
        ctx.font = '800 15px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(text, cx, cy + 0.5, w - 10);
      } else if (text.length <= 7) {
        ctx.font = '800 13px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(text, cx, cy + 0.5, w - 8);
      } else {
        const mid = Math.ceil(text.length / 2);
        const l1 = text.slice(0, mid);
        const l2 = text.slice(mid);
        ctx.font = '800 12px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(l1, cx, cy - 6.5, w - 10);
        ctx.fillText(l2, cx, cy + 7.5, w - 10);
      }
    } else {
      const fs = text.length > 9 ? 13 : text.length > 7 ? 15 : 16.5;
      ctx.font = `800 ${fs}px "Nunito","PingFang SC",sans-serif`;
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
        // Ultra-fast arcade whip down onto head!
        const k = t / 0.18;
        angle = 0.72 + (-0.58 - 0.72) * (k * k);
        scale = 1.15 - k * 0.08;
      } else if (t < 0.42) {
        // Crisp squash rebound
        const k = (t - 0.18) / 0.24;
        angle = -0.58 + 0.34 * Math.sin(k * Math.PI * 0.5);
      } else {
        // Hold steady then lift gently back toward idle
        const k = (t - 0.42) / 0.58;
        angle = -0.24 + k * 0.45;
        scale = 1.07 - k * 0.12;
      }

      const pivotX = mal.targetX + 46;
      const pivotY = mal.targetY + 8;

      // Speed swoosh arc during strike!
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

    // Idle hovering toy mallet ready in bottom-right arcade tray!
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

    // Handle
    drawRoundedRect(ctx, -50, -5.5, 62, 11, 5.5);
    ctx.fillStyle = '#f5cfa0';
    ctx.fill();
    ctx.strokeStyle = '#7c3f12';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Grip pommel
    drawRoundedRect(ctx, 4, -7.5, 11, 15, 4.5);
    ctx.fillStyle = dangerRed ? '#dc2626' : '#ef4444';
    ctx.fill();
    ctx.stroke();

    // Big 3D chunky toy mallet cylinder head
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

    // Soft padded cream strike caps
    drawRoundedRect(ctx, -62, -29, 30, 8, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.stroke();

    drawRoundedRect(ctx, -62, 15, 30, 8, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.stroke();

    // Yellow arcade star stripe around center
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
