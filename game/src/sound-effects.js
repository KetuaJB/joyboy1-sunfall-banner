// sound-effects.js — all audio is synthesized with WebAudio: no files, no
// network. Short bright jingles for selecting, marching, striking, healing,
// the bell that cancels a plan, and the win / lose fanfares.

let audioContext = null;

export function ensureAudioContext() {
  if (!audioContext) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (Factory) audioContext = new Factory();
  }
  if (audioContext && audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

export function playTone(frequency, seconds, type, volume, delaySeconds, slideTo) {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + (delaySeconds || 0);
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type || "triangle";
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume || 0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.02);
}

export function playSelectSound() { playTone(660, 0.09, "triangle", 0.08); }
export function playMarchSound() {
  playTone(330, 0.08, "square", 0.05);
  playTone(392, 0.08, "square", 0.05, 0.09);
  playTone(494, 0.1, "square", 0.05, 0.18);
}
export function playStrikeSound() {
  playTone(220, 0.16, "sawtooth", 0.13, 0, 70);
  playTone(880, 0.07, "square", 0.07);
}
export function playMissSound() { playTone(520, 0.18, "sine", 0.09, 0, 240); }
export function playHealSound() {
  [523, 659, 784].forEach((note, i) => playTone(note, 0.16, "sine", 0.1, i * 0.09));
}
export function playBellSound() {
  playTone(1180, 0.55, "sine", 0.15);
  playTone(1770, 0.4, "sine", 0.07, 0.02);
}
export function playTeleportSound() { playTone(300, 0.28, "sine", 0.11, 0, 1400); }
export function playFallSound() { playTone(392, 0.35, "triangle", 0.12, 0, 98); }
export function playStormNovaSound() {
  playTone(90, 0.6, "sawtooth", 0.16, 0, 45);
  playTone(1400, 0.3, "square", 0.05, 0.05, 300);
}
export function playVictoryFanfare() {
  [523, 659, 784, 1047, 784, 1047].forEach((note, i) =>
    playTone(note, 0.24, "triangle", 0.13, i * 0.15));
}
export function playDefeatDirge() {
  [392, 330, 262, 196].forEach((note, i) =>
    playTone(note, 0.34, "triangle", 0.12, i * 0.24));
}
export function playBoonChime() {
  [784, 988, 1175].forEach((note, i) => playTone(note, 0.2, "sine", 0.11, i * 0.1));
}
