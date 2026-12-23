/** 零资源音效：WebAudio 合成，首次触摸后解锁（移动端自动播放策略） */
let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function suspendAudio(): void {
  if (ctx?.state === 'running') void ctx.suspend();
}

export function beep(freq = 660, durMs = 90, type: OscillatorType = 'sine', gain = 0.15): void {
  if (!ctx || ctx.state !== 'running') return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ctx.currentTime;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + durMs / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + durMs / 1000);
}
