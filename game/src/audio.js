// Synthesised rink audio: stone rumble, granite clack, brush swish, chimes.
// No audio files; everything is generated with WebAudio.
"use strict";

const RinkAudio = (() => {
  let ctx = null, master = null, muted = false, rumble = null;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }
  function noiseBuffer() {
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }
  function clack(power) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer();
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass";
    bp.frequency.value = 1900 + power * 900; bp.Q.value = 7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12 + power * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.2);
  }
  function swish(on) {
    if (muted || !ctx) return;
    if (on && !rumble) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2600; bp.Q.value = 0.8;
      const g = ctx.createGain(); g.gain.value = 0.05;
      src.connect(bp); bp.connect(g); g.connect(master); src.start();
      rumble = { src, g };
    } else if (!on && rumble) {
      rumble.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
      const old = rumble; rumble = null;
      setTimeout(() => { try { old.src.stop(); } catch (e) {} }, 200);
    }
  }
  function chime(notes) {
    if (muted || !ensure()) return;
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.13;
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.55);
    });
  }
  return {
    unlock: ensure, clack, swish, chime,
    toggleMute() { muted = !muted; if (muted) swish(false); return muted; },
    get muted() { return muted; },
  };
})();
