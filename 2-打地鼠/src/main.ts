import './style.css';
import { initSpeech } from './audio';
import { MoleGame } from './game/MoleCanvas';
import { platform } from './platform';

async function bootstrap(): Promise<void> {
  await platform.init();
  initSpeech();

  const stageEl = document.getElementById('stage');
  if (!stageEl) {
    throw new Error('#stage mount element not found');
  }

  new MoleGame(stageEl);
}

void bootstrap();
