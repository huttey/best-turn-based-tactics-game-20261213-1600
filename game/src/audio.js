// audio.js — tiny WebAudio bleeps, no assets. Created lazily on first input
// so browsers allow it; silent in screenshot mode.
let ctx = null;
export function beep(freq = 440, dur = 0.08, type = 'square', gain = 0.04) {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  } catch { /* audio is optional */ }
}
export const sfx = {
  select: () => beep(660, 0.05),
  move: () => beep(330, 0.07, 'triangle'),
  hit: () => beep(160, 0.12, 'sawtooth', 0.06),
  miss: () => beep(220, 0.09, 'sine'),
  heal: () => { beep(523, 0.09, 'sine'); setTimeout(() => beep(784, 0.12, 'sine'), 70); },
  death: () => beep(90, 0.3, 'sawtooth', 0.07),
  turn: () => beep(440, 0.1, 'triangle'),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16, 'triangle', 0.06), i * 110)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.06), i * 130)),
};
