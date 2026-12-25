// 零运行时振荡器合成：全部音效与音乐均已离线烘焙为 44.1 kHz MP3 资源
const SFX_FACTORIES = {
  jump: () => new Audio('assets/audio/jump.mp3'),
  correct: () => new Audio('assets/audio/correct.mp3'),
  wrong: () => new Audio('assets/audio/wrong.mp3'),
  splash: () => new Audio('assets/audio/splash.mp3'),
  tick: () => new Audio('assets/audio/tick.mp3'),
  win: () => new Audio('assets/audio/win.mp3'),
  fail: () => new Audio('assets/audio/fail.mp3'),
};

let unlocked = false;
let muted = false;
let bgmMuted = false;
let paused = false;
let bgmEl = null;
const sfxCache = {};
let cachedEnVoice = null;

export function initAudio() {
  if (typeof window === 'undefined') return;
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch (_e) {}
  }
}

export function isMuted() {
  return muted;
}

export function isBgmMuted() {
  return bgmMuted;
}

export function setMuted(v) {
  muted = Boolean(v);
  if (muted) {
    stopSpeech();
    pauseBgm();
  } else {
    syncBgm();
  }
}

export function setBgmMuted(v) {
  bgmMuted = Boolean(v);
  if (bgmMuted) pauseBgm();
  else syncBgm();
}

export function setAudioPaused(v) {
  paused = Boolean(v);
  if (paused) {
    stopSpeech();
    pauseBgm();
  } else {
    syncBgm();
  }
}

export function unlockAudio() {
  unlocked = true;
  if (!bgmEl) {
    try {
      bgmEl = new Audio('assets/audio/bgm.mp3');
      bgmEl.preload = 'auto';
      bgmEl.loop = true;
      bgmEl.volume = 0.25;
    } catch (_e) {
      bgmEl = null;
    }
  }
  syncBgm();
}

function pauseBgm() {
  if (!bgmEl) return;
  try {
    bgmEl.pause();
  } catch (_e) {}
}

function syncBgm() {
  if (!unlocked || muted || bgmMuted || paused || !bgmEl) {
    pauseBgm();
    return;
  }
  try {
    bgmEl.volume = 0.24;
    const p = bgmEl.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_e) {}
}

function playSfx(name, volume = 0.72) {
  if (!unlocked || muted || paused) return;
  const make = SFX_FACTORIES[name];
  if (!make) return;
  try {
    let el = sfxCache[name];
    if (!el) {
      el = make();
      el.preload = 'auto';
      sfxCache[name] = el;
    }
    el.volume = volume;
    if (el.currentTime !== 0 && typeof el.seek === 'function') {
      el.seek(0);
    }
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_e) {}
}

export function playJump() { playSfx('jump', 0.65); }
export function playCorrect(combo) {
  playSfx('correct', combo >= 3 ? 0.8 : 0.72);
}
export function playWrong() { playSfx('wrong', 0.74); }
export function playSplash() { playSfx('splash', 0.78); }
export function playTick() { playSfx('tick', 0.44); }
export function playLevelClear() { playSfx('win', 0.82); }
export function playFail() { playSfx('fail', 0.76); }

function pickEnglishVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  if (cachedEnVoice) return cachedEnVoice;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || !voices.length) return null;
    cachedEnVoice =
      voices.find((v) => v.lang === 'en-US' && !v.localService) ||
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang && v.lang.startsWith('en-')) ||
      null;
  } catch (_e) {
    return null;
  }
  return cachedEnVoice;
}

export function stopSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch (_e) {}
}

export function speakWord(word) {
  if (!unlocked || muted || paused || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    utter.volume = 1.0;
    const voice = pickEnglishVoice();
    if (voice) utter.voice = voice;
    if (bgmEl) {
      bgmEl.volume = 0.08;
      setTimeout(() => {
        if (bgmEl && !muted && !bgmMuted && !paused) bgmEl.volume = 0.24;
      }, 950);
    }
    synth.speak(utter);
  } catch (_e) {}
}
