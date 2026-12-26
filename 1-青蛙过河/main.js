import { game, restoreRound, startLevel } from './game/frog.js';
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
  () => ({
    level: game.level,
    bestScore: game.bestScore,
    tierProgress: game.tierProgress,
    muted: isMuted(),
    inRound:
      !game.ended && game.stepIndex > 0
        ? {
            level: game.level,
            stepIndex: game.stepIndex,
            score: game.score,
            hearts: game.hearts,
            combo: game.combo,
            bestCombo: game.bestCombo,
            correctCount: game.correctCount,
            wrongWords: game.wrongWords.slice(0, 12),
          }
        : null,
  }),
  (data) => {
    if (!data || typeof data !== 'object') return;
    if (typeof data.bestScore === 'number' && data.bestScore > game.bestScore) {
      game.bestScore = data.bestScore;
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
    if (!game.hasTappedOnce && data.inRound && typeof data.inRound === 'object') {
      restoreRound(data.inRound, null);
      layoutKey = '';
      relayout();
    } else if (!game.hasTappedOnce && typeof data.level === 'number' && data.level > game.level) {
      startLevel(data.level, null, null);
    }
  },
);

const appCtx = {
  get font() {
    return gameFont;
  },
  store,
};

startLevel(1, null, null);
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
let uiZoom = 1;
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
  active.render(screen, canvas, dpr * uiZoom);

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
  const realW = window.innerWidth || 390;
  const realH = window.innerHeight || 844;
  if (!(realW > 0 && realH > 0)) return;
  // 宽视口 / 手机浏览器「电脑版」模式下自动按 390px 逻辑基准等比放大；抖音宿主 390×844 下保持 1:1
  const nextZoom = realW > 460 ? Math.min(realW / 390, Math.max(1, realH / 760)) : 1;
  const nextW = Math.round(realW / nextZoom);
  const nextH = Math.round(realH / nextZoom);
  const nextDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const nextKey = JSON.stringify([realW, realH, nextZoom, nextDpr, snapshot && snapshot.safeArea, snapshot && snapshot.avoidAreas, active === feed]);
  if (nextKey === layoutKey) return;

  layoutKey = nextKey;
  uiZoom = nextZoom;
  width = nextW;
  height = nextH;
  dpr = nextDpr;
  const pw = Math.max(1, Math.round(realW * dpr));
  const ph = Math.max(1, Math.round(realH * dpr));
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;

  // 若启用了自适应缩放，同步缩放 safeArea / avoidAreas 到逻辑坐标系
  let scaledSnap = snapshot;
  if (snapshot && uiZoom !== 1) {
    const scaleBox = (b) =>
      b
        ? {
            left: Math.round(b.left / uiZoom),
            top: Math.round(b.top / uiZoom),
            right: Math.round(b.right / uiZoom),
            bottom: Math.round(b.bottom / uiZoom),
          }
        : b;
    scaledSnap = {
      safeArea: scaleBox(snapshot.safeArea),
      avoidAreas: Array.isArray(snapshot.avoidAreas) ? snapshot.avoidAreas.map(scaleBox) : [],
    };
  }
  active.layout(width, height, scaledSnap);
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
      active.render(screen, canvas, dpr * uiZoom);
    }
  });
}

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
  store.flushNow();
  if (event && event.persisted) return;
  if (safeAreaSub && typeof safeAreaSub.unsubscribe === 'function') safeAreaSub.unsubscribe();
});

dy.onLifecycleChange((state) => {
  visible = Boolean(state && state.visible);
  wanted = state && state.scene === 'detail' ? 'detail' : 'feed';
  setAudioPaused(!visible);
  if (!visible) {
    store.flushNow();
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
