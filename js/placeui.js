// Sound of each place, and choosing one.
// ---------- sound: soft, and tied to the street sounds slider ----------
class PlaceSound {
  constructor(snd) {
    this.snd = snd;
    this.id = '';
    this.v = -1;
    this.next = 0;
  }
  stop() {
    if (this.g) {
      const g = this.g,
        n = this.n;
      g.gain.setTargetAtTime(0, this.snd.x.currentTime, 0.15);
      setTimeout(() => {
        for (const s of n) s.stop();
        g.disconnect();
      }, 900);
    }
    this.g = null;
    this.v = -1;
  }
  // eight seconds of soft pinkish noise, long enough that it never sounds like a loop
  noise() {
    if (this.buf) return this.buf;
    const x = this.snd.x,
      N = x.sampleRate * 8,
      b = x.createBuffer(2, N, x.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let p = 0,
        q = 0,
        s = 0;
      for (let i = 0; i < N; i++) {
        const w = Math.random() * 2 - 1;
        p = 0.997 * p + w * 0.03;
        q = 0.96 * q + w * 0.09;
        s = 0.6 * s + w * 0.18;
        d[i] = p + q + s * 0.6;
      }
      for (let i = 0; i < 4000; i++) {
        const k = i / 4000;
        d[i] = d[i] * k + d[N - 4000 + i] * (1 - k);
      }
    }
    return (this.buf = b);
  }
  rain() {
    const x = this.snd.x,
      g = (this.g = x.createGain());
    g.gain.value = 0;
    g.connect(this.snd.m);
    this.n = [];
    for (const [type, f, q, lv, rate] of [
      ['lowpass', 900, 0.3, 0.5, 1],
      ['bandpass', 2600, 0.4, 0.16, 0.83],
    ]) {
      const s = x.createBufferSource(),
        b = x.createBiquadFilter(),
        a = x.createGain(),
        l = x.createOscillator(),
        d = x.createGain();
      s.buffer = this.noise();
      s.loop = true;
      s.loopEnd = 8 - 4000 / x.sampleRate;
      s.playbackRate.value = rate;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      a.gain.value = lv;
      // it swells slowly, like rain does
      l.frequency.value = 0.07 * rate;
      d.gain.value = lv * 0.22;
      l.connect(d).connect(a.gain);
      s.connect(b).connect(a).connect(g);
      s.start();
      l.start();
      this.n.push(s, l);
    }
  }
  tick(id) {
    const S = this.snd;
    if (!S.x || S.x.state !== 'running') return;
    if (id !== this.id) {
      this.stop();
      this.id = id;
      S.noBirds = id === 'monsoon' || id === 'night';
      if (id === 'monsoon') this.rain();
    }
    if (this.g && this.v !== S.street) {
      this.v = S.street;
      this.g.gain.setTargetAtTime(S.street * 0.075, S.x.currentTime, 0.5);
    }
    const t = S.x.currentTime;
    if (t < this.next || S.street < 0.03) return;
    if (id === 'monsoon') {
      // a few fat drops on a tin roof
      this.next = t + 0.5 + Math.random() * 1.6;
      const o = S.out(Math.random() * 1.4 - 0.7, 0.5);
      for (let i = 0, n = 1 + ((Math.random() * 3) | 0); i < n; i++)
        S.tone(o, t + 0.02 + i * (0.09 + Math.random() * 0.12), 300 + Math.random() * 260, 0.016 * S.street, 0.09, 220);
    } else if (id === 'night') {
      // one cricket, far away
      this.next = t + 2.2 + Math.random() * 4;
      const o = S.out(Math.random() < 0.5 ? -0.6 : 0.6, 0.5),
        f = 3900 + Math.random() * 250;
      for (let i = 0; i < 4; i++) S.tone(o, t + 0.02 + i * 0.055, f, 0.0042 * S.street, 0.045);
    } else this.next = t + 2;
  }
  // everybody groans, then cheers when the light is back
  cut(back) {
    this.snd.kids(back ? 'cheer' : 'groan', back ? 0.2 : -0.2);
    this.snd.click();
  }
  // whatever the ball landed on down in the lane
  crash() {
    const S = this.snd;
    if (!S.ok) return;
    const t = S.x.currentTime,
      o = S.out(0.2, 0.9);
    if (Math.random() < 0.5)
      // steel plates
      for (let i = 0; i < 6; i++) {
        const d = 0.02 + i * 0.07 + i * i * 0.012;
        S.tone(o, t + d, 1150 + (i % 3) * 210, 0.1 * (1 - i / 8), 0.16);
        S.tone(o, t + d, 2470 + (i % 2) * 320, 0.04 * (1 - i / 8), 0.12);
      }
    // auto horn, twice
    else
      for (const d of [0.1, 0.36]) {
        S.tone(o, t + d, 392, 0.14, 0.2, 380, 'triangle');
        S.tone(o, t + d, 494, 0.1, 0.2, 480, 'triangle');
      }
  }
}
const FALL = {
  side: [
    'Dei! That was my tea!',
    'Who is throwing balls at me?!',
    'Finders keepers, da!',
    'My head! My new haircut!',
    'One more and I am coming up!',
  ],
  front: [
    'Dei! There is a ball in my sambar!',
    'Whose ball is in my dosa batter?!',
    'My TV aerial, da!',
    'Again?! Third ball this week!',
  ],
};

// ---------- choosing ----------
const PLACEPICS = {
  street:
    '<path fill="#8fd0ea" d="M0 0h64v36H0z"/><path fill="#2fa79b" d="M0 0l22 12v12L0 36z"/><path fill="#e58a8f" d="M64 0L42 12v12l22 12z"/><path fill="#d9c5a6" d="M0 36l22-12h20l22 12z"/><path fill="#2a2440" d="M6 12l8 3v7l-8 2zM58 12l-8 3v7l8 2z"/><path fill="#e9d6ae" d="M22 15h20v9H22z"/>',
  terrace:
    '<path fill="#9ad3ea" d="M0 0h64v36H0z"/><path fill="#ffe2ae" d="M0 12h64v12H0z"/><path fill="#e9804f" d="M0 15h12v9H0zM46 13h18v11H46z"/><path fill="#b69bd0" d="M14 17h11v7H14z"/><path fill="#2c2c38" d="M50 7h9v7h-9z"/><path fill="#c98f70" d="M0 27h64v9H0z"/><path fill="#f3ead4" d="M0 22h64v6H0z"/><path fill="#b5533c" d="M0 21h64v2H0z"/><path fill="#c2377c" d="M30 3l5 5-5 7-5-7z"/>',
  monsoon:
    '<path fill="#8797a0" d="M0 0h64v36H0z"/><path fill="#3f8a84" d="M0 2l20 11v10L0 36z"/><path fill="#b0777b" d="M64 2L44 13v10l20 13z"/><path fill="#6f6c68" d="M0 36l20-13h24l20 13z"/><ellipse cx="33" cy="31" rx="13" ry="3.4" fill="#cfe0e8"/><path stroke="#eef6fa" stroke-width="1.3" d="M10 3l-3 8M22 6l-3 8M34 2l-3 8M46 7l-3 8M57 3l-3 8M28 16l-3 8M50 18l-3 8M14 18l-3 8"/>',
  night:
    '<path fill="#141a3a" d="M0 0h64v36H0z"/><path fill="#2a3a66" d="M0 0l22 12v12L0 36z"/><path fill="#3a2f5c" d="M64 0L42 12v12l22 12z"/><path fill="#5a5670" d="M0 36l22-12h20l22 12z"/><path fill="#7fd0ff" d="M6 12l8 3v7l-8 2z"/><path fill="#ffd27a" d="M58 12l-8 3v7l8 2z"/><path fill="none" stroke="#14122a" d="M0 4q32 14 64 0"/><g fill="#ffe9a8"><circle cx="13" cy="8.5" r="1.7"/><circle cx="25" cy="10.5" r="1.7"/><circle cx="39" cy="10.5" r="1.7"/><circle cx="51" cy="8.5" r="1.7"/></g><circle cx="32" cy="27" r="3" fill="#d9ee4a"/>',
  any: '<path fill="#ffcf33" d="M0 0h32v18H0z"/><path fill="#24a39a" d="M32 0h32v18H32z"/><path fill="#c2377c" d="M0 18h32v18H0z"/><path fill="#2b3a78" d="M32 18h32v18H32z"/><text x="32" y="27" text-anchor="middle" font-size="26" font-weight="800" fill="#fffaeb" stroke="#241a45" stroke-width="4" paint-order="stroke">?</text>',
};
// a real picture of each place goes over its drawing, so the drawing only shows until it has loaded
{
  const pic = (k, x, y, w, h) => `<image href="img/${k}.jpg" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`,
    ks = ['street', 'terrace', 'monsoon', 'night'];
  const q = PLACEPICS.any.indexOf('<text');
  PLACEPICS.any = PLACEPICS.any.slice(0, q) + ks.map((k, i) => pic(k, (i % 2) * 32, (i >> 1) * 18, 32, 18)).join('') + PLACEPICS.any.slice(q);
  for (const k of ks) PLACEPICS[k] += pic(k, 0, 0, 64, 36);
}
let placeWish = 'street'; // what the player picked: a place, or 'any'
const PlacePick = {
  all: [],
  // fills el with the five choices
  make(el, on) {
    el.classList.add('places');
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Where to play');
    el.innerHTML = ['street', 'terrace', 'monsoon', 'night', 'any']
      .map(
        (k) =>
          `<button type="button" data-p="${k}"><svg viewBox="0 0 64 36" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${PLACEPICS[k]}</svg><span>${k === 'any' ? 'Surprise me' : PLACES[k].name}</span></button>`,
      )
      .join('');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) on(b.dataset.p);
    });
    this.all.push(el);
    this.show();
  },
  show() {
    for (const el of this.all) for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.p === placeWish);
  },
  // the place for the next match; a surprise is never the one just played
  next() {
    if (placeWish !== 'any') return placeOk(placeWish);
    const L = Object.keys(PLACES).filter((k) => k !== PLACE.id);
    return L[(Math.random() * L.length) | 0];
  },
};
