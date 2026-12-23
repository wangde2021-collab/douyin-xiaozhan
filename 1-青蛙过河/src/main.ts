import './style.css';
import Phaser from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './config';
import { platform } from './platform';
import { GameScene } from './scenes/GameScene';

async function boot(): Promise<void> {
  await platform.init();
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'phaser-mount',
    backgroundColor: '#092638',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: DESIGN_WIDTH,
      height: DESIGN_HEIGHT,
    },
    input: { activePointers: 2 },
    render: { antialias: true },
    scene: [GameScene],
  });
}

void boot();
