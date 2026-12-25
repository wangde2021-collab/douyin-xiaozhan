import Phaser from 'phaser';
import gsap from 'gsap';
import { DESIGN_HEIGHT, DESIGN_WIDTH, MAX_HEARTS, SAFE } from '../config';
import { platform } from '../platform';
import {
  initSpeech,
  isBgmMuted,
  isMuted,
  playCorrect,
  playFail,
  playJump,
  playLevelClear,
  playTick,
  playWaterFall,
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
  TIERS,
  TOTAL_LEVELS,
  type LevelConfig,
  type StepQuestion,
  type TierId,
  type TierMeta,
  type WordEntry,
} from '../data/vocab';
import { ensureGameTextures } from '../graphics/textures';
import { GameOverlay } from '../ui/GameOverlay';

type GameState = 'PLAYING' | 'ANIMATING' | 'PAUSED_MODAL' | 'ENDED';

interface PadNode {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  ripple: Phaser.GameObjects.Ellipse;
  ring: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  optionIndex: number;
  baseX: number;
  baseY: number;
  eliminated: boolean;
}

interface SavedGameProgress {
  level: number;
  stepIndex: number;
  score: number;
  words: string[];
  firstJumpCompleted: boolean;
}

const PREVIEW_Y = 294;
const ACTIVE_Y = 468;
const FROG_PAD_Y = 648;
const FAST_ANSWER_SEC = 1.5;
const ROUND_TIME_SEC = 48;
const RIVER_LEFT = SAFE.left + 8;
const RIVER_RIGHT = SAFE.right - 8;
const PAD_EDGE_MARGIN = 76;

const TIER_DRIFT_SPEED: Record<TierId, number> = {
  school: 48,
  cet: 66,
  kaoyan: 84,
  ielts: 100,
};

export class GameScene extends Phaser.Scene {
  private dpr = 2;
  private state: GameState = 'PLAYING';
  private stateBeforeModal: GameState = 'PLAYING';
  private overlay!: GameOverlay;

  // 关卡与战绩数据
  private currentLevel = 1;
  private levelCfg!: LevelConfig;
  private levelWords: WordEntry[] = [];
  private stepIndex = 0;
  private hearts = MAX_HEARTS;
  private score = 0;
  private levelStartingScore = 0;
  private levelStartedAt = 0;
  private combo = 0;
  private maxCombo = 0;
  private correctCount = 0;
  private attemptCount = 0;
  private wrongWords: WordEntry[] = [];
  private hasCompletedFirstJump = false;
  private tierProgress: Record<TierId, number> = {
    school: 1,
    cet: 6,
    kaoyan: 11,
    ielts: 447,
  };

  // 单步限时与荷叶漂流状态
  private stepRemaining = 5;
  private stepDuration = 5;
  private roundRemaining = ROUND_TIME_SEC;
  private lastTickWhole = -1;
  private activeQuestion!: StepQuestion;
  private activeRowOffset = 0;
  private activeRowDir: 1 | -1 = 1;
  private activeRowSpeed = 48;
  private activeMaxOffset = 42;
  private currentPadDir: 1 | -1 = 1;
  private currentPadSpeed = 55;
  private currentBiomeTier: TierId | null = null;

  // 场景对象
  private biomeImg!: Phaser.GameObjects.Image;
  private waterCaustics: { obj: Phaser.GameObjects.Ellipse; speed: number; baseY: number }[] = [];
  private fireflies: { obj: Phaser.GameObjects.Arc; vx: number; vy: number; phase: number }[] = [];
  private startBank!: Phaser.GameObjects.Container;
  private previewRow!: Phaser.GameObjects.Container;
  private activePads: PadNode[] = [];
  private currentPad: Phaser.GameObjects.Image | null = null;
  private currentPadRipple: Phaser.GameObjects.Ellipse | null = null;
  private frogShadow!: Phaser.GameObjects.Ellipse;
  private frog!: Phaser.GameObjects.Image;
  private frogBaseY = FROG_PAD_Y - 14;

  constructor() {
    super('Game');
  }

  create(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    ensureGameTextures(this);
    initSpeech();

    const savedMuted = platform.getItem('muted', false);
    setMuted(savedMuted);
    const savedBgmMuted = platform.getItem('bgm_muted', false);
    setBgmMuted(savedBgmMuted);
    const savedProgress = platform.getItem<SavedGameProgress | null>('game_progress', null);
    const savedLevel = savedProgress?.level ?? platform.getItem('last_level', 1);
    this.score = savedProgress?.score ?? platform.getItem('session_score', 0);
    this.hasCompletedFirstJump = savedProgress?.firstJumpCompleted ?? false;
    const savedTierProgress = platform.getItem('tier_progress', {} as Partial<Record<TierId, number>>);
    this.tierProgress = {
      school: Phaser.Math.Clamp(savedTierProgress.school ?? 1, TIERS[0].startLevel, TIERS[0].endLevel),
      cet: Phaser.Math.Clamp(savedTierProgress.cet ?? 6, TIERS[1].startLevel, TIERS[1].endLevel),
      kaoyan: Phaser.Math.Clamp(savedTierProgress.kaoyan ?? 11, TIERS[2].startLevel, TIERS[2].endLevel),
      ielts: Phaser.Math.Clamp(savedTierProgress.ielts ?? 447, TIERS[3].startLevel, TIERS[3].endLevel),
    };
    this.currentLevel = Math.max(1, Math.min(TOTAL_LEVELS, savedLevel));

    this.buildScenicEnvironment();
    this.buildBanks();
    this.buildPreviewRow();
    this.buildFrog();

    const overlayMount = document.getElementById('ui-overlay');
    if (!overlayMount) throw new Error('Missing #ui-overlay');

    this.overlay = new GameOverlay(
      overlayMount,
      {
        onOpenTierModal: () => {
          unlockAudio();
          if (this.state === 'PLAYING' || this.state === 'ENDED') {
            this.stateBeforeModal = this.state;
            this.state = 'PAUSED_MODAL';
            this.overlay.openTierModal(this.levelCfg.tier, this.tierProgress);
          }
        },
        onCloseModal: () => {
          unlockAudio();
          if (this.stateBeforeModal === 'ENDED') this.startLevel(platform.getItem('last_level', this.currentLevel), false);
          else this.state = this.stateBeforeModal;
        },
        onSelectLevel: (lv) => {
          unlockAudio();
          this.startLevel(lv, false);
        },
        onRandomTierLevel: (tier) => {
          unlockAudio();
          const meta = getTierMeta(tier);
          const randomLv = Phaser.Math.Between(meta.startLevel, meta.endLevel);
          this.startLevel(randomLv, false);
        },
        onToggleMute: () => {
          unlockAudio();
          const next = !isMuted();
          setMuted(next);
          platform.setItem('muted', next);
          return next;
        },
        onToggleBgm: () => {
          unlockAudio();
          const next = !isBgmMuted();
          setBgmMuted(next);
          platform.setItem('bgm_muted', next);
          return next;
        },
        onSpeakCurrent: () => {
          unlockAudio();
          if (this.state === 'PLAYING' && this.activeQuestion?.mode === 'en2zh') {
            speakWord(this.activeQuestion.target.en);
          }
        },
        onSpeakWord: (en) => {
          unlockAudio();
          speakWord(en);
        },
        onShare: async () => {
          const tierMeta = getTierMeta(this.levelCfg.tier);
          const res = await platform.share({
            title: `青蛙过河 · ${tierMeta.shortName}第${this.currentLevel - tierMeta.startLevel + 1}关`,
            text: `我在《青蛙过河》闯到${tierMeta.shortName}第 ${this.currentLevel - tierMeta.startLevel + 1} 关，拿到 ${this.score} 分，最高连击 x${this.maxCombo}！`,
          });
          return { ok: res.ok };
        },
      },
      savedMuted,
      savedBgmMuted,
    );

    // 定时自然眨眼
    this.time.addEvent({
      delay: 3200,
      loop: true,
      callback: () => {
        if (this.state === 'PLAYING' && this.frog.texture.key === 'frog_idle') {
          this.frog.setTexture('frog_blink');
          this.time.delayedCall(140, () => {
            if (this.frog.texture.key === 'frog_blink') this.frog.setTexture('frog_idle');
          });
        }
      },
    });

    platform.onPause(() => {
      suspendAudio();
      if (this.state === 'PLAYING') this.scene.pause();
    });
    platform.onResume(() => {
      resumeAudio();
      if (this.scene.isPaused()) this.scene.resume();
    });

    this.startLevel(this.currentLevel, false, savedProgress?.level === this.currentLevel ? savedProgress : undefined);
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;

    // 河水光斑流动
    for (const c of this.waterCaustics) {
      c.obj.x += c.speed * dt;
      c.obj.y = c.baseY + Math.sin(time * 0.002 + c.obj.x * 0.02) * 3;
      if (c.obj.x > RIVER_RIGHT + 60) c.obj.x = RIVER_LEFT - 60;
    }

    // 萤火/水珠微光粒子漂浮
    for (const f of this.fireflies) {
      f.obj.x += f.vx * dt;
      f.obj.y += f.vy * dt;
      f.obj.setAlpha(0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 0.003 + f.phase)));
      if (f.obj.x < 10) f.obj.x = DESIGN_WIDTH - 10;
      if (f.obj.x > DESIGN_WIDTH - 10) f.obj.x = 10;
      if (f.obj.y < 140) f.obj.y = 740;
      if (f.obj.y > 750) f.obj.y = 150;
    }

    if (this.state !== 'PLAYING' && this.state !== 'ANIMATING') return;

    const isIntroFreeze = this.stepIndex === 0 && !this.hasCompletedFirstJump;
    const targetSpeed = isIntroFreeze ? 16 : this.activeRowSpeed;
    this.activeRowOffset += this.activeRowDir * targetSpeed * dt;
    if (this.activeRowOffset >= this.activeMaxOffset) {
      this.activeRowOffset = this.activeMaxOffset;
      this.activeRowDir = -1;
    } else if (this.activeRowOffset <= -this.activeMaxOffset) {
      this.activeRowOffset = -this.activeMaxOffset;
      this.activeRowDir = 1;
    }
    for (const pad of this.activePads) {
      pad.container.x = pad.baseX + this.activeRowOffset;
    }
    if (this.previewRow.visible) {
      this.previewRow.x = -this.activeRowOffset * 0.65;
    }

    if (this.state !== 'PLAYING') return;

    if (isIntroFreeze) {
      this.overlay.setTimer(1, '首步不限时 · 点击荷叶起跳', 'safe');
      return;
    }

    // 青蛙脚下的荷叶漂向河岸
    let hitEdge = false;
    if (this.currentPad) {
      this.currentPad.x += this.currentPadDir * this.currentPadSpeed * dt;
      this.frog.x = this.currentPad.x;
      this.frogShadow.x = this.currentPad.x;
      if (this.currentPadRipple) this.currentPadRipple.x = this.currentPad.x;

      const leftEdge = RIVER_LEFT + PAD_EDGE_MARGIN;
      const rightEdge = RIVER_RIGHT - PAD_EDGE_MARGIN;
      if (this.currentPad.x <= leftEdge || this.currentPad.x >= rightEdge) {
        this.currentPad.x = Phaser.Math.Clamp(this.currentPad.x, leftEdge, rightEdge);
        this.frog.x = this.currentPad.x;
        this.frogShadow.x = this.currentPad.x;
        if (this.currentPadRipple) this.currentPadRipple.x = this.currentPad.x;
        hitEdge = true;
      }
    }

    this.roundRemaining = Math.max(0, this.roundRemaining - dt);
    this.stepRemaining = Math.max(0, this.stepRemaining - dt);
    const remaining = Math.min(this.stepRemaining, this.roundRemaining);
    const ratio = remaining / this.stepDuration;
    const tone = ratio > 0.5 ? 'safe' : ratio > 0.25 ? 'warn' : 'danger';
    this.overlay.setTimer(ratio, `${remaining.toFixed(1)}s`, tone);

    if (this.roundRemaining <= 0) {
      this.recordWrongWord(this.activeQuestion.target);
      this.finishLevel(false);
      return;
    }

    if (this.stepRemaining <= 1.5 && this.stepRemaining > 0) {
      const whole = Math.ceil(this.stepRemaining * 2);
      if (whole !== this.lastTickWhole) {
        this.lastTickWhole = whole;
        playTick();
      }
      const jitter = Math.sin(time * 0.045) * 3;
      for (const pad of this.activePads) {
        if (!pad.eliminated) pad.container.y = pad.baseY + jitter;
      }
      if (this.currentPad) {
        this.currentPad.y = FROG_PAD_Y + jitter * 0.85;
        this.frog.y = this.frogBaseY + jitter * 0.85;
        if (this.currentPadRipple) this.currentPadRipple.y = FROG_PAD_Y + 6 + jitter * 0.85;
      }
    }

    if (hitEdge || this.stepRemaining <= 0) {
      this.handleStepTimeout(hitEdge);
    }
  }

  private buildScenicEnvironment(): void {
    this.biomeImg = this.add.image(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, '__DEFAULT').setDepth(0);
    this.renderBiomeBackdrop(TIERS[0]);

    for (let i = 0; i < 12; i++) {
      const x = Phaser.Math.Between(RIVER_LEFT + 20, RIVER_RIGHT - 20);
      const y = 242 + i * 38;
      const e = this.add
        .ellipse(x, y, Phaser.Math.Between(56, 130), 8, 0xccfbf1, Phaser.Math.FloatBetween(0.08, 0.18))
        .setDepth(1);
      this.waterCaustics.push({ obj: e, speed: Phaser.Math.Between(14, 34), baseY: y });
    }

    for (let i = 0; i < 18; i++) {
      const x = Phaser.Math.Between(30, DESIGN_WIDTH - 30);
      const y = Phaser.Math.Between(160, 740);
      const dot = this.add
        .circle(x, y, Phaser.Math.FloatBetween(2, 4.2), 0xfef08a, 0.5)
        .setDepth(3);
      this.fireflies.push({
        obj: dot,
        vx: Phaser.Math.FloatBetween(-12, 12),
        vy: Phaser.Math.FloatBetween(-16, -5),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
  }

  private renderBiomeBackdrop(tier: TierMeta): void {
    if (this.currentBiomeTier === tier.id) return;
    this.currentBiomeTier = tier.id;

    const key = `biome_${tier.id}`;
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, DESIGN_WIDTH, DESIGN_HEIGHT);
      if (tex) {
        const ctx = tex.getContext();
        const W = DESIGN_WIDTH;
        const H = DESIGN_HEIGHT;

        const waterGrad = ctx.createLinearGradient(0, 0, 0, H);
        waterGrad.addColorStop(0, tier.waterTop);
        waterGrad.addColorStop(0.45, tier.waterMid);
        waterGrad.addColorStop(1, tier.waterBot);
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, 0, W, H);

        const glow = ctx.createRadialGradient(SAFE.centerX, 455, 40, SAFE.centerX, 455, 360);
        glow.addColorStop(0, 'rgba(165, 243, 252, 0.19)');
        glow.addColorStop(1, 'rgba(165, 243, 252, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 150, W, 650);

        ctx.save();
        for (const [sx, w, a] of [
          [70, 95, 0.08],
          [220, 140, 0.06],
          [420, 80, 0.05],
        ]) {
          const beam = ctx.createLinearGradient(sx, 0, sx + 180, 720);
          beam.addColorStop(0, `rgba(254, 249, 195, ${a})`);
          beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + w, 0);
          ctx.lineTo(sx + w + 210, 740);
          ctx.lineTo(sx + 210, 740);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        const drawSideBank = (isLeft: boolean) => {
          const edgeBase = isLeft ? RIVER_LEFT : RIVER_RIGHT;
          const dir = isLeft ? 1 : -1;

          ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
          ctx.beginPath();
          ctx.moveTo(isLeft ? 0 : W, 140);
          ctx.lineTo(edgeBase + dir * 16, 140);
          for (let y = 140; y <= H; y += 90) {
            const wave = Math.sin(y * 0.015 + (isLeft ? 0 : 2)) * 9;
            ctx.quadraticCurveTo(edgeBase + dir * (20 + wave), y + 45, edgeBase + dir * (14 - wave * 0.5), y + 90);
          }
          ctx.lineTo(isLeft ? 0 : W, H);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#3f2e1d';
          ctx.beginPath();
          ctx.moveTo(isLeft ? 0 : W, 140);
          ctx.lineTo(edgeBase + dir * 4, 140);
          for (let y = 140; y <= H; y += 80) {
            const wave = Math.cos(y * 0.018 + (isLeft ? 1 : 0)) * 7;
            ctx.quadraticCurveTo(edgeBase + dir * (6 + wave), y + 40, edgeBase + dir * 3, y + 80);
          }
          ctx.lineTo(isLeft ? 0 : W, H);
          ctx.closePath();
          ctx.fill();

          const grassHex = `#${tier.bankGrass.toString(16).padStart(6, '0')}`;
          ctx.fillStyle = grassHex;
          ctx.beginPath();
          ctx.moveTo(isLeft ? 0 : W, 140);
          ctx.lineTo(edgeBase - dir * 2, 140);
          for (let y = 140; y <= H; y += 80) {
            const wave = Math.cos(y * 0.018 + (isLeft ? 1 : 0)) * 7;
            ctx.quadraticCurveTo(edgeBase + dir * wave, y + 40, edgeBase - dir * 3, y + 80);
          }
          ctx.lineTo(isLeft ? 0 : W, H);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(220, 252, 231, 0.45)';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          for (let y = 190; y <= 730; y += 74) {
            const px = edgeBase - dir * 12;
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.ellipse(px, y, 9, 6, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.ellipse(px - 2, y - 2, 4, 2.5, 0.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = y % 148 === 42 ? '#fde047' : '#fbcfe8';
            ctx.beginPath();
            ctx.arc(px - dir * 4, y + 28, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        };
        drawSideBank(true);
        drawSideBank(false);

        // 顶部自然弯曲对岸草坪
        ctx.fillStyle = '#3f2e1d';
        ctx.beginPath();
        ctx.moveTo(0, 145);
        ctx.lineTo(W, 145);
        ctx.lineTo(W, 224);
        ctx.quadraticCurveTo(W * 0.72, 240, W * 0.5, 228);
        ctx.quadraticCurveTo(W * 0.26, 216, 0, 226);
        ctx.closePath();
        ctx.fill();

        const shoreGrad = ctx.createLinearGradient(0, 145, 0, 226);
        shoreGrad.addColorStop(0, '#166534');
        shoreGrad.addColorStop(0.55, '#22a648');
        shoreGrad.addColorStop(1, '#4ade80');
        ctx.fillStyle = shoreGrad;
        ctx.beginPath();
        ctx.moveTo(0, 145);
        ctx.lineTo(W, 145);
        ctx.lineTo(W, 216);
        ctx.quadraticCurveTo(W * 0.72, 232, W * 0.5, 220);
        ctx.quadraticCurveTo(W * 0.26, 208, 0, 218);
        ctx.closePath();
        ctx.fill();

        tex.refresh();
      }
    }
    this.biomeImg.setTexture(key);
  }

  private buildBanks(): void {
    this.startBank = this.add.container(0, 656).setDepth(5);
    const sg = this.add.graphics();
    sg.fillStyle(0x3f2e1d, 1);
    sg.fillRoundedRect(RIVER_LEFT - 24, -6, RIVER_RIGHT - RIVER_LEFT + 48, 92, 34);
    sg.fillStyle(0x16a34a, 1);
    sg.fillRoundedRect(RIVER_LEFT - 24, 0, RIVER_RIGHT - RIVER_LEFT + 48, 86, 34);
    sg.fillStyle(0x4ade80, 0.85);
    sg.fillRoundedRect(RIVER_LEFT - 12, 2, RIVER_RIGHT - RIVER_LEFT + 24, 18, 12);
    this.startBank.add(sg);

    const startLbl = this.add
      .text(SAFE.centerX, 46, '起点河岸', {
        fontFamily: 'sans-serif',
        fontSize: '21px',
        color: '#ecfdf5',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setResolution(this.dpr);
    this.startBank.add(startLbl);
  }

  private buildPreviewRow(): void {
    this.previewRow = this.add.container(0, PREVIEW_Y).setDepth(4);
  }

  private refreshPreviewRow(padStyle: 'leaf' | 'plank', optionCount: 2 | 3): void {
    this.previewRow.removeAll(true);
    const stepsLeft = this.levelCfg.steps - this.stepIndex;
    if (stepsLeft <= 1) {
      this.previewRow.setVisible(false);
      return;
    }
    this.previewRow.setVisible(true);
    const xs = this.getRowXs(optionCount);
    const tex = padStyle === 'leaf' ? 'pad_leaf' : 'pad_plank';
    for (const x of xs) {
      const img = this.add.image(x, 0, tex).setScale(0.62).setAlpha(0.42);
      this.previewRow.add(img);
    }
  }

  private buildFrog(): void {
    this.frogShadow = this.add
      .ellipse(SAFE.centerX, this.frogBaseY + 34, 62, 20, 0x022c22, 0.35)
      .setDepth(39);

    this.frog = this.add
      .image(SAFE.centerX, this.frogBaseY, 'frog_idle')
      .setDepth(40)
      .setScale(0.92);

    this.tweens.add({
      targets: this.frog,
      scaleY: 0.88,
      scaleX: 0.96,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private startLevel(level: number, resetScore = false, resume?: SavedGameProgress): void {
    this.overlay.closeModal();

    this.currentLevel = Math.max(1, Math.min(TOTAL_LEVELS, level));

    this.levelCfg = getLevelConfig(this.currentLevel);
    this.tierProgress[this.levelCfg.tier] = this.currentLevel;
    platform.setItem('tier_progress', this.tierProgress);

    if (resetScore) this.score = 0;
    this.levelStartingScore = this.score;
    this.roundRemaining = ROUND_TIME_SEC;
    this.hasCompletedFirstJump = resume?.level === this.currentLevel ? Boolean(resume.firstJumpCompleted) : false;

    const tierMeta = getTierMeta(this.levelCfg.tier);
    this.renderBiomeBackdrop(tierMeta);

    this.levelWords = buildLevelPool(this.levelCfg.tier, this.levelCfg.steps, this.currentLevel);
    if (resume?.level === this.currentLevel && resume.words.length === this.levelWords.length) {
      const byWord = new Map(this.levelWords.map((word) => [word.en, word]));
      const savedOrder = resume.words.map((word) => byWord.get(word));
      if (savedOrder.every((word): word is WordEntry => Boolean(word))) this.levelWords = savedOrder;
    }
    this.stepIndex = resume?.level === this.currentLevel
      ? Phaser.Math.Clamp(Math.floor(resume.stepIndex), 0, this.levelCfg.steps - 1)
      : 0;
    this.levelStartedAt = this.time.now;
    this.hearts = MAX_HEARTS;
    this.combo = 0;
    this.maxCombo = 0;
    this.correctCount = 0;
    this.attemptCount = 0;
    this.wrongWords = [];

    if (this.currentPad) {
      this.currentPad.destroy();
      this.currentPad = null;
    }
    if (this.currentPadRipple) {
      this.currentPadRipple.destroy();
      this.currentPadRipple = null;
    }

    this.startBank.setVisible(true).setY(656).setAlpha(1);
    this.frog
      .setTexture('frog_idle')
      .setPosition(SAFE.centerX, this.frogBaseY)
      .setAngle(0)
      .setAlpha(1)
      .setScale(0.92);
    this.frogShadow.setPosition(SAFE.centerX, this.frogBaseY + 34).setAlpha(0.35).setScale(1);

    this.syncHud();
    this.renderStep();
    this.persistProgress();
  }

  private persistProgress(level = this.currentLevel, stepIndex = this.stepIndex, words = this.levelWords): void {
    platform.setItem('last_level', level);
    platform.setItem('session_score', this.score);
    platform.setItem('game_progress', {
      level,
      stepIndex,
      score: this.score,
      words: words.map((word) => word.en),
      firstJumpCompleted: level === this.currentLevel && this.hasCompletedFirstJump,
    } satisfies SavedGameProgress);
  }

  private syncHud(): void {
    const tierMeta = getTierMeta(this.levelCfg.tier);
    this.overlay.setHud({
      tier: tierMeta,
      level: this.currentLevel,
      step: this.stepIndex + 1,
      totalSteps: this.levelCfg.steps,
      hearts: this.hearts,
      maxHearts: MAX_HEARTS,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
    });
  }

  private getRowXs(optionCount: 2 | 3): number[] {
    if (optionCount === 2) {
      return [SAFE.centerX - 115, SAFE.centerX + 115];
    }
    return [SAFE.centerX - 180, SAFE.centerX, SAFE.centerX + 180];
  }

  private clearActivePads(): void {
    for (const p of this.activePads) p.container.destroy();
    this.activePads = [];
  }

  private renderStep(): void {
    this.clearActivePads();
    this.state = 'PLAYING';
    this.lastTickWhole = -1;

    const targetWord = this.levelWords[this.stepIndex];
    this.activeQuestion = buildStepQuestion(targetWord, this.levelCfg.options);
    this.stepDuration = this.levelCfg.timeLimitSec + (targetWord.en.length > 9 ? 0.5 : 0);
    this.stepRemaining = this.stepDuration;

    this.activeRowOffset = 0;
    this.activeRowDir = this.stepIndex % 2 === 0 ? 1 : -1;
    this.activeRowSpeed = TIER_DRIFT_SPEED[this.levelCfg.tier];
    this.activeMaxOffset = this.levelCfg.options === 2 ? 92 : 40;

    if (this.currentPad) {
      this.currentPadDir = this.currentPad.x > SAFE.centerX ? -1 : 1;
      const targetEdge =
        this.currentPadDir === -1 ? RIVER_LEFT + PAD_EDGE_MARGIN : RIVER_RIGHT - PAD_EDGE_MARGIN;
      const dist = Math.max(40, Math.abs(targetEdge - this.currentPad.x));
      this.currentPadSpeed = dist / this.stepDuration;
      this.currentPad.setY(FROG_PAD_Y).setAngle(0).setAlpha(1);
    }

    const tierMeta = getTierMeta(this.levelCfg.tier);
    const padWord = tierMeta.padStyle === 'leaf' ? '荷叶' : '木筏';
    this.refreshPreviewRow(tierMeta.padStyle, this.levelCfg.options);
    this.syncHud();

    this.overlay.setPrompt({
      mode: this.activeQuestion.mode,
      promptText: this.activeQuestion.promptText,
      promptSub: this.activeQuestion.promptSub,
      unitTag: targetWord.tag,
      step: this.stepIndex + 1,
      totalSteps: this.levelCfg.steps,
      padWord,
      combo: this.combo,
      firstJump: !this.hasCompletedFirstJump,
    });

    this.spawnActivePads(tierMeta.padStyle);
  }

  private spawnActivePads(padStyle: 'leaf' | 'plank'): void {
    const opts = this.activeQuestion.options;
    const xs = this.getRowXs(this.levelCfg.options);
    const tex = padStyle === 'leaf' ? 'pad_leaf' : 'pad_plank';
    const scale = this.levelCfg.options === 2 ? 0.92 : 0.8;

    opts.forEach((opt, idx) => {
      const x = xs[idx];
      const y = ACTIVE_Y;
      const container = this.add.container(x, y - 34).setDepth(20).setAlpha(0);

      // 动态水波纹环
      const ripple = this.add.ellipse(0, 4, 178 * scale, 118 * scale).setStrokeStyle(2.5, 0xa5f3fc, 0.45);
      this.tweens.add({
        targets: ripple,
        scaleX: 1.18,
        scaleY: 1.2,
        alpha: 0,
        duration: 1400,
        delay: idx * 240,
        repeat: -1,
      });

      const bg = this.add.image(0, 0, tex).setScale(scale);
      const ring = this.add.graphics();

      const isEn = this.activeQuestion.mode === 'zh2en';
      const len = opt.label.length;
      const fontSize = isEn
        ? Phaser.Math.Clamp(Math.floor(31 - Math.max(0, len - 5) * 1.15), 22, 31)
        : Phaser.Math.Clamp(Math.floor(30 - Math.max(0, len - 3) * 1.6), 22, 30);

      const label = this.add
        .text(0, -4, opt.label, {
          fontFamily: 'sans-serif',
          fontSize: `${fontSize}px`,
          color: '#ffffff',
          fontStyle: 'bold',
          align: 'center',
          stroke: padStyle === 'leaf' ? '#064e3b' : '#451a03',
          strokeThickness: 5,
          wordWrap: { width: this.levelCfg.options === 2 ? 168 : 134 },
        })
        .setOrigin(0.5)
        .setResolution(this.dpr);

      container.add([ripple, bg, ring, label]);
      bg.setInteractive({ useHandCursor: true });

      const node: PadNode = {
        container,
        bg,
        ripple,
        ring,
        label,
        optionIndex: idx,
        baseX: x,
        baseY: y,
        eliminated: false,
      };

      bg.on('pointerdown', () => this.onPadTap(node));

      this.tweens.add({
        targets: container,
        y,
        alpha: 1,
        duration: 210,
        delay: idx * 35,
        ease: 'Back.easeOut',
      });

      this.activePads.push(node);
    });
  }

  private onPadTap(pad: PadNode): void {
    if (this.state !== 'PLAYING' || pad.eliminated) return;

    unlockAudio();
    this.attemptCount += 1;

    const chosen = this.activeQuestion.options[pad.optionIndex];
    if (chosen.isCorrect) {
      this.handleCorrectTap(pad);
    } else {
      this.handleWrongTap(pad);
    }
  }

  private handleCorrectTap(pad: PadNode): void {
    this.state = 'ANIMATING';
    const elapsed = this.stepDuration - this.stepRemaining;
    const isFast = this.hasCompletedFirstJump && elapsed <= FAST_ANSWER_SEC;
    this.hasCompletedFirstJump = true;

    this.correctCount += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    const gained = 100 + (this.combo - 1) * 20 + (isFast ? 50 : 0);
    this.score += gained;
    platform.setItem('best_score_session', Math.max(platform.getItem('best_score_session', 0), this.score));
    platform.setItem('session_score', this.score);
    this.syncHud();

    speakWord(this.activeQuestion.target.en);
    playJump();
    playCorrect(this.combo);
    platform.vibrate(18);

    pad.ring.clear();
    pad.ring.lineStyle(5, 0x4ade80, 1);
    pad.ring.strokeEllipse(0, -4, 176, 116);

    const tapX = pad.container.x;
    this.spawnSplash(tapX, ACTIVE_Y + 12, 0xbef264, 10);
    this.showFloatingText(
      tapX,
      ACTIVE_Y - 72,
      isFast ? `秒答 +${gained}` : `+${gained}`,
      isFast ? '#fde047' : '#86efac',
    );

    const startX = this.frog.x;
    const startY = this.frog.y;
    const endY = ACTIVE_Y - 16;

    this.frog.setTexture('frog_jump');
    const prog = { t: 0 };
    gsap.to(prog, {
      t: 1,
      duration: 0.27,
      ease: 'power1.inOut',
      onUpdate: () => {
        const t = prog.t;
        const arc = Math.sin(t * Math.PI) * 98;
        const liveX = pad.container.x;
        this.frog.x = Phaser.Math.Linear(startX, liveX, t);
        this.frog.y = Phaser.Math.Linear(startY, endY, t) - arc;
        this.frogShadow.x = this.frog.x;
        this.frogShadow.y = Phaser.Math.Linear(startY + 34, ACTIVE_Y + 18, t);
        this.frogShadow.setScale(1 - Math.sin(t * Math.PI) * 0.45);
        this.frog.setScale(0.92 + Math.sin(t * Math.PI) * 0.25);
        if (isFast) this.frog.setAngle(t * 360);
      },
      onComplete: () => {
        this.frog.setTexture('frog_idle').setScale(0.92).setAngle(0);
        this.frogShadow.setScale(1);
        // 荷叶受压 Q 弹回弹
        this.tweens.add({ targets: pad.bg, scaleY: pad.bg.scaleY * 0.85, duration: 75, yoyo: true });
        this.spawnSplash(pad.container.x, ACTIVE_Y + 10, 0xffffff, 7);
        this.advanceAfterLand(pad);
      },
    });
  }

  private advanceAfterLand(landedPad: PadNode): void {
    for (const p of this.activePads) {
      if (p !== landedPad) this.tweens.add({ targets: p.container, alpha: 0, duration: 150 });
    }

    const isLastStep = this.stepIndex + 1 >= this.levelCfg.steps;
    if (isLastStep) {
      this.time.delayedCall(110, () => {
        playJump();
        this.frog.setTexture('frog_jump');
        const sx = this.frog.x;
        const sy = this.frog.y;
        const prog = { t: 0 };
        gsap.to(prog, {
          t: 1,
          duration: 0.34,
          ease: 'power1.inOut',
          onUpdate: () => {
            const t = prog.t;
            this.frog.x = Phaser.Math.Linear(sx, SAFE.centerX, t);
            this.frog.y = Phaser.Math.Linear(sy, 212, t) - Math.sin(t * Math.PI) * 70;
            this.frogShadow.x = this.frog.x;
            this.frogShadow.y = Phaser.Math.Linear(sy + 34, 240, t);
          },
          onComplete: () => {
            this.frog.setTexture('frog_idle');
            this.finishLevel(true);
          },
        });
      });
      return;
    }

    const texKey = landedPad.bg.texture.key;
    const landedX = landedPad.container.x;
    const padScale = landedPad.bg.scaleX;
    if (this.currentPad) this.currentPad.destroy();
    if (this.currentPadRipple) this.currentPadRipple.destroy();

    this.currentPadRipple = this.add
      .ellipse(landedX, ACTIVE_Y + 4, 178 * padScale, 118 * padScale)
      .setStrokeStyle(2.5, 0xa5f3fc, 0.4)
      .setDepth(14);
    this.tweens.add({
      targets: this.currentPadRipple,
      scaleX: 1.2,
      scaleY: 1.22,
      alpha: 0,
      duration: 1400,
      repeat: -1,
    });

    this.currentPad = this.add
      .image(landedX, ACTIVE_Y, texKey)
      .setScale(padScale)
      .setDepth(15);

    this.clearActivePads();

    if (this.startBank.visible) {
      this.tweens.add({
        targets: this.startBank,
        y: 800,
        alpha: 0,
        duration: 240,
        onComplete: () => this.startBank.setVisible(false),
      });
    }

    this.tweens.add({ targets: [this.currentPad], y: FROG_PAD_Y, duration: 240, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: [this.currentPadRipple], y: FROG_PAD_Y + 4, duration: 240, ease: 'Cubic.easeOut' });
    this.tweens.add({
      targets: this.frog,
      x: landedX,
      y: this.frogBaseY,
      duration: 240,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.stepIndex += 1;
        this.persistProgress();
        this.renderStep();
      },
    });
    this.tweens.add({
      targets: this.frogShadow,
      x: landedX,
      y: this.frogBaseY + 34,
      duration: 240,
      ease: 'Cubic.easeOut',
    });
  }

  private handleWrongTap(pad: PadNode): void {
    this.state = 'ANIMATING';
    pad.eliminated = true;
    pad.bg.disableInteractive();
    this.combo = 0;
    this.hearts = Math.max(0, this.hearts - 1);
    this.recordWrongWord(this.activeQuestion.target);
    this.syncHud();

    playWrong();
    this.cameras.main.shake(150, 0.004);
    platform.vibrate(45);

    pad.ring.clear();
    pad.ring.lineStyle(5, 0xf87171, 1);
    pad.ring.strokeEllipse(0, -4, 176, 116);
    const px = pad.container.x;
    this.spawnSplash(px, ACTIVE_Y + 8, 0xfca5a5, 8);
    this.showFloatingText(px, ACTIVE_Y - 58, '💔 -1', '#fca5a5');

    this.tweens.add({
      targets: pad.container,
      y: ACTIVE_Y + 28,
      alpha: 0.25,
      scale: 0.72,
      duration: 260,
    });

    const w = this.activeQuestion.target;
    const answerReview = `${w.en} = ${w.fullZh}`;
    this.overlay.setFeedback(`记一下：${answerReview}`, 'error');

    if (this.hearts <= 0) {
      const rightPad = this.activePads.find((p) => this.activeQuestion.options[p.optionIndex].isCorrect);
      if (rightPad) {
        rightPad.ring.clear();
        rightPad.ring.lineStyle(5, 0x4ade80, 1);
        rightPad.ring.strokeEllipse(0, -4, 180, 118);
      }
    }

    const startX = this.frog.x;
    const startY = this.frog.y;
    this.frog.setTexture('frog_jump');
    const motion = { t: 0 };
    gsap.to(motion, {
      t: 1,
      duration: 0.42,
      ease: 'power1.inOut',
      onUpdate: () => {
        this.frog.x = Phaser.Math.Linear(startX, px, motion.t);
        this.frog.y = Phaser.Math.Linear(startY, ACTIVE_Y + 22, motion.t) - Math.sin(motion.t * Math.PI) * 65;
        this.frog.alpha = 1 - motion.t * 0.7;
        this.frog.setScale(0.92 - motion.t * 0.42);
      },
      onComplete: () => {
        this.spawnSplash(px, ACTIVE_Y + 15, 0x7dd3fc, 14);
        if (this.hearts <= 0) {
          this.time.delayedCall(350, () => this.finishLevel(false));
        } else {
          this.frog.setTexture('frog_idle').setPosition(startX, startY).setAlpha(1).setScale(0.92);
          this.state = 'PLAYING';
        }
      },
    });
  }

  private handleStepTimeout(hitEdge = false): void {
    this.state = 'ANIMATING';
    this.combo = 0;
    this.attemptCount += 1;
    this.hearts = Math.max(0, this.hearts - 1);
    this.recordWrongWord(this.activeQuestion.target);
    this.syncHud();

    playWaterFall();
    this.cameras.main.shake(210, 0.006);
    platform.vibrate(55);

    const w = this.activeQuestion.target;
    const padWord = getTierMeta(this.levelCfg.tier).padStyle === 'leaf' ? '荷叶' : '木筏';
    const reason = hitEdge ? `${padWord}碰边落水！` : '超时落水！';
    const answerReview = `${w.en} = ${w.fullZh}`;
    this.overlay.setFeedback(`${reason} 正解：${answerReview}`, 'error');

    if (this.currentPad) {
      this.tweens.add({
        targets: this.currentPad,
        y: FROG_PAD_Y + 34,
        angle: this.currentPadDir * 24,
        alpha: 0,
        duration: 320,
      });
    }
    if (this.currentPadRipple) this.currentPadRipple.setAlpha(0);

    this.spawnSplash(this.frog.x, this.frog.y + 12, 0x7dd3fc, 14);
    this.showFloatingText(this.frog.x, this.frog.y - 44, '掉河里 -1 心', '#7dd3fc');
    this.tweens.add({
      targets: this.frog,
      y: this.frogBaseY + 46,
      scale: 0.45,
      alpha: 0,
      duration: 320,
    });
    this.tweens.add({ targets: this.frogShadow, alpha: 0, duration: 200 });

    for (const p of this.activePads) {
      p.bg.disableInteractive();
      const isRight = this.activeQuestion.options[p.optionIndex].isCorrect;
      if (isRight) {
        p.ring.clear();
        p.ring.lineStyle(5, 0x4ade80, 1);
        p.ring.strokeEllipse(0, -4, 180, 118);
      } else {
        this.tweens.add({ targets: p.container, y: ACTIVE_Y + 24, alpha: 0.25, duration: 240 });
      }
    }

    this.time.delayedCall(980, () => {
      if (this.hearts <= 0) {
        this.finishLevel(false);
      } else {
        this.frog.setAlpha(1).setScale(0.92).setAngle(0);
        this.frogShadow.setPosition(SAFE.centerX, this.frogBaseY + 34).setAlpha(0.35).setScale(1);
        if (this.currentPad) {
          this.currentPad.setPosition(SAFE.centerX, FROG_PAD_Y).setAngle(0).setAlpha(1);
        }
        if (this.currentPadRipple) {
          this.currentPadRipple.setPosition(SAFE.centerX, FROG_PAD_Y + 4).setAlpha(0.4);
        }
        this.frog.setPosition(SAFE.centerX, this.frogBaseY);
        this.renderStep();
      }
    });
  }

  private recordWrongWord(word: WordEntry): void {
    if (!this.wrongWords.some((x) => x.en === word.en)) {
      this.wrongWords.push(word);
    }
  }

  private spawnSplash(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const dot = this.add.circle(x, y, Phaser.Math.Between(4, 8), color, 0.92).setDepth(35);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.Between(28, 70);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist * 0.65 - 10,
        alpha: 0,
        scale: 0.3,
        duration: 360,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private showFloatingText(x: number, y: number, text: string, color: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'sans-serif',
        fontSize: '28px',
        color,
        fontStyle: 'bold',
        stroke: '#042f2e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setResolution(this.dpr);

    this.tweens.add({
      targets: t,
      y: y - 48,
      alpha: 0,
      duration: 640,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private finishLevel(won: boolean): void {
    this.state = 'ENDED';
    if (won) {
      playLevelClear();
      this.spawnSplash(SAFE.centerX, 240, 0xfde047, 16);
      // 过关时自动推进保存的段位最高关卡
      const tierMeta = getTierMeta(this.levelCfg.tier);
      const nextInTier = Math.min(tierMeta.endLevel, this.currentLevel + 1);
      this.tierProgress[this.levelCfg.tier] = Math.max(this.tierProgress[this.levelCfg.tier] ?? 1, nextInTier);
      platform.setItem('tier_progress', this.tierProgress);
      if (this.currentLevel < TOTAL_LEVELS) this.persistProgress(this.currentLevel + 1, 0, []);
      else this.persistProgress(this.currentLevel, this.levelCfg.steps - 1, this.levelWords);
    } else {
      playFail();
      this.persistProgress(this.currentLevel, 0, this.levelWords);
    }

    const accuracy = this.attemptCount > 0 ? Math.round((this.correctCount / this.attemptCount) * 100) : 100;
    const tierMeta = getTierMeta(this.levelCfg.tier);
    void platform.reportScore(this.score, { level: this.currentLevel, won, accuracy });

    this.overlay.openResultModal({
      won,
      level: this.currentLevel,
      tier: tierMeta,
      score: this.score - this.levelStartingScore,
      accuracy,
      maxCombo: this.maxCombo,
      elapsedSeconds: Math.max(1, Math.round((this.time.now - this.levelStartedAt) / 1000)),
      wrongWords: this.wrongWords,
    });
  }
}
