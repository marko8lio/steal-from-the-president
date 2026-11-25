// Tiny WebAudio synth for sound effects; no audio files needed.

let ctx: AudioContext | null = null;
const MUTE_KEY = 'sftp.muted';
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  return muted;
}

/** Must be called from a user gesture at least once (mobile browsers). */
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.08, slideTo?: number) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(start: number, dur: number, vol = 0.08, lowpass = 2000) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(lowpass, t0);
  filter.frequency.exponentialRampToValueAtTime(200, t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  click: () => tone(660, 0, 0.05, 'square', 0.04),
  stealTick: () => tone(300, 0, 0.04, 'triangle', 0.05),
  steal: (big = false) => {
    const notes = big ? [523, 659, 784, 1047, 1319] : [784, 1047];
    notes.forEach((n, i) => tone(n, i * 0.06, 0.12, 'square', 0.05));
  },
  spotted: () => {
    tone(880, 0, 0.08, 'square', 0.07);
    tone(1175, 0.08, 0.15, 'square', 0.07);
  },
  alarm: () => {
    for (let i = 0; i < 6; i++) tone(i % 2 ? 660 : 880, i * 0.18, 0.17, 'sawtooth', 0.05);
  },
  caught: () => {
    tone(392, 0, 0.2, 'sawtooth', 0.08, 330);
    tone(330, 0.2, 0.2, 'sawtooth', 0.08, 262);
    tone(262, 0.4, 0.5, 'sawtooth', 0.08, 130);
  },
  escape: () => {
    [523, 659, 784, 659, 784, 1047].forEach((n, i) => tone(n, i * 0.1, 0.18, 'square', 0.06));
  },
  ability: () => {
    noise(0, 0.35, 0.1, 4000);
    tone(300, 0, 0.3, 'sine', 0.06, 900);
  },
  warning: () => {
    tone(1000, 0, 0.1, 'square', 0.05);
    tone(1000, 0.2, 0.1, 'square', 0.05);
  },
  bark: () => {
    tone(520, 0, 0.08, 'sawtooth', 0.07, 300);
    tone(560, 0.14, 0.09, 'sawtooth', 0.07, 320);
  },
  shoot: () => {
    noise(0, 0.12, 0.14, 6000);
    tone(180, 0, 0.1, 'square', 0.06, 60);
  },
  stun: () => tone(1200, 0.05, 0.5, 'sine', 0.06, 300),
  knock: () => [0, 0.16].forEach((t) => tone(140, t, 0.08, 'triangle', 0.12, 90)),
  hurt: () => tone(220, 0, 0.18, 'sawtooth', 0.08, 110),
  buy: () => [784, 988, 1175, 1568].forEach((n, i) => tone(n, i * 0.07, 0.15, 'triangle', 0.08)),
  deny: () => tone(200, 0, 0.2, 'square', 0.06, 150),
};
