/** 零资源音效 + 英文语音朗读 */
let ctx: AudioContext | null = null;
let muted = false;
let cachedEnVoice: SpeechSynthesisVoice | null = null;

export function setMuted(v: boolean): void {
  muted = v;
  if (v) stopSpeech();
}

export function isMuted(): boolean {
  return muted;
}

export function unlockAudio(): void {
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  pickEnglishVoice();
}

export function suspendAudio(): void {
  if (ctx?.state === 'running') void ctx.suspend();
  stopSpeech();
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

export function playCorrect(combo: number): void {
  const step = Math.min(combo, 6) * 30;
  tone(523 + step, 659 + step, 85, 'triangle', 0.07, 0);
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
