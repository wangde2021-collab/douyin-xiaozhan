import Phaser from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../config';
import { platform } from '../platform';
import { beep, unlockAudio } from '../audio';

/**
 * 环境自检场景（非游戏）：验证缩放、触控、文字清晰度、音频解锁、存档、前后台。
 * 开始做游戏时替换为真正的场景。
 */
export class DemoScene extends Phaser.Scene {
  private taps = 0;
  private info!: Phaser.GameObjects.Text;

  constructor() {
    super('Demo');
  }

  create(): void {
    const cx = DESIGN_WIDTH / 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.taps = platform.getItem('demo_taps', 0);

    // 安全区参考框（9:16 设计区域边界）
    this.add.rectangle(cx, DESIGN_HEIGHT / 2, DESIGN_WIDTH - 8, DESIGN_HEIGHT - 8).setStrokeStyle(4, 0x4b5bff);

    this.add
      .text(cx, 260, '抖音小站 H5 模板', { fontFamily: 'sans-serif', fontSize: '56px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setResolution(dpr);

    this.add
      .text(cx, 340, 'Vite + TypeScript + Phaser · 720×1280', { fontFamily: 'sans-serif', fontSize: '28px', color: '#a5b4fc' })
      .setOrigin(0.5)
      .setResolution(dpr);

    const btn = this.add.rectangle(cx, 700, 420, 140, 0x4b5bff).setInteractive({ useHandCursor: true });
    this.add
      .text(cx, 700, '点我测试', { fontFamily: 'sans-serif', fontSize: '44px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(dpr);

    this.info = this.add
      .text(cx, 900, '', { fontFamily: 'sans-serif', fontSize: '30px', color: '#e5e7eb', align: 'center' })
      .setOrigin(0.5)
      .setResolution(dpr);
    this.refresh();

    btn.on('pointerdown', () => {
      unlockAudio();
      this.taps += 1;
      platform.setItem('demo_taps', this.taps);
      platform.vibrate(20);
      beep(520 + (this.taps % 5) * 80);
      this.tweens.add({ targets: btn, scale: 0.94, duration: 60, yoyo: true });
      this.refresh();
    });

    platform.onPause(() => this.scene.pause());
    platform.onResume(() => this.scene.resume());
  }

  private refresh(): void {
    this.info.setText(`累计点击（本地存档）：${this.taps}\n平台：${platform.name}`);
  }
}
