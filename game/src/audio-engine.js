// audio-engine.js — procedural WebAudio: piston engine thrum that follows
// the throttle, wind rush that follows airspeed, ring chime, cargo thud,
// stall horn and the sad crunch. No audio files, everything synthesised.

export function newAudioEngine() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
    return true;
  }
  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null) {
    if (!ensure()) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(master);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    update(plane) {
      if (!ctx) return;
      engineOsc.frequency.value = 48 + plane.throttle * 95 + plane.speed * 0.25;
      engineGain.gain.value = 0.015 + plane.throttle * 0.075;
      windGain.gain.value = Math.min(0.11, plane.speed * 0.0011);
    },
    ringChime() { tone(880, 0.28, 'sine', 0.24); setTimeout(() => tone(1318, 0.4, 'sine', 0.22), 110); },
    cargoThud() { tone(90, 0.35, 'sine', 0.4, 42); },
    stallHorn() { tone(620, 0.16, 'square', 0.07); },
    crashCrunch() { tone(160, 0.7, 'sawtooth', 0.32, 34); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.26), i * 150)); },
  };
}
