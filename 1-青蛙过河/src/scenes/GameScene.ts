import Phaser from 'phaser';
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

type GameState = 'PLAYING' | 'ANIMATING' | 'PAUSED_MODAL' | 'ENDED';

interface PadNode {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  optionIndex: number;
  baseX: number;
  baseY: number;
  eliminated: boolean;
}

const PREVIEW_Y = 296;
const ACTIVE_Y = 474;
const FROG_PAD_Y = 656;
const FAST_ANSWER_SEC = 1.5;
const RIVER_LEFT = SAFE.left + 8;
const RIVER_RIGHT = SAFE.right - 8;
const PAD_EDGE_MARGIN = 76;

const TIER_DRIFT_SPEED: Record<TierId, number> = {
  school: 48,
  cet: 66,
  kaoyan: 84,
  ielts: 102,
};

export class GameScene extends Phaser.Scene {
  private dpr = 2;
  private state: GameState = 'PLAYING';

  // 关卡与战绩数据
  private currentLevel = 1;
  private levelCfg!: LevelConfig;
  private levelWords: WordEntry[] = [];
  private stepIndex = 0;
  private hearts = MAX_HEARTS;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private correctCount = 0;
  private attemptCount = 0;
  private wrongWords: WordEntry[] = [];
  private hasStartedFirstTap = false;

  // 单步限时与荷叶漂流状态
  private stepRemaining = 5;
  private stepDuration = 5;
  private lastTickWhole = -1;
  private activeQuestion!: StepQuestion;
  private activeRowOffset = 0;
  private activeRowDir: 1 | -1 = 1;
  private activeRowSpeed = 48;
  private activeMaxOffset = 42;
  private currentPadDir: 1 | -1 = 1;
  private currentPadSpeed = 55;
  private currentBiomeTier: TierId | null = null;

  // 背景与环境动效
  private biomeImg!: Phaser.GameObjects.Image;
  private waterCaustics: { obj: Phaser.GameObjects.Ellipse; speed: number; baseY: number }[] = [];
  private fireflies: { obj: Phaser.GameObjects.Arc; vx: number; vy: number; phase: number }[] = [];
  private startBank!: Phaser.GameObjects.Container;
  private goalSignText!: Phaser.GameObjects.Text;
  private previewRow!: Phaser.GameObjects.Container;
  private activePads: PadNode[] = [];
  private currentPad: Phaser.GameObjects.Image | null = null;
  private frogShadow!: Phaser.GameObjects.Ellipse;
  private frog!: Phaser.GameObjects.Image;
  private frogBaseY = FROG_PAD_Y - 14;

  // HUD
  private tierDot!: Phaser.GameObjects.Arc;
  private tierPillText!: Phaser.GameObjects.Text;
  private heartIcons: Phaser.GameObjects.Image[] = [];
  private stepText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private muteIcon!: Phaser.GameObjects.Image;
  private bgmIcon!: Phaser.GameObjects.Image;

  // 计时条 & 题干木牌
  private timerFill!: Phaser.GameObjects.Graphics;
  private timerLabel!: Phaser.GameObjects.Text;
  private modeBadgeBg!: Phaser.GameObjects.Graphics;
  private modeBadgeText!: Phaser.GameObjects.Text;
  private cardStepText!: Phaser.GameObjects.Text;
  private promptMainText!: Phaser.GameObjects.Text;
  private promptSubText!: Phaser.GameObjects.Text;
  private voiceChip!: Phaser.GameObjects.Image;
  private feedbackBg!: Phaser.GameObjects.Graphics;
  private feedbackText!: Phaser.GameObjects.Text;

  // 弹窗层
  private modalContainer!: Phaser.GameObjects.Container;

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
    const savedLevel = platform.getItem('last_level', 1);
    this.score = platform.getItem('best_score_session', 0);
    this.currentLevel = Math.max(1, Math.min(TOTAL_LEVELS, savedLevel));

    this.buildScenicEnvironment();
    this.buildBanks();
    this.buildPreviewRow();
    this.buildFrog();
    this.buildHud();
    this.buildPromptDock();

    this.modalContainer = this.add.container(0, 0).setDepth(200).setVisible(false);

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

    this.startLevel(this.currentLevel, false);
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;

    // 河水光斑流动
    for (const c of this.waterCaustics) {
      c.obj.x += c.speed * dt;
      c.obj.y = c.baseY + Math.sin(time * 0.002 + c.obj.x * 0.02) * 3;
      if (c.obj.x > RIVER_RIGHT + 60) c.obj.x = RIVER_LEFT - 60;
    }

    // 萤火虫/光斑漂浮
    for (const f of this.fireflies) {
      f.obj.x += f.vx * dt;
      f.obj.y += f.vy * dt;
      f.obj.setAlpha(0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 0.003 + f.phase)));
      if (f.obj.x < 10) f.obj.x = DESIGN_WIDTH - 10;
      if (f.obj.x > DESIGN_WIDTH - 10) f.obj.x = 10;
      if (f.obj.y < 140) f.obj.y = 750;
      if (f.obj.y > 760) f.obj.y = 150;
    }

    if (this.state !== 'PLAYING' && this.state !== 'ANIMATING') return;

    const isIntroFreeze = this.currentLevel === 1 && this.stepIndex === 0 && !this.hasStartedFirstTap;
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
      this.drawTimerBar(1, '首步不限时 · 点击荷叶起跳', 0x10b981);
      return;
    }

    // 青蛙脚下的荷叶漂向河岸
    let hitEdge = false;
    if (this.currentPad) {
      this.currentPad.x += this.currentPadDir * this.currentPadSpeed * dt;
      this.frog.x = this.currentPad.x;
      this.frogShadow.x = this.currentPad.x;
      const leftEdge = RIVER_LEFT + PAD_EDGE_MARGIN;
      const rightEdge = RIVER_RIGHT - PAD_EDGE_MARGIN;
      if (this.currentPad.x <= leftEdge || this.currentPad.x >= rightEdge) {
        this.currentPad.x = Phaser.Math.Clamp(this.currentPad.x, leftEdge, rightEdge);
        this.frog.x = this.currentPad.x;
        this.frogShadow.x = this.currentPad.x;
        hitEdge = true;
      }
    }

    this.stepRemaining = Math.max(0, this.stepRemaining - dt);
    const ratio = this.stepRemaining / this.stepDuration;
    const color = ratio > 0.5 ? 0x10b981 : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    this.drawTimerBar(ratio, `${this.stepRemaining.toFixed(1)}s`, color);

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
      }
    }

    if (hitEdge || this.stepRemaining <= 0) {
      this.handleStepTimeout(hitEdge);
    }
  }

  private buildScenicEnvironment(): void {
    this.biomeImg = this.add.image(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, '__DEFAULT').setDepth(0);
    this.renderBiomeBackdrop(TIERS[0]);

    // 河面阳光水波光斑
    for (let i = 0; i < 12; i++) {
      const x = Phaser.Math.Between(RIVER_LEFT + 20, RIVER_RIGHT - 20);
      const y = 245 + i * 38;
      const e = this.add
        .ellipse(x, y, Phaser.Math.Between(56, 130), 8, 0xccfbf1, Phaser.Math.FloatBetween(0.08, 0.18))
        .setDepth(1);
      this.waterCaustics.push({ obj: e, speed: Phaser.Math.Between(14, 34), baseY: y });
    }

    // 飘浮萤火/水珠微光粒子
    for (let i = 0; i < 16; i++) {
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

  /**
   * 用 Canvas 绘制手绘风有机河道、自然弯曲草岸、阳光光束与石子芦苇
   */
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

        // 1. 纵深水色渐变
        const waterGrad = ctx.createLinearGradient(0, 0, 0, H);
        waterGrad.addColorStop(0, tier.waterTop);
        waterGrad.addColorStop(0.45, tier.waterMid);
        waterGrad.addColorStop(1, tier.waterBot);
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, 0, W, H);

        // 2. 浅滩光晕（河道中央通透亮水）
        const glow = ctx.createRadialGradient(SAFE.centerX, 460, 40, SAFE.centerX, 460, 360);
        glow.addColorStop(0, 'rgba(165, 243, 252, 0.18)');
        glow.addColorStop(1, 'rgba(165, 243, 252, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 150, W, 650);

        // 3. 左上角斜射阳光光束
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

        // 4. 左右自然弯曲河岸（浅水边缘 -> 泥岸 -> 丰茂草坡，延伸到底部避免截断感）
        const drawSideBank = (isLeft: boolean) => {
          const edgeBase = isLeft ? RIVER_LEFT : RIVER_RIGHT;
          const dir = isLeft ? 1 : -1;

          // 浅水半透明滩边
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

          // 泥土底岸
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

          // 葱郁草岸主层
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

          // 草岸亮边描边
          ctx.strokeStyle = 'rgba(220, 252, 231, 0.45)';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // 岸边鹅卵石、草丛和小野花装饰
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

            // 小花点缀
            ctx.fillStyle = y % 148 === 42 ? '#fde047' : '#fbcfe8';
            ctx.beginPath();
            ctx.arc(px - dir * 4, y + 28, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        };
        drawSideBank(true);
        drawSideBank(false);

        // 5. 顶部自然弯曲对岸草坪（替代死板绿色矩形）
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

        // 对岸台阶木牌阴影与木纹
        ctx.fillStyle = 'rgba(20, 83, 45, 0.32)';
        ctx.beginPath();
        ctx.roundRect(SAFE.centerX - 195, 162, 390, 48, 22);
        ctx.fill();

        tex.refresh();
      }
    }

    this.biomeImg.setTexture(key);
  }

  private buildBanks(): void {
    // 顶部对岸木牌文字
    const signBg = this.add.graphics().setDepth(6);
    signBg.fillStyle(0x78350f, 1);
    signBg.fillRoundedRect(SAFE.centerX - 186, 158, 372, 46, 20);
    signBg.fillStyle(0x92400e, 1);
    signBg.fillRoundedRect(SAFE.centerX - 186, 154, 372, 44, 20);
    signBg.lineStyle(2.5, 0xfcd34d, 0.75);
    signBg.strokeRoundedRect(SAFE.centerX - 186, 154, 372, 44, 20);

    this.goalSignText = this.add
      .text(SAFE.centerX, 176, '对岸终点 · 距岸 5 步', {
        fontFamily: 'sans-serif',
        fontSize: '21px',
        color: '#fef3c7',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(7)
      .setResolution(this.dpr);

    // 起步河岸（Step 1 时在青蛙脚下，自然草坡）
    this.startBank = this.add.container(0, 666).setDepth(5);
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

  private buildHud(): void {
    const hudBg = this.add.graphics().setDepth(50);
    hudBg.fillStyle(0x041e2b, 0.72);
    hudBg.fillRoundedRect(SAFE.left, SAFE.top - 4, SAFE.width, 76, 24);
    hudBg.lineStyle(2, 0x67e8f9, 0.38);
    hudBg.strokeRoundedRect(SAFE.left, SAFE.top - 4, SAFE.width, 76, 24);

    // 左侧：带宝石小圆点的段位直达按钮
    const tierBtn = this.add.graphics().setDepth(51);
    tierBtn.fillStyle(0x0c3448, 1);
    tierBtn.fillRoundedRect(SAFE.left + 10, SAFE.top + 7, 232, 54, 18);
    tierBtn.lineStyle(2, 0x38bdf8, 0.65);
    tierBtn.strokeRoundedRect(SAFE.left + 10, SAFE.top + 7, 232, 54, 18);

    this.tierDot = this.add.circle(SAFE.left + 30, SAFE.top + 34, 7, 0x22c55e).setDepth(52);

    const tierHit = this.add
      .zone(SAFE.left + 126, SAFE.top + 34, 232, 54)
      .setDepth(55)
      .setInteractive({ useHandCursor: true });
    tierHit.on('pointerdown', () => {
      unlockAudio();
      if (this.state === 'PLAYING') this.openTierModal();
    });

    this.tierPillText = this.add
      .text(SAFE.left + 136, SAFE.top + 34, '', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
        color: '#f8fafc',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 中间：3颗立体红心 + 步数
    const heartStartX = SAFE.left + 276;
    for (let i = 0; i < MAX_HEARTS; i++) {
      const h = this.add
        .image(heartStartX + i * 35, SAFE.top + 23, 'heart_full')
        .setScale(0.82)
        .setDepth(52);
      this.heartIcons.push(h);
    }

    this.stepText = this.add
      .text(heartStartX + 35, SAFE.top + 53, '', {
        fontFamily: 'sans-serif',
        fontSize: '19px',
        color: '#bae6fd',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 右侧：积分与连击
    this.scoreText = this.add
      .text(SAFE.right - 114, SAFE.top + 23, '0', {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.comboText = this.add
      .text(SAFE.right - 114, SAFE.top + 52, '', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#fdba74',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 矢量音效按钮
    const muteCircle = this.add.circle(SAFE.right - 80, SAFE.top + 34, 21, 0x0c3448).setDepth(52);
    muteCircle.setStrokeStyle(2, 0x38bdf8, 0.55);
    muteCircle.setInteractive({ useHandCursor: true });
    this.muteIcon = this.add
      .image(SAFE.right - 80, SAFE.top + 34, isMuted() ? 'icon_sound_off' : 'icon_sound_on')
      .setScale(0.78)
      .setDepth(53);
    muteCircle.on('pointerdown', () => {
      unlockAudio();
      const next = !isMuted();
      setMuted(next);
      platform.setItem('muted', next);
      this.muteIcon.setTexture(next ? 'icon_sound_off' : 'icon_sound_on');
    });

    // 矢量音乐按钮
    const bgmCircle = this.add.circle(SAFE.right - 32, SAFE.top + 34, 21, 0x0c3448).setDepth(52);
    bgmCircle.setStrokeStyle(2, 0x38bdf8, 0.55);
    bgmCircle.setInteractive({ useHandCursor: true });
    this.bgmIcon = this.add
      .image(SAFE.right - 32, SAFE.top + 34, isBgmMuted() ? 'icon_music_off' : 'icon_music_on')
      .setScale(0.78)
      .setDepth(53);
    bgmCircle.on('pointerdown', () => {
      unlockAudio();
      const next = !isBgmMuted();
      setBgmMuted(next);
      platform.setItem('bgm_muted', next);
      this.bgmIcon.setTexture(next ? 'icon_music_off' : 'icon_music_on');
    });
  }

  private buildPromptDock(): void {
    // 顶部计时能量条（紧贴木框题板上方）
    const barBg = this.add.graphics().setDepth(50);
    barBg.fillStyle(0x051c29, 0.86);
    barBg.fillRoundedRect(SAFE.left + 6, 746, SAFE.width - 12, 34, 17);
    barBg.lineStyle(2.5, 0x7dd3fc, 0.45);
    barBg.strokeRoundedRect(SAFE.left + 6, 746, SAFE.width - 12, 34, 17);

    this.timerFill = this.add.graphics().setDepth(51);
    this.timerLabel = this.add
      .text(SAFE.centerX, 763, '', {
        fontFamily: 'sans-serif',
        fontSize: '19px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 立体木框羊皮纸题板（替代单调白色方框）
    const cardY = 794;
    const cardH = 314;
    const card = this.add.graphics().setDepth(50);

    // 水面阴影
    card.fillStyle(0x021722, 0.45);
    card.fillRoundedRect(SAFE.left + 2, cardY + 12, SAFE.width - 4, cardH, 30);

    // 立体木质外框底座与边框
    card.fillStyle(0x78350f, 1);
    card.fillRoundedRect(SAFE.left + 2, cardY + 5, SAFE.width - 4, cardH, 30);
    card.fillStyle(0xb45309, 1);
    card.fillRoundedRect(SAFE.left + 2, cardY, SAFE.width - 4, cardH, 30);

    // 羊皮纸/暖象牙内板
    card.fillStyle(0xfffbeb, 1);
    card.fillRoundedRect(SAFE.left + 12, cardY + 10, SAFE.width - 24, cardH - 22, 22);
    card.lineStyle(2, 0xfde68a, 0.9);
    card.strokeRoundedRect(SAFE.left + 14, cardY + 12, SAFE.width - 28, cardH - 26, 20);

    // 四个角金色铆钉装饰
    card.fillStyle(0xfbbf24, 1);
    for (const [rx, ry] of [
      [SAFE.left + 26, cardY + 24],
      [SAFE.right - 26, cardY + 24],
      [SAFE.left + 26, cardY + cardH - 26],
      [SAFE.right - 26, cardY + cardH - 26],
    ]) {
      card.fillCircle(rx, ry, 4.5);
    }

    this.modeBadgeBg = this.add.graphics().setDepth(51);
    this.modeBadgeText = this.add
      .text(SAFE.left + 44, cardY + 42, '', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.cardStepText = this.add
      .text(SAFE.right - 40, cardY + 42, '', {
        fontFamily: 'sans-serif',
        fontSize: '21px',
        color: '#78350f',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.promptMainText = this.add
      .text(SAFE.centerX, cardY + 132, '', {
        fontFamily: 'sans-serif',
        fontSize: '58px',
        color: '#1e293b',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: SAFE.width - 72 },
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.promptSubText = this.add
      .text(SAFE.centerX - 16, cardY + 198, '', {
        fontFamily: 'sans-serif',
        fontSize: '24px',
        color: '#64748b',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.voiceChip = this.add
      .image(SAFE.centerX + 110, cardY + 198, 'icon_voice_chip')
      .setScale(0.95)
      .setDepth(53)
      .setVisible(false);

    const speakHit = this.add
      .zone(SAFE.centerX, cardY + 150, SAFE.width - 48, 128)
      .setDepth(54)
      .setInteractive({ useHandCursor: true });
    speakHit.on('pointerdown', () => {
      unlockAudio();
      if (this.state === 'PLAYING' && this.activeQuestion?.mode === 'en2zh') {
        speakWord(this.activeQuestion.target.en);
        this.tweens.add({ targets: this.voiceChip, scale: 1.18, duration: 90, yoyo: true });
      }
    });

    this.feedbackBg = this.add.graphics().setDepth(51);
    this.drawFeedbackStrip(0xfef3c7, 0xf59e0b);

    this.feedbackText = this.add
      .text(SAFE.centerX, cardY + 266, '', {
        fontFamily: 'sans-serif',
        fontSize: '21px',
        color: '#92400e',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);
  }

  private drawFeedbackStrip(fillColor: number, strokeColor: number): void {
    const cardY = 794;
    this.feedbackBg.clear();
    this.feedbackBg.fillStyle(fillColor, 1);
    this.feedbackBg.fillRoundedRect(SAFE.left + 28, cardY + 242, SAFE.width - 56, 46, 14);
    this.feedbackBg.lineStyle(1.5, strokeColor, 0.45);
    this.feedbackBg.strokeRoundedRect(SAFE.left + 28, cardY + 242, SAFE.width - 56, 46, 14);
  }

  private drawTimerBar(ratio: number, label: string, color: number): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    const maxW = SAFE.width - 20;
    const w = Math.max(22, Math.round(maxW * clamped));
    this.timerFill.clear();
    if (clamped > 0.01) {
      this.timerFill.fillStyle(color, 1);
      this.timerFill.fillRoundedRect(SAFE.left + 10, 750, w, 26, 13);
      // 能量条顶部高光
      this.timerFill.fillStyle(0xffffff, 0.28);
      this.timerFill.fillRoundedRect(SAFE.left + 14, 753, Math.max(12, w - 8), 8, 4);
    }
    this.timerLabel.setText(label);
  }

  private startLevel(level: number, resetScore = false): void {
    this.modalContainer.setVisible(false);
    this.modalContainer.removeAll(true);

    this.currentLevel = Math.max(1, Math.min(TOTAL_LEVELS, level));
    platform.setItem('last_level', this.currentLevel);
    if (resetScore) this.score = 0;

    this.levelCfg = getLevelConfig(this.currentLevel);
    const tierMeta = getTierMeta(this.levelCfg.tier);
    this.renderBiomeBackdrop(tierMeta);

    this.levelWords = buildLevelPool(this.levelCfg.tier, this.levelCfg.steps);
    this.stepIndex = 0;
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

    this.startBank.setVisible(true).setY(666).setAlpha(1);
    this.frog
      .setTexture('frog_idle')
      .setPosition(SAFE.centerX, this.frogBaseY)
      .setAngle(0)
      .setAlpha(1)
      .setScale(0.92);
    this.frogShadow.setPosition(SAFE.centerX, this.frogBaseY + 34).setAlpha(0.35).setScale(1);

    this.updateHud();
    this.renderStep();
  }

  private updateHud(): void {
    const tierMeta = getTierMeta(this.levelCfg.tier);
    this.tierDot.setFillStyle(tierMeta.color);
    this.tierPillText.setText(`${tierMeta.shortName} · 第${this.currentLevel}关 ▾`);

    for (let i = 0; i < MAX_HEARTS; i++) {
      this.heartIcons[i].setTexture(i < this.hearts ? 'heart_full' : 'heart_empty');
    }

    this.stepText.setText(`${this.stepIndex + 1} / ${this.levelCfg.steps} 步`);
    this.scoreText.setText(`${this.score} 分`);
    this.comboText.setText(this.combo >= 2 ? `连击 x${this.combo}` : `最高 x${this.maxCombo}`);

    const leftSteps = this.levelCfg.steps - this.stepIndex;
    this.goalSignText.setText(
      leftSteps <= 1
        ? `★ 最后一跃！跳上对岸过关`
        : `${tierMeta.name} · 距对岸还剩 ${leftSteps} 步`,
    );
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
    this.refreshPreviewRow(tierMeta.padStyle, this.levelCfg.options);
    this.updateHud();
    this.renderPromptCard();
    this.spawnActivePads(tierMeta.padStyle);
  }

  private renderPromptCard(): void {
    const q = this.activeQuestion;
    const isEn2Zh = q.mode === 'en2zh';

    this.modeBadgeBg.clear();
    this.modeBadgeBg.fillStyle(isEn2Zh ? 0x0284c7 : 0xd97706, 1);
    this.modeBadgeBg.fillRoundedRect(SAFE.left + 32, 818, 212, 36, 12);
    this.modeBadgeText.setText(isEn2Zh ? '看英文 · 选中文' : '看中文 · 选英文');
    this.cardStepText.setText(`第 ${this.stepIndex + 1} / ${this.levelCfg.steps} 步`);

    const len = q.promptText.length;
    const mainSize = isEn2Zh ? (len > 11 ? 42 : len > 8 ? 50 : 58) : len > 8 ? 40 : 48;
    this.promptMainText.setFontSize(mainSize).setText(q.promptText);

    if (isEn2Zh) {
      this.promptSubText.setX(SAFE.centerX - 18).setText(q.promptSub);
      this.voiceChip
        .setX(this.promptSubText.x + this.promptSubText.width / 2 + 24)
        .setVisible(true);
    } else {
      this.promptSubText.setX(SAFE.centerX).setText(q.promptSub);
      this.voiceChip.setVisible(false);
    }

    const padWord = getTierMeta(this.levelCfg.tier).padStyle === 'leaf' ? '荷叶' : '木筏';
    this.drawFeedbackStrip(0xfef3c7, 0xf59e0b);
    this.feedbackText
      .setColor('#92400e')
      .setText(
        this.combo >= 2
          ? `连击 x${this.combo} 加成！小心${padWord}漂到岸边`
          : `跳中${padWord}即读发音 · 小心${padWord}漂到岸边`,
      );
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

      const bg = this.add.image(0, 0, tex).setScale(scale);
      const ring = this.add.graphics();

      const isEn = this.activeQuestion.mode === 'zh2en';
      const len = opt.label.length;
      const fontSize = isEn
        ? len >= 9
          ? 21
          : len >= 7
            ? 24
            : 27
        : len >= 5
          ? 21
          : len >= 4
            ? 24
            : 27;

      const label = this.add
        .text(0, -4, opt.label, {
          fontFamily: 'sans-serif',
          fontSize: `${fontSize}px`,
          color: '#ffffff',
          fontStyle: 'bold',
          align: 'center',
          stroke: padStyle === 'leaf' ? '#064e3b' : '#451a03',
          strokeThickness: 5,
          wordWrap: { width: this.levelCfg.options === 2 ? 172 : 150 },
        })
        .setOrigin(0.5)
        .setResolution(this.dpr);

      container.add([bg, ring, label]);
      bg.setInteractive({ useHandCursor: true });

      const node: PadNode = {
        container,
        bg,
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
    this.hasStartedFirstTap = true;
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
    const isFast = elapsed <= FAST_ANSWER_SEC;

    this.correctCount += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    const gained = 100 + (this.combo - 1) * 20 + (isFast ? 50 : 0);
    this.score += gained;
    platform.setItem('best_score_session', Math.max(platform.getItem('best_score_session', 0), this.score));
    this.scoreText.setText(`${this.score} 分`);

    speakWord(this.activeQuestion.target.en);
    playJump();
    playCorrect(this.combo);
    platform.vibrate(18);

    pad.ring.clear();
    pad.ring.lineStyle(5, 0x4ade80, 1);
    pad.ring.strokeEllipse(0, -4, 178, 118);

    const tapX = pad.container.x;
    this.spawnSplash(tapX, ACTIVE_Y + 12, 0xbef264, 9);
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
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 270,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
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
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 340,
          onUpdate: (tw) => {
            const t = tw.getValue() ?? 0;
            this.frog.x = Phaser.Math.Linear(sx, SAFE.centerX, t);
            this.frog.y = Phaser.Math.Linear(sy, 210, t) - Math.sin(t * Math.PI) * 70;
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
    if (this.currentPad) this.currentPad.destroy();
    this.currentPad = this.add
      .image(landedX, ACTIVE_Y, texKey)
      .setScale(landedPad.bg.scaleX)
      .setDepth(15);

    this.clearActivePads();

    if (this.startBank.visible) {
      this.tweens.add({
        targets: this.startBank,
        y: 820,
        alpha: 0,
        duration: 240,
        onComplete: () => this.startBank.setVisible(false),
      });
    }

    this.tweens.add({
      targets: [this.currentPad],
      y: FROG_PAD_Y,
      duration: 240,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: this.frog,
      x: landedX,
      y: this.frogBaseY,
      duration: 240,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.stepIndex += 1;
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
    pad.eliminated = true;
    pad.bg.disableInteractive();
    this.combo = 0;
    this.hearts = Math.max(0, this.hearts - 1);
    this.recordWrongWord(this.activeQuestion.target);
    this.updateHud();

    playWrong();
    platform.vibrate(45);

    pad.ring.clear();
    pad.ring.lineStyle(5, 0xf87171, 1);
    pad.ring.strokeEllipse(0, -4, 178, 118);
    const px = pad.container.x;
    this.spawnSplash(px, ACTIVE_Y + 8, 0xfca5a5, 8);
    this.showFloatingText(px, ACTIVE_Y - 58, '答错 -1 心', '#fca5a5');

    this.tweens.add({
      targets: pad.container,
      y: ACTIVE_Y + 28,
      alpha: 0.25,
      scale: 0.72,
      duration: 260,
    });

    const w = this.activeQuestion.target;
    this.drawFeedbackStrip(0xfee2e2, 0xef4444);
    this.feedbackText.setColor('#b91c1c').setText(`记一下：${w.en} = ${w.zh}`);

    if (this.hearts <= 0) {
      this.state = 'ANIMATING';
      const rightPad = this.activePads.find((p) => this.activeQuestion.options[p.optionIndex].isCorrect);
      if (rightPad) {
        rightPad.ring.clear();
        rightPad.ring.lineStyle(5, 0x4ade80, 1);
        rightPad.ring.strokeEllipse(0, -4, 182, 120);
      }
      this.time.delayedCall(900, () => this.finishLevel(false));
    }
  }

  private handleStepTimeout(hitEdge = false): void {
    this.state = 'ANIMATING';
    this.combo = 0;
    this.attemptCount += 1;
    this.hearts = Math.max(0, this.hearts - 1);
    this.recordWrongWord(this.activeQuestion.target);
    this.updateHud();

    playWaterFall();
    platform.vibrate(55);

    const w = this.activeQuestion.target;
    const reason = hitEdge ? '荷叶碰边落水！' : '超时落水！';
    this.drawFeedbackStrip(0xfee2e2, 0xef4444);
    this.feedbackText.setColor('#b91c1c').setText(`${reason} 正解：${w.en} = ${w.zh}`);

    if (this.currentPad) {
      this.tweens.add({
        targets: this.currentPad,
        y: FROG_PAD_Y + 34,
        angle: this.currentPadDir * 24,
        alpha: 0,
        duration: 320,
      });
    }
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
        p.ring.strokeEllipse(0, -4, 182, 120);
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
        this.frog.setPosition(SAFE.centerX, this.frogBaseY);
        const extra = buildLevelPool(this.levelCfg.tier, 1)[0];
        this.levelWords[this.stepIndex] = extra;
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

  private openTierModal(): void {
    this.state = 'PAUSED_MODAL';
    this.modalContainer.removeAll(true).setVisible(true);

    const backdrop = this.add
      .rectangle(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT, 0x020617, 0.72)
      .setInteractive();
    this.modalContainer.add(backdrop);

    const cardW = SAFE.width - 12;
    const cardH = 684;
    const cardX = SAFE.centerX - cardW / 2;
    const cardY = 228;

    const panel = this.add.graphics();
    panel.fillStyle(0x78350f, 1);
    panel.fillRoundedRect(cardX, cardY + 6, cardW, cardH, 30);
    panel.fillStyle(0xfffbeb, 1);
    panel.fillRoundedRect(cardX, cardY, cardW, cardH, 30);
    panel.lineStyle(5, 0xb45309, 1);
    panel.strokeRoundedRect(cardX, cardY, cardW, cardH, 30);
    this.modalContainer.add(panel);

    this.modalContainer.add(
      this.add
        .text(SAFE.centerX, cardY + 52, '直达段位 · 选择水域关卡', {
          fontFamily: 'sans-serif',
          fontSize: '32px',
          color: '#1e293b',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setResolution(this.dpr),
    );

    TIERS.forEach((tier, i) => {
      const by = cardY + 112 + i * 114;
      const isCurrent = this.levelCfg.tier === tier.id;
      const g = this.add.graphics();
      g.fillStyle(0xe2e8f0, 1);
      g.fillRoundedRect(cardX + 26, by + 4, cardW - 52, 94, 20);
      g.fillStyle(isCurrent ? 0xecfeff : 0xffffff, 1);
      g.fillRoundedRect(cardX + 26, by, cardW - 52, 94, 20);
      g.lineStyle(3, tier.color, isCurrent ? 1 : 0.7);
      g.strokeRoundedRect(cardX + 26, by, cardW - 52, 94, 20);
      this.modalContainer.add(g);

      const dot = this.add.circle(cardX + 52, by + 33, 9, tier.color);
      const title = this.add
        .text(cardX + 72, by + 33, `${tier.name}（第 ${tier.startLevel}–${tier.endLevel} 关）`, {
          fontFamily: 'sans-serif',
          fontSize: '25px',
          color: '#0f172a',
          fontStyle: 'bold',
        })
        .setOrigin(0, 0.5)
        .setResolution(this.dpr);

      const sub = this.add
        .text(cardX + 72, by + 66, tier.subtitle, {
          fontFamily: 'sans-serif',
          fontSize: '20px',
          color: '#64748b',
        })
        .setOrigin(0, 0.5)
        .setResolution(this.dpr);

      const goBadge = this.add
        .text(cardX + cardW - 46, by + 47, '直达 →', {
          fontFamily: 'sans-serif',
          fontSize: '23px',
          color: '#0284c7',
          fontStyle: 'bold',
        })
        .setOrigin(1, 0.5)
        .setResolution(this.dpr);

      const hit = this.add
        .zone(SAFE.centerX, by + 47, cardW - 52, 94)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.startLevel(tier.startLevel, false));

      this.modalContainer.add([dot, title, sub, goBadge, hit]);
    });

    const closeBtn = this.makeButton(SAFE.centerX, cardY + cardH - 58, 250, 60, 0x334155, 0x1e293b, '继续当前关', () => {
      this.modalContainer.setVisible(false).removeAll(true);
      this.state = 'PLAYING';
    });
    this.modalContainer.add(closeBtn);
  }

  private finishLevel(won: boolean): void {
    this.state = 'ENDED';
    if (won) {
      playLevelClear();
      this.spawnSplash(SAFE.centerX, 240, 0xfde047, 16);
    } else {
      playFail();
    }

    const accuracy = this.attemptCount > 0 ? Math.round((this.correctCount / this.attemptCount) * 100) : 100;
    const tierMeta = getTierMeta(this.levelCfg.tier);
    void platform.reportScore(this.score, { level: this.currentLevel, won, accuracy });

    this.modalContainer.removeAll(true).setVisible(true);
    const backdrop = this.add
      .rectangle(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT, 0x020617, 0.78)
      .setInteractive();
    this.modalContainer.add(backdrop);

    const cardW = SAFE.width - 10;
    const cardH = 828;
    const cardX = SAFE.centerX - cardW / 2;
    const cardY = 144;

    const panel = this.add.graphics();
    panel.fillStyle(won ? 0x166534 : 0x9a3412, 1);
    panel.fillRoundedRect(cardX, cardY + 7, cardW, cardH, 32);
    panel.fillStyle(0xfffbeb, 1);
    panel.fillRoundedRect(cardX, cardY, cardW, cardH, 32);
    panel.lineStyle(5, won ? 0x22c55e : 0xf97316, 1);
    panel.strokeRoundedRect(cardX, cardY, cardW, cardH, 32);
    this.modalContainer.add(panel);

    const allClear = won && this.currentLevel >= TOTAL_LEVELS;
    const titleStr = allClear
      ? '全 20 关制霸通关！'
      : won
        ? `第 ${this.currentLevel} 关 过河成功！`
        : '差一点就上岸了';

    this.modalContainer.add(
      this.add
        .text(SAFE.centerX, cardY + 54, titleStr, {
          fontFamily: 'sans-serif',
          fontSize: '36px',
          color: '#0f172a',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setResolution(this.dpr),
    );

    this.modalContainer.add(
      this.add
        .text(SAFE.centerX, cardY + 102, `词汇段位：${tierMeta.name} · 准确率 ${accuracy}%`, {
          fontFamily: 'sans-serif',
          fontSize: '22px',
          color: '#475569',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setResolution(this.dpr),
    );

    const statBg = this.add.graphics();
    statBg.fillStyle(0xfef3c7, 1);
    statBg.fillRoundedRect(cardX + 24, cardY + 134, cardW - 48, 92, 18);
    statBg.lineStyle(2, 0xfde68a, 1);
    statBg.strokeRoundedRect(cardX + 24, cardY + 134, cardW - 48, 92, 18);
    this.modalContainer.add(statBg);

    const stats = [
      { label: '总积分', val: `${this.score}` },
      { label: '最高连击', val: `x${this.maxCombo}` },
      { label: '本关失误', val: `${this.wrongWords.length} 词` },
    ];
    stats.forEach((s, idx) => {
      const sx = cardX + 24 + ((cardW - 48) / 3) * (idx + 0.5);
      this.modalContainer.add([
        this.add
          .text(sx, cardY + 166, s.val, {
            fontFamily: 'sans-serif',
            fontSize: '30px',
            color: '#78350f',
            fontStyle: 'bold',
          })
          .setOrigin(0.5)
          .setResolution(this.dpr),
        this.add
          .text(sx, cardY + 202, s.label, {
            fontFamily: 'sans-serif',
            fontSize: '19px',
            color: '#92400e',
          })
          .setOrigin(0.5)
          .setResolution(this.dpr),
      ]);
    });

    const reviewY = cardY + 250;
    this.modalContainer.add(
      this.add
        .text(cardX + 30, reviewY, '本局错词速记（点击可听发音，可截图收藏）', {
          fontFamily: 'sans-serif',
          fontSize: '21px',
          color: '#1e293b',
          fontStyle: 'bold',
        })
        .setOrigin(0, 0.5)
        .setResolution(this.dpr),
    );

    const box = this.add.graphics();
    box.fillStyle(0xffffff, 1);
    box.fillRoundedRect(cardX + 24, reviewY + 24, cardW - 48, 280, 18);
    box.lineStyle(2, 0xe2e8f0, 1);
    box.strokeRoundedRect(cardX + 24, reviewY + 24, cardW - 48, 280, 18);
    this.modalContainer.add(box);

    if (this.wrongWords.length === 0) {
      this.modalContainer.add(
        this.add
          .text(SAFE.centerX, reviewY + 162, '本关零失误！一次全部跳对', {
            fontFamily: 'sans-serif',
            fontSize: '26px',
            color: '#16a34a',
            fontStyle: 'bold',
          })
          .setOrigin(0.5)
          .setResolution(this.dpr),
      );
    } else {
      this.wrongWords.slice(0, 4).forEach((item, idx) => {
        const wy = reviewY + 62 + idx * 62;
        const rowBg = this.add.graphics();
        rowBg.fillStyle(0xf8fafc, 1);
        rowBg.fillRoundedRect(cardX + 36, wy - 24, cardW - 72, 48, 12);

        const chip = this.add.image(cardX + 62, wy, 'icon_voice_chip').setScale(0.8);
        const rowHit = this.add
          .zone(SAFE.centerX, wy, cardW - 72, 50)
          .setInteractive({ useHandCursor: true });
        rowHit.on('pointerdown', () => {
          unlockAudio();
          speakWord(item.en);
          this.tweens.add({ targets: chip, scale: 1.0, duration: 90, yoyo: true });
        });
        this.modalContainer.add([
          rowBg,
          chip,
          this.add
            .text(cardX + 90, wy, `${item.en}  ${item.ipa}`, {
              fontFamily: 'sans-serif',
              fontSize: '21px',
              color: '#0f172a',
              fontStyle: 'bold',
            })
            .setOrigin(0, 0.5)
            .setResolution(this.dpr),
          this.add
            .text(cardX + cardW - 48, wy, `${item.pos} ${item.zh}`, {
              fontFamily: 'sans-serif',
              fontSize: '21px',
              color: '#dc2626',
              fontStyle: 'bold',
            })
            .setOrigin(1, 0.5)
            .setResolution(this.dpr),
          rowHit,
        ]);
      });
    }

    const shareMsg = this.add
      .text(SAFE.centerX, cardY + 586, '', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#0284c7',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setResolution(this.dpr);
    this.modalContainer.add(shareMsg);

    const primaryLabel = allClear
      ? '从头再闯 (第1关)'
      : won
        ? `下一关 (第 ${this.currentLevel + 1} 关) →`
        : '再试本关';
    const primaryBtn = this.makeButton(
      SAFE.centerX,
      cardY + 644,
      cardW - 60,
      74,
      won ? 0x16a34a : 0x0284c7,
      won ? 0x14532d : 0x0369a1,
      primaryLabel,
      () => {
        if (allClear) this.startLevel(1, true);
        else if (won) this.startLevel(this.currentLevel + 1, false);
        else this.startLevel(this.currentLevel, false);
      },
    );

    const btnW = (cardW - 76) / 2;
    const shareBtn = this.makeButton(
      SAFE.centerX - btnW / 2 - 8,
      cardY + 738,
      btnW,
      64,
      0xf59e0b,
      0xb45309,
      '分享 / 截图战绩',
      async () => {
        const res = await platform.share({
          title: `青蛙过河背单词 · 第${this.currentLevel}关(${tierMeta.shortName})`,
          text: `我在抖音小站《青蛙过河》拿到 ${this.score} 分，最高连击 x${this.maxCombo}！`,
        });
        shareMsg.setText(res.ok ? '已唤起分享！' : '可直接截图本页发评论区 #抖音小站');
      },
    );
    const tierBtn = this.makeButton(
      SAFE.centerX + btnW / 2 + 8,
      cardY + 738,
      btnW,
      64,
      0x475569,
      0x1e293b,
      '直达换段位',
      () => this.openTierModal(),
    );

    this.modalContainer.add([primaryBtn, shareBtn, tierBtn]);
  }

  private makeButton(
    cx: number,
    cy: number,
    w: number,
    h: number,
    topColor: number,
    lipColor: number,
    text: string,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);
    const g = this.add.graphics();
    // 3D 立体底座与高光顶边
    g.fillStyle(lipColor, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
    g.fillStyle(topColor, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    g.fillStyle(0xffffff, 0.18);
    g.fillRoundedRect(-w / 2 + 12, -h / 2 + 4, w - 24, 14, 7);

    const lbl = this.add
      .text(0, 0, text, {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setResolution(this.dpr);
    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      unlockAudio();
      this.tweens.add({ targets: c, scale: 0.95, duration: 55, yoyo: true });
      onClick();
    });
    c.add([g, lbl, hit]);
    return c;
  }
}
