const MUTE_STORAGE_KEY = 'yilbasi-2027-muted';

let audioCtx: AudioContext | null = null;
let mutedCache: boolean | null = null;

function readInitialMute(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  if (mutedCache === null) {
    mutedCache = readInitialMute();
  }
  return mutedCache;
}

export function setMuted(muted: boolean): void {
  mutedCache = muted;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export function toggleMuted(): boolean {
  const next = !isMuted();
  setMuted(next);
  return next;
}

function getContext(): AudioContext | null {
  if (isMuted() || typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextCtor) return null;
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.14,
  delay = 0,
  endFreq?: number
): void {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(endFreq, 20),
      now + duration
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  duration: number,
  volume: number,
  delay = 0,
  filterFreq = 1800
): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
  filter.Q.setValueAtTime(0.9, ctx.currentTime + delay);

  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(now);
  source.stop(now + duration + 0.02);
}

export function playTick(urgent = false): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, urgent ? 1040 : 760, 0.06, 'triangle', urgent ? 0.14 : 0.09);
}

export function playDing(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 783.99, 0.14, 'sine', 0.14, 0);
  playTone(ctx, 1046.5, 0.28, 'sine', 0.16, 0.09);
}

export function playWrong(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 240, 0.18, 'sawtooth', 0.09, 0, 175);
  playTone(ctx, 175, 0.28, 'sawtooth', 0.08, 0.13, 120);
}

export function playFanfare(): void {
  const ctx = getContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    playTone(ctx, freq, i === notes.length - 1 ? 0.55 : 0.2, 'triangle', 0.13, i * 0.11);
    playTone(ctx, freq * 1.5, i === notes.length - 1 ? 0.5 : 0.16, 'sine', 0.04, i * 0.11);
  });
}

export function playFireworks(): void {
  const ctx = getContext();
  if (!ctx) return;
  const offsets = [0, 0.26, 0.55, 0.85];
  offsets.forEach((offset, idx) => {
    playTone(ctx, 320 + idx * 55, 0.2, 'sine', 0.06, offset, 980 + idx * 90);
    playNoiseBurst(ctx, 0.36, 0.14, offset + 0.16, 1500 + idx * 350);
    playTone(ctx, 1300 + idx * 140, 0.18, 'sine', 0.045, offset + 0.19, 600);
  });
}

export function playPop(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 460, 0.08, 'sine', 0.12, 0, 880);
}
