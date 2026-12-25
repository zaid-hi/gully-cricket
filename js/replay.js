// Slow-motion replays and the clip you can save. What was drawn (bones, bat, stumps, ball) is written into fixed buffers
// while a ball is played, then drawn again from there, so a replay always shows what really happened. Nothing is simulated twice.
// Uses main.js's own variables (ph, ball, G1, men, ...), which are only read once the game is running.
const replay = (() => {
  const N = 900, // drawn frames kept, 11 seconds or more
    M = 4096, // ball positions kept, one for each physics step
    E = 96,
    GAP = 0.0125, // no more than 80 frames a second
    MAXT = 3.5,
    W = 1280,
    H = 720,
    CAP = {
      bowled: 'BOWLED!',
      'played on': 'BOWLED!',
      caught: 'CAUGHT!',
      'run out': 'RUN OUT!',
      'on the roof': 'ON THE ROOF!',
      'broke a window': 'WINDOW SMASHED!',
      'over the side': 'OVER THE SIDE!',
    },
    RANK = { 'broke a window': 80, 'over the side': 75, bowled: 70, 'played on': 68, 'run out': 64, caught: 58, 'on the roof': 56 };
  let P = null, // the five players
    wide_ = 0,
    A = null,
    last = null,
    best = null,
    match = null,
    shows = 0,
    due = null,
    on = false,
    skip = false,
    btnOf = null,
    X = null,
    file = null,
    pl = null;
  const p1 = V(),
    p2 = V(),
    pA = V(),
    pB = V(),
    side = V(),
    cp = V(),
    cl = V(),
    was = [];

  // ---------- recording ----------
  const tape = () => ({
    f: new Float32Array(N * wide_),
    ft: new Float32Array(N),
    fh: new Uint8Array(N),
    fn: 0,
    b: new Float32Array(M * 3),
    bn: new Int32Array(M),
    bc: 0,
    ev: Array.from({ length: E }, () => ({ k: '', t: 0, x: 0, y: 0, z: 0, s: 0, q: 0, w: -1, on: '', edge: false, far: false })),
    ec: 0,
    ball: null,
    env: null,
    res: null,
    score: 0,
    cap: '',
    end: false,
  });
  function setup() {
    P = T2 ? T2.cast() : [...batter, ...men];
    last = best = match = null;
    wide_ = 11 + (stumps.length + farS.length) * 7;
    for (const p of P) wide_ += p.body.skeleton.bones.length * 8;
    A = [tape(), tape()];
  }
  function open() {
    if (last && last.ball === ball) return last;
    if (match !== G1) {
      match = G1;
      best = file = null;
      shows = 0;
    }
    const c = (last = A[0] === best ? A[1] : A[0]);
    c.fn = c.bc = c.ec = c.score = 0;
    c.ball = ball;
    c.P = P = T2 ? T2.cast() : P;
    c.env = env;
    c.res = null;
    c.cap = '';
    c.end = false;
    due = null;
    return c;
  }
  // one physics step
  function sub() {
    if (R.off) return;
    const c = open(),
      p = ball.b.p;
    // the friend's answer can move the ball's clock back a step or two
    while (c.bc && c.bn[(c.bc - 1) % M] >= ball.n) c.bc--;
    const i = c.bc++ % M;
    c.bn[i] = ball.n;
    c.b[i * 3] = p.x;
    c.b[i * 3 + 1] = p.y;
    c.b[i * 3 + 2] = p.z;
  }
  const KEY = { hit: 1, stumps: 1, glass: 1, catch: 1, gather: 1, dead: 1 };
  function ev(e) {
    if (R.off) return;
    const c = open();
    if (c.ec >= (KEY[e.k] ? E : E - 16)) return;
    const o = c.ev[c.ec++];
    o.k = e.k;
    o.t = (e.n ?? ball.n) * DT;
    o.x = e.x;
    o.y = e.y;
    o.z = e.z;
    o.s = typeof e.s === 'number' ? e.s : 0;
    o.on = e.t || '';
    o.w = e.w ?? -1;
    o.far = !!e.far;
    o.q = e.h ? clamp(+e.h.q || 0, 0, 1) : 0;
    o.edge = !!(e.h && e.h.edge);
  }
  const put = (F, o, m) => {
    const p = m.position,
      q = m.quaternion;
    F[o] = p.x;
    F[o + 1] = p.y;
    F[o + 2] = p.z;
    F[o + 3] = q.x;
    F[o + 4] = q.y;
    F[o + 5] = q.z;
    F[o + 6] = q.w;
  };
  // one drawn frame, after everything has been placed
  function rec(dt) {
    if (!dt || R.off || !ball || (ph !== 'live' && ph !== 'dead')) return;
    const c = open(),
      t = ball.n * DT;
    while (c.fn && c.ft[(c.fn - 1) % N] >= t + 1e-4) c.fn--;
    if (c.fn && t - c.ft[(c.fn - 1) % N] < GAP) return;
    const i = c.fn++ % N,
      F = c.f;
    let o = i * wide_;
    c.ft[i] = t;
    c.fh[i] = holdB && !ball.thrown ? 1 : 0;
    F[o++] = ballM.position.x;
    F[o++] = ballM.position.y;
    F[o++] = ballM.position.z;
    F[o++] = bat.visible ? 1 : 0;
    put(F, o, bat);
    o += 7;
    for (let k = 0; k < stumps.length; k++, o += 7) put(F, o, stumps[k]);
    for (let k = 0; k < farS.length; k++, o += 7) put(F, o, farS[k]);
    for (let k = 0; k < P.length; k++) {
      const B = P[k].body.skeleton.bones;
      for (let j = 0; j < B.length; j++, o += 8) {
        put(F, o, B[j]);
        F[o + 7] = B[j].scale.y;
      }
    }
  }

  // ---------- what is worth showing ----------
  const when = (c, k) => {
    for (let i = 0; i < c.ec; i++) if (c.ev[i].k === k) return c.ev[i].t;
    return -1;
  };
  // called when a ball ends. True if a replay is coming, so the pause before it can be shorter
  function judge(r) {
    if (R.off || !last || last.ball !== ball || r.wide) return false;
    const c = last,
      S = cur(),
      L = lim(),
      chase = G1.inn % 2 === 1,
      to = chase ? G1.inns[G1.inn - 1].r : 0,
      won = chase && S.r > to,
      over = won || S.w >= L.w || S.b >= L.b,
      h = ball.hitInfo,
      q = h ? clamp(+h.q || 0, 0, 1) : 0,
      sp = h ? clamp(+h.speed || 0, 0, 45) : 0,
      six = r.runs === 6 || r.runs === 12,
      winner = won && !!h && r.runs > 0;
    c.res = r;
    c.end = over && chase && S.r !== to && (!r.out || !!trialUsed[batSide()] || G1.inn > 1);
    c.cap = r.out
      ? CAP[r.how] || 'OUT!'
      : winner
        ? six
          ? 'WINNING SIX!'
          : r.runs === 4 || r.runs === 8
            ? 'WINNING FOUR!'
            : 'WINNING RUNS!'
        : six
          ? 'SIX!'
          : r.runs === 4 || r.runs === 8
            ? 'FOUR!'
            : r.runs === 1
              ? '1 RUN'
              : r.runs + ' RUNS';
    c.score = winner
      ? r.runs > 3
        ? 100
        : 66
      : r.out
        ? (RANK[r.how] || 50) + (c.end ? 12 : 0)
        : six
          ? 48 + sp * 0.5 + q * 8 + (r.dbl ? 6 : 0)
          : 1 + r.runs * 6 + q * 4;
    const good = r.out || winner || (over && h && r.runs >= 2) || (six && (q > 0.8 || r.dbl));
    due = good && (c.end || winner || shows < Math.ceil(ballNo / 6)) ? c : null;
    return !!due;
  }
  // the parts to show: from, to, speed, camera
  function parts(c, long) {
    const S = [],
      n = c.fn,
      from = c.ft[n > N ? n % N : 0],
      to = c.ft[(n - 1) % N],
      r = c.res,
      add = (a, b, v, cam) => {
        a = Math.max(a, from);
        b = Math.min(b, to);
        if (S.length && S[S.length - 1].b > a) a = S[S.length - 1].b;
        if (b - a > 0.012) S.push({ a, b, v, cam });
      },
      ts = when(c, 'stumps'),
      tc = when(c, 'hit');
    if (r.how === 'run out' && ts >= 0) {
      const k = c.ev.find((e) => e.k === 'stumps').far ? 'far' : 'near';
      add(ts - (long ? 1.1 : 0.75), ts - 0.08, 0.65, k);
      add(ts - 0.08, ts + 0.15, 0.17, k);
      add(ts + 0.15, ts + (long ? 0.8 : 0.5), 0.5, k);
    } else if (r.out && ts >= 0) {
      add(ts - (long ? 0.75 : 0.5), ts - 0.07, long ? 0.75 : 0.62, 'stumps');
      add(ts - 0.07, ts + 0.17, 0.15, 'stumps');
      add(ts + 0.17, ts + (long ? 0.9 : 0.5), 0.5, 'stumps');
    } else if (tc >= 0) {
      add(tc - (long ? 0.6 : 0.28), tc - 0.05, long ? 0.7 : 0.5, 'side');
      add(tc - 0.05, tc + 0.07, 0.13, 'side');
      add(tc + 0.07, tc + 0.28, 0.6, 'side');
      const tg = when(c, 'glass'),
        tk = when(c, 'catch'),
        td = when(c, 'dead');
      if (tg >= 0) {
        add(tg - (long ? 0.7 : 0.4), tg - 0.03, 0.8, 'window');
        add(tg - 0.03, tg + 0.25, 0.28, 'window');
        if (long) add(tg + 0.25, tg + 1.3, 0.9, 'window');
      } else if (tk >= 0) {
        add(tk - (long ? 1.3 : 0.75), tk - 0.12, 0.9, 'follow');
        add(tk - 0.12, tk + (long ? 0.45 : 0.22), 0.4, 'follow');
      } else {
        let e = td < 0 ? to : td;
        if (r.runs !== 4 && r.runs < 6 && !r.out) e = Math.min(e, tc + 1.7);
        if (r.runs >= 6 && (r.how === 'over the wall' || r.how === 'boundary')) add(e - (long ? 1.7 : 1), e + 0.35, 0.9, 'six');
        else add(e - (long ? 1.7 : 1.05), e + (long ? 0.25 : 0.05), 0.88, 'follow');
      }
    } else add(to - 2, to, 0.8, 'side');
    return S;
  }

  // ---------- drawing it again ----------
  const seek = (c, t) => {
    let a = Math.max(0, c.fn - N),
      b = c.fn - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (c.ft[m % N] <= t) a = m;
      else b = m;
    }
    return a;
  };
  function ballAt(c, t, o) {
    const i = seek(c, t);
    if (c.fh[i % N] || !c.bc) {
      const F = c.f,
        a = (i % N) * wide_,
        b = (Math.min(i + 1, c.fn - 1) % N) * wide_,
        t0 = c.ft[i % N],
        k = clamp((t - t0) / (c.ft[Math.min(i + 1, c.fn - 1) % N] - t0 || 1), 0, 1);
      return o.set(lerp(F[a], F[b], k), lerp(F[a + 1], F[b + 1], k), lerp(F[a + 2], F[b + 2], k));
    }
    const n = t / DT;
    let a = Math.max(0, c.bc - M),
      b = c.bc - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (c.bn[m % M] <= n) a = m;
      else b = m;
    }
    const u = a % M,
      w = b % M,
      k = clamp((n - c.bn[u]) / (c.bn[w] - c.bn[u] || 1), 0, 1),
      B = c.b;
    return o.set(
      lerp(B[u * 3], B[w * 3], k),
      lerp(B[u * 3 + 1], B[w * 3 + 1], k),
      lerp(B[u * 3 + 2], B[w * 3 + 2], k),
    );
  }
  const get = (F, a, b, k, m) => {
    m.position.set(lerp(F[a], F[b], k), lerp(F[a + 1], F[b + 1], k), lerp(F[a + 2], F[b + 2], k));
    const s = F[a + 3] * F[b + 3] + F[a + 4] * F[b + 4] + F[a + 5] * F[b + 5] + F[a + 6] * F[b + 6] < 0 ? -k : k,
      j = 1 - k,
      x = F[a + 3] * j + F[b + 3] * s,
      y = F[a + 4] * j + F[b + 4] * s,
      z = F[a + 5] * j + F[b + 5] * s,
      w = F[a + 6] * j + F[b + 6] * s,
      l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
    m.quaternion.set(x * l, y * l, z * l, w * l);
  };
  function pose(c, t) {
    const i = seek(c, t),
      j = Math.min(i + 1, c.fn - 1),
      F = c.f,
      t0 = c.ft[i % N],
      k = clamp((t - t0) / (c.ft[j % N] - t0 || 1), 0, 1);
    let a = (i % N) * wide_ + 3,
      b = (j % N) * wide_ + 3;
    bat.visible = F[a] > 0;
    a++;
    b++;
    get(F, a, b, k, bat);
    a += 7;
    b += 7;
    for (const L of [stumps, farS])
      for (const s of L) {
        get(F, a, b, k, s);
        a += 7;
        b += 7;
      }
    for (const p of c.P) {
      p.g.visible = true;
      p.g.position.y = 0;
      for (const m of p.body.skeleton.bones) {
        get(F, a, b, k, m);
        const s = lerp(F[a + 7], F[b + 7], k);
        const w = s ? m.userData.w || 1 : 0;
        m.scale.set(w, s, w);
        a += 8;
        b += 8;
      }
      p.ball.center.set(p.chest.position.x, 0.9, p.chest.position.z);
    }
    if (T2) T2.stage(c.P);
  }
  function streak(c, t) {
    const G = trail.geometry.attributes,
      h = when(c, 'hit'),
      gold = h >= 0 && t > h && c.ball.hitInfo && c.ball.hitInfo.q > 0.75;
    for (let i = 0; i < 20; i++) {
      const u = t - i * 0.011,
        cutAt = h >= 0 && t > h ? h : 0,
        ok = i < 14 && u - 0.011 > cutAt;
      ballAt(c, ok ? u : t, pA);
      if (ok) {
        ballAt(c, u - 0.011, pB);
        side.subVectors(pA, pB).cross(p2.copy(cam.position).sub(pA));
        const l = side.length();
        side.multiplyScalar(l > 1e-6 ? (0.045 * (1 - i / 14)) / l : 0);
      } else side.set(0, 0, 0);
      const al = Math.max(0, 0.55 * (1 - i / 13));
      G.position.setXYZ(i * 2, pA.x + side.x, pA.y + side.y, pA.z + side.z);
      G.position.setXYZ(i * 2 + 1, pA.x - side.x, pA.y - side.y, pA.z - side.z);
      G.color.setXYZW(i * 2, 1, gold ? 0.82 : 1, gold ? 0.2 : 0.94, al);
      G.color.setXYZW(i * 2 + 1, 1, gold ? 0.82 : 1, gold ? 0.2 : 0.94, al);
    }
    G.position.needsUpdate = G.color.needsUpdate = true;
  }
  function fx(e) {
    const far = clamp(-e.z / 45, 0, 1),
      pan = e.x / 6;
    if (e.k === 'swing' || e.k === 'throw') snd.swish(false);
    else if (e.k === 'hit') {
      snd.bat(e.q, e.edge, 0);
      world.puff(e.x, e.y, e.z, e.edge ? 3 : 5 + Math.round(e.q * 8), e.q > 0.8 ? 0xffe27a : 0xfff6df, 0.07, 2.4);
    } else if (e.k === 'ground') {
      const wet = e.on === 'wet' || e.on === 'slick' || e.on === 'puddle';
      snd.ground(e.s, wet ? 'wet' : e.on, pan, far);
      if (e.s > 1.2) world.puff(e.x, 0.05, e.z, 4, wet ? 0xb9d3dc : 0xe3cfae, 0.08, 0.8);
    } else if (e.k === 'wall') {
      snd.wall(e.s, onTin(e) ? 'tin' : e.on, pan, far);
      if (e.s > 3) world.puff(e.x, e.y, e.z, 4, 0xfff0d0, 0.12, 0.9);
    } else if (e.k === 'stumps') {
      snd.stumps();
      world.puff(e.x, 0.3, e.far ? -17 : 0, 6, 0xe3cfae, 0.12, 1.4);
    } else if (e.k === 'glass') {
      snd.glass(pan);
      world.smash(e.w, e.s);
      if (pl.long) life.scoldStart(e.w);
    } else if (e.k === 'catch' || e.k === 'gather') snd.catch();
    else if (e.k === 'bonus') snd.coin();
  }
  function look(dt, S) {
    const c = pl.c,
      b = p1,
      fresh = pl.cam !== S.cam,
      up = pl.T * 0.05;
    let f = 44,
      k = 9;
    pl.cam = S.cam;
    if (S.cam === 'stumps') {
      pA.set(0.62 - up, 0.34, 2.35 - up);
      pB.set(-0.08, 0.66, -3);
      f = 42;
    } else if (S.cam === 'near' || S.cam === 'far') {
      const s = S.cam === 'far' ? -1 : 1,
        z = s < 0 ? -17 : 0;
      pA.set(1.05 - up, 0.42, z + s * 2.7);
      pB.set(-0.42, 0.72, z - s * 1.6);
      f = 46;
    } else if (S.cam === 'side') {
      const h = when(c, 'hit'),
        q = h >= 0 && pl.t > h ? clamp((pl.t - h) * 3, 0, 0.26) : 0; // the batter stays in the picture
      pA.set(2.85, 0.95, BATZ - 0.45 - up);
      pB.set(lerp(-0.1, clamp(b.x, -3, 1), q), lerp(0.78, clamp(b.y, 0.3, 4), q), lerp(BATZ - 0.15, Math.max(b.z, -9), q));
      f = 40;
    } else if (S.cam === 'window') {
      const w = WINDOWS[c.ev.find((e) => e.k === 'glass').w];
      pA.set(w.s * (HALF - 3.7), w.y > 3 ? w.y - 1.1 : 1.25, w.z + 3.1 - up * 3);
      pB.set(w.s * HALF, w.y + 0.1, w.z);
      f = 46;
    } else if (S.cam === 'six') {
      // from the road, looking up: the street, the wall and the ball going over it
      pA.set(clamp(b.x * 0.3, -1.5, 1.5) + 0.4, 1.6, clamp(b.z + 17, ENDZ + 19, 3.6));
      pB.set(b.x * 0.75, Math.max(1.2, b.y * 0.62), Math.max(b.z, ENDZ));
      f = 46;
    } else {
      pA.set(clamp(b.x * 0.6, -3.5, 3.5) + 0.5, clamp(b.y * 0.8 + 1, 0.8, 13), Math.min(b.z + 4.2, 3.6));
      pB.copy(b);
      f = 45;
      k = 7;
    }
    if (fresh) {
      cp.copy(pA);
      cl.copy(pB);
    } else {
      cp.lerp(pA, 1 - Math.exp(-k * dt));
      cl.lerp(pB, 1 - Math.exp(-2 * k * dt));
    }
    cam.position.copy(cp);
    cam.lookAt(cl);
    f += cam.aspect < 1.3 ? (1.3 - cam.aspect) * 26 : 0;
    if (Math.abs(cam.fov - f) > 0.01) {
      cam.fov = f;
      cam.updateProjectionMatrix();
    }
  }
  function begin(c, long, now) {
    const S = parts(c, long);
    if (!S.length || c.fn < 5) return false;
    pl = { c, S, i: 0, t: S[0].a, v: S[0].v, T: 0, e: 0, cam: '', clock: now, long, hold: 0, d: 0 };
    aimEv();
    was.length = 0;
    for (const s of [...stumps, ...farS]) was.push(s.position.clone(), s.rotation.clone());
    life.scoldOff();
    life.hush();
    const g = c.ev.find((e, i) => i < c.ec && e.k === 'glass');
    if (g && world.glass[g.w]) world.glass[g.w].visible = true;
    return true;
  }
  const aimEv = () => {
    pl.e = 0;
    while (pl.e < pl.c.ec && pl.c.ev[pl.e].t < pl.t - 0.001) pl.e++;
  };
  // move on by dt real seconds. False when it is finished
  function step(dt) {
    let S = pl.S[pl.i];
    pl.T += dt;
    pl.d = 0;
    if (pl.hold) {
      pl.d = dt * 0.35;
      pl.clock += pl.d;
      return (pl.hold -= dt) > 0;
    }
    pl.v += (S.v - pl.v) * (1 - Math.exp(-16 * dt));
    pl.d = dt * pl.v;
    pl.t += pl.d;
    pl.clock += pl.d;
    while (pl.e < pl.c.ec && pl.c.ev[pl.e].t <= Math.min(pl.t, S.b)) fx(pl.c.ev[pl.e++]);
    if (pl.t >= S.b) {
      const n = pl.S[pl.i + 1];
      if (!n) {
        pl.t = S.b;
        if (!pl.long) return false;
        pl.hold = Math.max(0.6, 4.5 - pl.T);
        return true;
      }
      pl.i++;
      if (n.a > pl.t || n.cam !== S.cam) {
        pl.t = n.a;
        pl.v = n.v;
        aimEv();
      }
    }
    if (pl.long && pl.T > 4.7) pl.hold = 0.6;
    return pl.long || pl.T < MAXT;
  }
  function paint(dt) {
    const c = pl.c;
    pose(c, pl.t);
    ballAt(c, pl.t, p1);
    ghost.visible = false;
    ballM.visible = blob.visible = trail.visible = true;
    ballM.position.copy(p1);
    // live play squashes it and enlarges it far away
    ballM.scale.setScalar(pl.S[pl.i].cam === 'six' ? clamp((p1.distanceTo(cam.position) * 0.008) / 0.036, 1, 5) : 1);
    ballM.matrixAutoUpdate = true;
    if (pl.d) ballM.rotateX(-pl.d * 38);
    blob.position.set(p1.x, 0.012, p1.z);
    blob.scale.setScalar(1 + p1.y * 0.22);
    blob.material.opacity = 0.55 / (1 + p1.y * 0.5);
    spot.visible = coin.visible = false;
    world.tick(pl.d, pl.clock);
    if (dt) look(dt, pl.S[pl.i]);
    streak(c, pl.t);
    if (life.sc && pl.long) life.scoldTick(pl.d || dt, pl.clock);
    life.tick(pl.d, pl.clock, { ph: 'replay', ball: null, camPos: cam.position, cam });
  }
  // put back what the replay moved
  function close() {
    [...stumps, ...farS].forEach((s, i) => {
      s.position.copy(was[i * 2]);
      s.rotation.copy(was[i * 2 + 1]);
    });
    const gone = ph === 'menu' || !ball || ball.broken === null ? -1 : ball.broken;
    world.glass.forEach((g, i) => (g.visible = i !== gone && !(life.nb && life.nb.i === i)));
    trail.p.length = 0;
    pl = null;
  }

  // ---------- during a match ----------
  const tagE = document.createElement('p');
  tagE.id = 'rep';
  tagE.hidden = true;
  tagE.innerHTML = '<b>Replay</b> <span></span>';
  function start() {
    const c = due;
    due = null;
    if (c && c === last && (!best || c.score > best.score)) {
      best = c;
      file = null;
    } else if (last && last.res && last !== best && (!best || last.score > best.score)) {
      best = last;
      file = null;
    }
    if (!c || !begin(c, false, lt / 1000)) return false;
    shows++;
    on = true;
    skip = false;
    ph = 'replay';
    pt = 0;
    tagE.lastChild.textContent = touch ? 'Tap to skip' : 'Click to skip';
    tagE.hidden = false;
    document.body.classList.add('rep');
    return true;
  }
  function stop() {
    on = false;
    close();
    tagE.hidden = true;
    document.body.classList.remove('rep');
  }
  // at the top of every draw. True when it drew the picture itself
  function frame(dt) {
    if (!A || P.length !== (T2 ? 6 : 5)) setup();
    if (ph === 'over' && btnOf !== G1) {
      btnOf = G1;
      btn.hidden = !can || !best || match !== G1;
      btn.disabled = false;
      btn.textContent = 'Save best moment';
    }
    if (!on) return false;
    if (ph !== 'replay') {
      stop(); // somebody left
      return false;
    }
    // the friend is already on the result screen and has switched windows: no need to wait for them
    if (pl.c.end && foeHold && !paused && !away) skip = true;
    if (skip || (dt && !step(dt))) {
      stop();
      ph = 'dead';
      post();
      holdUI(); // a 'stepped away' notice must not stay on the result card
      if (ph === 'over' && !solo && foeAsk && !ask && !$('#ot').textContent.includes('rematch'))
        $('#ot').textContent += ' ' + net.foe + ' wants a rematch.';
      return false;
    }
    paint(dt);
    Person.fit(cam);
    if (!mute) ren.render(scene, cam);
    return true;
  }
  const poke = (e) => {
    // a click meant for the last run must not throw the replay away
    if (on && pl && pl.T > 0.35 && !held()) skip = true;
  };
  addEventListener('pointerdown', (e) => e.target.closest && e.target.closest('#cog,#set') ? 0 : poke(), true);
  addEventListener(
    'keydown',
    (e) => {
      if (!e.repeat && !/^(Escape|Alt|AltGraph|Control|Meta|Shift|Tab|OS)$/.test(e.key)) poke();
    },
    true,
  );

  // ---------- the clip ----------
  const KINDS = [
      'video/mp4;codecs="avc1.640028,mp4a.40.2"',
      'video/mp4;codecs="avc1.42E028,mp4a.40.2"',
      'video/mp4;codecs="avc1.42E01F,mp4a.40.2"',
      'video/mp4',
      'video/webm;codecs="vp9,opus"',
      'video/webm;codecs="vp8,opus"',
      'video/webm',
    ].filter((k) => window.MediaRecorder && MediaRecorder.isTypeSupported(k)),
    can = !!KINDS.length && !!HTMLCanvasElement.prototype.captureStream;
  const btn = document.createElement('button');
  btn.id = 'clipb';
  btn.className = 'big alt';
  btn.hidden = true;
  const box = document.createElement('section');
  box.id = 'clip';
  box.className = 'card';
  box.hidden = true;
  box.innerHTML =
    '<h2>Making your clip</h2><canvas width="1280" height="720"></canvas><div class="bar"><i></i></div>' +
    '<button class="big">Share clip</button><button class="big alt">Save to this device</button><button class="plain">Cancel</button>';
  const el = (s) => box.querySelector(s),
    [bShare, bSave, bEnd] = box.querySelectorAll('button'),
    pic = el('canvas');
  let g2 = null;
  const css = document.createElement('style');
  css.textContent = `
#rep{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:3;pointer-events:none;background:var(--ink);color:#fff;border-radius:9px;padding:6px 16px 3px;font-weight:600;white-space:nowrap}
#rep b{color:var(--sun);font-weight:800;margin-right:.5em}
.rep #big,.rep #sub,.rep #tag,.rep #hint{visibility:hidden}
#clip{z-index:7;width:min(560px,94vw);padding:16px 18px}
#clip canvas{width:100%;aspect-ratio:16/9;border:3px solid var(--ink);border-radius:10px;background:var(--ink)}
#clip .bar{height:18px;border:3px solid var(--ink);border-radius:8px;background:#fff;overflow:hidden}
#clip .bar i{display:block;height:100%;width:0;background:#35b36a}
.clipping #over,.clipping .say,.clipping #big{visibility:hidden}
.clipping #c{object-fit:cover}
@media (max-height:480px){#clip{padding:8px 14px;gap:6px;width:min(420px,60vw)}}`;
  document.head.append(css);
  document.body.append(tagE, box);
  document.querySelector('#again').after(btn);

  const text = (t, x, y, px, col, al = 'left', max = 1200) => {
    g2.font = `800 ${px}px "Baloo Thambi 2",system-ui,sans-serif`;
    g2.textAlign = al;
    g2.lineJoin = 'round';
    g2.lineWidth = px * 0.24;
    g2.strokeStyle = '#241a45';
    g2.strokeText(t, x, y, max);
    g2.fillStyle = col;
    g2.fillText(t, x, y, max);
  };
  function words() {
    // in a solo match "You" means nothing to the people the clip is sent to
    const mine = solo ? cleanName(store('gullyName', ''), 'Me') : '',
      nm = (i) => (solo && i === 0 ? mine : names[i]),
      I = G1.inns,
      line = (i) => {
        const s = I[i === G1.first ? 0 : 1];
        return `${nm(i)} ${s.r}/${s.w}`;
      },
      w = WIN ? WIN.w : 0;
    return {
      a: line(w) + '  beat  ' + line(other(w)),
      u: location.protocol.startsWith('http')
        ? (location.host + location.pathname).replace(/index\.html$/, '').replace(/\/$/, '')
        : 'zaid-hi.github.io/gully-cricket',
    };
  }
  function film(kind = 0, bits = 6e6) {
    const c = X ? X.c : best,
      w = X ? X.w : words();
    if (!c || !begin(c, true, lt / 1000)) {
      fail();
      return;
    }
    const x = (X = { c, w, kind, bits, t0: performance.now(), lt: 0, len: 0, cut: [], shown: [bonusM.visible, life.cow.on], go: 0 });
    for (const s of pl.S) x.len += (s.b - s.a) / s.v;
    x.len = clamp(x.len + 0.6, 4.5, 5.3);
    // the target and the cow were somewhere else in another over
    const q = c.env && c.env.bonus;
    if (q) {
      bonusM.visible = true;
      bonusM.position.set(q.s * (HALF - 0.07), q.y, q.z);
      bonusM.rotation.y = (-q.s * Math.PI) / 2;
    }
    if (c.env && c.env.cow) life.setCow(c.env.cow.z, c.env.cow.x);
    else life.hideCow();
    party.sp.visible = party.cf.visible = false;
    document.body.classList.add('clipping');
    el('h2').textContent = 'Making your clip';
    bShare.hidden = bSave.hidden = true;
    bEnd.textContent = 'Cancel';
    box.hidden = false;
    g2 = g2 || pic.getContext('2d', { alpha: false });
    const st = (x.st = pic.captureStream(touch ? 30 : 60));
    if (snd.x && snd.x.state === 'running' && snd.vol > 0) {
      const d = snd.x.createMediaStreamDestination(),
        k = (x.tap = snd.x.createDynamicsCompressor());
      k.threshold.value = -14;
      k.ratio.value = 3.5;
      k.attack.value = 0.002;
      k.release.value = 0.14;
      snd.m.connect(k).connect(d);
      st.addTrack(d.stream.getAudioTracks()[0]);
    }
    try {
      const r = (x.rec = new MediaRecorder(st, { mimeType: KINDS[kind], videoBitsPerSecond: bits, audioBitsPerSecond: 128000 }));
      r.ondataavailable = (e) => e.data && e.data.size && x.cut.push(e.data);
      r.onerror = () => (x.bad = true);
      r.onstop = () => made(x);
    } catch (e) {
      x.bad = true;
    }
  }
  function unfilm(x) {
    if (pl) {
      life.scoldOff();
      close();
      // the street goes back to how the game left it, or to the menu if somebody left meanwhile
      const on = ph !== 'menu';
      bonusM.visible = on && x.shown[0];
      if (!on || !x.shown[1]) life.hideCow();
      party.sp.visible = party.cf.visible = party.on;
      gfx.fit(cam);
      gfx.skip = 1500;
      gfx.n = gfx.sum = 0;
    }
    document.body.classList.remove('clipping');
    if (x.tap) {
      snd.m.disconnect(x.tap);
      x.tap = null;
    }
  }
  function finish(ok) {
    const x = X;
    if (!x || x.over) return;
    x.over = true;
    x.ok = ok;
    unfilm(x);
    if (x.rec && x.rec.state !== 'inactive') x.rec.stop();
    else made(x);
  }
  function made(x) {
    if (X !== x) return;
    if (!x.over) {
      // the recorder stopped by itself
      x.over = x.ok = x.bad = true;
      unfilm(x);
    }
    for (const t of x.st.getTracks()) t.stop();
    if (!x.ok) {
      X = null;
      box.hidden = true;
      return;
    }
    const type = KINDS[x.kind].split(';')[0],
      b = new Blob(x.cut, { type });
    if (x.bad || b.size < 20000) {
      const n = KINDS.findIndex((k, i) => i > x.kind && (i === x.kind + 1 || k.startsWith('video/webm')));
      if (n > 0 && !x.toss) film(n, x.bits);
      else {
        X = null;
        fail();
      }
      return;
    }
    if (b.size > 7.8e6 && x.bits > 2e6) {
      film(x.kind, x.bits * 0.5);
      return;
    }
    const nm = x.c.cap
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    file = new File([b], `gully-cricket-${nm}.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type });
    X = null;
    give();
  }
  function fail() {
    X = null;
    box.hidden = true;
    btn.textContent = 'Could not make the clip. Try again';
  }
  const shares = () => {
    try {
      return touch && !!navigator.canShare && navigator.canShare({ files: [file] });
    } catch (e) {
      return false;
    }
  };
  function give() {
    btn.textContent = 'Save best moment';
    // sharing needs a fresh tap, so a phone is asked once more
    if (shares()) {
      el('h2').textContent = 'Your clip is ready';
      el('i').style.width = '100%';
      bShare.hidden = bSave.hidden = false;
      bEnd.textContent = 'Back';
      box.hidden = false;
    } else down();
  }
  function down() {
    const a = document.createElement('a'),
      u = URL.createObjectURL(file);
    a.href = u;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    box.hidden = true;
    btn.textContent = 'Saved to your downloads';
    setTimeout(() => {
      if (!X && file) btn.textContent = 'Save best moment';
    }, 2500);
  }
  btn.onclick = () => {
    if (X) return;
    snd.start();
    if (file) give();
    else film();
  };
  bShare.onclick = async () => {
    try {
      await navigator.share({ files: [file], title: 'Gully Cricket' });
      box.hidden = true;
    } catch (e) {
      if (e.name !== 'AbortError') down();
    }
  };
  bSave.onclick = down;
  bEnd.onclick = () => (X ? finish(false) : (box.hidden = true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && X && !X.over) finish(false);
  });
  // called instead of the game's own frame while a clip is being made
  function filming(t) {
    const x = X;
    if (!x || x.over) return false;
    if (toss) {
      x.toss = 1;
      finish(false);
      return false;
    }
    if (x.bad || performance.now() - x.t0 > 25000) {
      x.bad = true;
      finish(true);
      return false;
    }
    const dt = x.lt ? clamp((t - x.lt) / 1000, 0, 0.12) : 0;
    x.lt = t;
    if (ren.domElement.width !== W || ren.domElement.height !== H || cam.aspect !== W / H) {
      ren.setPixelRatio(1);
      ren.setSize(W, H, false);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
    }
    // a few still frames first, while the encoder wakes up
    x.go += dt;
    const more = x.go > 0.15 && dt ? step(dt) : true;
    paint(dt || 0.001);
    ren.render(scene, cam);
    // copied straight after drawing, because the picture is thrown away once this turn ends
    g2.drawImage(ren.domElement, 0, 0, W, H);
    text(x.c.cap, 40, 92, 76, x.c.res.out ? '#ff7a5f' : '#ffcf33');
    text(x.w.a, 40, H - 34, 34, '#fff', 'left', 720);
    text(x.w.u, W - 40, H - 34, 28, '#fffaeb', 'right', 460);
    el('i').style.width = clamp(pl.T / x.len, 0, 1) * 100 + '%';
    if (x.rec && x.rec.state === 'inactive' && !x.begun) {
      x.begun = 1;
      try {
        x.rec.start();
        x.t1 = performance.now();
      } catch (e) {
        x.bad = true;
      }
    }
    // a slow machine still gets a clip under six seconds
    if (!more || (x.t1 && performance.now() - x.t1 > 5800)) finish(true);
    return true;
  }
  const R = {
    off: false,
    sub,
    ev,
    rec,
    judge,
    start,
    frame,
    filming,
    parts,
    get at() {
      return { on, shows, pl, best, last, X, file, can, kinds: KINDS, due };
    },
  };
  return R;
})();
