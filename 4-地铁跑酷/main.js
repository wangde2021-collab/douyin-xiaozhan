import { TOTAL_LEVELS } from './data/vocab.js';
import { game, MAX_HEARTS, restoreInRound, startLevel } from './game/runner.js';
import { initAudio, isMuted, setAudioPaused, setMuted } from './lib/audio.js';
import { createCloudProgress } from './lib/cloud-progress.js';
import { pointerToCanvasUV } from './lib/pointer-coordinates.js';
import { createFeed } from './scenes/feed.js';

const ready = dy.deferFeedReady();
const canvas = document.getElementById('game');
const screen = canvas.getContext('2d');
if (!screen) throw new Error('需要 2D 画布上下文');

initAudio();

let gameFont = 'sans-serif';
try {
  const loadedFamily = typeof dy.loadFont === 'function' ? dy.loadFont('fonts/GameFont.ttf') : '';
  if (loadedFamily) {
    gameFont = loadedFamily;
  } else if (typeof FontFace === 'function' && document.fonts) {
    const face = new FontFace('GameFont', 'url(fonts/GameFont.ttf)');
    face.load().then(
      (f) => {
        document.fonts.add(f);
        gameFont = '"GameFont", sans-serif';
      },
      () => {},
    );
  }
} catch (_e) {}

const store = createCloudProgress(
  () => {
    const nextLv = game.ended && game.won ? Math.min(TOTAL_LEVELS, game.level + 1) : game.level;
    const snap = {
      level: nextLv,
      bestScore: game.bestScore,
      bestDistance: game.bestDistance,
      tierProgress: game.tierProgress,
      muted: isMuted(),
      inRound: null,
    };
    if (!game.ended && (game.roundTapped || game.stepIdx > 0 || game.score > 0 || game.hearts < MAX_HEARTS)) {
      snap.inRound = {
        level: game.level,
        stepIdx: game.stepIdx,
        score: game.score,
        distance: Math.floor(game.distance),
        coins: game.coins,
        hearts: game.hearts,
        shield: Boolean(game.shield),
        combo: game.combo,
        maxCombo: game.maxCombo,
        hits: game.hits,
        attempts: game.attempts,
        roundTapped: Boolean(game.roundTapped),
        wrongEn: game.wrongWords.map((wItem) => wItem.en),
      };
    }
    return snap;
  },
  (data) => {
    if (!data || typeof data !== 'object') return;
    if (typeof data.bestScore === 'number' && data.bestScore > game.bestScore) {
      game.bestScore = data.bestScore;
    }
    if (typeof data.bestDistance === 'number' && data.bestDistance > game.bestDistance) {
      game.bestDistance = data.bestDistance;
    }
    if (data.tierProgress && typeof data.tierProgress === 'object') {
      for (const k of ['school', 'cet', 'kaoyan', 'ielts']) {
        const v = data.tierProgress[k];
        if (typeof v === 'number' && v > (game.tierProgress[k] || 0)) {
          game.tierProgress[k] = v;
        }
      }
    }
    if (typeof data.muted === 'boolean') setMuted(data.muted);
    if (!game.hasTappedOnce) {
      if (data.inRound && typeof data.inRound.level === 'number' && data.inRound.level >= game.level) {
        if (restoreInRound(data.inRound)) return;
      }
      if (typeof data.level === 'number' && data.level > game.level) {
        startLevel(data.level, null);
      }
    }
  },
);

const appCtx = {
  get font() {
    return gameFont;
  },
  store,
};

startLevel(1, null);
void store.start();

const feed = createFeed(appCtx);
let visible = false;
let wanted = 'feed';
let active = null;
let detail = null;
let detailRequest = null;
let snapshot = null;
let safeAreaSub = null;
let layoutKey = '';
let width = 390;
let height = 844;
let dpr = 1;
let frameId = null;
let lastTs = 0;
let readySent = false;

function scheduleLoop() {
  if (!visible || !active || frameId !== null) return;
  lastTs = performance.now();
  frameId = requestAnimationFrame(tick);
}

function tick(now) {
  frameId = null;
  if (!visible || !active) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  active.update(dt);
  active.render(screen, canvas, dpr);

  if (!readySent && active.playable()) {
    readySent = true;
    ready();
    void import('./scenes/detail.js').catch(() => {});
  }

  if (visible && active && frameId === null) {
    frameId = requestAnimationFrame(tick);
  }
}

function relayout() {
  if (!visible || !active) return;
  const nextW = window.innerWidth || 390;
  const nextH = window.innerHeight || 844;
  if (!(nextW > 0 && nextH > 0)) return;
  const nextDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const nextKey = JSON.stringify([
    nextW,
    nextH,
    nextDpr,
    snapshot && snapshot.safeArea,
    snapshot && snapshot.avoidAreas,
    active === feed,
  ]);
  if (nextKey === layoutKey) return;

  layoutKey = nextKey;
  width = nextW;
  height = nextH;
  dpr = nextDpr;
  const pw = Math.max(1, Math.round(width * dpr));
  const ph = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  active.layout(width, height, snapshot);
  scheduleLoop();
}

function mount(scene) {
  if (active !== scene) {
    if (active) active.cancel();
    active = scene;
    layoutKey = '';
  }
  relayout();
}

function syncScene() {
  if (!visible) return;
  if (wanted === 'feed') {
    mount(feed);
    return;
  }
  if (detail) {
    mount(detail);
    return;
  }
  if (detailRequest) return;
  if (active) active.cancel();
  active = null;
  detailRequest = import('./scenes/detail.js')
    .then(({ createDetail }) => createDetail(appCtx))
    .then((scene) => {
      detail = scene;
      if (visible && wanted === 'detail') mount(detail);
    })
    .catch((err) => console.error('Detail scene load failed', err))
    .finally(() => {
      detailRequest = null;
    });
}

function toLocalPoint(ev) {
  const uv = pointerToCanvasUV(ev, canvas);
  if (!uv) return null;
  return { x: uv.x * width, y: uv.y * height };
}

for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (ev) => {
    if (!visible || !active) return;
    const pt = toLocalPoint(ev);
    if (pt && active.pointer(type, pt, ev.pointerId, ev)) {
      active.render(screen, canvas, dpr);
    }
  });
}

window.addEventListener('keydown', (ev) => {
  if (!visible || !active || typeof active.handleKey !== 'function') return;
  if (active.handleKey(ev.code)) {
    ev.preventDefault();
    active.render(screen, canvas, dpr);
  }
});

window.addEventListener('resize', () => {
  if (!safeAreaSub || !safeAreaSub.supportsChanges) {
    snapshot = typeof dy.refreshSafeArea === 'function' ? dy.refreshSafeArea() : snapshot;
  }
  relayout();
});

safeAreaSub = dy.watchSafeArea((next) => {
  snapshot = next;
  relayout();
});

window.addEventListener('pagehide', (event) => {
  if (event && event.persisted) return;
  store.flushNow(Boolean(game.roundTapped && !game.ended));
  if (safeAreaSub && typeof safeAreaSub.unsubscribe === 'function') safeAreaSub.unsubscribe();
});

dy.onLifecycleChange((state) => {
  visible = Boolean(state && state.visible);
  wanted = state && state.scene === 'detail' ? 'detail' : 'feed';
  setAudioPaused(!visible);
  if (!visible) {
    store.flushNow(Boolean(game.roundTapped && !game.ended));
    if (active) active.cancel();
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    return;
  }
  void store.start();
  syncScene();
  scheduleLoop();
});
