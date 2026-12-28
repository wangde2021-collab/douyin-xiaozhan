// 零运行时振荡器合成：全部音效与音乐均已离线烘焙为 44.1 kHz MP3 资源
const SFX_FACTORIES = {
  pop: () => new Audio('assets/audio/pop.mp3'),
  whack: () => new Audio('assets/audio/whack.mp3'),
  correct: () => new Audio('assets/audio/correct.mp3'),
  gold: () => new Audio('assets/audio/gold.mp3'),
  fever: () => new Audio('assets/audio/fever.mp3'),
  wrong: () => new Audio('assets/audio/wrong.mp3'),
  boom: () => new Audio('assets/audio/boom.mp3'),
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
      bgmEl.volume = 0.24;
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
    if (typeof el.seek === 'function') {
      el.seek(0);
    } else if (el.currentTime !== 0) {
      try {
        el.currentTime = 0;
      } catch (_e) {}
    }
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_e) {}
}

export function playLaneSwitch() { playSfx('pop', 0.42); }
export function playJump() { playSfx('whack', 0.52); }
export function playCoin() { playSfx('tick', 0.36); }
export function playCorrect(combo, isFever) {
  playSfx(isFever || combo >= 3 ? 'gold' : 'correct', 0.72);
}
export function playShieldSave() { playSfx('gold', 0.8); }
export function playFeverStart() { playSfx('fever', 0.82); }
export function playWrong() { playSfx('wrong', 0.75); }
export function playCrash() { playSfx('boom', 0.82); }
export function playLevelClear() { playSfx('win', 0.8); }
export function playFail() { playSfx('fail', 0.75); }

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
    utter.rate = 0.94;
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
