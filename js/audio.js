// Every sound is made here. Hits are built the way wood and a hollow ball ring: a short click plus a few tones that die quickly.
class Sound {
  constructor() {
    this.vol = this.kept('gullyVol', 0.8);
    this.street = this.kept('gullyAir', 0.5);
    this.outs = [];
    this.last = {};
    // phones only allow sound from the end of a tap, and stop it after a call or a trip to another app, so every tap checks
    const w = () => {
      if (this.x && this.x.state !== 'running' && this.x.state !== 'closed') this.wake();
    };
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, w, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) w();
    });
  }
  // a browser that blocks storage throws on every read and write
  kept(k, d) {
    try {
      return +(localStorage[k] ?? d);
    } catch (e) {
      return d;
    }
  }
  keep(k, v) {
    try {
      localStorage[k] = v;
    } catch (e) {}
  }
  wake() {
    const x = this.x;
    this.asked = performance.now();
    if (!x.resume) return;
    try {
      const p = x.resume();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
    try {
      const s = x.createBufferSource();
      s.buffer = x.createBuffer(1, 1, 22050);
      s.connect(x.destination);
      s.start(0);
    } catch (e) {}
  }
  start() {
    if (this.x) {
      if (this.x.state !== 'running') this.wake();
      return;
    }
    // no sound here, or the phone refused it: play on in silence, a throw would lose the tap that asked
    const AC = window.AudioContext || window.webkitAudioContext;
    try {
      this.x = AC && new AC();
    } catch (e) {}
    if (!this.x) return;
    const x = this.x,
      m = (this.m = x.createGain()),
      c = x.createDynamicsCompressor();
    c.threshold.value = -14;
    c.ratio.value = 3.5;
    c.attack.value = 0.002;
    c.release.value = 0.14;
    m.gain.value = this.vol * 2.5;
    m.connect(c).connect(x.destination);
    const n = (this.nz = x.createBuffer(1, x.sampleRate * 2, x.sampleRate)),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a narrow street: a few early slaps off the walls, then a short tail
    const ir = x.createBuffer(2, x.sampleRate * 0.55, x.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const q = ir.getChannelData(ch);
      for (let i = 0; i < q.length; i++) {
        const t = i / x.sampleRate;
        q[i] = (Math.random() * 2 - 1) * Math.exp(-t * 13) * 0.16 * (t > 0.012);
      }
      for (const [t, g] of [
        [0.021, 0.5],
        [0.034, 0.34],
        [0.052, 0.26],
        [0.083, 0.17],
        [0.12, 0.1],
      ])
        q[Math.floor((t + ch * 0.0031) * x.sampleRate)] += g;
    }
    const v = x.createConvolver();
    v.normalize = false;
    v.buffer = ir;
    this.wet = x.createGain();
    this.wet.gain.value = 0.3;
    const lp = x.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;
    this.wet.connect(v).connect(lp).connect(m);
    this.air();
    this.wake();
  }
  set(v) {
    this.vol = v;
    this.keep('gullyVol', v);
    if (this.m) this.m.gain.setTargetAtTime(v * 2.5, this.x.currentTime, 0.03);
  }
  setAir(v) {
    this.street = v;
    this.keep('gullyAir', v);
    if (this.airG) this.airG.gain.setTargetAtTime(v * 0.02, this.x.currentTime, 0.1);
  }
  out(pan = 0, send = 1) {
    const now = this.x.currentTime,
      O = this.outs;
    while (O.length && (now - O[0][0] > 2.8 || O.length > 140)) for (const n of O.shift()[1]) n.disconnect();
    const g = this.x.createGain(),
      p = this.x.createStereoPanner();
    p.pan.value = clamp(pan, -0.8, 0.8);
    g.connect(p);
    p.connect(this.m);
    const a = [g, p];
    if (send) {
      const s = this.x.createGain();
      s.gain.value = send;
      p.connect(s).connect(this.wet);
      a.push(s);
    }
    O.push([now, a]);
    return g;
  }
  tone(o, t, f, g, dec, f2, type = 'sine') {
    const a = this.x.createOscillator(),
      e = this.x.createGain();
    a.type = type;
    a.frequency.setValueAtTime(f, t);
    if (f2) a.frequency.exponentialRampToValueAtTime(f2, t + dec * 0.6);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.0012);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    a.connect(e).connect(o);
    a.start(t);
    a.stop(t + dec + 0.02);
  }
  hiss(o, t, type, f, q, g, dec, att = 0.001) {
    const s = this.x.createBufferSource(),
      b = this.x.createBiquadFilter(),
      e = this.x.createGain();
    s.buffer = this.nz;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + att);
    e.gain.exponentialRampToValueAtTime(0.0001, t + att + dec);
    s.connect(b).connect(e).connect(o);
    s.start(t, Math.random() * 1.5);
    s.stop(t + att + dec + 0.03);
  }
  // a sound asked for in the same tap that switches audio on still counts, it plays as soon as the audio is running
  get ok() {
    return !!this.x && (this.x.state === 'running' || performance.now() - (this.asked || -1e9) < 500);
  }
  // q 0..1 how well it was middled
  bat(q, edge, pan) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(pan, edge ? 0.6 : 0.5 + q * 0.3),
      j = 0.97 + Math.random() * 0.06;
    if (edge) {
      this.hiss(o, t, 'bandpass', 2600, 1.2, 0.35, 0.014);
      this.tone(o, t, 1180 * j, 0.22, 0.05);
      this.tone(o, t, 1930 * j, 0.1, 0.03);
      this.tone(o, t, 620 * j, 0.12, 0.05);
      return;
    }
    const g = 0.5 + q * 0.5;
    this.hiss(o, t, 'lowpass', 1500 + q * 900, 0.7, 0.55 * g, 0.012);
    this.hiss(o, t, 'bandpass', 900, 1.1, 0.35 * g, 0.028);
    // the thock: low body, wood ring, hollow ball
    this.tone(o, t, (235 - q * 55) * j, 0.75 * g, 0.09 + q * 0.1, (150 - q * 30) * j);
    this.tone(o, t, 432 * j, 0.56 * g, 0.06 + q * 0.05);
    this.tone(o, t, 745 * j, 0.36 * g, 0.045 + q * 0.025);
    this.tone(o, t, 1210 * j, 0.13 * g, 0.026);
    this.tone(o, t + 0.002, 335 * j, 0.24 * g, 0.07, 280 * j, 'triangle');
    if (q > 0.8) this.tone(o, t, 78, 0.5, 0.2, 52);
  }
  swish(p) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.1),
      s = this.x.createBufferSource(),
      b = this.x.createBiquadFilter(),
      e = this.x.createGain();
    s.buffer = this.nz;
    b.type = 'bandpass';
    b.Q.value = 1.3;
    b.frequency.setValueAtTime(350, t);
    b.frequency.exponentialRampToValueAtTime(p ? 1500 : 1150, t + 0.12);
    b.frequency.exponentialRampToValueAtTime(300, t + 0.26);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(p ? 0.15 : 0.11, t + 0.11);
    e.gain.linearRampToValueAtTime(0, t + 0.27);
    s.connect(b).connect(e).connect(o);
    s.start(t, Math.random());
    s.stop(t + 0.3);
  }
  ground(s, k, pan, far) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      g = clamp(s / 8, 0.05, 1) * (1 - 0.65 * far),
      o = this.out(pan, 0.5),
      j = 0.95 + Math.random() * 0.1;
    if (k === 'lid') {
      for (const [f, a, d] of [
        [410, 0.16, 0.3],
        [667, 0.1, 0.24],
        [1130, 0.05, 0.16],
      ])
        this.tone(o, t, f * j, a * g, d);
    }
    this.tone(o, t, 190 * j, 0.38 * g, 0.075, 125 * j);
    this.tone(o, t, 365 * j, 0.3 * g, 0.05);
    this.tone(o, t, 640 * j, 0.12 * g, 0.028);
    this.hiss(o, t, 'lowpass', k === 'wet' ? 2600 : 1300, 0.6, (k === 'wet' ? 0.28 : 0.16) * g, k === 'wet' ? 0.06 : 0.022);
  }
  wall(s, k, pan, far) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      g = clamp(s / 14, 0.05, 1) * (1 - 0.6 * far),
      o = this.out(pan, 0.9),
      j = 0.94 + Math.random() * 0.12;
    if (k === 'drum') {
      for (const [f, a, d] of [
        [118, 0.55, 0.34],
        [196, 0.3, 0.26],
        [322, 0.12, 0.18],
      ])
        this.tone(o, t, f * j, a * g, d);
      this.hiss(o, t, 'lowpass', 900, 0.6, 0.2 * g, 0.03);
    } else if (k === 'cloth') {
      this.hiss(o, t, 'lowpass', 900, 0.6, 0.4 * g, 0.09, 0.006);
      this.tone(o, t, 120, 0.2 * g, 0.08, 80);
    } else if (k === 'tin') {
      for (const [f, a, d] of [
        [230, 0.3, 0.22],
        [415, 0.2, 0.18],
        [905, 0.06, 0.1],
      ])
        this.tone(o, t, f * j, a * g, d);
      this.hiss(o, t, 'bandpass', 1300, 0.8, 0.2 * g, 0.05);
    } else if (k === 'scooter' || k === 'pole') {
      for (const [f, a, d] of [
        [520, 0.16, 0.16],
        [873, 0.1, 0.13],
        [1420, 0.045, 0.08],
      ])
        this.tone(o, t, f * j, a * g, d);
      this.hiss(o, t, 'bandpass', 1800, 1, 0.12 * g, 0.02);
    } else {
      this.tone(o, t, 150 * j, 0.42 * g, 0.08, 95);
      this.tone(o, t, 300 * j, 0.18 * g, 0.05);
      this.hiss(o, t, 'lowpass', 1700, 0.6, 0.26 * g, 0.026);
    }
  }
  stumps() {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.9);
    this.hiss(o, t, 'lowpass', 2400, 0.7, 0.5, 0.018);
    this.tone(o, t, 170, 0.55, 0.12, 110);
    [0, 0.006, 0.055, 0.098, 0.16, 0.235, 0.33].forEach((d, i) => {
      const j = 0.9 + Math.random() * 0.25,
        g = (i < 2 ? 0.5 : 0.3) * (1 - i * 0.09);
      this.tone(o, t + d, 690 * j, g * 0.55, 0.075);
      this.tone(o, t + d, 1130 * j, g * 0.4, 0.05);
      this.tone(o, t + d, 1790 * j, g * 0.17, 0.032);
      this.hiss(o, t + d, 'bandpass', 2100, 1.4, g * 0.24, 0.01);
    });
  }
  glass(pan) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(pan, 0.7);
    this.hiss(o, t, 'highpass', 2600, 0.6, 0.3, 0.09);
    this.hiss(o, t, 'bandpass', 1500, 1, 0.3, 0.04);
    for (let i = 0; i < 20; i++)
      this.tone(
        o,
        t + 0.01 + Math.random() ** 2 * 0.65,
        1700 + Math.random() * 3300,
        0.045 * (1 - i / 28),
        0.05 + Math.random() * 0.13,
      );
  }
  catch() {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.6);
    this.hiss(o, t, 'lowpass', 1600, 0.7, 0.9, 0.05);
    this.tone(o, t, 210, 0.45, 0.08, 120);
  }
  step(g, pan) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(pan, 0.15);
    this.hiss(o, t, 'lowpass', 620 + Math.random() * 250, 0.7, 0.16 * g, 0.05);
    this.hiss(o, t + 0.02, 'bandpass', 2300, 0.8, 0.025 * g, 0.05);
  }
  whoosh(p) {
    if (!this.ok) return;
    this.swish(p > 23);
  }
  coin() {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.6);
    for (const [f, a, d] of [
      [2350, 0.11, 0.7],
      [3920, 0.05, 0.5],
      [5480, 0.02, 0.3],
    ])
      this.tone(o, t, f, a, d);
  }
  coinLand() {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.6);
    let d = 0;
    for (let i = 0; i < 9; i++) {
      this.tone(o, t + d, 1980 + i * 18, 0.09 * (1 - i / 10), 0.09);
      this.tone(o, t + d, 3300, 0.035 * (1 - i / 10), 0.06);
      d += 0.12 * Math.pow(0.78, i);
    }
  }
  click() {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.1);
    this.tone(o, t, 520, 0.12, 0.05, 400);
    this.hiss(o, t, 'lowpass', 1800, 0.7, 0.06, 0.01);
  }
  // a run completed: one soft wooden note, a step higher for each run of the same ball
  run(n) {
    if (!this.ok) return;
    const t = this.x.currentTime,
      o = this.out(0, 0.35),
      f = [392, 440, 523, 587, 659, 784][clamp(n - 1, 0, 5)];
    this.tone(o, t, f, 0.2, 0.2);
    this.tone(o, t, f * 3.93, 0.045, 0.05);
    this.hiss(o, t, 'lowpass', 1500, 0.7, 0.07, 0.01);
  }
  // street drums, for boundaries and wickets
  // a far-off firework, kept soft
  cracker(pan = 0) {
    if (!this.ok) return;
    const t = this.x.currentTime + 0.05,
      o = this.out(pan, 1);
    this.hiss(o, t, 'lowpass', 420, 0.6, 0.3, 0.16);
    for (let i = 0; i < 5; i++)
      this.hiss(o, t + 0.12 + Math.random() * 0.4, 'bandpass', 1900 + Math.random() * 900, 1.3, 0.05, 0.02);
  }
  drums(big) {
    if (!this.ok) return;
    const t = this.x.currentTime + 0.16,
      o = this.out(0, 0.5);
    o.gain.value = 0.5;
    const j = 0.94 + Math.random() * 0.12,
      lo = (d, g) => {
        this.tone(o, t + d, 128 * j, 0.6 * g, 0.2, 66 * j);
        this.hiss(o, t + d, 'lowpass', 500, 0.7, 0.2 * g, 0.03);
      },
      hi = (d, g) => {
        this.tone(o, t + d, 430 * j, 0.2 * g, 0.055, 330 * j);
        this.hiss(o, t + d, 'bandpass', 1500, 1.2, 0.32 * g, 0.035);
      };
    const b = 0.105;
    // a different short pattern from last time: l low drum, h high drum, by step
    const L = [
        ['x..x..x', '.68.95x'],
        ['x...x.x', '.7.7.8x'],
        ['x.x..xx', '...87.9'],
      ],
      M = [
        ['.x..x', '6.79.7x'],
        ['x.x.x', '.7.7988'],
        ['..x.x', '87.8.9x'],
      ],
      p = (this.beat = ((this.beat ?? 0) + 1 + ((Math.random() * 2) | 0)) % 3),
      v = (s, i) => (s[i] === 'x' ? 1 : +s[i] / 10 || 0),
      seq = Array.from({ length: big ? 14 : 7 }, (_, i) => {
        const [a, c] = i < 7 ? L[p] : M[p];
        return [i, v(a, i % 7), v(c, i % 7)];
      });
    seq.forEach(([k, l, h]) => {
      if (l) lo(k * b, l);
      if (h) hi(k * b, h);
    });
    this.claps(big ? 1.7 : 1);
  }
  claps(d) {
    if (!this.ok) return;
    const t = this.x.currentTime + 0.1,
      o = this.out(0.1, 0.5);
    o.gain.value = 0.5;
    for (let i = 0; i < d * 26; i++) {
      const a = Math.random();
      this.hiss(
        o,
        t + a * d,
        'bandpass',
        1000 + Math.random() * 900,
        1.8,
        0.13 * (1 - a * 0.7) * (0.5 + Math.random() * 0.5),
        0.02,
      );
    }
  }
  // ---- street voices: no words, only the tune of somebody talking. A buzzing source goes through three moving mouth shapes.
  every(k, sec) {
    const n = performance.now() / 1000;
    if (n - (this.last[k] ?? -99) < sec) return false;
    this.last[k] = n;
    return true;
  }
  // syl: [vowel, seconds, pitch, loudness, starts with a hiss]
  voice(o, t, { f = 250, k = 1, vib = 0.025, rate = 5.8, rough = 0, breath = 0.12, g = 0.5, syl }) {
    const x = this.x,
      W = {
        a: [850, 1350, 2850],
        e: [560, 2050, 2800],
        i: [360, 2450, 3100],
        o: [540, 960, 2650],
        u: [380, 860, 2500],
        m: [260, 900, 2200],
      },
      R = (a) => 1 + (Math.random() - 0.5) * a,
      s = x.createOscillator(),
      l = x.createOscillator(),
      lg = x.createGain(),
      n = x.createBufferSource(),
      ng = x.createGain(),
      e = x.createGain(),
      lp = x.createBiquadFilter();
    s.type = 'sawtooth';
    l.frequency.value = rate * R(0.2);
    lg.gain.value = f * vib;
    l.connect(lg).connect(s.frequency);
    n.buffer = this.nz;
    n.loop = true;
    ng.gain.value = breath;
    s.connect(e);
    n.connect(ng).connect(e);
    lp.type = 'lowpass';
    lp.frequency.value = 3400;
    lp.Q.value = 0.4;
    lp.connect(o);
    e.gain.setValueAtTime(0, t);
    let end = t;
    for (const q of syl) end += q[1];
    if (rough) {
      const r = x.createOscillator(),
        rg = x.createGain();
      r.frequency.value = f * 0.27;
      rg.gain.value = f * rough;
      r.connect(rg).connect(s.frequency);
      r.start(t);
      r.stop(end + 0.05);
    }
    const F = [0, 1, 2].map((i) => {
      const b = x.createBiquadFilter(),
        a = x.createGain();
      b.type = 'bandpass';
      b.Q.value = [5, 8, 9][i];
      b.frequency.setValueAtTime(W[syl[0][0]][i] * k, t);
      a.gain.value = [1, 0.75, 0.34][i] * g;
      e.connect(b).connect(a).connect(lp);
      return b;
    });
    s.frequency.setValueAtTime(f * syl[0][2] * 0.86, t);
    let T = t;
    for (const [v, d0, p, a, h] of syl) {
      const d = d0,
        P = f * p * R(0.07);
      s.frequency.linearRampToValueAtTime(P, T + d * 0.4);
      s.frequency.linearRampToValueAtTime(P * 0.9, T + d);
      F.forEach((b, i) => {
        const w = W[v][i] * k * R(0.06);
        b.frequency.linearRampToValueAtTime(w, T + d * 0.34);
        b.frequency.linearRampToValueAtTime(w * 0.98, T + d * 0.8);
      });
      e.gain.linearRampToValueAtTime(a, T + Math.min(0.045, d * 0.35));
      e.gain.linearRampToValueAtTime(a * 0.72, T + d * 0.72);
      e.gain.linearRampToValueAtTime(a * 0.07, T + d);
      if (h) this.hiss(lp, T, 'bandpass', 2700 * k, 1.4, 0.1 * g, 0.035, 0.012);
      T += d;
    }
    e.gain.linearRampToValueAtTime(0, T + 0.03);
    for (const q of [s, l, n]) {
      q.start(t);
      q.stop(T + 0.05);
    }
    return T - t;
  }
  aunty(kind = 'shout', pan = 0) {
    if (!this.ok || !this.every('aunty', kind === 'gasp' ? 0.4 : 1.15)) return;
    const t = this.x.currentTime + 0.01,
      o = this.out(pan, 0.8),
      r = Math.random,
      p = (a, b) => a + r() * (b - a),
      v = () => 'aeaoiau'[(r() * 7) | 0];
    if (kind === 'gasp') {
      this.hiss(o, t, 'bandpass', 1500, 1.2, 0.3, 0.05, 0.2);
      this.voice(o, t + 0.27, {
        f: 330,
        g: 0.38,
        breath: 0.25,
        syl: [
          ['a', 0.12, 1, 0.7],
          ['i', 0.13, 1.3, 1],
          ['o', 0.34, p(1.35, 1.5), 0.9],
        ],
      });
      return;
    }
    if (kind === 'rant') {
      const s = [];
      let T = 0,
        i = 0;
      while (T < 1.02) {
        const d = p(0.075, 0.13);
        s.push([v(), d, p(0.95, 1.3) + (i % 5 === 4 ? 0.25 : 0), p(0.6, 1), r() < 0.35]);
        T += d;
        i++;
      }
      s.push(['a', 0.2, 0.95, 0.9]);
      this.voice(o, t, { f: 285, g: 0.44, rough: 0.02, syl: s });
      return;
    }
    if (kind === 'caught') {
      this.voice(o, t, {
        f: 255,
        g: 0.48,
        rough: 0.015,
        vib: 0.04,
        syl: [
          ['a', 0.26, 1.05, 0.9],
          ['a', 0.16, 1.35, 1],
          ['m', 0.1, 1.1, 0.4],
          ['e', 0.13, 0.95, 0.8, 1],
          ['a', 0.12, 1.1, 0.8],
          ['o', 0.34, 0.8, 0.8],
        ],
      });
      return;
    }
    this.voice(o, t, {
      f: p(290, 325),
      g: 0.38,
      rough: 0.024,
      vib: 0.035,
      syl:
        r() < 0.5
          ? [
              ['e', 0.2, 1.1, 1],
              ['i', 0.15, 1.45, 1],
              ['a', 0.12, 1.1, 0.8, 1],
              ['a', 0.34, p(1.25, 1.45), 1],
            ]
          : [
              ['a', 0.12, 1, 0.8],
              ['i', 0.1, 1.2, 0.8],
              ['o', 0.38, p(1.4, 1.55), 1],
              ['a', 0.12, 1.05, 0.7, 1],
              ['a', 0.18, 0.92, 0.8],
            ],
    });
  }
  uncle(pan = 0) {
    if (!this.ok || !this.every('uncle', 1.6)) return;
    const t = this.x.currentTime + 0.01,
      o = this.out(pan, 0.7),
      p = (a, b) => a + Math.random() * (b - a);
    this.voice(o, t, {
      f: p(118, 138),
      k: 0.84,
      g: 0.52,
      rough: 0.012,
      vib: 0.015,
      breath: 0.2,
      syl:
        Math.random() < 0.5
          ? [
              ['e', 0.2, 1.25, 1],
              ['i', 0.13, 1.4, 0.8],
              ['m', 0.1, 1, 0.4],
              ['a', 0.13, 1.1, 0.9, 1],
              ['o', 0.13, 1, 0.8],
              ['a', 0.26, 0.85, 0.8],
            ]
          : [
              ['a', 0.12, 1, 0.7],
              ['a', 0.3, 1.35, 1],
              ['e', 0.12, 1.1, 0.8, 1],
              ['a', 0.1, 1.1, 0.8],
              ['u', 0.26, 0.8, 0.7],
            ],
    });
  }
  kids(kind = 'cheer', pan = 0) {
    if (!this.ok || !this.every('kids', 1.4)) return;
    const t = this.x.currentTime + 0.01,
      o = this.out(pan, 0.8);
    for (const [i, f] of [
      [0, 395],
      [1, 460],
      [2, 350],
    ]) {
      const d = i * 0.06 + Math.random() * 0.05,
        q = 0.8 + Math.random() * 0.4;
      this.voice(o, t + d, {
        f: f * (0.96 + Math.random() * 0.08),
        k: 1.18,
        g: 0.22,
        breath: 0.2,
        vib: 0.03,
        rate: 6.5,
        syl:
          kind === 'groan'
            ? [
                ['a', 0.13, 1.05, 0.7],
                ['o', 0.4 * q + 0.2, 1.05, 1],
                ['o', 0.4, 0.72, 0.6],
              ]
            : [
                ['i', 0.09, 1, 0.6],
                ['e', 0.2, 1.22, 1],
                ['a', 0.42 * q, 1.36, 1],
                ['e', 0.28, 1.18, 0.6],
              ],
      });
    }
  }
  bell(pan = 0) {
    if (!this.ok || !this.every('bell', 0.7)) return;
    const t = this.x.currentTime + 0.005,
      o = this.out(pan, 0.6);
    for (const b of [0, 0.34])
      for (let i = 0; i < 7; i++) {
        const g = 0.06 * (i < 5 ? 1 : 0.7);
        this.tone(o, t + b + i * 0.034, 2480, g, i > 5 ? 0.4 : 0.1);
        this.tone(o, t + b + i * 0.034, 4030, g * 0.4, i > 5 ? 0.25 : 0.06);
        this.hiss(o, t + b + i * 0.034, 'bandpass', 3200, 2, g * 0.3, 0.008);
      }
  }
  dog(pan = 0) {
    if (!this.ok || !this.every('dog', 0.9)) return;
    const t = this.x.currentTime + 0.005,
      o = this.out(pan, 0.8),
      j = 0.92 + Math.random() * 0.16;
    [0, 0.21].concat(Math.random() < 0.4 ? [0.5] : []).forEach((d, i) => {
      this.voice(o, t + d, {
        f: 300 * j,
        k: 0.8,
        g: 0.7,
        rough: 0.06,
        vib: 0,
        breath: 0.5,
        syl: [
          ['u', 0.03, 1.25, 0.6],
          ['a', 0.07, 1.5, 1],
          ['o', 0.055, 0.85, 0.4],
        ],
      });
      this.hiss(o, t + d, 'bandpass', 900, 1, 0.12, 0.05, 0.006);
    });
  }
  cow(pan = 0) {
    if (!this.ok || !this.every('cow', 2.5)) return;
    const t = this.x.currentTime + 0.01,
      o = this.out(pan, 0.8),
      j = 0.94 + Math.random() * 0.12;
    this.voice(o, t, {
      f: 128 * j,
      k: 0.78,
      g: 0.5,
      vib: 0.012,
      rate: 4,
      rough: 0.012,
      breath: 0.14,
      syl: [
        ['m', 0.24, 0.92, 0.5],
        ['u', 0.3, 1.08, 0.85],
        ['o', 0.5, 1.16, 1],
        ['u', 0.36, 0.84, 0.6],
      ],
    });
  }
  whistle(pan = 0) {
    if (!this.ok || !this.every('whistle', 1.2)) return;
    const t = this.x.currentTime + 0.005,
      o = this.out(pan, 0.7);
    for (const [d, a, b, c, l] of [
      [0, 1500, 2350, 2250, 0.2],
      [0.27, 1700, 2650, 1750, 0.42],
    ]) {
      const s = this.x.createOscillator(),
        e = this.x.createGain(),
        T = t + d;
      s.frequency.setValueAtTime(a, T);
      s.frequency.exponentialRampToValueAtTime(b, T + l * 0.4);
      s.frequency.exponentialRampToValueAtTime(c, T + l);
      e.gain.setValueAtTime(0, T);
      e.gain.linearRampToValueAtTime(0.08, T + 0.03);
      e.gain.linearRampToValueAtTime(0.065, T + l * 0.7);
      e.gain.linearRampToValueAtTime(0, T + l);
      s.connect(e).connect(o);
      s.start(T);
      s.stop(T + l + 0.02);
      this.hiss(o, T, 'bandpass', 2200, 3, 0.035, l * 0.8, 0.03);
    }
  }
  air() {
    const x = this.x,
      g = (this.airG = x.createGain());
    g.gain.value = this.street * 0.02;
    g.connect(this.m);
    const s = x.createBufferSource(),
      b = x.createBiquadFilter();
    s.buffer = this.nz;
    s.loop = true;
    b.type = 'lowpass';
    b.frequency.value = 330;
    s.connect(b).connect(g);
    s.start();
    // a bird now and then, never on a beat
    const bird = () => {
      if (this.ok && this.street > 0.02 && !document.hidden && !this.noBirds) {
        const t = x.currentTime,
          o = this.out(Math.random() * 1.4 - 0.7, 0.8),
          f = 2100 + Math.random() * 900,
          n = (2 + Math.random() * 3) | 0;
        for (let i = 0; i < n; i++) this.tone(o, t + i * 0.17, f * (1 + 0.05 * i), 0.016 * this.street, 0.13, f * 1.22);
      }
      setTimeout(bird, 5000 + Math.random() * 9000);
    };
    setTimeout(bird, 3000);
  }
}
