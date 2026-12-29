// Web Audio API synthesizer for vintage 1969 camera & Hollywood premiere sound effects

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function getContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Autoplay policies may block until first tap
    });
  }
  return audioCtx;
}

/** Mechanical Leica shutter click + subtle flashbulb capacitor whine */
export function playShutterSound() {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Click burst (filtered noise)
  const bufferSize = Math.floor(ctx.sampleRate * 0.08);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    const env = Math.exp(-i / (ctx.sampleRate * 0.015));
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1900, now);
  filter.Q.setValueAtTime(1.4, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.32, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);

  // Subtle flash capacitor tone
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(2200, now + 0.03);
  osc.frequency.exponentialRampToValueAtTime(3400, now + 0.25);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.001, now + 0.03);
  oscGain.gain.linearRampToValueAtTime(0.03, now + 0.06);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now + 0.03);
  osc.stop(now + 0.28);
}

/** Warm golden marquee chime */
export function playChimeSound() {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now + idx * 0.09);
    gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.09 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.09);
    osc.stop(now + idx * 0.09 + 0.46);
  });
}

/** Dramatic alert for accusation / reveal */
export function playAlertSound() {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(440, now);
  osc.frequency.setValueAtTime(554.37, now + 0.12);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1400, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.075, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.34);
}

export function playCaughtSound() {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now + i * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.4);
  });
}

export function playMissSound() {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.linearRampToValueAtTime(155, now + 0.28);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

export function playSoundForEvent(kind?: 'flash' | 'alert' | 'chime' | 'caught' | 'miss' | 'event') {
  if (!kind) return;
  switch (kind) {
    case 'flash':
      playShutterSound();
      break;
    case 'alert':
    case 'event':
      playAlertSound();
      break;
    case 'chime':
      playChimeSound();
      break;
    case 'caught':
      playCaughtSound();
      break;
    case 'miss':
      playMissSound();
      break;
  }
}

export function triggerHaptic(pattern: number | number[] = 35) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
}
