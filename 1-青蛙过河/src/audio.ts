/** 零资源音效：WebAudio 合成，首次触摸后解锁 */
let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(v: boolean): void {
  muted = v;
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
}

export function suspendAudio(): void {
  if (ctx?.state === 'running') void ctx.suspend();
}

function tone(
  freqStart: number,
  freqEnd: number,
  durMs: number,
  type: OscillatorType = 'sine',
  gain = 0.14,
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
  tone(320, 680, 95, 'sine', 0.13);
}

export function playCorrect(combo: number): void {
  const step = Math.min(combo, 6) * 35;
  tone(523 + step, 523 + step, 90, 'triangle', 0.13, 0);
  tone(659 + step, 784 + step, 130, 'triangle', 0.14, 0.06);
}

export function playWrong(): void {
  tone(220, 110, 180, 'sawtooth', 0.1, 0);
  tone(150, 95, 160, 'sine', 0.14, 0.05);
}

export function playTick(): void {
  tone(880, 820, 45, 'sine', 0.05);
}

export function playLevelClear(): void {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => tone(n, n, 140, 'triangle', 0.14, i * 0.085));
}

export function playFail(): void {
  const notes = [392, 349, 294];
  notes.forEach((n, i) => tone(n, n * 0.94, 180, 'sine', 0.13, i * 0.12));
}
