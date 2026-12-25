// Ball physics and gully rules. No drawing in here, so both browsers get the same answer from the same ball.
// x: right of the batter (off side), y: up, z: towards the camera. Batter's stumps at z 0, bowler's end at z -17.
const R = 0.036,
  G = 9.81,
  DT = 1 / 240,
  BATZ = -1.05,
  TC = 0.155,
  HOLDZ = -1.95,
  BLADEW = 0.099,
  BLADEL = 0.29,
  BATMID = 0.58,
  TWIN = 0.115,
  HEAD = 0.06; // a person's click starts the swing this far in: no wind-up to wait for, the bat goes straight at the ball
// sizes of the place being played; usePlace() at the end of this file changes them
let HALF = 5.2,
  ROOF = 7.6,
  ENDZ = -58,
  BACKZ = 5.6,
  ENDH = 4.8,
  HEADY = 1.75,
  PLACE = null;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, k) => a + (b - a) * k,
  rad = Math.PI / 180;
const rngOf = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// spots on the road a bowler can aim for
const PATCH = [
  { t: 'crack', x: -0.32, z: -4.3, r: 0.42 },
  { t: 'wet', x: 0.62, z: -3.1, r: 0.42 },
  { t: 'lid', x: 0.18, z: -6.6, r: 0.36 },
  { t: 'crack', x: 0.75, z: -7.6, r: 0.4 },
];
// windows: s side, z centre, y centre, w width, h height
const WINDOWS = [];
for (const [s, z, y] of [
  [-1, -9, 2],
  [-1, -18, 2],
  [-1, -29, 2],
  [-1, -40, 2],
  [1, -7.5, 2],
  [1, -21, 2],
  [1, -33, 2],
  [1, -43, 2],
  [-1, -8, 4.9],
  [-1, -20, 4.9],
  [-1, -31, 4.9],
  [1, -12, 4.9],
  [1, -24, 4.9],
  [1, -37, 4.9],
  [-1, -49, 2],
  [1, -51, 2],
  [-1, -43, 4.9],
  [1, -48, 4.9],
])
  WINDOWS.push({ s, z, y, w: 1.25, h: 1.15 });
// solid things: boxes and round posts
const BOXES = [
  { t: 'scooter', x: -4.62, z: -12.6, w: 0.62, h: 1.02, d: 1.6 },
  { t: 'scooter', x: 4.62, z: -27.5, w: 0.62, h: 1.02, d: 1.6 },
  { t: 'step', x: -4.95, z: -23.4, w: 0.5, h: 0.34, d: 1.7 },
  { t: 'step', x: 4.95, z: -15.6, w: 0.5, h: 0.34, d: 1.7 },
  { t: 'step', x: -4.95, z: -35.5, w: 0.5, h: 0.34, d: 1.7 },
  { t: 'cart', x: 4.3, z: -39, w: 1.1, h: 1.05, d: 1.9 },
];
const POSTS = [
  { t: 'drum', x: 4.65, z: -10.2, r: 0.34, h: 0.95 },
  { t: 'pole', x: -4.9, z: -15.6, r: 0.1, h: 9 },
  { t: 'pole', x: 4.9, z: -30.5, r: 0.1, h: 9 },
  { t: 'drum', x: -4.65, z: -26.5, r: 0.34, h: 0.95 },
];
const FIELDS = {
  Balanced: [
    [-1.6, -16],
    [2.2, -24],
    [-0.4, -41],
  ],
  Straight: [
    [1.1, -19.5],
    [-2, -33],
    [1.9, -46],
  ],
  Attacking: [
    [2.8, -7],
    [-2.9, -8],
    [2.4, -25],
  ],
};
const RUNUP = 1.15,
  RUNT = 1.75,
  FARZ = -15.9,
  NEARZ = -1.25,
  LANE = -1.15;
// painted targets on the walls: hit one off the bat for 4 extra runs (a six counts double). A cow sits in the road some overs.
const SPOTS = [
  // low on the wall, where a ground shot placed to that side arrives
  [-1, -11, 0.8],
  [1, -12.3, 0.8],
  [-1, -20.6, 0.8],
  [1, -18.4, 0.8],
  [-1, -11, 0.8],
  [1, -12.3, 0.8],
  [-1, -31.4, 0.8],
  [1, -24.4, 0.8],
].map(([s, z, y]) => ({ s, z, y, r: 1.15 }));
function envOf(seed, inn, over) {
  const r = rngOf(seed + inn * 977 + over * 131);
  r();
  const b = SPOTS[Math.floor(r() * SPOTS.length)],
    cow =
      r() < 0.4 && PLACE.cow !== false
        ? { x: (r() < 0.5 ? -1 : 1) * (1.4 + r() * 1.9), z: -20 - r() * 20, r: 0.62, h: 1.05 }
        : null;
  return { bonus: b, cow };
}

// d: tx,tz where it should pitch, pace m/s, curl -1..1, spin 0..1, seed. top: topspin, makes it dip. kick: extra bounce off the road (bouncer)
function delivery(d) {
  const p = { x: d.rx ?? 0.45, y: 2.08, z: -16.6 },
    w = { x: d.spin * -90 + (d.top || 0), y: 0, z: -d.curl * d.spin * 215 },
    sw = d.curl * (1 - d.spin) * 4.6;
  let vx = (d.tx - p.x) * 1.4,
    vz = d.pace,
    vy = -1;
  const T = d.tz - p.z;
  for (let i = 0; i < 9; i++) {
    const b = { p: { ...p }, v: { x: vx, y: vy, z: vz }, w: { ...w }, sw };
    let t = 0;
    while (b.p.y > R && t < 3) {
      air(b);
      t += DT;
    }
    vx += (d.tx - b.p.x) / t;
    vy += ((d.tz - b.p.z) / vz) * (G * t * 0.5 + 2.1 / t) * 0.55;
    vy = clamp(vy, -9, 7);
  }
  return { p, v: { x: vx, y: vy, z: vz }, w, sw };
}
function air(b) {
  const v = b.v,
    w = b.w,
    s = Math.hypot(v.x, v.y, v.z),
    k = 0.0125 * s,
    m = 0.0011;
  const ax = -k * v.x + m * (w.y * v.z - w.z * v.y) + (b.sw || 0),
    ay = -k * v.y - G + m * (w.z * v.x - w.x * v.z),
    az = -k * v.z + m * (w.x * v.y - w.y * v.x);
  v.x += ax * DT;
  v.y += ay * DT;
  v.z += az * DT;
  b.p.x += v.x * DT;
  b.p.y += v.y * DT;
  b.p.z += v.z * DT;
}
// a hollow ball meeting a surface: bounce, grip and spin all trade with each other
function bounce(b, nx, ny, nz, e, mu) {
  const v = b.v,
    w = b.w,
    vn = v.x * nx + v.y * ny + v.z * nz;
  if (vn >= 0) return 0;
  const jn = -(1 + e) * vn,
    rx = -R * nx,
    ry = -R * ny,
    rz = -R * nz;
  let tx = v.x - vn * nx + w.y * rz - w.z * ry,
    ty = v.y - vn * ny + w.z * rx - w.x * rz,
    tz = v.z - vn * nz + w.x * ry - w.y * rx;
  const tl = Math.hypot(tx, ty, tz) || 1e-9,
    j = Math.min(mu * jn, tl / 2.5);
  tx *= -j / tl;
  ty *= -j / tl;
  tz *= -j / tl;
  v.x += jn * nx + tx;
  v.y += jn * ny + ty;
  v.z += jn * nz + tz;
  const q = 1 / ((2 / 3) * R * R);
  w.x += (ry * tz - rz * ty) * q;
  w.y += (rz * tx - rx * tz) * q;
  w.z += (rx * ty - ry * tx) * q;
  return -vn;
}

class Ball {
  constructor(d, field, env) {
    this.d = d;
    this.env = env || {};
    this.runs = 0;
    this.side = 0;
    this.leg = 0;
    this.prog = 0;
    this.eta = 9;
    const l = delivery(d);
    this.b = { p: l.p, v: l.v, w: l.w, sw: l.sw };
    this.n = 0;
    this.ev = [];
    this.rnd = rngOf(d.seed);
    this.phase = 'bowl';
    this.hitInfo = null;
    this.bounced = 0;
    this.far = 0;
    this.after = 0;
    this.res = null;
    this.swing = null;
    this.pitched = null;
    this.touch = false;
    this.flat = false; // hit along the ground off the middle: it skids on, and fielders take longer over it
    this.broken = null;
    this.ask = false; // true when somebody is playing the fielding: catches and throws then wait for an answer
    this.f = (field || FIELDS.Balanced).map(([x, z]) => ({ x, z, hx: x, hz: z, wait: 0, run: 0, look: 0, has: false, dive: 0 }));
  }
  get t() {
    return this.n * DT;
  }
  say(k, o) {
    this.ev.push({ k, n: this.n, x: this.b.p.x, y: this.b.p.y, z: this.b.p.z, ...o });
  }
  end(o) {
    if (!this.res) {
      if (this.dbl && !o.wide && (o.runs || !o.out)) {
        o.runs += Math.max(4, o.runs); // 4 extra, and a six still counts double
        o.dbl = true;
      }
      this.res = o;
      this.say('dead');
    }
  }
  // take a run. Pressing again late in a run turns straight round for another
  go() {
    if (this.phase !== 'hit' || this.res || this.thrown || this.after < 0.12) return false;
    if (this.leg) {
      if (this.prog < 0.45 || this.want) return false;
      this.want = true;
    } else {
      this.leg = 1;
      this.prog = 0;
    }
    this.say('run');
    return true;
  }
  get runZ() {
    const a = this.side ? FARZ : NEARZ,
      b = this.side ? NEARZ : FARZ,
      k = this.leg ? this.prog : 0;
    return a + (b - a) * k;
  }
  runner() {
    if (!this.leg) return;
    const t = this.prog * RUNT;
    this.prog += (DT / RUNT) * (t < 0.3 ? 0.55 + t * 1.8 : 1.05) * (this.hurry || 1);
    if (this.prog >= 1) {
      this.runs++;
      this.side ^= 1;
      this.prog = 0;
      this.leg = 0;
      this.hurry = 1;
      this.say('home');
      if (this.want && (this.ask || (!this.thrown && !this.held))) {
        this.leg = 1;
      }
      this.want = false;
    }
  }
  // a fielder has it: pick up, then throw at the end the batter is running to
  throwing() {
    const p = this.b.p,
      h = this.holder;
    if (this.held > 0) {
      this.held -= DT;
      p.x = h.x;
      p.y = 1.25;
      p.z = h.z;
      if (this.held <= 0) {
        if (!this.leg) {
          this.end({ runs: this.runs, how: 'runs' });
          return;
        }
        if (this.ask && !this.sure) {
          // still winding up while the answer is on its way; the throw is quicker by the same time
          this.held = 1e-9;
          this.windup = (this.windup || 0) + DT;
          return;
        }
        const z = this.pick === 1 ? 0 : this.pick === 2 ? -17 : this.side ? 0 : -17,
          d = Math.hypot(h.x, h.z - z);
        this.thrown = {
          x: h.x,
          z: h.z,
          to: z,
          t: 0,
          T: Math.max(0.25, throwT(this, d) - (this.windup || 0)),
          ok: this.rnd() < clamp(0.94 - d * 0.012, 0.5, 0.93),
          mx: (this.rnd() - 0.5) * 1.3,
        };
        this.say('throw', { d, to: z });
      }
    } else if (this.thrown) {
      const q = this.thrown;
      if (!q.done) {
        q.t += DT;
        const k = Math.min(1, q.t / q.T);
        p.x = lerp(q.x, q.ok ? 0 : q.mx, k);
        p.z = lerp(q.z, q.to, k);
        p.y = lerp(1.5, 0.45, k) + q.T * q.T * 1.6 * 4 * k * (1 - k) * 0.6;
        if (k === 1) {
          q.done = 1;
          if (q.ok && this.leg && (this.both || q.to === (this.side ? 0 : -17))) {
            this.gone = true;
            this.say('stumps', { vx: 0, vy: 1, vz: q.to ? -9 : 9, far: !!q.to });
            this.end({ out: true, runs: this.runs, how: 'run out' });
          } else if (!this.leg) this.end({ runs: this.runs, how: 'runs' });
          else this.say('ground', { s: 4, t: 'road' });
        }
      } else if (!this.leg) this.end({ runs: this.runs, how: 'runs' });
    }
  }
  // batter pressed the button: t in ball time, x,y where the middle of the bat will be
  setSwing(s) {
    if (!this.swing) {
      this.swing = s;
      this.say('swing', { s });
    }
  }
  step() {
    const b = this.b,
      p = b.p,
      v = b.v,
      z0 = p.z;
    this.n++;
    if (this.phase === 'hit') this.runner();
    if (this.cup) {
      this.after += DT;
      this.cupping();
      return;
    }
    if (this.held > 0 || this.thrown) {
      this.after += DT;
      if (!this.res) this.throwing();
      return;
    }
    air(b);
    if (this.phase === 'bowl') {
      this.meet();
      if (this.phase === 'bowl' && this.t > 4) this.end({ runs: 0, how: 'dot' });
    }
    this.rest(z0);
  }
  // the ball is in a fielder's hands and it is not settled yet whether it sticks. verdict: true or false
  cupping() {
    const c = this.cup,
      p = this.b.p,
      v = this.b.v,
      f = c.f;
    c.t += DT;
    const k = Math.min(1, c.t / 0.1);
    p.x = lerp(c.x, f.x + (f.dx || 0) * 0.1, k);
    p.z = lerp(c.z, f.z + 0.25, k);
    p.y = lerp(c.y, 1.3, k) + 0.07 * Math.abs(Math.sin(c.t * 13)) * k;
    if (this.verdict === undefined || c.t < 0.12) return;
    this.cup = null;
    f.wait = 0.5;
    if (this.verdict) {
      f.has = true;
      this.holder = f;
      this.say('catch', { s: c.s });
      v.x = v.y = v.z = 0;
      this.end({ out: true, runs: 0, how: 'caught' });
      return;
    }
    this.say('drop', { s: c.s });
    v.x = c.v.x * 0.3 + (this.rnd() - 0.5) * 3;
    v.z = c.v.z * 0.3;
    v.y = Math.abs(c.v.y) * 0.3 + 1;
    this.bounced = this.bounced || 1;
  }
  rest(z0) {
    const b = this.b,
      p = b.p,
      v = b.v;
    if (!this.gone && Math.max(z0, p.z) >= 0 && Math.min(z0, p.z) <= 0) {
      if (!this.res && Math.abs(p.x) < 0.13 + R && p.y < 0.74 + R) {
        this.gone = true;
        this.say('stumps', { vx: v.x, vy: v.y, vz: v.z });
        v.z *= 0.35;
        v.x = v.x * 0.5 + (p.x > 0 ? 1 : -1) * (1 + this.rnd() * 2);
        v.y = 1.5 + this.rnd();
        b.sw = 0;
        this.end({ out: true, runs: 0, how: this.hitInfo ? 'played on' : 'bowled' });
      } else if (this.phase === 'bowl' && !this.res) {
        this.phase = 'past';
        this.pastT = this.t;
        const high = p.y > HEADY;
        if (Math.abs(p.x) > 1.05 || high) {
          this.say('wide');
          this.end({ runs: 1, wide: true, how: high ? 'too high' : 'wide' });
        }
      }
    }
    this.ground();
    this.solid();
    if (this.phase === 'hit') {
      this.after += DT;
      if (!this.res) {
        this.fielders();
        const sp = Math.hypot(v.x, v.y, v.z);
        if (
          !this.leg &&
          !this.held &&
          !this.res &&
          (this.after > 9 || (p.z > -3 && sp < 1.2 && this.after > 1.1) || (sp < 0.2 && this.after > 4.5))
        )
          this.end({ runs: this.runs, how: 'runs' });
      }
    } else if (this.phase === 'past' && !this.res && this.t - this.pastT > 0.55)
      this.end({ runs: 0, how: this.swing ? 'missed' : 'left' });
  }
  ground() {
    const b = this.b,
      p = b.p,
      v = b.v;
    const low = this.lost ? this.low : 0; // over a parapet, the ground is the street below
    if (p.y >= low + R) return;
    p.y = low + R;
    let nx = 0,
      nz = 0,
      e = clamp(0.73 - 0.013 * -v.y, 0.45, 0.7),
      mu = 0.5,
      t = 'road';
    for (const q of PATCH)
      if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < q.r * q.r) {
        t = q.t;
        if (t === 'crack') {
          nx = (this.rnd() - 0.5) * 0.2;
          nz = (this.rnd() - 0.5) * 0.12;
        } else if (t === 'wet') {
          e *= 0.62;
          mu = 0.12;
        } else if (t === 'slick') {
          e *= 0.5;
          mu = 0.05;
        } else if (t === 'puddle') {
          e *= 0.4;
          mu = 0.3;
        } else {
          e = Math.min(0.86, e * 1.17);
          mu = 0.3;
        }
      }
    const vy = -v.y;
    if (vy > 0.55) {
      if (this.phase === 'bowl' && !this.pitched && this.d.kick) e = Math.min(1.1, e * this.d.kick);
      const ny = Math.sqrt(1 - nx * nx - nz * nz);
      const s = bounce(b, nx, ny, nz, e, this.flat ? Math.min(mu, 0.2) : mu);
      if (t === 'puddle') {
        v.x *= this.flat ? 0.65 : 0.45;
        v.z *= this.flat ? 0.65 : 0.45;
      }
      b.sw = 0;
      this.bounced++;
      if (!this.pitched && this.phase === 'bowl') this.pitched = { x: p.x, z: p.z };
      this.say('ground', { s, t });
    } else {
      v.y = 0;
      b.sw = 0;
      const s = Math.hypot(v.x, v.z),
        k = Math.max(0, 1 - ((t === 'wet' ? 5 : t === 'puddle' ? 22 : 1.5) * DT) / Math.max(s, 0.01));
      v.x *= k;
      v.z *= k;
      b.w.x = v.z / R;
      b.w.z = -v.x / R;
      if (this.phase === 'hit') this.bounced = this.bounced || 1;
    }
  }
  wall(nx, nz, e, mu, t, o) {
    const s = bounce(this.b, nx, 0, nz, e, mu);
    if (s > 0.6) this.say('wall', { s, t, ...o });
    if (this.phase === 'hit') this.touch = true;
    return s;
  }
  solid() {
    const b = this.b,
      p = b.p,
      v = b.v;
    if (this.lost) {
      // falling between houses: it bumps into the one across the lane
      if (this.low < 0 && Math.abs(p.x) > HALF + 3.6 && p.x * v.x > 0 && p.z > ENDZ) {
        v.x *= -0.15;
        v.z *= 0.25;
      }
      return;
    }
    for (const s of [-1, 1])
      if (p.x * s > HALF - R) {
        const g = PLACE.side && PLACE.side(s, p.z); // a low side: {h, t, e} here, or the plain wall
        if (g && p.y > g.h) {
          if (p.x * s > HALF + 0.25) {
            this.lost = true;
            this.low = g.top ? g.h : PLACE.drop;
            this.say('over', { s, top: !!g.top });
            if (this.phase === 'hit') this.end({ out: true, runs: 0, how: 'over the side' });
          }
          continue;
        }
        if (p.y > ROOF) {
          if (p.x * s > HALF + 0.8 && !this.res) {
            this.say('roof');
            if (this.phase === 'hit') this.end({ out: true, runs: 0, how: 'on the roof' });
          }
          continue;
        }
        const w =
            v.x * s > 0 && WINDOWS.findIndex((q) => q.s === s && Math.abs(p.z - q.z) < q.w / 2 && Math.abs(p.y - q.y) < q.h / 2),
          sp = Math.abs(v.x);
        p.x = s * (HALF - R);
        if (w !== false && w >= 0 && sp > 5 && this.phase === 'hit' && !this.res) {
          this.broken = w;
          this.say('glass', { w, s: sp });
          v.x *= -0.12;
          v.z *= 0.3;
          this.end({ out: true, runs: 0, how: 'broke a window' });
        } else {
          const q = this.env.bonus;
          if (
            q &&
            !this.dbl &&
            !this.res &&
            this.phase === 'hit' &&
            q.s === s &&
            (p.z - q.z) ** 2 + (p.y - q.y) ** 2 < q.r * q.r &&
            v.x * s > 0
          ) {
            this.dbl = true;
            this.say('bonus');
          }
          this.wall(-s, 0, g ? g.e : 0.62, this.flat ? 0.1 : 0.4, g ? g.t : 'wall');
        }
      }
    if (p.z < ENDZ + R) {
      if (this.phase === 'hit' && !this.res)
        this.end(
          p.y > ENDH
            ? { runs: 6, how: 'over the wall' }
            : { runs: this.bounced || this.touch ? Math.max(4, this.runs) : 6, how: 'boundary' },
        );
      if (PLACE.side && p.y >= ENDH) {
        this.lost = true;
        this.low = PLACE.drop;
        this.say('over', { s: 0 });
        return;
      }
      if (p.y < ENDH) {
        p.z = ENDZ + R;
        this.wall(0, 1, 0.55, 0.4, 'wall');
      }
    }
    if (p.z > BACKZ - R) {
      p.z = BACKZ - R;
      this.wall(0, -1, 0.4, 0.5, 'gate');
    }
    for (const q of BOXES) {
      const dx = p.x - q.x,
        dz = p.z - q.z,
        ox = q.w / 2 + R - Math.abs(dx),
        oz = q.d / 2 + R - Math.abs(dz),
        oy = q.h + R - p.y;
      if (ox <= 0 || oz <= 0 || oy <= 0) continue;
      if (oy < ox && oy < oz) {
        p.y = q.h + R;
        const s = bounce(b, 0, 1, 0, 0.5, 0.4);
        if (s > 0.6) this.say('wall', { s, t: q.t });
      } else if (ox < oz) {
        const n = dx > 0 ? 1 : -1;
        p.x = q.x + n * (q.w / 2 + R);
        this.wall(n, 0, 0.5, 0.4, q.t);
      } else {
        const n = dz > 0 ? 1 : -1;
        p.z = q.z + n * (q.d / 2 + R);
        this.wall(0, n, 0.5, 0.4, q.t);
      }
    }
    for (const q of this.env.cow && this.phase !== 'bowl' ? [...POSTS, { ...this.env.cow, t: 'cow' }] : POSTS) {
      const dx = p.x - q.x,
        dz = p.z - q.z,
        r = Math.hypot(dx, dz);
      if (r < q.r + R && p.y < q.h) {
        const nx = dx / (r || 1),
          nz = dz / (r || 1);
        p.x = q.x + nx * (q.r + R);
        p.z = q.z + nz * (q.r + R);
        this.wall(nx, nz, 0.6, 0.4, q.t);
      }
    }
  }
  // the ball only counts as hit if it touches the blade that is drawn on screen
  meet() {
    if (this.remote) return;
    const p = this.b.p,
      s = this.swing,
      t = s ? this.t - s.t : -1;
    if (p.z < -2.5) return;
    if (p.z > -0.2) {
      this.met = true;
      return;
    }
    if ((!s && !this.bat) || (t > 0.3 && t < 1.25)) {
      this.dn = null;
      return;
    }
    const k = bladeAt(this.bat || s, clamp(this.t / 0.3, 0, 1), s, t),
      x = p.x - k.m.x,
      y = p.y - k.m.y,
      z = p.z - k.m.z,
      n = k.n,
      d = k.d,
      dn = x * n.x + y * n.y + z * n.z,
      was = this.dn;
    this.dn = dn;
    const near = R + 0.03;
    if (was === undefined || was === null || was <= near || dn > near || dn < -0.4) return;
    const w = x * d.x + y * d.y + z * d.z,
      u = x * (d.y * n.z - d.z * n.y) + y * (d.z * n.x - d.x * n.z) + z * (d.x * n.y - d.y * n.x);
    if (Math.abs(u) > BLADEW + 0.045 || Math.abs(w) > BLADEL + 0.045) return;
    p.x += n.x * (near - dn);
    p.y += n.y * (near - dn);
    p.z += n.z * (near - dn);
    const h = contact(this.b, {
      u: u / (BLADEW + 0.045),
      along: w / (BLADEL + 0.045),
      te: k.te,
      block: k.te === null,
      n,
      cross: k.cross > 0.5,
      loft: s && s.loft,
      steer: s ? s.steer : 0,
    });
    if (h) {
      this.met = true;
      this.apply(h);
    }
  }
  apply(h) {
    this.b.v = { ...h.v };
    this.b.w = { ...h.w };
    this.b.p = { ...h.p };
    this.b.sw = 0;
    this.phase = 'hit';
    this.bounced = 0;
    this.touch = false;
    this.hitInfo = h;
    this.flat = !h.edge && !h.block && h.v.y < 0.2 * Math.hypot(h.v.x, h.v.z); // from the speed, so both screens agree
    this.say('hit', { h });
  }
  fielders() {
    if (!this.f.length) return;
    const p = this.b.p,
      v = this.b.v;
    if (this.n % 12 === 0 || !this.plan) {
      this.plan = 1;
      let best = null;
      const go = [];
      this.f.forEach((f, i) => {
        let hit = null;
        for (let t = 0.05; t < 3.2; t += 0.08) {
          const k = Math.exp(-0.28 * t);
          let x = p.x + v.x * t * k,
            z = p.z + v.z * t * k,
            y = p.y + v.y * t - 4.9 * t * t;
          if (x > HALF) x = 2 * HALF - x;
          if (x < -HALF) x = -2 * HALF - x;
          x = clamp(x, -HALF + 0.4, HALF - 0.4);
          z = clamp(z, ENDZ + 0.5, BACKZ - 0.5);
          if (y > 2.1 && v.y > -30) continue;
          const need = Math.max(0, Math.hypot(x - f.x, z - f.z) - 0.35) / 4.7;
          if (need <= t) {
            hit = { x, z, t };
            break;
          }
        }
        if (!hit)
          hit = {
            x: clamp(p.x + v.x * 0.6, -HALF + 0.5, HALF - 0.5),
            z: clamp(p.z + v.z * 0.8, ENDZ + 0.6, BACKZ - 0.5),
            t: 4 + Math.hypot(p.x - f.x, p.z - f.z) * 0.1,
          };
        go[i] = hit;
        if (!best || hit.t < best.t) best = { ...hit, i };
      });
      this.eta = best.t;
      this.etaP = best;
      this.f.forEach((f, i) => {
        f.go = i === best.i || go[i].t < best.t + 0.25 ? go[i] : { x: lerp(f.hx, go[i].x, 0.35), z: lerp(f.hz, go[i].z, 0.25) };
      });
    }
    for (const f of this.f) {
      f.wait = Math.max(0, f.wait - DT);
      f.dive = Math.max(0, f.dive - DT);
      const dx = f.go.x - f.x,
        dz = f.go.z - f.z,
        d = Math.hypot(dx, dz),
        dim = PLACE.dark && f.z < PLACE.dark ? 0.68 : 1, // the unlit end: they see it late
        top = this.after < (this.flat ? 0.4 : 0.24) || f.wait > 0.15 ? 0 : 4.7 * dim;
      f.run += clamp((d > 0.1 ? top : 0) - f.run, -22 * DT, 15 * DT);
      if (d > 0.03) {
        const m = Math.min(d, f.run * DT);
        f.x += (dx / d) * m;
        f.z += (dz / d) * m;
        f.dx = dx / d;
        f.dz = dz / d;
      }
      const r = Math.hypot(p.x - f.x, p.z - f.z);
      if (r < 0.82 && p.y < 2.2 && !f.wait && this.after > 0.1) {
        const s = Math.hypot(v.x, v.y, v.z),
          fly = !this.bounced && !this.touch,
          ch = fly
            ? clamp(1.12 - Math.max(0, s - 11) / 27 - Math.max(0, r - 0.35) * 0.8, 0.08, 0.96)
            : clamp(1.2 - Math.max(0, s - 9) / 24 - Math.max(0, r - 0.4) * 0.6, 0.12, 1);
        f.wait = 0.5;
        f.dive = r > 0.5 ? 0.5 : 0.0;
        if (fly && this.ask) {
          this.cup = { f, ch: ch * dim, s, t: 0, x: p.x, y: p.y, z: p.z, v: { ...v }, own: this.rnd() < ch * dim * 0.4 };
          this.say('cup', { s });
          v.x = v.y = v.z = 0;
          return;
        }
        if (this.rnd() < ch * dim) {
          f.has = true;
          this.holder = f;
          this.say(fly ? 'catch' : 'gather', { s });
          v.x = v.y = v.z = 0;
          if (fly) this.end({ out: true, runs: 0, how: 'caught' });
          else this.held = 0.5;
          return;
        }
        this.say(fly ? 'drop' : 'misfield', { s });
        const k = fly ? 0.3 : 0.72;
        v.x = v.x * k + (this.rnd() - 0.5) * 3;
        v.z *= k;
        v.y = Math.abs(v.y) * 0.3 + 1;
        this.bounced = this.bounced || (fly ? 1 : 0);
      }
    }
  }
}
// Where the blade is, for drawing and for hitting. a: where the player holds it, ready 0..1, sw: the swing, t: seconds since the click.
// m middle of the blade, d handle to toe, n the way the face points, te: -1 late to 1 early (null when it is just held there)
const unit = (v) => {
    const l = Math.hypot(v.x, v.y, v.z) || 1;
    v.x /= l;
    v.y /= l;
    v.z /= l;
    return v;
  },
  mix3 = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
// how far round the face points, degrees. One answer for the bat on screen and for where the ball goes. A lob is kept straighter:
// the walls are close, and a ball in the air has further to drift
const yawOf = (loft, steer, te, cross) => (steer || 0) * (loft ? 4 : 22) - te * (loft ? 6 : 24) - (loft ? 9 : 24) * cross;
const crossOf = (y) => clamp((y - 1) / 0.18, 0, 1); // 0 straight bat, 1 cross bat, by how high it is held
const SW0 = 0.04,
  SW1 = 0.27;
function bladeAt(a, ready, sw, t) {
  let x = a.x,
    y = a.y;
  const on = sw && t >= 0 && t < Math.max(1.25, (sw.hold || 0) + FIN);
  if (on) {
    const k = clamp((t - (sw.h || 0)) / 0.05, 0, 1);
    x = lerp(sw.x0 ?? sw.x, sw.x, k);
    y = lerp(sw.y0 ?? sw.y, sw.y, k);
  }
  const cr = crossOf(y),
    dir = (z) => unit(mix3({ x: 0.08, y: -1, z }, { x: 1, y: -0.1, z: z * 0.6 }, cr)),
    face = (d, yaw) => {
      const n = { x: Math.sin(yaw), y: 0, z: -Math.cos(yaw) },
        q = n.x * d.x + n.y * d.y + n.z * d.z;
      return unit({ x: n.x - q * d.x, y: n.y - q * d.y, z: n.z - q * d.z });
    };
  const idle = () => {
    const d = dir(0.12 + 0.16 * ready);
    // taps and the backlift, only while the ball is far away: the hands stay put and the toe swings back
    if (a.lift > 0) {
      const u = dir(0.12 + 0.16 * ready + 1.5 * a.lift),
        q = BATMID;
      return {
        m: { x: x + (u.x - d.x) * q, y: y + (u.y - d.y) * q + 0.07 * a.lift, z: -0.82 + 0.12 * ready + (u.z - d.z) * q },
        d: u,
        n: face(u, 0),
        te: null,
        cross: cr,
      };
    }
    return { m: { x, y, z: -0.82 + 0.12 * ready }, d, n: face(d, 0), te: null, cross: cr };
  };
  if (!on) return idle();
  const zone = (k) => {
    const te = (k - 0.5) * 2,
      yaw = yawOf(sw.loft, sw.steer, te, cr) * rad,
      d = dir(lerp(0.42, sw.loft ? -0.5 : -0.3, k));
    return { m: { x, y, z: lerp(-0.5, -1.6, k) }, d, n: face(d, yaw), te, cross: cr };
  };
  const go = (p, q, k) => ({ m: mix3(p.m, q.m, k), d: unit(mix3(p.d, q.d, k)), n: unit(mix3(p.n, q.n, k)), te: null, cross: cr });
  if (sw.h && t < sw.h + 0.045) {
    // straight from where it is held into the swing; a very late click still counts as a late shot
    const z = zone(Math.max(0, (t - SW0) / (SW1 - SW0)));
    return { ...go(idle(), z, (t - sw.h) / 0.045), te: z.te };
  }
  if (t < SW0) return go(idle(), zone(0), t / SW0);
  if (t <= SW1) return zone((t - SW0) / (SW1 - SW0));
  if (t <= SW2) {
    const md = { m: { x: x - 0.12, y: 1.35, z: -1.75 }, d: unit({ x: -0.15, y: 0.1, z: -1 }), n: { x: 0, y: 1, z: 0 } };
    return go(zone(1), md, (t - SW1) / 0.072);
  }
  return followOn(a, sw, t, x, cr, idle);
}
// after the ball has gone: the follow-through. Nothing here can touch the ball, so each shot has its own.
// each row: time since the click, hands (x from the line of the ball, y, z), then where the toe points
const SW2 = 0.3,
  FIN = 0.45,
  FT = {
    // along the ground: hands high, blade checked in front of the face
    drive: [
      [0.4, -0.16, 1.32, -1.66, -0.04, 0.12, -0.99],
      [0.52, -0.26, 1.42, -1.66, -0.12, 0.74, -0.66],
      [0.66, -0.3, 1.44, -1.63, -0.2, 0.92, -0.34],
      [0.8, -0.3, 1.43, -1.63, -0.2, 0.93, -0.3],
    ],
    // lofted: all the way round and over the front shoulder
    loft: [
      [0.38, -0.2, 1.42, -1.7, -0.03, 0.42, -0.91],
      [0.47, -0.46, 1.62, -1.68, -0.2, 0.98, -0.05],
      [0.57, -0.76, 1.58, -1.56, -0.32, 0.42, 0.85],
      [0.7, -0.86, 1.5, -1.5, -0.3, -0.06, 0.95],
    ],
    // cross bat: flat round the body
    pull: [
      [0.37, -0.5, 1.2, -1.62, -0.4, 0.08, -0.91],
      [0.46, -0.86, 1.32, -1.62, -0.94, 0.26, -0.2],
      [0.57, -1.08, 1.42, -1.48, -0.6, 0.34, 0.72],
      [0.7, -1.1, 1.4, -1.42, -0.34, 0.1, 0.93],
    ],
    // back down the way it came
    down: [-0.3, 1.3, -1.6, -0.08, 0.05, -0.99],
  };
function followOn(a, sw, t, x, cr, idle) {
  const at = (q) => {
      const k = bladeAt(a, 1, sw, q);
      return [k.m.x - k.d.x * BATMID, k.m.y - k.d.y * BATMID, k.m.z - k.d.z * BATMID, k.d.x, k.d.y, k.d.z];
    },
    A = FT[sw.loft ? 'loft' : 'drive'],
    row = (i) => A[i].map((v, j) => lerp(v, FT.pull[i][j], cr) + (j === 1 ? x : 0)),
    end = Math.max(0.8, sw.hold || 0),
    // from here to there, leaving at the speed it arrived with
    path = (P, i, k) => {
      const p0 = P[Math.max(0, i - 1)],
        p1 = P[i],
        p2 = P[i + 1],
        p3 = P[Math.min(P.length - 1, i + 2)],
        T = p2[0] - p1[0],
        k2 = k * k,
        k3 = k2 * k;
      return p1.map((v, j) => {
        const m1 = p2[0] > p0[0] ? ((p2[j] - p0[j]) / (p2[0] - p0[0])) * T : 0,
          m2 = p3[0] > p2[0] ? ((p3[j] - p1[j]) / (p3[0] - p1[0])) * T : 0;
        return (2 * k3 - 3 * k2 + 1) * v + (k3 - 2 * k2 + k) * m1 + (3 * k2 - 2 * k3) * p2[j] + (k3 - k2) * m2;
      });
    };
  let q;
  if (t < A[3][0]) {
    const P = [[SW2 - 0.02, ...at(SW2 - 0.02)], [SW2, ...at(SW2)], row(0), row(1), row(2), row(3)];
    let i = 1;
    while (i < 4 && t > P[i + 1][0]) i++;
    q = path(P, i, clamp((t - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1));
  } else if (t < end) q = row(3);
  else {
    const e = idle(),
      P = [
        row(3),
        row(1),
        [0, FT.down[0] + x, ...FT.down.slice(1)],
        [0, e.m.x - e.d.x * BATMID, e.m.y - e.d.y * BATMID, e.m.z - e.d.z * BATMID, e.d.x, e.d.y, e.d.z],
      ];
    P[0][0] = 0;
    P[1][0] = 0.35;
    P[2][0] = 0.65;
    P[3][0] = 1;
    let k = clamp((t - end) / FIN, 0, 1);
    k = k * k * (3 - 2 * k);
    const i = k < 0.35 ? 0 : k < 0.65 ? 1 : 2;
    q = path(P, i, (k - P[i][0]) / (P[i + 1][0] - P[i][0]));
  }
  const d = unit({ x: q[4], y: q[5], z: q[6] }),
    // the face turns with the swing: up and over for a straight bat, round for a cross bat. An edge twists it in the hands
    w = sw.twist || 0,
    n = { x: lerp(0, d.z, cr), y: lerp(-d.z, 0, cr), z: lerp(d.y, -d.x, cr) },
    s0 = clamp((t - SW2) / 0.08, 0, 1),
    s1 = clamp((t - end) / FIN, 0, 1),
    N = bladeAt(a, 1, sw, SW2).n,
    I = s1 > 0 ? idle().n : N;
  let f = unit(mix3(mix3(N, unit(n), s0), I, s1 * s1));
  const o = f.x * d.x + f.y * d.y + f.z * d.z;
  f = unit({ x: f.x - o * d.x, y: f.y - o * d.y, z: f.z - o * d.z });
  if (w) {
    const g = w * Math.sin(Math.min(1, (t - SW2) / 0.1) * 1.57) * (1 - s1),
      c = Math.cos(g),
      z = Math.sin(g);
    f = {
      x: f.x * c + (d.y * f.z - d.z * f.y) * z,
      y: f.y * c + (d.z * f.x - d.x * f.z) * z,
      z: f.z * c + (d.x * f.y - d.y * f.x) * z,
    };
  }
  return {
    m: { x: q[1] + d.x * BATMID, y: q[2] + d.y * BATMID, z: q[3] + d.z * BATMID },
    d,
    n: f,
    te: null,
    cross: cr,
  };
}
// bat meets ball: u and along say where on the blade (-1..1), te how early or late
function contact(b, s) {
  const te = s.te || 0,
    p = b.p,
    v = b.v,
    cross = s.cross;
  const u = clamp(s.u, -1, 1),
    along = clamp(s.along, -1, 1),
    Q = s.block ? 0.22 * (1 - u * u) : (1 - 0.8 * u * u) * (1 - 0.5 * along * along) * (1 - 0.62 * te * te),
    edge = Math.abs(u) > 0.76;
  if (s.block && !edge) {
    const n = s.n,
      q = v.x * n.x + v.y * n.y + v.z * n.z,
      j = -1.2 * q,
      nv = { x: (v.x + j * n.x) * 0.8, y: Math.min(1.2, (v.y + j * n.y) * 0.6), z: v.z + j * n.z };
    return {
      v: nv,
      w: { x: 0, y: 0, z: 0 },
      p: { ...p },
      q: Math.max(0, Q),
      edge: false,
      block: true,
      cross,
      te: 0,
      u,
      speed: Math.hypot(nv.x, nv.y, nv.z),
    };
  }
  let yaw,
    pit,
    Vb = (s.loft ? 23 : 30 + 6 * Math.max(0, 1 - te * te * 4)) * (1 - 0.45 * te * te);
  if (edge) {
    const k = (Math.abs(u) - 0.76) / 0.24;
    Vb = s.block ? 0 : 5 - 3 * k;
    if (cross) {
      yaw = -12 * rad;
      pit = u > 0 ? (48 + 26 * k) * rad : -50 * rad;
    } else {
      yaw = Math.sign(u) * (52 + 30 * k) * rad;
      pit = (8 + 14 * k) * rad;
    }
  } else {
    const uu = u * Math.abs(u) * (cross ? 0 : 30);
    yaw = (yawOf(s.loft, s.steer, te, cross ? 1 : 0) + uu * (s.loft ? 0.4 : 1)) * rad;
    pit = (s.loft ? 25 + te * 9 : 1.5 + te * 7) * rad + (cross ? u * Math.abs(u) * 32 * rad + (s.loft ? 0 : -3 * rad) : 0);
  }
  const c = Math.cos(pit),
    n = { x: Math.sin(yaw) * c, y: Math.sin(pit), z: -Math.cos(yaw) * c },
    rel = (v.x - n.x * Vb) * n.x + (v.y - n.y * Vb) * n.y + (v.z - n.z * Vb) * n.z;
  if (rel >= 0) return null;
  let j = -(1 + 0.05 + 0.45 * Math.max(0, Q)) * 0.86 * rel,
    keep = edge ? 1 : 0.55,
    o = {
      x: n.x * (v.x * n.x + v.y * n.y + v.z * n.z),
      y: n.y * (v.x * n.x + v.y * n.y + v.z * n.z),
      z: n.z * (v.x * n.x + v.y * n.y + v.z * n.z),
    };
  const nv = {
    x: o.x + (v.x - o.x) * keep + j * n.x,
    y: o.y + (v.y - o.y) * keep + j * n.y,
    z: o.z + (v.z - o.z) * keep + j * n.z,
  };
  // a left-click shot stays down, a lob goes up and over
  if (!edge) {
    const h = Math.hypot(nv.x, nv.z),
      lo = s.loft ? 0.5 : -0.12,
      hi = s.loft ? 0.72 : 0.06;
    nv.y = clamp(nv.y, h * lo, h * hi);
    if (s.loft) {
      const k = Math.hypot(nv.x, nv.y, nv.z);
      const c = Math.min(1.12, (26 + 9 * Math.max(0, Q)) / k);
      nv.x *= c;
      nv.y *= c;
      nv.z *= c;
    }
  }
  return {
    v: nv,
    w: { x: s.loft ? 70 : -60, y: -u * 40, z: 0 },
    p: { ...p },
    q: Math.max(0, Q),
    edge,
    cross,
    te,
    u,
    speed: Math.hypot(nv.x, nv.y, nv.z),
  };
}
// where and when an untouched ball reaches the bat, used by the computer batter
// seconds a throw is in the air. A skidding ball is taken low and off balance, so the throw is a little slower
const throwT = (b, d) => d / 18 + 0.1 + (b.flat ? 0.15 : 0);
// should the computer run? Compare its run with the pick-up and throw
function botRun(b, nerve = 0.35) {
  if (b.res || b.thrown || b.held > 0 || b.want || b.phase !== 'hit' || b.after < 0.3 || !b.etaP) return false;
  if (b.leg && b.prog < 0.6) return false;
  const side = b.leg ? b.side ^ 1 : b.side,
    to = side ? 0 : -17,
    q = b.etaP,
    need = (b.leg ? (1 - b.prog) * RUNT : 0) + RUNT * 1.06,
    have = q.t + 0.5 + Math.hypot(q.x, q.z - to) / 18 + 0.1;
  const h = b.b.p,
    v = b.b.v;
  if (!b.bounced && !b.touch && h.y > 1 && b.after < 1.2 && !b.leg) return false;
  return have - need > nerve;
}
function foresee(d) {
  const k = new Ball(d, []);
  while (k.b.p.z < BATZ && k.t < 4) k.step();
  return { x: k.b.p.x, y: k.b.p.y, t: k.t };
}
const gauss = () => {
  let s = 0;
  for (let i = 0; i < 6; i++) s += Math.random();
  return (s - 3) / 0.707;
};
// computer: 0 easy, 1 medium, 2 hard
function botSwing(d, lv) {
  const f = foresee(d),
    er = [2.6, 1.95, 1.4][lv];
  if (Math.abs(f.x) > 0.95 && Math.random() < 0.85) return null;
  const hard = d.spin > 0.5 ? 1.12 : 1 + (d.pace - 21) * 0.025;
  const loft = Math.random() < (f.y > 0.35 && f.y < 1 ? 0.33 : 0.15),
    side = Math.random() * 2 - 1;
  return {
    x: clamp(f.x, -1.2, 1.2) + gauss() * 0.052 * er * hard,
    y: clamp(f.y + gauss() * 0.075 * er, 0.1, 1.6),
    t: f.t - TC + gauss() * 0.031 * er * hard,
    loft,
    steer: loft ? Math.round(side) * 0.4 : Math.abs(side) < 0.2 ? 0 : Math.sign(side) * 0.9, // along the ground it mostly plays to a side
  };
}
function botBall(lv) {
  const r = Math.random(),
    spin = Math.random() < 0.3 ? 0.85 : 0,
    ac = [0.34, 0.2, 0.1][lv],
    curl = clamp(gauss() * (0.4 + lv * 0.15), -1, 1);
  return {
    tx: clamp((Math.random() < 0.7 ? 0.05 : 0.4) - curl * (spin ? 0.45 : 0.12) + gauss() * ac * 1.3, -0.9, 0.9),
    tz: clamp((r < 0.18 + lv * 0.06 ? -1.9 : r < 0.8 ? -4.3 : -7) + gauss() * (0.6 + ac), -9, -1.4),
    pace: spin ? 14.5 + Math.random() * 2 : 18.5 + lv * 1.7 + Math.random() * 3,
    curl,
    spin,
    seed: (Math.random() * 2 ** 31) | 0,
  };
}
// ---------- places ----------
// everything that differs between places. A place only lists what it changes; the rest is the street's
const STREET = {
  id: 'street',
  half: HALF,
  roof: ROOF,
  end: ENDZ,
  back: BACKZ,
  endh: ENDH,
  patch: [...PATCH],
  windows: [...WINDOWS],
  boxes: [...BOXES],
  posts: [...POSTS],
  spots: [...SPOTS],
  fields: { ...FIELDS },
};
function usePlace(p) {
  PLACE = { ...STREET, ...p };
  HALF = PLACE.half;
  ROOF = PLACE.roof;
  ENDZ = PLACE.end;
  BACKZ = PLACE.back;
  ENDH = PLACE.endh;
  for (const [a, b] of [
    [PATCH, PLACE.patch],
    [WINDOWS, PLACE.windows],
    [BOXES, PLACE.boxes],
    [POSTS, PLACE.posts],
    [SPOTS, PLACE.spots],
  ])
    a.splice(0, a.length, ...b);
  Object.assign(FIELDS, PLACE.fields);
}
usePlace(STREET);
if (typeof module !== 'undefined')
  module.exports = {
    usePlace,
    STREET,
    bladeAt,
    botRun,
    throwT,
    envOf,
    Ball,
    delivery,
    contact,
    foresee,
    botSwing,
    botBall,
    gauss,
    FIELDS,
    BATZ,
    TC,
    HEAD,
    DT,
    clamp,
    lerp,
    RUNT,
    FARZ,
    NEARZ,
  };
