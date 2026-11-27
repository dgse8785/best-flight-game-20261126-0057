// All sound in Sky Harbor Run is synthesised live with WebAudio: a low
// engine hum whose pitch follows the throttle, a bright chime when a ring
// is threaded, a soft thud for a landing and a crunch for a crash.
// No audio files are loaded, so the game stays fully offline.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    startEngine() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    engine(throttle, speed) {
      if (!ctx || muted) return;
      const target = 0.015 + throttle * 0.035;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(52 + throttle * 46 + speed * 0.35, ctx.currentTime, 0.1);
    },
    stopEngine() {
      if (ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    },
    ring(perfect) {
      tone(perfect ? 1180 : 880, 0.28, 'sine', 0.16, perfect ? 1760 : 1320);
      if (perfect) setTimeout(() => tone(1560, 0.3, 'sine', 0.12, 2090), 70);
    },
    touchdown() {
      tone(140, 0.22, 'triangle', 0.2, 70);
      tone(720, 0.4, 'sine', 0.1, 980);
    },
    crash() {
      tone(220, 0.5, 'sawtooth', 0.2, 40);
      tone(90, 0.6, 'square', 0.16, 30);
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopEngine();
      return muted;
    },
  };
}
