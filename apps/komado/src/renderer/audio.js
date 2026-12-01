'use strict';
// 集中用の環境音とお知らせ音を Web Audio でその場で作る（音声ファイルも通信も使わない）。
// rain: 雨（ピンクノイズ＋ぽつぽつ）、cafe: カフェ（こもったざわめき＋食器の音）、white: ホワイトノイズ、brown: ブラウンノイズ（低い音）
(function () {
  let ctx = null;
  let master = null;
  let current = { type: 'none', nodes: [], timers: [] };
  let volume = 0.4;

  function ensure() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function noiseBuffer(kind, seconds = 4) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.35;
        else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
        else {
          // ピンクノイズ（Paul Kellet の近似）
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.09; b6 = w * 0.115926;
        }
      }
      // つなぎ目でぷつっと鳴らないよう、端をなめらかに
      const fade = Math.min(2000, len / 10);
      for (let i = 0; i < fade; i++) { const k = i / fade; d[i] *= k; d[len - 1 - i] *= k; }
    }
    return buf;
  }

  function loop(buf, gain, filters = []) {
    // 2 つを半分ずらして重ね、つなぎ目を目立たなくする
    const out = ctx.createGain();
    out.gain.value = gain;
    let node = out;
    const chain = [];
    for (const f of filters) { const bq = ctx.createBiquadFilter(); Object.assign(bq, { type: f.type }); bq.frequency.value = f.freq; if (f.q) bq.Q.value = f.q; chain.push(bq); }
    let head = out;
    for (const bq of chain) { head.connect(bq); head = bq; }
    head.connect(master);
    const srcs = [0, buf.duration / 2].map((offset) => {
      const s = ctx.createBufferSource();
      s.buffer = buf; s.loop = true;
      s.connect(out);
      s.start(ctx.currentTime, offset);
      return s;
    });
    current.nodes.push(out, ...chain, ...srcs);
    return node;
  }

  function every(minMs, maxMs, fn) {
    const run = () => {
      fn();
      current.timers.push(setTimeout(run, minMs + Math.random() * (maxMs - minMs)));
    };
    current.timers.push(setTimeout(run, minMs));
  }

  function blip({ freq, dur, gain, type = 'sine', pan = 0, filterFreq }) {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    let last = g;
    o.connect(g);
    if (filterFreq) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq; g.connect(f); last = f; }
    last.connect(p); p.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function drop() {
    // 雨粒: ごく短いノイズの粒
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.03);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 3500; f.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0.08 + Math.random() * 0.12;
    const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8;
    s.connect(f); f.connect(g); g.connect(p); p.connect(master);
    s.start(t);
  }

  const SCENES = {
    white: () => loop(noiseBuffer('white'), 0.5, [{ type: 'lowpass', freq: 9000 }]),
    brown: () => loop(noiseBuffer('brown'), 0.9, [{ type: 'lowpass', freq: 900 }]),
    rain: () => {
      loop(noiseBuffer('pink'), 0.75, [{ type: 'highpass', freq: 400 }, { type: 'lowpass', freq: 7000 }]);
      loop(noiseBuffer('brown'), 0.35, [{ type: 'lowpass', freq: 300 }]);
      every(40, 160, () => { drop(); if (Math.random() < 0.4) drop(); });
    },
    cafe: () => {
      // 人の話し声のような、こもった中音域のざわめき
      loop(noiseBuffer('pink'), 0.6, [{ type: 'bandpass', freq: 450, q: 0.7 }, { type: 'lowpass', freq: 1800 }]);
      loop(noiseBuffer('brown'), 0.4, [{ type: 'lowpass', freq: 500 }]);
      // 食器やカップの音
      every(1800, 6500, () => {
        const base = 1800 + Math.random() * 2200;
        blip({ freq: base, dur: 0.25 + Math.random() * 0.3, gain: 0.03 + Math.random() * 0.03, type: 'sine', pan: Math.random() * 1.4 - 0.7 });
        if (Math.random() < 0.5) setTimeout(() => blip({ freq: base * 1.5, dur: 0.2, gain: 0.02, pan: Math.random() - 0.5 }), 80 + Math.random() * 120);
      });
    },
  };

  function stopScene() {
    for (const t of current.timers) clearTimeout(t);
    for (const n of current.nodes) { try { n.stop?.(); } catch { /* もう止まっている */ } try { n.disconnect(); } catch { /* 同上 */ } }
    current = { type: 'none', nodes: [], timers: [] };
  }

  function play(type) {
    if (type === current.type) return;
    stopScene();
    if (!type || type === 'none' || !SCENES[type]) return;
    try {
      ensure();
      current.type = type;
      SCENES[type]();
    } catch (e) {
      current.type = 'none';
      console.warn('環境音を鳴らせませんでした', e);
    }
  }

  function setVolume(v) {
    volume = v;
    if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  }

  /** お知らせ音（集中の終わり・休憩の終わり） */
  function chime(kind) {
    try {
      ensure();
      const notes = kind === 'focus' ? [784, 659, 523] : [523, 659, 784];
      notes.forEach((f, i) => setTimeout(() => blip({ freq: f, dur: 0.7, gain: 0.18, type: 'sine' }), i * 180));
    } catch { /* 音が出せない環境 */ }
  }

  window.komadoAudio = { play, setVolume, chime, state: () => ({ type: current.type, volume, context: ctx ? ctx.state : 'none' }) };
})();
