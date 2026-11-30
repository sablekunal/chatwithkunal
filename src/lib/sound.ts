// Soft audio chimes via Web Audio API
let _ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!_ctx) _ctx = new AudioContext();
  return _ctx;
}

function playTone(frequency: number, duration: number, volume = 0.15) {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = frequency;
    osc.type = 'sine';
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch {}
}

export function playMessageReceived() {
  playTone(880, 0.15);
  setTimeout(() => playTone(1100, 0.15), 100);
}

export function playMessageSent() {
  playTone(660, 0.1, 0.08);
}

export function playNotification() {
  playTone(1000, 0.2);
  setTimeout(() => playTone(1200, 0.2), 150);
  setTimeout(() => playTone(1400, 0.3), 300);
}
