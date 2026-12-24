import { MAX_HEARTS } from '../config';
import { platform } from '../platform';
import {
  isBgmMuted,
  isMuted,
  playCorrect,
  playFail,
  playLevelClear,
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

// 宽裕 3×3 洞口间距，确保每行地鼠牌子绝不被下方洞口遮挡，也绝不和上方行洞沿重叠
const COLS = [76, 210, 344];
const ROWS = [256, 368, 480];

const STORAGE_LEVEL = 'mole_level_v1';
const STORAGE_SCORE = 'mole_score_v1';
const STORAGE_MUTED = 'mole_muted_v1';
const STORAGE_BGM_MUTED = 'mole_bgm_muted_v1';
const STORAGE_PROGRESS = 'mole_tier_progress_v1';

type MoleMood = 'normal' | 'happy' | 'dizzy';

interface MoleSlot {
  holeIdx: number;
  x: number;
  y: number;
  active: boolean;
  pop: number; // 0 (hidden) -> 1 (fully popped)
  targetPop: number;
  delay: number; // stagger entrance
  squash: number; // impact compression 0..1
  blinkTimer: number;
  blinkDur: number;
  mood: MoleMood;
  flash: 'none' | 'good' | 'bad';
  flashTimer: number;
  label: string;
  isCorrect: boolean;
  word: WordEntry | null;
}

interface MalletAnim {
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  hitKind: 'good' | 'bad' | 'empty';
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
  star: boolean;
}

interface Floater {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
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
  private stepIdx = 0; // 0-based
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

  private paused = false;
  private ended = false;
  private transitionLock = false;
  private stepAdvanceTimer = 0;
  private shuffleTimer = 0;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private hasTappedOnce = false;

  private moles: MoleSlot[] = [];
  private mallets: MalletAnim[] = [];
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private rings: RingWave[] = [];

  // Static meadow decorations
  private readonly daisies = [
    { x: 38, y: 204, s: 0.9 },
    { x: 146, y: 210, s: 0.78 },
    { x: 274, y: 206, s: 0.85 },
    { x: 388, y: 212, s: 0.9 },
    { x: 142, y: 318, s: 0.82 },
    { x: 278, y: 322, s: 0.8 },
    { x: 32, y: 424, s: 0.85 },
    { x: 144, y: 432, s: 0.76 },
    { x: 278, y: 426, s: 0.84 },
    { x: 392, y: 436, s: 0.8 },
    { x: 145, y: 536, s: 0.88 },
    { x: 276, y: 538, s: 0.84 },
  ];

  private readonly tufts = [
    { x: 28, y: 222 },
    { x: 138, y: 282 },
    { x: 284, y: 274 },
    { x: 392, y: 236 },
    { x: 36, y: 342 },
    { x: 144, y: 398 },
    { x: 274, y: 394 },
    { x: 394, y: 356 },
    { x: 26, y: 518 },
    { x: 140, y: 512 },
    { x: 282, y: 516 },
    { x: 394, y: 510 },
  ];

  constructor(mountEl: HTMLElement) {
    // Load persisted preferences & progress
    const savedMuted = platform.getItem<boolean>(STORAGE_MUTED, false);
    const savedBgmMuted = platform.getItem<boolean>(STORAGE_BGM_MUTED, false);
    setMuted(savedMuted);
    setBgmMuted(savedBgmMuted);

    const savedLv = clamp(platform.getItem<number>(STORAGE_LEVEL, 1), 1, TOTAL_LEVELS);
    this.currentLevel = savedLv;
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
            title: `英文打地鼠 · ${meta.shortName}第${this.currentLevel}关`,
            text: `我在抖音小站「英文打地鼠」${meta.name}第${this.currentLevel}关拿了 ${this.score} 分，准确率 ${acc}%！快来挑战手速和词汇量！`,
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
    this.moles = [];
    for (let r = 0; r < ROWS.length; r++) {
      for (let c = 0; c < COLS.length; c++) {
        const idx = r * 3 + c;
        this.moles.push({
          holeIdx: idx,
          x: COLS[c],
          y: ROWS[r],
          active: false,
          pop: 0,
          targetPop: 0,
          delay: 0,
          squash: 0,
          blinkTimer: 1.2 + Math.random() * 2.8,
          blinkDur: 0,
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
      if (this.paused || this.ended || this.transitionLock) return;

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

    // Save progress
    platform.setItem(STORAGE_LEVEL, this.currentLevel);
    if (this.currentLevel > (this.tierProgress[this.cfg.tier] ?? meta.startLevel)) {
      this.tierProgress[this.cfg.tier] = this.currentLevel;
      platform.setItem(STORAGE_PROGRESS, this.tierProgress);
    }

    this.levelPool = buildLevelPool(this.cfg.tier, this.cfg.steps, this.currentLevel);
    this.stepIdx = 0;
    this.hearts = MAX_HEARTS;
    this.combo = 0;
    this.maxCombo = 0;
    this.hits = 0;
    this.attempts = 0;
    this.wrongWords = [];
    this.timeRemaining = this.cfg.timeLimitSec;
    this.lastTickSec = -1;
    this.paused = false;
    this.ended = false;
    this.transitionLock = false;
    this.stepAdvanceTimer = 0;
    this.mallets = [];
    this.particles = [];
    this.floaters = [];
    this.rings = [];

    this.ui.closeModal();
    this.ui.setFeedbackError('');
    this.loadCurrentStep();
    this.syncHud();
  }

  private loadCurrentStep(): void {
    const target = this.levelPool[this.stepIdx] || this.levelPool[0];
    this.currentQuestion = buildStepQuestion(target, this.cfg.options);
    this.transitionLock = false;
    this.stepAdvanceTimer = 0;
    this.shuffleTimer = this.computeReshuffleInterval();

    const meta = getTierMeta(this.cfg.tier);
    this.ui.setFeedbackError('');
    this.ui.setPrompt({
      mode: this.currentQuestion.mode,
      promptText: this.currentQuestion.promptText,
      promptSub: this.currentQuestion.promptSub,
      unitTag: target.tag,
      step: this.stepIdx + 1,
      totalSteps: this.cfg.steps,
      tierName: meta.shortName,
    });

    // Clear all holes and pop active word moles in randomized burrows
    for (const m of this.moles) {
      m.active = false;
      m.pop = 0;
      m.targetPop = 0;
      m.squash = 0;
      m.mood = 'normal';
      m.flash = 'none';
      m.flashTimer = 0;
      m.word = null;
      m.label = '';
      m.isCorrect = false;
    }

    const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    this.currentQuestion.options.forEach((opt, idx) => {
      const holeIdx = indices[idx];
      const slot = this.moles[holeIdx];
      slot.active = true;
      slot.pop = 0.02;
      slot.targetPop = 1;
      slot.delay = idx * 0.045;
      slot.mood = 'normal';
      slot.flash = 'none';
      slot.flashTimer = 0;
      slot.squash = 0;
      slot.label = opt.label;
      slot.isCorrect = opt.isCorrect;
      slot.word = opt.word;
    });

    if (this.currentQuestion.mode === 'en2zh') {
      speakWord(this.currentQuestion.target.en);
    }
    this.syncHud();
  }

  private computeReshuffleInterval(): number {
    // Gentle cadence so players have time to read English/Chinese cards while meadow stays lively
    return Math.max(2.15, 2.85 - Math.min(this.currentLevel, 50) * 0.012);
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
    });
  }

  private handleTap(lx: number, ly: number): void {
    this.hasTappedOnce = true;

    // 1. Prioritize active moles (check placard box + mole head area)
    let hitMole: MoleSlot | null = null;
    for (const m of this.moles) {
      if (!m.active || m.pop < 0.18 || m.mood !== 'normal') continue;
      // Placard center (m.x, m.y - 20) sized 112x38 + mole head above (m.y - 72 .. m.y + 8)
      const inPlacard =
        Math.abs(lx - m.x) <= 60 && ly >= m.y - 44 && ly <= m.y + 6;
      const inHead =
        Math.abs(lx - m.x) <= 44 && ly >= m.y - 78 && ly <= m.y + 12;
      if (inPlacard || inHead) {
        hitMole = m;
        break;
      }
    }

    if (hitMole && hitMole.word) {
      this.onWhackMole(hitMole);
      return;
    }

    // 2. Otherwise check if tapped an empty burrow (dust feedback + mallet swing, no penalty)
    for (const m of this.moles) {
      const dx = (lx - m.x) / 52;
      const dy = (ly - (m.y + 2)) / 26;
      if (dx * dx + dy * dy <= 1.2) {
        playWhack();
        this.spawnMallet(m.x, m.y - 8, 'empty');
        this.spawnParticles(m.x, m.y + 2, '#d8c29d', 6, false);
        return;
      }
    }
  }

  private onWhackMole(mole: MoleSlot): void {
    if (!this.currentQuestion || !mole.word) return;

    playWhack();
    this.attempts++;

    if (mole.isCorrect) {
      this.hits++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const pts = 100 + (this.combo - 1) * 25;
      this.score += pts;
      platform.setItem(STORAGE_SCORE, this.score);

      mole.mood = 'happy';
      mole.flash = 'good';
      mole.flashTimer = 0.45;
      mole.squash = 1;

      this.spawnMallet(mole.x, mole.y - 44, 'good');
      this.rings.push({
        x: mole.x,
        y: mole.y - 24,
        r: 14,
        maxR: 62,
        color: '#f59e0b',
        life: 0.36,
        maxLife: 0.36,
      });
      this.spawnParticles(mole.x, mole.y - 34, '#fbbf24', 10, true);
      this.spawnParticles(mole.x, mole.y - 28, '#4ade80', 6, false);
      this.floaters.push({
        x: mole.x,
        y: mole.y - 68,
        vy: -42,
        text: this.combo >= 2 ? `+${pts} 连击×${this.combo}` : `+${pts}`,
        color: '#ea580c',
        life: 0.8,
        maxLife: 0.8,
      });

      playCorrect(this.combo);
      speakWord(mole.word.en);
      this.ui.setFeedbackError('');
      this.syncHud();

      if (this.combo > 0 && this.combo % 5 === 0) {
        this.ui.showToast(`🔥 ${this.combo} 连击！手速飞快`);
      }

      // Lock input briefly to showcase whack + advance
      this.transitionLock = true;
      this.stepAdvanceTimer = 0.36;
    } else {
      // Wrong mole whacked
      this.combo = 0;
      this.hearts = Math.max(0, this.hearts - 1);

      const target = this.currentQuestion.target;
      if (!this.wrongWords.some((w) => w.en === target.en)) {
        this.wrongWords.push(target);
      }

      mole.mood = 'dizzy';
      mole.flash = 'bad';
      mole.flashTimer = 0.55;
      mole.squash = 0.9;

      this.spawnMallet(mole.x, mole.y - 44, 'bad');
      this.rings.push({
        x: mole.x,
        y: mole.y - 24,
        r: 12,
        maxR: 54,
        color: '#ef4444',
        life: 0.34,
        maxLife: 0.34,
      });
      this.spawnParticles(mole.x, mole.y - 30, '#f87171', 8, false);
      this.floaters.push({
        x: mole.x,
        y: mole.y - 68,
        vy: -36,
        text: '敲错啦 ♥-1',
        color: '#dc2626',
        life: 0.85,
        maxLife: 0.85,
      });

      this.shakeTimer = 0.25;
      this.shakeAmp = 5;
      playWrong();
      platform.vibrate(45);

      this.ui.setFeedbackError(
        `误敲「${mole.word.en} (${mole.word.zh})」 · 正确：${target.en} (${target.fullZh})`,
      );
      this.syncHud();

      if (this.hearts <= 0) {
        this.transitionLock = true;
        this.stepAdvanceTimer = 0.45;
      } else {
        // After brief dizzy animation, duck this decoy and pop a fresh decoy elsewhere
        window.setTimeout(() => {
          if (this.ended || this.transitionLock) return;
          this.replaceDecoyMole(mole);
        }, 420);
      }
    }
  }

  private replaceDecoyMole(oldMole: MoleSlot): void {
    if (!this.currentQuestion) return;
    oldMole.active = false;
    oldMole.targetPop = 0;

    const exclude = new Set<string>([this.currentQuestion.target.en]);
    for (const m of this.moles) {
      if (m.active && m.word) exclude.add(m.word.en);
    }
    const freshWord = pickReplacementWord(this.cfg.tier, exclude);
    const label = this.currentQuestion.mode === 'en2zh' ? freshWord.zh : freshWord.en;

    const freeHoles = this.moles.filter((m) => !m.active && m.holeIdx !== oldMole.holeIdx);
    const nextSlot =
      freeHoles.length > 0
        ? freeHoles[Math.floor(Math.random() * freeHoles.length)]
        : oldMole;

    nextSlot.active = true;
    nextSlot.pop = 0.02;
    nextSlot.targetPop = 1;
    nextSlot.delay = 0.06;
    nextSlot.squash = 0;
    nextSlot.mood = 'normal';
    nextSlot.flash = 'none';
    nextSlot.flashTimer = 0;
    nextSlot.word = freshWord;
    nextSlot.label =
      this.currentQuestion.mode === 'zh2en' && freshWord.en.length > 11
        ? this.currentQuestion.target.en === freshWord.en
          ? freshWord.en
          : freshWord.en.slice(0, 10) + '…'
        : label;
    nextSlot.isCorrect = false;
  }

  private hopSomeMoles(): void {
    if (this.ended || this.transitionLock || this.paused) return;
    const activeNormal = this.moles.filter((m) => m.active && m.mood === 'normal' && m.pop > 0.8);
    const emptySlots = this.moles.filter((m) => !m.active && m.pop < 0.08);
    if (activeNormal.length === 0 || emptySlots.length === 0) return;

    // Move 1 mole (never permanently hiding the correct answer—just relocate it smoothly)
    const mover = activeNormal[Math.floor(Math.random() * activeNormal.length)];
    const dest = emptySlots[Math.floor(Math.random() * emptySlots.length)];

    dest.active = true;
    dest.pop = 0.02;
    dest.targetPop = 1;
    dest.delay = 0.14;
    dest.squash = 0;
    dest.mood = 'normal';
    dest.flash = 'none';
    dest.flashTimer = 0;
    dest.word = mover.word;
    dest.label = mover.label;
    dest.isCorrect = mover.isCorrect;

    mover.active = false;
    mover.targetPop = 0;
    mover.word = null;
  }

  private spawnMallet(x: number, y: number, hitKind: 'good' | 'bad' | 'empty'): void {
    this.mallets.push({
      x,
      y,
      elapsed: 0,
      duration: 0.34,
      hitKind,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    star: boolean,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 45 + Math.random() * 95;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        r: star ? 5 + Math.random() * 3.5 : 3 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.65,
        color,
        star,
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

    if (!this.paused && !this.ended) {
      if (this.transitionLock) {
        this.stepAdvanceTimer -= dt;
        if (this.stepAdvanceTimer <= 0) {
          this.transitionLock = false;
          if (this.hearts <= 0) {
            this.finishLevel(false, '爱心用光啦！');
            return;
          }
          if (this.stepIdx + 1 >= this.cfg.steps) {
            this.finishLevel(true, '过关！');
            return;
          }
          this.stepIdx++;
          this.loadCurrentStep();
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

        // Periodic burrow hop to keep the meadow dynamic
        this.shuffleTimer -= dt;
        if (this.shuffleTimer <= 0) {
          this.shuffleTimer = this.computeReshuffleInterval();
          this.hopSomeMoles();
        }
      }
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Update moles
    for (const m of this.moles) {
      if (m.delay > 0) {
        m.delay = Math.max(0, m.delay - dt);
        continue;
      }
      const speed = m.targetPop > m.pop ? 5.6 : 6.4;
      if (m.pop < m.targetPop) {
        m.pop = Math.min(m.targetPop, m.pop + speed * dt);
      } else if (m.pop > m.targetPop) {
        m.pop = Math.max(m.targetPop, m.pop - speed * dt);
      }

      if (m.squash > 0) {
        m.squash = Math.max(0, m.squash - dt * 4.5);
      }
      if (m.flashTimer > 0) {
        m.flashTimer = Math.max(0, m.flashTimer - dt);
        if (m.flashTimer <= 0) m.flash = 'none';
      }

      // Natural blinking
      if (m.active && m.mood === 'normal') {
        if (m.blinkDur > 0) {
          m.blinkDur -= dt;
        } else {
          m.blinkTimer -= dt;
          if (m.blinkTimer <= 0) {
            m.blinkDur = 0.13;
            m.blinkTimer = 2.0 + Math.random() * 3.0;
          }
        }
      }
    }

    // Update mallet swings
    for (let i = this.mallets.length - 1; i >= 0; i--) {
      this.mallets[i].elapsed += dt;
      if (this.mallets[i].elapsed >= this.mallets[i].duration) {
        this.mallets.splice(i, 1);
      }
    }

    // Update rings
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

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      } else {
        p.vy += 240 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    // Update floaters
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const fl = this.floaters[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        this.floaters.splice(i, 1);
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

    // Uniform scale filling logical 420x560 nicely
    const scaleX = cw / LOGICAL_W;
    const scaleY = ch / LOGICAL_H;
    ctx.scale(scaleX, scaleY);

    if (this.shakeTimer > 0) {
      const ox = (Math.random() - 0.5) * this.shakeAmp * 2;
      const oy = (Math.random() - 0.5) * this.shakeAmp;
      ctx.translate(ox, oy);
    }

    this.drawSkyAndMeadow(ctx);

    // Draw burrows & moles row by row (top row -> bottom row) for proper depth sorting
    for (let r = 0; r < ROWS.length; r++) {
      for (let c = 0; c < COLS.length; c++) {
        const slot = this.moles[r * 3 + c];
        this.drawHoleBack(ctx, slot.x, slot.y);
      }
      for (let c = 0; c < COLS.length; c++) {
        const slot = this.moles[r * 3 + c];
        if (slot.pop > 0.01 && slot.word) {
          this.drawMoleBodyClipped(ctx, slot);
        }
      }
      for (let c = 0; c < COLS.length; c++) {
        const slot = this.moles[r * 3 + c];
        this.drawHoleFrontLip(ctx, slot.x, slot.y);
      }
      // Draw paws + word placard AFTER the front grass lip so text is NEVER clipped!
      for (let c = 0; c < COLS.length; c++) {
        const slot = this.moles[r * 3 + c];
        if (slot.pop > 0.08 && slot.word) {
          this.drawMolePlacard(ctx, slot);
        }
      }
    }

    // Impact rings
    for (const rw of this.rings) {
      const alpha = clamp(rw.life / rw.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = rw.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(rw.x, rw.y, rw.r, rw.r * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.star) {
        this.drawStar(ctx, p.x, p.y, 5, p.r, p.r * 0.45);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Wooden mallet animations
    for (const mal of this.mallets) {
      this.drawMallet(ctx, mal);
    }

    // Floating score/feedback popups
    for (const fl of this.floaters) {
      const alpha = clamp(fl.life / fl.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 17px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    // Subtle first-play guide pill on bottom-most margin before first tap
    if (!this.hasTappedOnce && this.currentLevel === 1 && this.stepIdx === 0) {
      const pulse = 0.85 + Math.sin(this.animTime * 4.2) * 0.15;
      ctx.save();
      ctx.globalAlpha = pulse;
      drawRoundedRect(ctx, 118, 528, 184, 24, 12);
      ctx.fillStyle = 'rgba(36, 48, 74, 0.78)';
      ctx.fill();
      ctx.font = '700 12px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = '#fffaf0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆 看上方提示，敲对应地鼠', LOGICAL_W / 2, 540);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSkyAndMeadow(ctx: CanvasRenderingContext2D): void {
    // 1. Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 195);
    sky.addColorStop(0, '#9be0ff');
    sky.addColorStop(0.65, '#d8f4ff');
    sky.addColorStop(1, '#f4fbe8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, 200);

    // 2. Warm sun
    const sunPulse = Math.sin(this.animTime * 1.8) * 2.5;
    ctx.save();
    const sunGlow = ctx.createRadialGradient(358, 54, 12, 358, 54, 48 + sunPulse);
    sunGlow.addColorStop(0, 'rgba(255, 224, 115, 0.95)');
    sunGlow.addColorStop(0.55, 'rgba(255, 214, 102, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(358, 54, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(358, 54, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(354, 50, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Soft drifting clouds
    const c1 = ((this.animTime * 8) % (LOGICAL_W + 120)) - 60;
    const c2 = ((this.animTime * 5 + 210) % (LOGICAL_W + 120)) - 60;
    this.drawCloud(ctx, c1, 52, 0.92);
    this.drawCloud(ctx, c2, 86, 0.72);

    // 4. Distant soft hills
    ctx.fillStyle = '#b9e88a';
    ctx.beginPath();
    ctx.moveTo(0, 185);
    ctx.quadraticCurveTo(95, 130, 215, 168);
    ctx.quadraticCurveTo(330, 124, 420, 166);
    ctx.lineTo(420, 200);
    ctx.lineTo(0, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#9fdb6d';
    ctx.beginPath();
    ctx.moveTo(0, 192);
    ctx.quadraticCurveTo(130, 148, 250, 178);
    ctx.quadraticCurveTo(355, 152, 420, 180);
    ctx.lineTo(420, 202);
    ctx.lineTo(0, 202);
    ctx.closePath();
    ctx.fill();

    // 5. Cute cream wooden meadow fence behind row 0
    ctx.fillStyle = '#e7b97c';
    ctx.fillRect(0, 173, LOGICAL_W, 5);
    ctx.fillRect(0, 185, LOGICAL_W, 5);
    for (let fx = 14; fx < LOGICAL_W; fx += 38) {
      drawRoundedRect(ctx, fx, 162, 11, 32, 4);
      ctx.fillStyle = '#f8dcb4';
      ctx.fill();
      ctx.strokeStyle = '#d39f5e';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 6. Sunlit meadow grass
    const grass = ctx.createLinearGradient(0, 190, 0, LOGICAL_H);
    grass.addColorStop(0, '#8dd85c');
    grass.addColorStop(0.45, '#72c54a');
    grass.addColorStop(1, '#58ad3a');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 190, LOGICAL_W, LOGICAL_H - 190);

    // Horizon light rim
    ctx.fillStyle = '#a7e876';
    ctx.fillRect(0, 188, LOGICAL_W, 6);

    // Grass tufts & daisies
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

  private drawHoleBack(ctx: CanvasRenderingContext2D, hx: number, hy: number): void {
    // Soft grass shadow halo
    ctx.fillStyle = 'rgba(42, 95, 26, 0.25)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 8, 52, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dirt mound rim (back)
    ctx.fillStyle = '#a47041';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 4, 48, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep dark burrow
    const holeGrad = ctx.createRadialGradient(hx, hy + 4, 6, hx, hy + 5, 44);
    holeGrad.addColorStop(0, '#2a190e');
    holeGrad.addColorStop(1, '#4b2f1c');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 5, 42, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawMoleBodyClipped(ctx: CanvasRenderingContext2D, slot: MoleSlot): void {
    const hx = slot.x;
    const hy = slot.y;
    const p = easeOutBack(clamp(slot.pop, 0, 1));
    const offsetY = (1 - p) * 78;

    ctx.save();
    // Clip strictly above the front grass lip (hy + 9) so body emerges smoothly from the burrow
    ctx.beginPath();
    ctx.rect(hx - 60, hy - 115, 120, 124);
    ctx.clip();

    ctx.translate(hx, hy + offsetY);

    // Squash & stretch on impact
    const sqX = 1 + slot.squash * 0.16;
    const sqY = 1 - slot.squash * 0.22;
    ctx.scale(sqX, sqY);

    // 1. Round Ears
    const drawEar = (ex: number) => {
      ctx.fillStyle = '#995c34';
      ctx.beginPath();
      ctx.arc(ex, -58, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5a99c';
      ctx.beginPath();
      ctx.arc(ex, -58, 6, 0, Math.PI * 2);
      ctx.fill();
    };
    drawEar(-24);
    drawEar(24);

    // 2. Plump furry body + head
    const bodyGrad = ctx.createLinearGradient(0, -68, 0, 18);
    bodyGrad.addColorStop(0, '#c68352');
    bodyGrad.addColorStop(0.55, '#a7663a');
    bodyGrad.addColorStop(1, '#7f4825');
    ctx.fillStyle = bodyGrad;
    drawRoundedRect(ctx, -33, -67, 66, 86, 32);
    ctx.fill();
    ctx.strokeStyle = '#6c3b1b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Soft tan belly / muzzle patch
    ctx.fillStyle = '#f6dfc2';
    ctx.beginPath();
    ctx.ellipse(0, -34, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 130, 124, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-20, -40, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(20, -40, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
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
      ctx.lineWidth = 2.4;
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
        ctx.arc(ex, -46, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1.5, -47.6, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cute pink button nose + smile
    ctx.fillStyle = '#ef6f73';
    ctx.beginPath();
    ctx.ellipse(0, -39, 5.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6c3b1b';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -33);
    ctx.quadraticCurveTo(0, -30, 4, -33);
    ctx.stroke();

    // Whiskers
    ctx.strokeStyle = 'rgba(108, 59, 27, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-16, -39);
    ctx.lineTo(-28, -41);
    ctx.moveTo(-16, -35);
    ctx.lineTo(-27, -34);
    ctx.moveTo(16, -39);
    ctx.lineTo(28, -41);
    ctx.moveTo(16, -35);
    ctx.lineTo(27, -34);
    ctx.stroke();

    ctx.restore();
  }

  private drawHoleFrontLip(ctx: CanvasRenderingContext2D, hx: number, hy: number): void {
    // Front curved dirt + lush grass collar covering bottom of burrow cleanly
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(hx, hy + 6, 47, 15, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.lineTo(hx + 48, hy + 20);
    ctx.lineTo(hx - 48, hy + 20);
    ctx.closePath();

    // Dirt rim strip
    ctx.strokeStyle = '#8b5a2f';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 6.5, 44, 13.5, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    // Meadow collar blending right into the grass floor
    ctx.fillStyle = '#6bc047';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 13, 49, 10, 0, 0, Math.PI);
    ctx.fill();

    // Little grass blades along front rim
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

  private drawMolePlacard(ctx: CanvasRenderingContext2D, slot: MoleSlot): void {
    const p = easeOutBack(clamp(slot.pop, 0, 1));
    const offsetY = (1 - p) * 78;
    const alpha = clamp((slot.pop - 0.08) / 0.22, 0, 1);

    const w = 112;
    const h = 38;
    const cx = slot.x;
    const cy = slot.y - 18 + offsetY;
    const px = cx - w / 2;
    const py = cy - h / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Tiny rounded paws gripping the top corners of the placard
    ctx.fillStyle = '#9e5d33';
    for (const pawX of [cx - 38, cx + 38]) {
      ctx.beginPath();
      ctx.ellipse(pawX, py + 3, 7.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6c3b1b';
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
          : '#d6b88e';
    ctx.fill();

    // Main warm-cream placard face
    drawRoundedRect(ctx, px, py, w, h, 12);
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#dcfce7'
        : slot.flash === 'bad'
          ? '#fee2e2'
          : '#fffdf7';
    ctx.fill();
    ctx.strokeStyle =
      slot.flash === 'good'
        ? '#22c55e'
        : slot.flash === 'bad'
          ? '#ef4444'
          : '#7d5432';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Render crisp fitted text (wraps long Chinese or multi-word safely without overflow)
    const text = slot.label;
    ctx.fillStyle =
      slot.flash === 'good'
        ? '#15803d'
        : slot.flash === 'bad'
          ? '#b91c1c'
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

  private drawMallet(ctx: CanvasRenderingContext2D, mal: MalletAnim): void {
    const t = clamp(mal.elapsed / mal.duration, 0, 1);
    let angle = 0.55; // ready angle (radians)
    let alpha = 1;

    if (t < 0.28) {
      // Swift downward whack
      const k = t / 0.28;
      angle = 0.55 + (-0.52 - 0.55) * (k * k);
    } else if (t < 0.55) {
      // Crisp rebound bounce
      const k = (t - 0.28) / 0.27;
      angle = -0.52 + 0.34 * Math.sin(k * Math.PI * 0.5);
    } else {
      // Smooth fade out
      angle = -0.18;
      alpha = 1 - (t - 0.55) / 0.45;
    }

    // Pivot near handle base on right-top of tap point so hammer head strikes (mal.x, mal.y)
    const pivotX = mal.x + 42;
    const pivotY = mal.y + 8;

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);

    // Handle (cream-oak stick pointing left-upwards toward head)
    drawRoundedRect(ctx, -48, -5, 56, 10, 5);
    ctx.fillStyle = '#f3cc96';
    ctx.fill();
    ctx.strokeStyle = '#8b4d1d';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Handle grip cap
    drawRoundedRect(ctx, 2, -6.5, 10, 13, 4);
    ctx.fillStyle = mal.hitKind === 'bad' ? '#ef4444' : '#ff8a3d';
    ctx.fill();
    ctx.stroke();

    // Chunky wooden mallet head
    drawRoundedRect(ctx, -60, -24, 30, 44, 8);
    const headGrad = ctx.createLinearGradient(-60, -24, -30, 20);
    headGrad.addColorStop(0, '#e39a50');
    headGrad.addColorStop(0.55, '#c47431');
    headGrad.addColorStop(1, '#9c521b');
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = '#68330e';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Top & bottom oak strike faces
    drawRoundedRect(ctx, -58, -26, 26, 7, 3.5);
    ctx.fillStyle = '#f8d29d';
    ctx.fill();
    ctx.stroke();

    drawRoundedRect(ctx, -58, 15, 26, 7, 3.5);
    ctx.fillStyle = '#f8d29d';
    ctx.fill();
    ctx.stroke();

    // Gold decorative collar band around middle of head
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-58, -4, 26, 6);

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
