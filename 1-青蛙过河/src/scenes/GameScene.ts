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

const PREVIEW_Y = 292;
const ACTIVE_Y = 472;
const FROG_PAD_Y = 656;
const FAST_ANSWER_SEC = 1.5;
const RIVER_LEFT = SAFE.left;
const RIVER_RIGHT = SAFE.right;
const PAD_EDGE_MARGIN = 78;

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
  private activeMaxOffset = 44;
  private currentPadDir: 1 | -1 = 1;
  private currentPadSpeed = 55;

  // 场景对象
  private waveLines: { obj: Phaser.GameObjects.Rectangle; speed: number }[] = [];
  private startBank!: Phaser.GameObjects.Container;
  private goalBank!: Phaser.GameObjects.Container;
  private goalSubText!: Phaser.GameObjects.Text;
  private previewRow!: Phaser.GameObjects.Container;
  private activePads: PadNode[] = [];
  private currentPad: Phaser.GameObjects.Image | null = null;
  private frog!: Phaser.GameObjects.Image;
  private frogBaseY = FROG_PAD_Y - 14;

  // HUD
  private tierPillText!: Phaser.GameObjects.Text;
  private heartIcons: Phaser.GameObjects.Image[] = [];
  private stepText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private bgmText!: Phaser.GameObjects.Text;

  // 计时条 & 题干卡
  private timerFill!: Phaser.GameObjects.Graphics;
  private timerLabel!: Phaser.GameObjects.Text;
  private modeBadgeBg!: Phaser.GameObjects.Graphics;
  private modeBadgeText!: Phaser.GameObjects.Text;
  private cardStepText!: Phaser.GameObjects.Text;
  private promptMainText!: Phaser.GameObjects.Text;
  private promptSubText!: Phaser.GameObjects.Text;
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

    this.drawRiverBackground();
    this.buildBanks();
    this.buildPreviewRow();
    this.buildFrog();
    this.buildHud();
    this.buildPromptArea();

    this.modalContainer = this.add.container(0, 0).setDepth(200).setVisible(false);

    platform.onPause(() => {
      suspendAudio();
      if (this.state === 'PLAYING') {
        this.scene.pause();
      }
    });
    platform.onResume(() => {
      resumeAudio();
      if (this.scene.isPaused()) {
        this.scene.resume();
      }
    });

    this.startLevel(this.currentLevel, false);
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;

    // 河水波纹始终轻柔流动
    for (const w of this.waveLines) {
      w.obj.x += w.speed * dt;
      if (w.obj.x > DESIGN_WIDTH + 120) w.obj.x = -120;
    }

    if (this.state !== 'PLAYING' && this.state !== 'ANIMATING') return;

    // 前排可选荷叶/木板左右漂动（第1关第1步首次点击前仅极缓晃动，方便看清规则）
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

    // 第1关第1步首次点击前不倒计时
    if (isIntroFreeze) {
      this.drawTimerBar(1, '首步不限时 · 点击对应荷叶起跳 👆', 0x22c55e);
      return;
    }

    // 青蛙脚下的荷叶同步左右漂向河岸边
    let hitEdge = false;
    if (this.currentPad) {
      this.currentPad.x += this.currentPadDir * this.currentPadSpeed * dt;
      this.frog.x = this.currentPad.x;
      const leftEdge = RIVER_LEFT + PAD_EDGE_MARGIN;
      const rightEdge = RIVER_RIGHT - PAD_EDGE_MARGIN;
      if (this.currentPad.x <= leftEdge || this.currentPad.x >= rightEdge) {
        this.currentPad.x = Phaser.Math.Clamp(this.currentPad.x, leftEdge, rightEdge);
        this.frog.x = this.currentPad.x;
        hitEdge = true;
      }
    }

    this.stepRemaining = Math.max(0, this.stepRemaining - dt);
    const ratio = this.stepRemaining / this.stepDuration;
    const color = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    this.drawTimerBar(ratio, `${this.stepRemaining.toFixed(1)}s`, color);

    // 最后 1.5s 荷叶微颤提醒 + 滴答声
    if (this.stepRemaining <= 1.5 && this.stepRemaining > 0) {
      const whole = Math.ceil(this.stepRemaining * 2);
      if (whole !== this.lastTickWhole) {
        this.lastTickWhole = whole;
        playTick();
      }
      const jitter = Math.sin(_time * 0.045) * 3;
      for (const pad of this.activePads) {
        if (!pad.eliminated) {
          pad.container.y = pad.baseY + jitter;
        }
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

  private drawRiverBackground(): void {
    const bg = this.add.graphics();
    // 分段渐变模拟深浅河水
    const bands = 16;
    const bandH = Math.ceil(DESIGN_HEIGHT / bands);
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const r = Math.round(10 + t * 8);
      const g = Math.round(62 + Math.sin(t * Math.PI) * 44);
      const b = Math.round(92 + Math.sin(t * Math.PI) * 46);
      bg.fillStyle((r << 16) | (g << 8) | b, 1);
      bg.fillRect(0, i * bandH, DESIGN_WIDTH, bandH + 2);
    }

    // 河道左右边缘岸线（清晰提示碰到边上会掉河里，置于水波纹之上）
    const bankEdge = this.add.graphics().setDepth(2);
    bankEdge.fillStyle(0x124734, 1);
    bankEdge.fillRect(0, 160, RIVER_LEFT - 4, 595);
    bankEdge.fillRect(RIVER_RIGHT + 4, 160, DESIGN_WIDTH - (RIVER_RIGHT + 4), 595);
    bankEdge.fillStyle(0x86efac, 0.45);
    bankEdge.fillRect(RIVER_LEFT - 4, 160, 4, 595);
    bankEdge.fillRect(RIVER_RIGHT, 160, 4, 595);

    // 岸边木桩点缀
    bankEdge.fillStyle(0x92400e, 0.95);
    for (let py = 200; py <= 720; py += 65) {
      bankEdge.fillCircle(RIVER_LEFT - 10, py, 7);
      bankEdge.fillCircle(RIVER_RIGHT + 10, py, 7);
    }

    // 动态水波纹
    for (let i = 0; i < 14; i++) {
      const x = Phaser.Math.Between(0, DESIGN_WIDTH);
      const y = 210 + i * 38;
      const w = Phaser.Math.Between(48, 120);
      const rect = this.add.rectangle(x, y, w, 4, 0x99f6e4, Phaser.Math.FloatBetween(0.08, 0.2));
      this.waveLines.push({ obj: rect, speed: Phaser.Math.Between(18, 42) });
    }
  }

  private buildBanks(): void {
    // 起步绿岸（Step 1 时在青蛙脚下）
    this.startBank = this.add.container(0, 668);
    const sg = this.add.graphics();
    sg.fillStyle(0x15803d, 1);
    sg.fillRoundedRect(-20, 0, DESIGN_WIDTH + 40, 100, 36);
    sg.fillStyle(0x22c55e, 1);
    sg.fillRoundedRect(-20, 0, DESIGN_WIDTH + 40, 26, 20);
    this.startBank.add(sg);
    const startLbl = this.add
      .text(SAFE.centerX, 44, '起点河岸', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
        color: '#dcfce7',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setResolution(this.dpr);
    this.startBank.add(startLbl);

    // 终点对岸（顶部，临近过关时高亮）
    this.goalBank = this.add.container(0, 166).setDepth(5);
    const gg = this.add.graphics();
    gg.fillStyle(0x166534, 0.95);
    gg.fillRoundedRect(SAFE.left, 0, SAFE.width, 64, 20);
    gg.lineStyle(3, 0x4ade80, 0.8);
    gg.strokeRoundedRect(SAFE.left, 0, SAFE.width, 64, 20);
    this.goalBank.add(gg);

    this.goalSubText = this.add
      .text(SAFE.centerX, 32, '🏁 对岸终点 · 冲刺中', {
        fontFamily: 'sans-serif',
        fontSize: '24px',
        color: '#fef08a',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setResolution(this.dpr);
    this.goalBank.add(this.goalSubText);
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
      const img = this.add.image(x, 0, tex).setScale(0.68).setAlpha(0.45);
      this.previewRow.add(img);
    }
  }

  private buildFrog(): void {
    this.frog = this.add
      .image(SAFE.centerX, this.frogBaseY, 'frog_idle')
      .setDepth(40)
      .setScale(0.95);

    this.tweens.add({
      targets: this.frog,
      scaleY: 0.9,
      scaleX: 1.0,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private buildHud(): void {
    const hudBg = this.add.graphics().setDepth(50);
    hudBg.fillStyle(0x062030, 0.72);
    hudBg.fillRoundedRect(SAFE.left, SAFE.top, SAFE.width, 74, 22);
    hudBg.lineStyle(2, 0x38bdf8, 0.35);
    hudBg.strokeRoundedRect(SAFE.left, SAFE.top, SAFE.width, 74, 22);

    // 左侧：段位直达入口按钮
    const tierBtn = this.add.graphics().setDepth(51);
    tierBtn.fillStyle(0x0f3b54, 1);
    tierBtn.fillRoundedRect(SAFE.left + 10, SAFE.top + 10, 232, 54, 16);
    tierBtn.lineStyle(2, 0x38bdf8, 0.6);
    tierBtn.strokeRoundedRect(SAFE.left + 10, SAFE.top + 10, 232, 54, 16);

    const tierHit = this.add
      .zone(SAFE.left + 126, SAFE.top + 37, 232, 54)
      .setDepth(55)
      .setInteractive({ useHandCursor: true });
    tierHit.on('pointerdown', () => {
      unlockAudio();
      if (this.state === 'PLAYING') {
        this.openTierModal();
      }
    });

    this.tierPillText = this.add
      .text(SAFE.left + 126, SAFE.top + 37, '', {
        fontFamily: 'sans-serif',
        fontSize: '23px',
        color: '#f8fafc',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 中间：3颗心 + 步数
    const heartStartX = SAFE.left + 278;
    for (let i = 0; i < MAX_HEARTS; i++) {
      const h = this.add
        .image(heartStartX + i * 36, SAFE.top + 26, 'heart_full')
        .setScale(0.84)
        .setDepth(52);
      this.heartIcons.push(h);
    }

    this.stepText = this.add
      .text(heartStartX + 36, SAFE.top + 56, '', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#bae6fd',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 右侧：分数 & 连击
    this.scoreText = this.add
      .text(SAFE.right - 114, SAFE.top + 25, '0', {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.comboText = this.add
      .text(SAFE.right - 114, SAFE.top + 54, '', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#fdba74',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 声音总开关（音效+语音）
    const muteCircle = this.add.circle(SAFE.right - 80, SAFE.top + 37, 21, 0x0f3b54).setDepth(52);
    muteCircle.setStrokeStyle(2, 0x38bdf8, 0.5);
    muteCircle.setInteractive({ useHandCursor: true });
    this.muteText = this.add
      .text(SAFE.right - 80, SAFE.top + 37, isMuted() ? '🔇' : '🔊', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
      })
      .setOrigin(0.5)
      .setDepth(53)
      .setResolution(this.dpr);
    muteCircle.on('pointerdown', () => {
      unlockAudio();
      const next = !isMuted();
      setMuted(next);
      platform.setItem('muted', next);
      this.muteText.setText(next ? '🔇' : '🔊');
    });

    // 背景音乐独立开关
    const bgmCircle = this.add.circle(SAFE.right - 32, SAFE.top + 37, 21, 0x0f3b54).setDepth(52);
    bgmCircle.setStrokeStyle(2, 0x38bdf8, 0.5);
    bgmCircle.setInteractive({ useHandCursor: true });
    this.bgmText = this.add
      .text(SAFE.right - 32, SAFE.top + 37, isBgmMuted() ? '🚫' : '🎵', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
      })
      .setOrigin(0.5)
      .setDepth(53)
      .setResolution(this.dpr);
    bgmCircle.on('pointerdown', () => {
      unlockAudio();
      const next = !isBgmMuted();
      setBgmMuted(next);
      platform.setItem('bgm_muted', next);
      this.bgmText.setText(next ? '🚫' : '🎵');
    });
  }

  private buildPromptArea(): void {
    // 计时条底槽
    const barBg = this.add.graphics().setDepth(50);
    barBg.fillStyle(0x051c29, 0.82);
    barBg.fillRoundedRect(SAFE.left + 4, 750, SAFE.width - 8, 36, 18);
    barBg.lineStyle(2, 0x38bdf8, 0.35);
    barBg.strokeRoundedRect(SAFE.left + 4, 750, SAFE.width - 8, 36, 18);

    this.timerFill = this.add.graphics().setDepth(51);
    this.timerLabel = this.add
      .text(SAFE.centerX, 768, '', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    // 底部题干卡片（在抖音底部文案安全区之上）
    const cardY = 800;
    const cardH = 304;
    const card = this.add.graphics().setDepth(50);
    card.fillStyle(0x041a27, 0.35);
    card.fillRoundedRect(SAFE.left + 4, cardY + 8, SAFE.width - 8, cardH, 28);
    card.fillStyle(0xfdfcf7, 1);
    card.fillRoundedRect(SAFE.left + 4, cardY, SAFE.width - 8, cardH, 28);
    card.lineStyle(4, 0x7dd3fc, 0.9);
    card.strokeRoundedRect(SAFE.left + 4, cardY, SAFE.width - 8, cardH, 28);

    this.modeBadgeBg = this.add.graphics().setDepth(51);
    this.modeBadgeText = this.add
      .text(SAFE.left + 26, cardY + 34, '', {
        fontFamily: 'sans-serif',
        fontSize: '21px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.cardStepText = this.add
      .text(SAFE.right - 26, cardY + 34, '', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
        color: '#64748b',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.promptMainText = this.add
      .text(SAFE.centerX, cardY + 130, '', {
        fontFamily: 'sans-serif',
        fontSize: '54px',
        color: '#0f172a',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: SAFE.width - 56 },
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    this.promptSubText = this.add
      .text(SAFE.centerX, cardY + 196, '', {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        color: '#475569',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);

    const speakHit = this.add
      .zone(SAFE.centerX, cardY + 150, SAFE.width - 40, 128)
      .setDepth(53)
      .setInteractive({ useHandCursor: true });
    speakHit.on('pointerdown', () => {
      unlockAudio();
      if (this.state === 'PLAYING' && this.activeQuestion?.mode === 'en2zh') {
        speakWord(this.activeQuestion.target.en);
      }
    });

    // 卡片底部提示条
    const footBg = this.add.graphics().setDepth(51);
    footBg.fillStyle(0xf1f5f9, 1);
    footBg.fillRoundedRect(SAFE.left + 20, cardY + 236, SAFE.width - 40, 48, 14);

    this.feedbackText = this.add
      .text(SAFE.centerX, cardY + 260, '', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
        color: '#334155',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setResolution(this.dpr);
  }

  private drawTimerBar(ratio: number, label: string, color: number): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    const maxW = SAFE.width - 16;
    const w = Math.max(20, Math.round(maxW * clamped));
    this.timerFill.clear();
    if (clamped > 0.01) {
      this.timerFill.fillStyle(color, 1);
      this.timerFill.fillRoundedRect(SAFE.left + 8, 754, w, 28, 14);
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

    this.startBank.setVisible(true).setY(668).setAlpha(1);
    this.frog
      .setTexture('frog_idle')
      .setPosition(SAFE.centerX, this.frogBaseY)
      .setAngle(0)
      .setAlpha(1)
      .setScale(0.95);

    this.updateHud();
    this.renderStep();
  }

  private updateHud(): void {
    const tierMeta = getTierMeta(this.levelCfg.tier);
    this.tierPillText.setText(`${tierMeta.shortName} · 第${this.currentLevel}关 ▾`);

    for (let i = 0; i < MAX_HEARTS; i++) {
      this.heartIcons[i].setTexture(i < this.hearts ? 'heart_full' : 'heart_empty');
    }

    this.stepText.setText(`${this.stepIndex + 1} / ${this.levelCfg.steps} 步`);
    this.scoreText.setText(`${this.score} 分`);
    this.comboText.setText(this.combo >= 2 ? `🔥 连击 x${this.combo}` : `最高连击 x${this.maxCombo}`);

    const leftSteps = this.levelCfg.steps - this.stepIndex;
    if (leftSteps <= 1) {
      this.goalSubText.setText('🏁 就在眼前！最后一跳上岸');
    } else {
      this.goalSubText.setText(`🏁 ${tierMeta.name} · 距对岸还剩 ${leftSteps} 步`);
    }
  }

  private getRowXs(optionCount: 2 | 3): number[] {
    if (optionCount === 2) {
      return [SAFE.centerX - 115, SAFE.centerX + 115];
    }
    return [SAFE.centerX - 182, SAFE.centerX, SAFE.centerX + 182];
  }

  private clearActivePads(): void {
    for (const p of this.activePads) {
      p.container.destroy();
    }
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

    // 配置前排荷叶横向漂流速度与摆动幅度
    this.activeRowOffset = 0;
    this.activeRowDir = this.stepIndex % 2 === 0 ? 1 : -1;
    this.activeRowSpeed = TIER_DRIFT_SPEED[this.levelCfg.tier];
    this.activeMaxOffset = this.levelCfg.options === 2 ? 96 : 44;

    // 配置青蛙脚下荷叶向较远河岸漂流（刚好在限时结束时碰到河边掉河里）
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
    this.modeBadgeBg.fillRoundedRect(SAFE.left + 16, 816, 224, 36, 12);
    this.modeBadgeText.setText(isEn2Zh ? '看英文 · 选中文' : '看中文 · 选英文');
    this.cardStepText.setText(`第 ${this.stepIndex + 1} / ${this.levelCfg.steps} 步`);

    const len = q.promptText.length;
    const mainSize = isEn2Zh ? (len > 11 ? 42 : len > 8 ? 48 : 56) : len > 8 ? 40 : 48;
    this.promptMainText.setFontSize(mainSize).setText(q.promptText);
    this.promptSubText.setText(isEn2Zh ? `${q.promptSub}  🔊` : q.promptSub);

    this.feedbackText
      .setColor('#334155')
      .setText(
        this.combo >= 2
          ? `🔥 连击 x${this.combo} 加成中！荷叶漂到边会掉河里`
          : `⚡ 跳中荷叶读英文！小心荷叶漂到岸边掉河里`,
      );
  }

  private spawnActivePads(padStyle: 'leaf' | 'plank'): void {
    const opts = this.activeQuestion.options;
    const xs = this.getRowXs(this.levelCfg.options);
    const tex = padStyle === 'leaf' ? 'pad_leaf' : 'pad_plank';
    const scale = this.levelCfg.options === 2 ? 0.96 : 0.84;

    opts.forEach((opt, idx) => {
      const x = xs[idx];
      const y = ACTIVE_Y;
      const container = this.add.container(x, y - 36).setDepth(20).setAlpha(0);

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
          ? 22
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
          stroke: padStyle === 'leaf' ? '#0f5132' : '#451a03',
          strokeThickness: 5,
          wordWrap: { width: this.levelCfg.options === 2 ? 176 : 154 },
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

      // 入场微弹动画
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

    // 跳上去的同时朗读英文单词语音
    speakWord(this.activeQuestion.target.en);
    playJump();
    playCorrect(this.combo);
    platform.vibrate(18);

    // 绿色光环 + 飘分
    pad.ring.clear();
    pad.ring.lineStyle(5, 0x4ade80, 1);
    pad.ring.strokeEllipse(0, -4, 172, 112);

    const tapX = pad.container.x;
    this.spawnSplash(tapX, ACTIVE_Y + 12, 0xbef264, 8);
    this.showFloatingText(
      tapX,
      ACTIVE_Y - 68,
      isFast ? `⚡ 🔊 +${gained}` : `🔊 +${gained}`,
      isFast ? '#fde047' : '#86efac',
    );

    // 青蛙抛物线起跳（实时追踪移动中的荷叶 X 坐标）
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
        const arc = Math.sin(t * Math.PI) * 95;
        const liveX = pad.container.x;
        this.frog.x = Phaser.Math.Linear(startX, liveX, t);
        this.frog.y = Phaser.Math.Linear(startY, endY, t) - arc;
        const sc = 0.95 + Math.sin(t * Math.PI) * 0.25;
        this.frog.setScale(sc);
        if (isFast) this.frog.setAngle(t * 360);
      },
      onComplete: () => {
        this.frog.setTexture('frog_idle').setScale(0.95).setAngle(0);
        this.spawnSplash(pad.container.x, ACTIVE_Y + 10, 0xffffff, 6);
        this.advanceAfterLand(pad);
      },
    });
  }

  private advanceAfterLand(landedPad: PadNode): void {
    // 淡出其他荷叶
    for (const p of this.activePads) {
      if (p !== landedPad) {
        this.tweens.add({ targets: p.container, alpha: 0, duration: 160 });
      }
    }

    const isLastStep = this.stepIndex + 1 >= this.levelCfg.steps;
    if (isLastStep) {
      // 最后一跃跳上顶部对岸！
      this.time.delayedCall(120, () => {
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
            this.frog.y = Phaser.Math.Linear(sy, 204, t) - Math.sin(t * Math.PI) * 70;
          },
          onComplete: () => {
            this.frog.setTexture('frog_idle');
            this.finishLevel(true);
          },
        });
      });
      return;
    }

    // 把青蛙和刚踩上的荷叶一起平滑往下滚动到蛙站位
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

    // 错叶抖动变红下沉
    pad.ring.clear();
    pad.ring.lineStyle(5, 0xf87171, 1);
    pad.ring.strokeEllipse(0, -4, 172, 112);
    const px = pad.container.x;
    this.spawnSplash(px, ACTIVE_Y + 8, 0xfca5a5, 8);
    this.showFloatingText(px, ACTIVE_Y - 56, '答错 -1 ❤️', '#fca5a5');

    this.tweens.add({
      targets: pad.container,
      y: ACTIVE_Y + 28,
      alpha: 0.25,
      scale: 0.72,
      duration: 260,
    });

    const w = this.activeQuestion.target;
    this.feedbackText.setColor('#dc2626').setText(`错题已记录：${w.en} = ${w.zh}`);

    // 心扣完 -> 高亮正确荷叶后结算失败
    if (this.hearts <= 0) {
      this.state = 'ANIMATING';
      const rightPad = this.activePads.find((p) => this.activeQuestion.options[p.optionIndex].isCorrect);
      if (rightPad) {
        rightPad.ring.clear();
        rightPad.ring.lineStyle(5, 0x4ade80, 1);
        rightPad.ring.strokeEllipse(0, -4, 176, 116);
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
    const reason = hitEdge ? '💦 荷叶碰边掉河里了！' : '⏰ 超时落水！';
    this.feedbackText.setColor('#dc2626').setText(`${reason}正解：${w.en} = ${w.zh}`);

    // 脚下荷叶倾斜沉水 & 青蛙扑通掉进河里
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
    this.showFloatingText(this.frog.x, this.frog.y - 42, '💦 掉河里 -1 ❤️', '#7dd3fc');
    this.tweens.add({
      targets: this.frog,
      y: this.frogBaseY + 46,
      scale: 0.45,
      alpha: 0,
      duration: 320,
    });

    // 高亮正确答案 0.9 秒
    for (const p of this.activePads) {
      p.bg.disableInteractive();
      const isRight = this.activeQuestion.options[p.optionIndex].isCorrect;
      if (isRight) {
        p.ring.clear();
        p.ring.lineStyle(5, 0x4ade80, 1);
        p.ring.strokeEllipse(0, -4, 176, 116);
      } else {
        this.tweens.add({ targets: p.container, y: ACTIVE_Y + 24, alpha: 0.25, duration: 240 });
      }
    }

    this.time.delayedCall(980, () => {
      if (this.hearts <= 0) {
        this.finishLevel(false);
      } else {
        // 恢复青蛙位置（从河岸或中央荷叶重新起跳当前步）
        this.frog.setAlpha(1).setScale(0.95).setAngle(0);
        if (this.currentPad) {
          this.currentPad.setPosition(SAFE.centerX, FROG_PAD_Y).setAngle(0).setAlpha(1);
          this.frog.setPosition(SAFE.centerX, this.frogBaseY);
        } else {
          this.frog.setPosition(SAFE.centerX, this.frogBaseY);
        }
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
      const dot = this.add.circle(x, y, Phaser.Math.Between(4, 8), color, 0.9).setDepth(35);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.Between(28, 66);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist * 0.65 - 10,
        alpha: 0,
        scale: 0.3,
        duration: 340,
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
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setResolution(this.dpr);

    this.tweens.add({
      targets: t,
      y: y - 48,
      alpha: 0,
      duration: 620,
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

    const cardW = SAFE.width - 16;
    const cardH = 680;
    const cardX = SAFE.centerX - cardW / 2;
    const cardY = 230;

    const panel = this.add.graphics();
    panel.fillStyle(0xf8fafc, 1);
    panel.fillRoundedRect(cardX, cardY, cardW, cardH, 28);
    panel.lineStyle(4, 0x38bdf8, 0.9);
    panel.strokeRoundedRect(cardX, cardY, cardW, cardH, 28);
    this.modalContainer.add(panel);

    this.modalContainer.add(
      this.add
        .text(SAFE.centerX, cardY + 52, '直达段位 · 选择挑战起点', {
          fontFamily: 'sans-serif',
          fontSize: '34px',
          color: '#0f172a',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setResolution(this.dpr),
    );

    TIERS.forEach((tier, i) => {
      const by = cardY + 114 + i * 114;
      const isCurrent = this.levelCfg.tier === tier.id;
      const g = this.add.graphics();
      g.fillStyle(isCurrent ? 0xe0f2fe : 0xffffff, 1);
      g.fillRoundedRect(cardX + 26, by, cardW - 52, 96, 20);
      g.lineStyle(3, tier.color, isCurrent ? 1 : 0.65);
      g.strokeRoundedRect(cardX + 26, by, cardW - 52, 96, 20);
      this.modalContainer.add(g);

      const title = this.add
        .text(cardX + 48, by + 32, `${tier.name}（第 ${tier.startLevel}–${tier.endLevel} 关）`, {
          fontFamily: 'sans-serif',
          fontSize: '26px',
          color: '#0f172a',
          fontStyle: 'bold',
        })
        .setOrigin(0, 0.5)
        .setResolution(this.dpr);

      const sub = this.add
        .text(cardX + 48, by + 66, tier.subtitle, {
          fontFamily: 'sans-serif',
          fontSize: '21px',
          color: '#475569',
        })
        .setOrigin(0, 0.5)
        .setResolution(this.dpr);

      const goBadge = this.add
        .text(cardX + cardW - 48, by + 48, '直达 →', {
          fontFamily: 'sans-serif',
          fontSize: '24px',
          color: '#0284c7',
          fontStyle: 'bold',
        })
        .setOrigin(1, 0.5)
        .setResolution(this.dpr);

      const hit = this.add
        .zone(SAFE.centerX, by + 48, cardW - 52, 96)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.startLevel(tier.startLevel, false));

      this.modalContainer.add([title, sub, goBadge, hit]);
    });

    // 关闭继续按钮
    const closeY = cardY + cardH - 56;
    const closeBtn = this.makeButton(SAFE.centerX, closeY, 240, 62, 0x334155, '继续当前关', () => {
      this.modalContainer.setVisible(false).removeAll(true);
      this.state = 'PLAYING';
    });
    this.modalContainer.add(closeBtn);
  }

  private finishLevel(won: boolean): void {
    this.state = 'ENDED';
    if (won) playLevelClear();
    else playFail();

    const accuracy = this.attemptCount > 0 ? Math.round((this.correctCount / this.attemptCount) * 100) : 100;
    const tierMeta = getTierMeta(this.levelCfg.tier);
    void platform.reportScore(this.score, { level: this.currentLevel, won, accuracy });

    this.modalContainer.removeAll(true).setVisible(true);
    const backdrop = this.add
      .rectangle(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT, 0x020617, 0.78)
      .setInteractive();
    this.modalContainer.add(backdrop);

    const cardW = SAFE.width - 14;
    const cardH = 820;
    const cardX = SAFE.centerX - cardW / 2;
    const cardY = 148;

    const panel = this.add.graphics();
    panel.fillStyle(0xfdfcf7, 1);
    panel.fillRoundedRect(cardX, cardY, cardW, cardH, 30);
    panel.lineStyle(5, won ? 0x22c55e : 0xf97316, 1);
    panel.strokeRoundedRect(cardX, cardY, cardW, cardH, 30);
    this.modalContainer.add(panel);

    const allClear = won && this.currentLevel >= TOTAL_LEVELS;
    const titleStr = allClear
      ? '🏆 全 20 关通关制霸！'
      : won
        ? `🎉 第 ${this.currentLevel} 关 过河成功！`
        : `💦 差一点就上岸了`;

    this.modalContainer.add(
      this.add
        .text(SAFE.centerX, cardY + 56, titleStr, {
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
        .text(SAFE.centerX, cardY + 104, `词汇段位：${tierMeta.name} · 准确率 ${accuracy}%`, {
          fontFamily: 'sans-serif',
          fontSize: '23px',
          color: '#475569',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setResolution(this.dpr),
    );

    // 战绩数据行
    const statBg = this.add.graphics();
    statBg.fillStyle(0xf1f5f9, 1);
    statBg.fillRoundedRect(cardX + 24, cardY + 136, cardW - 48, 92, 18);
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
          .text(sx, cardY + 168, s.val, {
            fontFamily: 'sans-serif',
            fontSize: '30px',
            color: '#0f172a',
            fontStyle: 'bold',
          })
          .setOrigin(0.5)
          .setResolution(this.dpr),
        this.add
          .text(sx, cardY + 204, s.label, {
            fontFamily: 'sans-serif',
            fontSize: '19px',
            color: '#64748b',
          })
          .setOrigin(0.5)
          .setResolution(this.dpr),
      ]);
    });

    // 错词回顾卡
    const reviewY = cardY + 252;
    this.modalContainer.add(
      this.add
        .text(cardX + 30, reviewY, '📖 本局错词速记（可截图收藏）', {
          fontFamily: 'sans-serif',
          fontSize: '23px',
          color: '#0f172a',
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
          .text(SAFE.centerX, reviewY + 162, '✨ 本关零失误！一次全部跳对', {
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
        const rowHit = this.add
          .zone(SAFE.centerX, wy, cardW - 60, 52)
          .setInteractive({ useHandCursor: true });
        rowHit.on('pointerdown', () => {
          unlockAudio();
          speakWord(item.en);
        });
        this.modalContainer.add([
          this.add
            .text(cardX + 44, wy, `🔊 ${item.en}  ${item.ipa}`, {
              fontFamily: 'sans-serif',
              fontSize: '22px',
              color: '#0f172a',
              fontStyle: 'bold',
            })
            .setOrigin(0, 0.5)
            .setResolution(this.dpr),
          this.add
            .text(cardX + cardW - 44, wy, `${item.pos} ${item.zh}`, {
              fontFamily: 'sans-serif',
              fontSize: '22px',
              color: '#dc2626',
              fontStyle: 'bold',
            })
            .setOrigin(1, 0.5)
            .setResolution(this.dpr),
          rowHit,
        ]);
      });
    }

    // 底部按钮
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

    const primaryLabel = allClear ? '从头再闯 (第1关)' : won ? `下一关 (第 ${this.currentLevel + 1} 关) →` : '再试本关';
    const primaryBtn = this.makeButton(
      SAFE.centerX,
      cardY + 644,
      cardW - 60,
      74,
      won ? 0x16a34a : 0x0284c7,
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
      cardY + 736,
      btnW,
      64,
      0xf59e0b,
      '分享 / 截图战绩',
      async () => {
        const res = await platform.share({
          title: `青蛙过河背单词 · 第${this.currentLevel}关(${tierMeta.shortName})`,
          text: `我在抖音小站《青蛙过河》拿到 ${this.score} 分，最高连击 x${this.maxCombo}！`,
        });
        shareMsg.setText(res.ok ? '已唤起分享！' : '📸 直接截图本页发评论区 #抖音小站');
      },
    );
    const tierBtn = this.makeButton(
      SAFE.centerX + btnW / 2 + 8,
      cardY + 736,
      btnW,
      64,
      0x475569,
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
    color: number,
    text: string,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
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
