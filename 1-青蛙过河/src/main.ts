import './style.css';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './config';
import { platform } from './platform';

async function boot(): Promise<void> {
  await platform.init();
  const [{ default: Phaser }, { GameScene }] = await Promise.all([import('phaser'), import('./scenes/GameScene')]);
  new Phaser.Game({
    type: Phaser.CANVAS,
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
