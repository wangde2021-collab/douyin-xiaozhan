/** 零资源音效 + 轻快背景音乐 + 英文语音朗读 */
let ctx: AudioContext | null = null;
let bgmGain: GainNode | null = null;
let bgmFilter: BiquadFilterNode | null = null;
let bgmTimer: number | null = null;
let bgmStep = 0;
let bgmLoopCount = 0;
let duckUntil = 0;

let muted = false;
let bgmMuted = false;
let cachedEnVoice: SpeechSynthesisVoice | null = null;

// 16步轻快池塘五声音阶旋律（C大调 -> F -> Am -> G）
const MELODY_A = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0];
const MELODY_B = [659.25, 783.99, 880, 783.99, 1046.5, 880, 783.99, 659.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 587.33, 0];
const BASS = [130.81, 174.61, 110.0, 98.0];

function ensureGraph(): void {
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (!bgmGain && ctx) {
    bgmFilter = ctx.createBiquadFilter();
    bgmFilter.type = 'lowpass';
    bgmFilter.frequency.value = 1350;
    bgmGain = ctx.createGain();
    bgmGain.gain.value = 0.28;
    bgmFilter.connect(bgmGain).connect(ctx.destination);
  }
}

export function setMuted(v: boolean): void {
  muted = v;
  if (v) {
    stopSpeech();
    stopBgmLoop();
  } else {
    syncBgmState();
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setBgmMuted(v: boolean): void {
  bgmMuted = v;
  if (v) stopBgmLoop();
  else syncBgmState();
}

export function isBgmMuted(): boolean {
  return bgmMuted;
}

export function unlockAudio(): void {
  ensureGraph();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().then(() => syncBgmState());
  } else {
    syncBgmState();
  }
  pickEnglishVoice();
}

export function resumeAudio(): void {
  if (ctx?.state === 'suspended') {
    void ctx.resume().then(() => syncBgmState());
  } else {
    syncBgmState();
  }
}

export function suspendAudio(): void {
  stopBgmLoop();
  if (ctx?.state === 'running') void ctx.suspend();
  stopSpeech();
}

function syncBgmState(): void {
  if (muted || bgmMuted || !ctx || ctx.state !== 'running') {
    stopBgmLoop();
    return;
  }
  if (bgmTimer !== null) return;
  bgmTimer = window.setInterval(tickBgm, 215);
}

function stopBgmLoop(): void {
  if (bgmTimer !== null) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

function tickBgm(): void {
  if (muted || bgmMuted || !ctx || ctx.state !== 'running' || !bgmFilter || !bgmGain) return;

  const now = ctx.currentTime;
  // 朗读英文单词期间自动闪避背景音乐音量
  const targetMaster = now < duckUntil ? 0.08 : 0.28;
  bgmGain.gain.setTargetAtTime(targetMaster, now, 0.06);

  const idx = bgmStep % 16;
  const melody = bgmLoopCount % 2 === 0 ? MELODY_A : MELODY_B;
  const freq = melody[idx];
  if (freq > 0) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    osc.connect(g).connect(bgmFilter);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  if (idx % 4 === 0) {
    const bassFreq = BASS[idx / 4];
    const bass = ctx.createOscillator();
    const bg = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(bassFreq, now);
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(0.16, now + 0.02);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    bass.connect(bg).connect(bgmFilter);
    bass.start(now);
    bass.stop(now + 0.68);
  }

  bgmStep += 1;
  if (bgmStep % 16 === 0) bgmLoopCount += 1;
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  if (cachedEnVoice) return cachedEnVoice;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  cachedEnVoice =
    voices.find((v) => v.lang === 'en-US' && !v.localService) ??
    voices.find((v) => v.lang === 'en-US') ??
    voices.find((v) => v.lang.startsWith('en-')) ??
    null;
  return cachedEnVoice;
}

export function initSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  pickEnglishVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedEnVoice = null;
    pickEnglishVoice();
  });
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

/**
 * 朗读英文单词（必须在用户点击事件内同步调用以兼容移动端 WebView）
 */
export function speakWord(word: string): void {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (ctx) duckUntil = ctx.currentTime + 1.1;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    utter.pitch = 1.0;
    utter.volume = 1.0;
    const voice = pickEnglishVoice();
    if (voice) utter.voice = voice;
    synth.speak(utter);
  } catch {
    /* 容器不支持语音合成时静默降级 */
  }
}

function tone(
  freqStart: number,
  freqEnd: number,
  durMs: number,
  type: OscillatorType = 'sine',
  gain = 0.1,
  delaySec = 0,
): void {
  if (muted || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durMs / 1000);
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + durMs / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durMs / 1000 + 0.02);
}

export function playJump(): void {
  tone(340, 620, 75, 'sine', 0.07);
}

export function playPopUp(): void {
  tone(220, 540, 65, 'sine', 0.055, 0);
}

export function playWhack(): void {
  tone(190, 62, 85, 'triangle', 0.17, 0);
  tone(560, 160, 55, 'sine', 0.09, 0.01);
}

export function playCorrect(combo: number, fever = false): void {
  const step = Math.min(combo, 8) * 35;
  tone(523 + step, 698 + step, 85, 'triangle', 0.085, 0);
  if (fever || combo >= 3) {
    tone(784 + step, 1046 + step, 100, 'sine', 0.06, 0.04);
  }
}

export function playFeverStart(): void {
  const notes = [523, 659, 784, 1046, 1318];
  notes.forEach((n, i) => tone(n, n * 1.04, 110, 'triangle', 0.1, i * 0.055));
}

export function playBombBoom(): void {
  tone(135, 42, 260, 'sawtooth', 0.16, 0);
  tone(95, 36, 240, 'triangle', 0.18, 0.02);
}

export function playWrong(): void {
  tone(220, 110, 180, 'sawtooth', 0.1, 0);
  tone(150, 95, 160, 'sine', 0.13, 0.05);
}

export function playWaterFall(): void {
  tone(360, 95, 260, 'sine', 0.14, 0);
  tone(240, 80, 220, 'triangle', 0.1, 0.06);
}

export function playTick(): void {
  tone(880, 820, 40, 'sine', 0.04);
}

export function playLevelClear(): void {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => tone(n, n, 140, 'triangle', 0.12, i * 0.085));
}

export function playFail(): void {
  const notes = [392, 349, 294];
  notes.forEach((n, i) => tone(n, n * 0.94, 180, 'sine', 0.12, i * 0.12));
}
