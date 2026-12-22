// Tiny WebAudio synth: engine hum, pickup chime, boost whoosh and spin thud.
// No audio files, no network — everything is an oscillator. Sound starts only
// after the player presses a key (browsers block audio before a gesture).
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 400;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
      engine.start();
    } catch { ctx = null; }
  }
  function blip(freq, dur, type, vol) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    engine(speed, boosting) {
      if (!ctx || !engineGain || muted) return;
      engineGain.gain.value = 0.02 + Math.min(0.05, Math.abs(speed) / 9000);
      engine.frequency.value = 55 + Math.abs(speed) / 6 + (boosting ? 40 : 0);
    },
    pickup() { blip(660, 0.12, 'sine', 0.14); setTimeout(() => blip(990, 0.14, 'sine', 0.12), 70); },
    boost() { blip(220, 0.4, 'sawtooth', 0.1); },
    hit() { blip(140, 0.25, 'square', 0.12); },
    lap() { blip(523, 0.15, 'sine', 0.14); setTimeout(() => blip(784, 0.2, 'sine', 0.14), 120); },
    toggleMute() { muted = !muted; return muted; },
  };
}
