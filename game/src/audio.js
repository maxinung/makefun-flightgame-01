/* SKYPOST AURELIA — audio.js
   All sound is synthesised with WebAudio: a puttering radial engine,
   ring chimes, parcel pops, thuds, thunder and a little win fanfare.
   The context is created on the first user gesture (browser policy). */
"use strict";

SP.audio = (function () {
  var ctx = null, master = null, engine = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    startEngine();
    return true;
  }

  /* radial engine: two detuned saws through a putter LFO + lowpass */
  function startEngine() {
    var oscA = ctx.createOscillator(); oscA.type = "sawtooth"; oscA.frequency.value = 62;
    var oscB = ctx.createOscillator(); oscB.type = "square"; oscB.frequency.value = 31;
    var filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420; filter.Q.value = 2.2;
    var putter = ctx.createGain(); putter.gain.value = 0.62;
    var lfo = ctx.createOscillator(); lfo.type = "square"; lfo.frequency.value = 13;
    var lfoGain = ctx.createGain(); lfoGain.gain.value = 0.38;
    lfo.connect(lfoGain); lfoGain.connect(putter.gain);
    var gain = ctx.createGain(); gain.gain.value = 0;
    oscA.connect(filter); oscB.connect(filter);
    filter.connect(putter); putter.connect(gain); gain.connect(master);
    oscA.start(); oscB.start(); lfo.start();
    engine = { oscA: oscA, oscB: oscB, filter: filter, lfo: lfo, gain: gain };
  }

  function tone(freq, t0, dur, type, vol, slideTo) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, ctx.currentTime + t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + t0 + dur);
    g.gain.setValueAtTime(0, ctx.currentTime + t0);
    g.gain.linearRampToValueAtTime(vol || 0.22, ctx.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + t0 + dur);
    o.connect(g); g.connect(master);
    o.start(ctx.currentTime + t0);
    o.stop(ctx.currentTime + t0 + dur + 0.05);
  }

  function noiseBurst(t0, dur, vol, lowFreq) {
    if (!ctx) return;
    var len = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = lowFreq || 500;
    var g = ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(ctx.currentTime + t0);
  }

  return {
    unlock: function () { ensure(); },
    setMuted: function (m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.85;
    },
    isMuted: function () { return muted; },
    /* call every frame while flying */
    engineUpdate: function (throttle, speed, flying) {
      if (!ctx || !engine) return;
      var t = ctx.currentTime;
      var rpm = 0.35 + throttle * 0.85 + speed * 0.002;
      engine.oscA.frequency.setTargetAtTime(58 * rpm + 22, t, 0.08);
      engine.oscB.frequency.setTargetAtTime(29 * rpm + 11, t, 0.08);
      engine.lfo.frequency.setTargetAtTime(9 + throttle * 15, t, 0.1);
      engine.filter.frequency.setTargetAtTime(340 + throttle * 760, t, 0.1);
      engine.gain.gain.setTargetAtTime(flying ? 0.085 + throttle * 0.075 : 0, t, 0.15);
    },
    ring: function (streak) {
      if (!ensure()) return;
      var base = 740 + Math.min(streak, 8) * 60;
      tone(base, 0, 0.34, "sine", 0.26);
      tone(base * 1.5, 0.07, 0.42, "sine", 0.24);
      tone(base * 2, 0.14, 0.5, "triangle", 0.16);
    },
    balloon: function () {
      if (!ensure()) return;
      tone(520, 0, 0.16, "sine", 0.3, 980);
      noiseBurst(0, 0.12, 0.2, 2400);
      tone(1180, 0.1, 0.3, "triangle", 0.2);
    },
    thud: function (hard) {
      if (!ensure()) return;
      noiseBurst(0, hard ? 0.5 : 0.28, hard ? 0.55 : 0.32, 320);
      tone(hard ? 58 : 76, 0, 0.4, "sine", 0.4, 34);
    },
    thunder: function () {
      if (!ctx) return;
      noiseBurst(0.12, 1.5, 0.16, 170);
    },
    stallWarn: function () {
      if (!ctx) return;
      tone(1180, 0, 0.13, "square", 0.07);
      tone(1180, 0.18, 0.13, "square", 0.07);
    },
    win: function () {
      if (!ensure()) return;
      [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) {
        tone(f, i * 0.15, 0.55, "triangle", 0.26);
      });
      tone(1319, 0.95, 0.9, "sine", 0.22);
    },
    lose: function () {
      if (!ensure()) return;
      [392, 370, 330, 262].forEach(function (f, i) {
        tone(f, i * 0.24, 0.6, "triangle", 0.24);
      });
    },
    click: function () {
      if (!ensure()) return;
      tone(880, 0, 0.1, "triangle", 0.18);
    }
  };
})();
