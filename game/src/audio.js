// audio.js — tiny WebAudio synth: no audio files, everything is an
// oscillator + gain envelope. Silent until the first user gesture (browser
// autoplay policy); safe to call before that — it just no-ops.

let ctx = null;
let enabled = true;
let ambience = null; // looping climate wind: { src, gain, key }

// Climate ambience: a quiet loop of filtered noise whose volume follows
// the weather — silent in calm space, a soft rush in ion storms and the
// void gale. Built once, re-gained per system; never louder than a blip.
export function setClimateAmbience(climateKey) {
  if (!enabled) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const levels = { calm: 0, breeze: 0.012, storm: 0.035, ember: 0.022, gale: 0.05 };
  const target = levels[climateKey] ?? 0;
  try {
    if (!ambience) {
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = c.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(c.destination);
      src.start();
      ambience = { src, gain, key: climateKey };
    }
    if (ambience.key !== climateKey) ambience.key = climateKey;
    ambience.gain.gain.setTargetAtTime(target, c.currentTime, 0.8);
  } catch {
    // Audio is cosmetic; never break the game.
  }
}

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setAudioEnabled(v) {
  enabled = v;
  if (!v && ambience) {
    try { ambience.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); } catch { /* cosmetic */ }
  }
}

function blip(freq, dur, type, gain, slideTo) {
  if (!enabled) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.05, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Audio is cosmetic; never break the game.
  }
}

export const sfx = {
  scanTick() { blip(880, 0.07, 'sine', 0.03); },
  discovered() { blip(523, 0.12, 'triangle', 0.06); setTimeout(() => blip(784, 0.18, 'triangle', 0.06), 90); },
  pickup() { blip(660, 0.08, 'square', 0.03, 990); },
  shoot() { blip(220, 0.09, 'sawtooth', 0.035, 90); },
  hit() { blip(140, 0.12, 'sawtooth', 0.05, 60); },
  buy() { blip(392, 0.1, 'triangle', 0.05); setTimeout(() => blip(587, 0.14, 'triangle', 0.05), 80); },
  warp() { blip(180, 0.5, 'sine', 0.05, 720); },
  alarm() { blip(440, 0.16, 'square', 0.04, 330); },
  dock() { blip(330, 0.15, 'triangle', 0.05, 660); },
  // A contract or slingshot lane expiring: a low falling tone, distinct
  // from the alarm so the player learns the sound means "time ran out".
  expire() { blip(330, 0.3, 'triangle', 0.05, 165); },
};
