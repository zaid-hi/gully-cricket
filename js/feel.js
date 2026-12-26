// How the batter and fielders move, what a hit feels like, and the camera after a hit.
// Timings come from watching real street and club cricket frame by frame. Only drawing: nothing here changes where a ball goes.
// Uses main.js's own variables (ph, ball, G1, men, ...), which are only read once the game is running.
const FEEL = (() => {
  const PI = Math.PI,
    ease = (k) => ((k = clamp(k, 0, 1)), k * k * (3 - 2 * k)),
    step = (t, a, b) => ease((t - a) / (b - a)),
    wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI)),
    toward = (a, b, k) => a + wrap(b - a) * k,
    SIX = 0.95; // seconds after a six before the camera comes back to the batter

  // ---------- one person's pose, reused every frame ----------
  // numbers first, then points held relative to the hips so a change of action can be smoothed out
  const NUM = ['y', 'yaw', 'twist', 'crouch', 'lean', 'tilt', 't0', 't1', 'u0', 'u1'],
    SIZE = NUM.length + 21;
  const make = () => ({
    q: {
      x: 0,
      z: 0,
      y: 0,
      yaw: 0,
      twist: 0,
      crouch: 0,
      lean: 0,
      tilt: 0,
      t0: 0,
      t1: 0,
      u0: 0,
      u1: 0,
      toe: [0, 0],
      turn: [0, 0],
      hands: [V(), V()],
      feet: [V(), V()],
      elbow: [V(), V()],
      look: V(),
    },
    last: new Float64Array(SIZE),
    now: new Float64Array(SIZE),
    off: new Float64Array(SIZE),
    tag: null,
    ph: 0,
    sp: 0,
    x: 0,
    z: 0,
    yaw: 0,
    t: 0,
    foot: 1,
    got: V(),
    to: V(),
    low: 0,
  });
  const each = (q, F, get) => {
    let i = 0;
    for (const n of NUM) {
      if (get) F[i++] = q[n];
      else q[n] = F[i++];
    }
    for (const [L, m] of [
      [q.hands, 2],
      [q.feet, 2],
      [q.elbow, 2],
    ])
      for (let k = 0; k < m; k++) {
        const v = L[k],
          r = L === q.elbow ? 0 : 1;
        if (get) {
          F[i++] = v.x - r * q.x;
          F[i++] = v.y;
          F[i++] = v.z - r * q.z;
        } else v.set(F[i++] + r * q.x, F[i++], F[i++] + r * q.z);
      }
    const l = q.look;
    if (get) {
      const d = Math.hypot(l.x - q.x, l.y - 1.5, l.z - q.z) || 1;
      F[i++] = (l.x - q.x) / d;
      F[i++] = (l.y - 1.5) / d;
      F[i++] = (l.z - q.z) / d;
    } else l.set(q.x + F[i++] * 6, 1.5 + F[i++] * 6, q.z + F[i++] * 6);
  };
  // when the action changes, start from the pose already on screen and let the difference fade, so no limb ever pops
  function settle(s, tag, dt, tau = 0.09) {
    const q = s.q;
    each(q, s.now, 1);
    if (s.tag === null) s.off.fill(0);
    else if (s.tag !== tag) for (let i = 0; i < SIZE; i++) s.off[i] = i === 1 ? wrap(s.last[i] - s.now[i]) : s.last[i] - s.now[i];
    s.tag = tag;
    const k = Math.exp(-dt / tau);
    for (let i = 0; i < SIZE; i++) s.last[i] = s.now[i] + (s.off[i] *= k);
    each(q, s.last, 0);
    q.toe[0] = q.t0;
    q.toe[1] = q.t1;
    q.turn[0] = q.u0;
    q.turn[1] = q.u1;
    // a fading foot must not sink into the road
    for (const f of q.feet) f.y = Math.max(f.y, 0);
  }
  const clean = (q) => {
    q.y = q.twist = q.tilt = q.t0 = q.t1 = q.u0 = q.u1 = 0;
  };
  // put a point near a person: f forward, l to their left, y up
  const at = (o, q, f, l, y, yaw = q.yaw) =>
    o.set(q.x + Math.sin(yaw) * f + Math.cos(yaw) * l, y, q.z + Math.cos(yaw) * f - Math.sin(yaw) * l);
  const elbows = (q, out = 0.6, down = -0.4) => {
    for (const i of [0, 1]) {
      const l = (i ? -1 : 1) * out;
      q.elbow[i].set(-Math.sin(q.yaw) + Math.cos(q.yaw) * l, down, -Math.cos(q.yaw) - Math.sin(q.yaw) * l);
    }
  };

  // ---------- running and standing ----------
  // the foot on the road stays where it landed, so the stride always matches the speed
  function gait(s, sp, sdt, lean = 1) {
    const q = s.q,
      T = 2 / (2.3 + 0.3 * sp),
      k = clamp(sp / 5, 0, 1),
      duty = clamp(0.62 / (sp * T), 0.2, 0.62),
      A = (sp * T * duty) / 2;
    s.ph = (s.ph + sdt / T) % 1;
    for (const i of [0, 1]) {
      const u = (s.ph + i * 0.5) % 1,
        l = i ? -0.09 : 0.09;
      let f,
        y = 0,
        toe = 0;
      if (u < duty) {
        f = A * (1 - (2 * u) / duty);
        toe = step(u / duty, 0.55, 1) * 0.6 * k;
        y = toe * 0.07;
      } else {
        const w = (u - duty) / (1 - duty);
        f = lerp(-A, A, ease(w)) - 0.1 * k * Math.sin(PI * w);
        y = 0.04 * (1 - w) * k + (0.05 + 0.3 * k) * Math.sin(PI * Math.min(1, w * 1.05)) ** 1.3;
        toe = 0.6 * k * (1 - w) - 0.25 * k * Math.sin(PI * w * w);
      }
      at(q.feet[i], q, f, l, Math.max(0, y));
      if (i) q.t1 = toe;
      else q.t0 = toe;
      // arms go opposite to the legs, bent at the elbow
      const c = Math.cos((s.ph + (i ? 0 : 0.5)) * 2 * PI - 0.5);
      at(q.hands[i], q, 0.1 + 0.3 * c * k, (i ? -1 : 1) * (0.24 - 0.05 * c * k), 0.98 + 0.13 * c * k);
    }
    const b = Math.cos(s.ph * 4 * PI - 1.2);
    q.crouch = 0.07 + 0.03 * k * b;
    q.lean = (0.06 + 0.17 * k) * lean;
    q.twist = 0.14 * k * Math.cos(s.ph * 2 * PI - 0.5);
    elbows(q, 0.5, 0.15);
    // one footstep sound for each landing
    const n = Math.floor(s.ph * 2),
      hit = n !== s.foot;
    s.foot = n;
    return hit;
  }
  function stand(s, now, w = 0.13) {
    const q = s.q,
      b = Math.sin(now * 1.9 + s.ph * 6);
    q.crouch = 0.03 + 0.004 * b;
    q.lean = 0.03;
    at(q.feet[0], q, 0.02, w, 0);
    at(q.feet[1], q, -0.02, -w, 0);
    q.u0 = 0.2;
    q.u1 = -0.2;
    at(q.hands[0], q, 0.07, 0.28, 0.8 + 0.008 * b);
    at(q.hands[1], q, 0.07, -0.28, 0.8 + 0.008 * b);
    elbows(q, 0.6, -0.4);
  }

  // ---------- the batter ----------
  // time since the click, then: hips across, hips to the bowler, hip turn, shoulders ahead of hips, crouch, lean,
  // front foot across, front foot to the bowler, front foot up, back foot to the bowler, back heel up
  const MOVE = {
      drive: [
        [0, 0, 0, 0, -0.1, 0.16, 0.26, 0, 0, 0, 0, 0],
        [0.05, 0.01, -0.07, -0.04, -0.3, 0.18, 0.32, 0.02, -0.14, 0.09, 0, 0],
        [0.115, 0.05, -0.2, 0.08, -0.14, 0.23, 0.37, 0.05, -0.34, 0, 0, 0.1],
        [0.16, 0.07, -0.27, 0.26, 0.16, 0.22, 0.37, 0.05, -0.34, 0, 0, 0.35],
        [0.27, 0.06, -0.33, 0.55, 0.34, 0.15, 0.28, 0.05, -0.34, 0, -0.05, 0.7],
        [0.42, 0.04, -0.35, 0.72, 0.36, 0.1, 0.16, 0.05, -0.34, 0, -0.09, 0.85],
        [0.62, 0.04, -0.35, 0.74, 0.34, 0.09, 0.13, 0.05, -0.34, 0, -0.09, 0.85],
      ],
      loft: [
        [0, 0, 0, 0, -0.1, 0.16, 0.24, 0, 0, 0, 0, 0],
        [0.05, 0, -0.04, -0.06, -0.36, 0.2, 0.28, 0, -0.16, 0.12, 0, 0],
        [0.115, 0.03, -0.14, 0.1, -0.18, 0.24, 0.28, -0.03, -0.4, 0, 0, 0.1],
        [0.16, 0.03, -0.2, 0.34, 0.2, 0.2, 0.22, -0.03, -0.4, 0, 0, 0.4],
        [0.27, 0, -0.25, 0.8, 0.45, 0.11, 0.04, -0.03, -0.4, 0, -0.04, 0.8],
        [0.45, -0.04, -0.27, 1.12, 0.6, 0.04, -0.14, -0.03, -0.4, 0, -0.08, 1],
        [0.65, -0.05, -0.27, 1.16, 0.62, 0.04, -0.16, -0.03, -0.4, 0, -0.08, 1],
      ],
      pull: [
        [0, 0, 0, 0, -0.1, 0.16, 0.2, 0, 0, 0, 0, 0],
        [0.05, -0.02, 0.05, 0.05, -0.4, 0.13, 0.16, -0.08, 0, 0.12, 0.08, 0.1],
        [0.115, -0.03, 0.05, 0.42, -0.15, 0.13, 0.16, -0.22, 0.02, 0, 0.1, 0.2],
        [0.16, -0.02, 0.03, 0.72, 0.15, 0.12, 0.16, -0.22, 0.02, 0, 0.1, 0.4],
        [0.27, 0, -0.03, 1.15, 0.45, 0.09, 0.12, -0.22, 0.02, 0, 0.08, 0.7],
        [0.45, 0.02, -0.07, 1.45, 0.5, 0.06, 0.02, -0.22, 0.02, 0, 0.05, 0.9],
        [0.65, 0.02, -0.07, 1.5, 0.48, 0.06, 0, -0.22, 0.02, 0, 0.05, 0.9],
      ],
    },
    K = new Float64Array(12);
  function keyed(sw, cr, t) {
    const A = MOVE[sw.loft ? 'loft' : 'drive'],
      B = MOVE.pull;
    let i = 0;
    while (i < A.length - 2 && t > A[i + 1][0]) i++;
    const T = A[i + 1][0] - A[i][0],
      k = clamp((t - A[i][0]) / T, 0, 1),
      a = Math.max(0, i - 1),
      b = Math.min(A.length - 1, i + 2),
      k2 = k * k,
      k3 = k2 * k;
    for (let j = 1; j < 12; j++) {
      const g = (n) => lerp(A[n][j], B[n][j], cr),
        p1 = g(i),
        p2 = g(i + 1),
        m1 = i ? ((p2 - g(a)) / (A[i + 1][0] - A[a][0])) * T : 0,
        m2 = b > i + 1 ? ((g(b) - p1) / (A[b][0] - A[i][0])) * T : 0;
      K[j] = (2 * k3 - 3 * k2 + 1) * p1 + (k3 - 2 * k2 + k) * m1 + (3 * k2 - 2 * k3) * p2 + (k3 - k2) * m2;
    }
  }
  const BS = make(),
    batH = V(),
    batD = V(),
    batN = V(),
    was = { h: V(), d: V(), n: V(), oh: V(), od: V(), on: V(), tag: '' };
  let clock = 0,
    mood = 0,
    taps = 0,
    planted = { x: null, z: 0, up: 0 };
  // the bat eases between carrying, resting and holding. While a swing or the ball decides, it is exactly where bladeAt says
  function placeBat(tag, dt, exact) {
    if (was.tag !== tag && was.tag) {
      was.oh.subVectors(was.h, batH);
      was.od.subVectors(was.d, batD);
      was.on.subVectors(was.n, batN);
    }
    was.tag = tag;
    const k = Math.exp(-dt / 0.09);
    if (exact) {
      was.oh.set(0, 0, 0);
      was.od.set(0, 0, 0);
      was.on.set(0, 0, 0);
    } else {
      batH.add(was.oh.multiplyScalar(k));
      if (_v.copy(batD).add(was.od.multiplyScalar(k)).lengthSq() > 0.05) batD.copy(_v).normalize();
      if (_v.copy(batN).add(was.on.multiplyScalar(k)).lengthSq() > 0.05) batN.copy(_v).normalize();
    }
    was.h.copy(batH);
    was.d.copy(batD);
    was.n.copy(batN);
    _bp.h = batH;
    _bp.d = batD;
    _bp.n = batN;
    setBat(bat, _bp);
  }
  const _bp = { h: null, d: null, n: null };
  // move the body, never the bat, until both hands reach the handle and both feet reach the road
  const _s = V(),
    _u = V();
  function reach(q, one) {
    for (let n = 0; n < 5; n++) {
      for (const i of [0, 1]) {
        const f = q.feet[i],
          l = i ? -0.09 : 0.09,
          hx = q.x + Math.cos(q.yaw) * l - f.x,
          hz = q.z - Math.sin(q.yaw) * l - f.z,
          far = Math.hypot(hx, hz),
          top = Math.sqrt(Math.max(0.03, 0.792 ** 2 - Math.min(far, 0.74) ** 2)),
          h = 0.82 - q.crouch - (f.y + 0.07);
        if (far > 0.74) {
          q.x -= (hx / far) * (far - 0.74);
          q.z -= (hz / far) * (far - 0.74);
        }
        if (h > top) q.crouch += h - top;
      }
      let ok = true;
      for (const i of [0, 1]) {
        if (one && !i) continue;
        const c = q.yaw + q.twist,
          s = i ? -0.2 : 0.2,
          a = Math.tan(q.lean),
          b = Math.tan(q.tilt);
        _u.set(Math.sin(q.yaw) * a - Math.cos(q.yaw) * b, 1, Math.cos(q.yaw) * a + Math.sin(q.yaw) * b)
          .normalize()
          .multiplyScalar(0.4);
        _s.set(q.x + _u.x + Math.cos(c) * s, 0.86 - q.crouch + _u.y, q.z + _u.z - Math.sin(c) * s);
        _d.subVectors(q.hands[i], _s);
        const d = _d.length();
        if (d > 0.532) {
          ok = false;
          _d.multiplyScalar((d - 0.525) / d);
          q.x += _d.x * 0.8;
          q.z += _d.z * 0.8;
          q.crouch = clamp(q.crouch - _d.y * 0.8, -0.03, 0.5);
        }
      }
      if (ok) break;
    }
  }
  const shotOf = () => ball && ball.swing;
  function batsman(B, dt, sdt) {
    const s = BS,
      q = s.q,
      b = ball && ball.b.p,
      sw = shotOf(),
      st = sw ? ball.t - sw.t : -1,
      hit = ball && ball.phase === 'hit',
      done = ball && ball.res,
      ran = hit && (ball.leg || ball.runs || ball.side);
    clock += dt;
    bat.visible = ph !== 'chase' && !(CH && ph === 'trial');
    if (!bat.visible) {
      s.tag = null;
      was.tag = '';
      return;
    }
    if (done) mood += dt;
    clean(q);
    if (ran) {
      runner(B, s, dt, sdt);
      return;
    }
    // stance: two taps as the bowler sets off, the bat goes back as they arrive, and it is down again long before the ball is near
    const rt = run ? run.t : 0,
      early = ball ? ball.t : 0;
    let lift = 0;
    if (!ball && run)
      lift =
        0.2 * Math.sin(PI * clamp((rt - 0.12) / 0.2, 0, 1)) +
        0.16 * Math.sin(PI * clamp((rt - 0.42) / 0.2, 0, 1)) +
        0.62 * step(rt, 0.72, 1.12);
    else if (!ball && ph === 'aim') {
      const u = (clock % 2.6) - 0.3;
      lift = 0.13 * (Math.sin(PI * clamp(u / 0.22, 0, 1)) + Math.sin(PI * clamp((u - 0.3) / 0.22, 0, 1)));
    } else if (ball && ball.phase === 'bowl') lift = 0.62 * step(-b.z, 1.9, 3.8); // held up until the ball is close, so a click brings it down through the ball. Left alone it is down in time to block
    shown.lift = lift;
    const set = ball ? 1 : run ? step(rt, 0.3, 1.05) : 0,
      ready = ball ? Math.max(0.35, clamp(ball.t / 0.3, 0, 1)) : run ? clamp((rt - 0.55) / 0.5, 0, 1) * 0.35 : 0,
      k = batPose(shown, ready, sw, st),
      cr = crossOf(sw ? sw.y : shown.y),
      cb = clamp((shown.y - 0.85) / 0.2, 0, 1),
      low = clamp((0.55 - shown.y) / 0.5, 0, 1),
      hold = Math.max(0.75, (sw && sw.hold) || 0),
      back = sw ? step(st, hold, hold + 0.45) : 1,
      on = sw && st >= 0;
    batH.copy(k.h);
    batD.copy(k.d);
    batN.copy(k.n);
    // where the body stands for this line of the bat. Feet step across, they do not slide
    const bx = shown.x - 0.53 - cb * 0.25;
    if (planted.x === null) planted.x = bx;
    if (!planted.up && Math.abs(bx - planted.x) > (on ? 9 : 0.07)) planted.up = 1e-4;
    if (planted.up) {
      planted.up += dt / 0.13;
      planted.x += (bx - planted.x) * damp(22, dt);
      if (planted.up >= 1) planted.up = 0;
    }
    const hop = Math.sin(PI * planted.up) * 0.05,
      fx = planted.x,
      press = on ? 0 : step(rt, 0.95, 1.15) * (ball ? 1 - 0.4 * step(early, 0.15, 0.4) : 1);
    K.fill(0);
    if (on) keyed(sw, cr, st);
    const w = on ? 1 - back : 0,
      m = (i, rest) => lerp(rest, K[i], w);
    const turn = m(3, 0);
    q.yaw = PI / 2 + turn;
    q.x = bx + m(1, 0);
    q.z = BATZ + 0.12 + m(2, 0.03 * press);
    q.twist = m(4, -0.12 * set - 0.14 * lift);
    q.crouch = m(5, 0.1 + 0.05 * set + 0.02 * press) + 0.17 * low * (on ? 1 - 0.7 * step(st, 0.2, 0.42) : 1);
    q.lean = m(6, 0.22 + 0.03 * set) + 0.14 * low * (on ? 1 - step(st, 0.2, 0.42) : 1);
    q.tilt = m(1, 0) * 0.6 - 0.12 * (1 - w); // front shoulder down, weight towards the bowler
    const F = q.feet;
    F[0].set(
      fx - 0.02 + m(7, 0) + (on ? (sw.steer || 0) * 0.07 * w : 0),
      m(9, 0.05 * press * (1 - set * 0.4)) + hop,
      BATZ - 0.24 + m(8, 0),
    );
    F[1].set(fx + 0.02, m(11, 0) * 0.075 + (planted.up ? hop * 0.6 : 0), BATZ + 0.27 + m(10, 0.05 * press));
    q.t0 = 0;
    q.t1 = m(11, 0) * 0.75;
    // feet keep the direction they were planted in while the hips turn above them
    q.u0 = 0.3 + 0.25 * w + cr * 0.7 * w - turn;
    q.u1 = m(11, 0) * 0.75 - turn;
    q.elbow[0].set(lerp(0.3, 0.1, w), 0.25, -1);
    q.elbow[1].set(-0.4, -0.35, 1);
    // eyes: on the bowler, then the ball, down at the contact spot, and only then up after it
    const L = q.look;
    if (!ball) L.set(0.4, 1.45, -16);
    else if (hit && st >= 0 && st < 0.34 && !sw.loft) L.set(ball.hitInfo.p.x, 0.5, ball.hitInfo.p.z - 0.1);
    else L.set(b.x, Math.max(0.1, b.y), b.z);
    let tag = on ? 'shot' : 'stance';
    // beaten: a stumble forward, a look back at where it went, then a shake of the head
    const beat = ball && !hit && (ball.phase === 'past' || (done && b.z > -0.6));
    if (beat) {
      const u = sw ? st - 0.34 : mood,
        g = step(u, 0, 0.3);
      if (sw) {
        q.lean += 0.12 * g * (1 - step(u, 0.5, 0.9));
        q.twist -= 0.45 * g * w;
      }
      if (u > 0.75 || (done && ball.res.out && mood > 0.4)) {
        tag = 'beaten';
        const sh = done && ball.res.out ? 0 : Math.sin(Math.max(0, u - 0.9) * 11) * Math.exp(-Math.max(0, u - 0.9) * 2);
        q.lean += 0.16;
        q.crouch += 0.02;
        if (done && ball.res.out) L.set(0, 0.35, 0.05);
        else L.set(q.x + 1.4, 0.5, q.z - 0.2 + 1.5 * sh);
      } else L.set(b.x, Math.max(0.1, b.y), Math.max(b.z, 0.4));
    }
    let free = false;
    if (beat && sw && st > 0.3 && !(done && ball.res.out && mood > 0.4)) {
      // nothing there: the swing is let go, the bat drops low in both hands, and the shoulders open to look back at the ball
      free = true;
      tag = 'past';
      const u = st - 0.3,
        sh = Math.sin(Math.max(0, u - 0.75) * 11) * Math.exp(-Math.max(0, u - 0.75) * 2) * step(u, 0.7, 0.8);
      stand(s, clock, 0.17);
      q.yaw = PI / 2 - 0.35;
      q.twist = -0.4 * (1 - step(u, 0.6, 0.95)) + 0.25 * sh;
      q.x = planted.x + 0.02;
      q.z = BATZ - 0.1;
      q.feet[0].set(q.x - 0.03, 0, BATZ - 0.32);
      q.feet[1].set(q.x + 0.05, 0, BATZ + 0.12);
      q.u0 = q.u1 = 0.3;
      q.crouch = 0.05;
      q.lean = 0.1 + 0.1 * step(u, 0.6, 0.95);
      at(q.hands[1], q, 0.3, -0.05, 0.86);
      batH.copy(q.hands[1]);
      at(batD, q, 0.35, -0.5, 0).sub(_v.set(q.x, 0, q.z)).setY(-0.9).normalize();
      at(batN, q, 1, 0, 0).sub(_v.set(q.x, 0, q.z));
      if (u < 0.65) L.set(b.x, Math.max(0.1, b.y), Math.max(b.z, 0.4));
      else L.set(q.x + 1.4, 0.4, q.z + 0.4);
    }
    // after the shot: stay in the pose while it flies, then lean on the bat, or lift it for a boundary
    const calmDown = done && mood > 0.05 && (!on || st > hold);
    if (done && hit) {
      const big = ball.res.runs >= 4 && !ball.res.out,
        r = step(mood, big ? 0.35 : 0.15, big ? 0.85 : 0.7);
      if (r > 0 && (big || calmDown || ball.res.out)) {
        free = true;
        tag = big ? 'proud' : ball.res.out ? 'gone' : 'rest';
        stand(s, clock, 0.17);
        q.yaw = PI / 2 + (big ? 1.25 : 0.85);
        q.twist = big ? -0.2 : 0;
        q.x = planted.x + 0.02;
        q.z = BATZ - 0.12;
        q.feet[0].set(q.x - 0.06, 0, BATZ - 0.34);
        q.feet[1].set(q.x + 0.05, 0, BATZ + 0.1);
        q.u0 = q.u1 = 0;
        if (big) {
          // bat up to the street, other hand on the hip
          const up = 0.05 * Math.sin(mood * 5);
          at(q.hands[1], q, 0.2, -0.32, 1.58 + up);
          at(q.hands[0], q, 0.02, 0.27, 0.93);
          q.lean = -0.07;
          q.elbow[0].set(-0.9, 0, -0.5);
          L.set(b.x, clamp(b.y, 2, 7), Math.min(b.z, -20));
          batH.copy(q.hands[1]);
          batD.set(0.3, 0.92, -0.22).normalize();
          batN.set(0.2, 0.2, -1).normalize();
        } else {
          // toe of the bat on the road, both hands on top
          at(q.hands[1], q, 0.3, -0.06, 0.86);
          q.hands[0].copy(q.hands[1]);
          q.hands[0].y += 0.05;
          q.lean = ball.res.out ? 0.3 : 0.12;
          if (ball.res.out) L.set(q.x - 0.4, 0.2, q.z - 1.6);
          batH.copy(q.hands[1]);
          batH.y += 0.06;
          at(batD, q, 0.12, 0, 0)
            .sub(_v.set(q.x, 0, q.z))
            .setY(-1)
            .normalize();
          at(batN, q, 1, 0, 0).sub(_v.set(q.x, 0, q.z));
        }
      }
    }
    // a blocked ball pushes a still bat back a touch: soft hands
    if (hit && !sw && !free) {
      const u = ball.after;
      batH.z += 0.1 * Math.exp(-u * 9) * Math.sin(Math.min(1, u * 22) * 1.57);
    }
    // the shot itself never waits: only the body behind it is smoothed
    settle(s, tag, tag === 'shot' ? sdt : dt, tag === 'shot' ? 0.035 : 0.11);
    placeBat(free ? tag : 'blade', dt, !free && was.tag === 'blade');
    if (!free || tag !== 'proud') {
      q.hands[0].copy(batH).addScaledVector(batD, 0.05);
      q.hands[1].copy(batH).addScaledVector(batD, 0.15);
    } else q.hands[1].copy(batH).addScaledVector(batD, 0.08);
    reach(q, free && tag === 'proud');
    s.x = q.x;
    s.z = q.z;
    s.yaw = q.yaw;
    s.sp = 0;
    q.grip = batD;
    q.hold = free && tag === 'proud' ? 2 : 3;
    B.pose(q);
  }
  // between the wickets: bat in one hand, low in front, stretched out and slid over the line at the end
  function runner(B, s, dt, sdt) {
    const q = s.q,
      z = ball.runZ,
      dz = z - s.z,
      far = ball.side ? 0 : PI,
      to = ball.leg ? far : ball.side ? 0 : PI,
      p = ball.leg ? ball.prog : 1,
      out = step((ball.runs + (ball.leg ? ball.prog : 0)) * 3, 0, 1),
      F = Math.cos(to);
    if (s.tag !== 'run' && s.tag !== 'slide' && s.tag !== 'home' && s.tag !== 'turn') {
      q.yaw = s.yaw;
      s.x0 = s.x;
    }
    // every new leg starts from the pose the last one ended in
    const leg = ball.runs * 2 + (ball.leg ? 1 : 0);
    if (s.leg !== leg) {
      s.leg = leg;
      if (s.tag) s.tag = 'turn';
      if (was.tag) was.tag = 'turn';
    }
    const v = sdt > 1e-5 ? Math.min(8, Math.abs(dz) / sdt) : s.sp;
    s.sp += (v - s.sp) * damp(18, dt);
    if (Math.abs(dz) > 1.2) s.sp = 0;
    s.z = z;
    s.x = lerp(s.x0 ?? s.x, LANE, out);
    q.x = s.x;
    q.z = z;
    // turning round for the next run takes a moment
    s.yaw = toward(s.yaw, to + 0.02, damp(ball.leg ? 13 : 5, dt));
    q.yaw = s.yaw;
    let tag = 'run';
    const slide = ball.leg ? step(p, 0.83, 0.93) : 0,
      push = ball.leg ? 1 - step(p, 0, 0.16) : 0,
      go = ball.leg || s.sp > 0.6;
    if (go) {
      if (gait(s, Math.max(s.sp, 1.2), sdt)) snd.step(0.5, 0);
      q.lean += 0.22 * push + 0.42 * slide;
      q.crouch += 0.05 * push + 0.2 * slide;
      // carried in the right hand, blade ahead and down
      at(q.hands[1], q, 0.2 + 0.05 * Math.sin(s.ph * 2 * PI), -0.24, 0.92);
      batD.set(-0.12, -0.42, F * 0.9);
      if (slide) {
        tag = 'slide';
        q.hands[1].lerp(at(_v, q, 0.52, -0.2, 0.42), slide);
        batD.lerp(_v.set(0, -0.42, F), slide);
        if (p > 0.9 && p < 0.985 && Math.random() < 0.4) world.puff(q.x + 0.2, 0.03, z + F * 1.2, 1, 0xe3cfae, 0.07, 0.5);
      }
    } else {
      tag = 'home';
      stand(s, clock);
      const o = ball.res && ball.res.out;
      at(q.hands[1], q, 0.2, -0.3, 0.84);
      batD.set(-0.1, -0.95, F * 0.25);
      if (o) {
        q.lean = 0.28;
        q.crouch = 0.05;
      } else {
        // catching their breath
        q.lean = 0.14 + 0.02 * Math.sin(clock * 6);
      }
    }
    batD.normalize();
    batN.set(1, 0, 0);
    const b = ball.b.p;
    if (ball.res && ball.res.out) q.look.set(q.x, 0.2, z + Math.cos(q.yaw) * 1.4);
    else if (ball.leg && p > 0.25 && p < 0.8) q.look.set(LANE, 1.2, z + F * 6);
    else q.look.set(b.x, Math.max(0.3, b.y), b.z);
    batH.copy(q.hands[1]).addScaledVector(batD, -0.06);
    settle(s, tag, dt, 0.1);
    placeBat(tag === 'slide' ? 'run' : tag, dt);
    q.hands[1].copy(batH).addScaledVector(batD, 0.06);
    reach(q, 1);
    q.grip = batD;
    q.hold = 2;
    B.pose(q);
  }

  // ---------- the bowler ----------
  // from one real street delivery: quicker and longer strides, a floating jump leaning back, the arm over in a flash,
  // folded right over by 0.25 s, then four more steps slowing down the pitch, 0.3 s each.
  // The run and the jump are the same for every ball. Only bowlPose, after the button is let go, gives anything away
  const OS = make(),
    HOP = 0.32;
  function bowler(O, dt, sdt) {
    const s = OS,
      q = s.q,
      F = ph === 'wait' || ph === 'aim' || !run ? null : run,
      LN = run ? run.len : RUNUP,
      zAt = (t) => -28 + (28 - 17.15) * clamp(t / LN, 0, 1) ** 1.12 + Math.max(0, t - LN) * 0.8,
      b = ball && ball.b.p;
    let tag,
      tau = 0.08,
      grip = null;
    clean(q);
    q.yaw = 0;
    if (!F) {
      // at the top of the run, ball in both hands, eyes on the batter
      if (s.tag !== 'top') s.tag = null;
      tag = 'top';
      q.x = 0.7;
      q.z = -28;
      stand(s, clock);
      at(q.hands[0], q, 0.3, 0.05, 1.08);
      at(q.hands[1], q, 0.3, -0.07, 1.06);
      q.crouch = -0.02;
      q.lean = 0.08;
      q.look.set(0, 0.9, 0);
      s.ph = 0.95;
    } else if (!F.load) {
      const t = F.t,
        j = (t - (LN - HOP)) / HOP,
        sp = t < LN ? ((28 - 17.15) * 1.12 * (t / LN) ** 0.12) / LN : 1.1;
      q.x = 0.7;
      q.z = zAt(t);
      q.look.set(0, 0.9, 0);
      if (gait(s, sp * step(t, -0.12, 0.3), sdt) && (j < 0 || j > 1)) snd.step(iBat() ? 0.35 : 0.7, 0.1);
      q.lean += 0.12 * (1 - step(t, 0, 0.5)) - 0.1 * step(j, -0.6, 0);
      tag = 'in';
      if (j > 0) {
        // up with the ball tucked under the chin, front knee high, then that leg kicked out straight
        tag = 'hop';
        tau = 0.05;
        const h = Math.min(j, 1),
          up = Math.sin(PI * h),
          kick = step(h, 0.4, 0.85),
          wait = j > 1 ? 1 : 0;
        q.y = 0.24 * up;
        q.lean = lerp(-0.12, -0.3, step(h, 0, 0.6)) + 0.1 * wait;
        q.twist = -0.55 * step(h, 0, 0.5);
        q.crouch = 0.05 + 0.05 * wait;
        if (!wait) {
          at(
            q.feet[0],
            q,
            lerp(0.22, 0.62, kick),
            0.06,
            lerp(0.5, 0.3, kick) * step(h, 0, 0.35) * (1 - step(h, 0.8, 1)) + q.y * 0.5,
          );
          at(q.feet[1], q, lerp(-0.45, -0.22, h), -0.08, 0.3 * up);
          q.t0 = -0.35 * kick;
          q.t1 = 0.5 * up;
        }
        at(q.hands[0], q, 0.34, 0.16, 1.72 + q.y);
        at(q.hands[1], q, 0.2, -0.12, 1.22 + q.y);
        elbows(q, 0.7, -0.3);
      }
    } else {
      const u = F.rel ? F.t - F.rel : F.t - F.load.t - LOAD,
        z = zAt(F.rel || F.t);
      grip = F.rel ? null : GRIP[F.load.d.k | 0];
      if (u < 0.24) {
        tag = 'arm';
        tau = 0.035;
        const p = bowlPose(u, z, F.load.d.k);
        for (const n of ['x', 'z', 'yaw', 'twist', 'tilt', 'lean', 'crouch']) q[n] = p[n];
        for (const i of [0, 1]) {
          q.hands[i].copy(p.hands[i]);
          q.feet[i].copy(p.feet[i]);
        }
        elbows(q, 0.6, -0.4);
        q.look.set(0, 0.9, 0);
        s.ph = 0.42; // the back foot has just swung through and is about to land
      } else {
        const v = (2.6 / 0.7) * Math.exp(-u / 0.7),
          end = step(u, 1.15, 1.5);
        q.x = 0.7 + 0.5 * step(u, 0, 1.3);
        q.z = z + bowlOn(u);
        tag = v > 0.75 ? 'on' : 'watch';
        tau = 0.1;
        if (v > 0.75) {
          if (gait(s, Math.max(v, 1.6), sdt)) snd.step(0.3, 0.1);
          // still folded over, coming up a little with each step
          const o = 1 - step(u, 0.3, 1);
          q.lean += 0.55 * o;
          q.crouch -= 0.02;
          q.twist -= 0.5 * o;
        } else {
          stand(s, clock, 0.17);
          q.crouch = 0.05;
          q.lean = 0.16;
          at(q.hands[0], q, 0.24, 0.26, 0.86);
          at(q.hands[1], q, 0.24, -0.26, 0.86);
        }
        if (b) q.look.set(b.x, Math.max(0.3, b.y), b.z);
        // turn to follow a ball that has gone past
        if (b && ball.phase === 'hit')
          q.yaw = toward(0, Math.atan2(b.x - q.x, b.z - q.z), Math.max(end, step(ball.after, 0.15, 0.7)) * (v > 0.75 ? 0.5 : 1));
        if (tag === 'watch') q.yaw = toward(s.yaw, q.yaw, damp(6, dt));
      }
    }
    s.yaw = q.yaw;
    settle(s, tag, dt, tau);
    O.pose(q);
    if (F ? !F.rel : !ball) {
      hold.copy(O.arm[1][2].position);
      if (grip) hold.set(hold.x + grip[0], hold.y + grip[1], hold.z + grip[2]);
    }
  }

  // ---------- fielders ----------
  const FS = [make(), make(), make()];
  let gotT = 0,
    outT = 0,
    thrT = -1;
  const ballOff = V();
  // how close the ball will pass if this fielder keeps going, and when
  const near = { d: 9, t: 0, x: 0, y: 0, z: 0 };
  function passing(f) {
    const p = ball.b.p,
      v = ball.b.v;
    near.d = 9;
    for (let t = 0; t <= 0.42; t += 0.03) {
      const x = p.x + v.x * t,
        z = p.z + v.z * t,
        d = Math.hypot(x - f.x - (f.dx || 0) * f.run * t, z - f.z - (f.dz || 0) * f.run * t);
      if (d < near.d) {
        near.d = d;
        near.t = t;
        near.x = x;
        near.z = z;
        near.y = Math.max(R, p.y + v.y * t - 4.9 * t * t);
      }
    }
  }
  function fielder(m, i, dt, sdt) {
    const s = FS[i],
      q = s.q,
      f = ball && ball.phase === 'hit' ? ball.f[i] : null,
      a = m.at || (m.at0 ||= { x: FIELDS.Balanced[i][0], z: FIELDS.Balanced[i][1] }),
      b = ball && ball.b.p;
    let tag = 'stand',
      tau = 0.1;
    m.g.visible = ph !== 'chase';
    m.cx ??= a.x;
    m.cz ??= a.z;
    clean(q);
    const face = (x, z) => Math.atan2(x - q.x, z - q.z);
    if (!f) {
      // walk back to the mark between balls, creep in with the bowler, and be down and ready when it is let go
      s.dive = s.pick = 0;
      const dx = a.x - m.cx,
        dz = a.z - m.cz,
        d = Math.hypot(dx, dz),
        sp = d > 0.05 ? Math.min(run && d > 1 ? 5.5 : 3.2, d * 3) : 0,
        idle = ph === 'menu' || ph === 'toss' || ph === 'over',
        r = run && !idle ? run.t : 0,
        up = ball ? 1 : step(r, 0.5, 1.05),
        walk = !idle && sp < 0.6 ? 0.55 * (1 - step(r, 0.1, 0.85)) : 0;
      if (d > 0.02) {
        m.cx += dx * Math.min(1, (sp * dt) / d);
        m.cz += dz * Math.min(1, (sp * dt) / d);
      }
      const h = Math.hypot(m.cx, m.cz) || 1;
      s.walk = lerp(s.walk || 0, walk, damp(9, dt));
      q.x = m.cx + (m.cx / h) * s.walk;
      q.z = m.cz + (m.cz / h) * s.walk;
      const v = dt > 1e-5 ? Math.hypot(q.x - s.x, q.z - s.z) / dt : 0;
      s.sp += (Math.min(v, 6) - s.sp) * damp(14, dt);
      s.yaw = toward(s.yaw, sp > 0.6 ? Math.atan2(dx, dz) : face(0, 0), damp(9, dt));
      q.yaw = s.yaw;
      const joy = ph === 'dead' && lastRes && lastRes.out;
      if (joy) tag = cheer(s, i, pt);
      else if (s.sp > 0.35 && up < 0.5) {
        gait(s, s.sp, dt);
        tag = 'jog';
      } else {
        stand(s, clock + i);
        if (!idle) {
          tag = up > 0.02 ? 'ready' : 'wait';
          crouch(s, up, i);
        }
        tau = 0.13;
      }
      b && !joy ? q.look.set(b.x, b.y, b.z) : q.look.set(0, 1, -1);
    } else {
      // not quite back on the mark when it was hit: make up the difference while running
      if (s.ball !== ball) {
        s.ball = ball;
        s.ox = s.tag === null ? 0 : s.x - f.x;
        s.oz = s.tag === null ? 0 : s.z - f.z;
      }
      const lag = Math.exp(-sdt / 0.2);
      s.ox *= lag;
      s.oz *= lag;
      m.cx = f.x;
      m.cz = f.z;
      q.x = f.x + s.ox;
      q.z = f.z + s.oz;
      const stop = ball.res && ph === 'dead',
        mine = holdB === f,
        aft = ball.after;
      let sp = stop ? 0 : f.run;
      s.sp += (sp - s.sp) * damp(20, dt);
      const gx = f.go ? f.go.x - f.x : 0,
        gz = f.go ? f.go.z - f.z : 0,
        gd = Math.hypot(gx, gz);
      const want = sp > 0.5 && f.dx !== undefined ? Math.atan2(f.dx, f.dz) : face(b.x, b.z);
      if (!s.dive) s.yaw = toward(s.yaw, mine && ball.res && !ball.res.out ? face(0, -8) : want, damp(aft < 0.3 ? 9 : 14, dt));
      q.yaw = s.yaw;
      if (!holdB && !ball.res && aft > 0.08) passing(f);
      else near.d = 9;
      // too wide to reach on the feet: go full length
      if (!s.dive && near.d > 0.58 && near.d < 1.15 && near.t < 0.3 && near.y < 1.5 && f.run > 1.2 && !f.wait) {
        s.dive = 1e-4;
        s.dyaw = face(near.x, near.z);
        s.dust = 0;
      }
      if (mine) {
        s.pick += sdt;
        tag = holding(s, m, f, i, dt);
        tau = 0.055;
      } else if (s.dive) {
        s.dive += sdt;
        tag = dive(s, s.dive, near.d < 2 ? near : null, 0);
        tau = 0.05;
        if (s.dive > 0.95) s.dive = 0;
      } else if (stop) {
        const r = ball.res;
        if (r.out && r.how !== 'broke a window') tag = cheer(s, i, pt);
        else if (r.out || r.runs >= 4) {
          stand(s, clock + i, 0.15);
          tag = slump(s, i, pt);
          tau = 0.18;
        } else {
          stand(s, clock + i);
          tau = 0.16;
        }
      } else if (aft < 0.24) {
        // the split step: down, then lean the way they are about to go
        stand(s, clock);
        crouch(s, 1, i);
        const u = step(aft, 0.05, 0.24),
          rel = Math.atan2(gx, gz) - s.yaw;
        if (gd > 0.5) {
          q.tilt = -Math.sin(-rel) * 0.3 * u;
          q.lean += Math.cos(rel) * 0.12 * u;
          const n = Math.sin(rel) > 0 ? 0 : 1;
          q.feet[n].addScaledVector(_v.set(gx / gd, 0, gz / gd), 0.22 * u);
          q.feet[n].y = 0.08 * Math.sin(PI * u);
        }
        q.crouch += 0.05 * Math.sin(PI * u);
        tag = 'split';
        tau = 0.06;
      } else {
        // a high one coming down: get under it, hands up early
        const high =
          !ball.bounced && !ball.touch && b.y > 1.7 && gd < 1.6 && f.go && f.go.t < 0.9 && Math.hypot(b.x - f.x, b.z - f.z) < 16;
        if (s.sp > 0.45) {
          gait(s, s.sp, sdt);
          q.lean += clamp((4.7 - f.run) / 4.7, 0, 1) * 0.22;
          tag = 'chase';
        } else {
          stand(s, clock + i);
          crouch(s, 0.75, i);
          tag = 'ready';
        }
        if (high) {
          for (const n of [0, 1]) at(q.hands[n], q, 0.32, n ? -0.06 : 0.06, 1.5);
          q.lean = -0.04;
          tag = 'under';
          tau = 0.14;
        }
        // the hands follow the ball down smoothly, however it bounces
        const g = near.d < 0.6 ? 1 - step(near.t, 0.12, 0.42) : 0;
        if (g > 0) {
          _v.set(near.x - q.x, near.y, near.z - q.z);
          if (s.low < 0.02) s.to.copy(_v);
          else s.to.lerp(_v, damp(16, sdt));
        }
        s.low += (g - s.low) * damp(22, sdt);
        if (s.low > 0.01) stoop(s, s.to, s.low);
      }
      q.look.set(b.x, Math.max(0.05, b.y), b.z);
      if (tag === 'slump' || tag === 'slump1') at(q.look, q, 1, 0, 0.1);
    }
    settle(s, tag, f ? Math.max(sdt, dt * 0.3) : dt, tau);
    s.x = q.x;
    s.z = q.z;
    if (holdB && f === holdB && m.hand) {
      // the ball sits in the hand that is drawn
      m.hand.copy(q.hands[s.two ? 0 : 1]);
      if (s.two) m.hand.lerp(q.hands[1], 0.5);
    }
    reach2(q);
    if (holdB && f === holdB && m.hand) inReach(q, m.hand);
    m.pose(q);
  }
  // the ball is never further away than the arm that holds it
  function inReach(q, h) {
    const a = Math.tan(q.lean) * 0.4;
    _s.set(q.x + Math.sin(q.yaw) * a * 0.8, 0.86 + q.y - q.crouch + 0.4 * Math.cos(q.lean), q.z + Math.cos(q.yaw) * a * 0.8);
    _d.subVectors(h, _s);
    const d = _d.length();
    if (d > 0.6) h.copy(_s).addScaledVector(_d, 0.6 / d);
  }
  // keep the feet of a crouching fielder on the road
  function reach2(q) {
    for (const i of [0, 1]) {
      const f = q.feet[i],
        l = i ? -0.09 : 0.09,
        d = Math.hypot(q.x + Math.cos(q.yaw) * l - f.x, q.z - Math.sin(q.yaw) * l - f.z),
        top = Math.sqrt(Math.max(0.02, 0.79 ** 2 - Math.min(d, 0.78) ** 2)),
        h = 0.82 + q.y - q.crouch - f.y - 0.07;
      if (h > top) q.crouch += h - top;
    }
  }
  function crouch(s, k, i) {
    const q = s.q,
      b = 0.012 * Math.sin(clock * 4 + i * 2);
    q.crouch = lerp(q.crouch, 0.25 + b, k);
    q.lean = lerp(q.lean, 0.62, k);
    for (const n of [0, 1]) {
      const l = n ? -1 : 1;
      q.feet[n].lerp(at(_v, q, 0.04, l * 0.27, 0), k);
      q.hands[n].lerp(at(_v, q, 0.5, l * 0.13, 0.5 + b), k);
    }
    q.u0 = lerp(q.u0, 0.35, k);
    q.u1 = lerp(q.u1, -0.35, k);
  }
  // both hands down (or up) to where the ball will be
  function stoop(s, p, g) {
    const q = s.q,
      y = clamp(p.y, 0.09, 1.6),
      lo = clamp((0.8 - y) / 0.7, 0, 1);
    q.crouch = lerp(q.crouch, 0.12 + 0.28 * lo, g);
    q.lean = lerp(q.lean, 0.12 + 0.7 * lo, g);
    const a = toward(q.yaw, Math.atan2(p.x, p.z), Math.min(1, Math.hypot(p.x, p.z) / 0.3));
    for (const n of [0, 1]) {
      at(_v, q, 0.42, n ? -0.06 : 0.06, y, a);
      q.hands[n].lerp(_v, g);
    }
  }
  // t since take-off: in the air by 0.1, on the road by 0.22, sliding to 0.45, up on a knee by 0.8
  function dive(s, t, p, keep) {
    const q = s.q,
      fly = step(t, 0, 0.13),
      land = step(t, 0.1, 0.24),
      up = keep ? 0 : step(t, 0.55, 0.9);
    s.yaw = toward(s.yaw, s.dyaw, clamp(t / 0.1, 0, 1));
    q.yaw = s.yaw;
    const k = fly * (1 - up);
    stand(s, clock);
    q.crouch = lerp(0.12, 0.34 + 0.28 * land, k) + 0.2 * Math.sin(PI * up);
    q.lean = lerp(0.35, 1.3 + 0.1 * land, k);
    q.twist = 0;
    for (const n of [0, 1]) {
      const l = n ? -1 : 1,
        kick = Math.sin(PI * clamp((t - 0.05) / 0.4, 0, 1));
      q.feet[n].lerp(at(_v, q, -0.7 + 0.08 * n, l * 0.1, 0.06 + (n ? 0.3 : 0.18) * kick), k);
      const y = p ? clamp(p.y, 0.1, 1.2) : 0.1;
      at(_v, q, 0.86, l * 0.05, lerp(y, 0.1, land));
      q.hands[n].lerp(_v, k);
    }
    q.t0 = q.t1 = 0.9 * k;
    if (t > 0.17 && !s.dust) {
      s.dust = 1;
      at(_v, q, 0.35, 0, 0.05);
      world.puff(_v.x, 0.05, _v.z, 8, 0xe3cfae, 0.15, 1.3);
    } else if (s.dust === 1 && t > 0.3) {
      s.dust = 2;
      world.puff(q.x, 0.05, q.z, 5, 0xe3cfae, 0.12, 0.8);
    }
    return 'dive';
  }
  // the ball is in hand: give with it, then throw or celebrate
  function holding(s, m, f, i, dt) {
    const q = s.q,
      t = s.pick,
      out = ball.res && ball.res.out && ball.res.how === 'caught',
      thrown = ball.thrown,
      soft = step(t, 0, 0.16);
    m.hand ||= V();
    s.two = true;
    if (thrown) thrT += dt;
    if (s.dive) s.dive += dt * scale;
    const down = s.dive > 0;
    // hands meet the ball where it was taken, then draw it in to the body
    stand(s, clock, 0.17);
    if (out) {
      const c = step(t, 0.05, 0.3);
      if (down && t < 0.75) {
        dive(s, Math.min(s.dive, 0.5), null, 1);
        // roll over and show it
        const u = step(t, 0.35, 0.7);
        q.hands[1].lerp(at(_v, q, 0.45, -0.1, 0.75), u);
        s.two = u < 0.4;
        return 'held';
      }
      if (t < 0.42) {
        q.crouch = 0.1 + 0.12 * Math.sin(PI * clamp(t / 0.34, 0, 1));
        q.lean = 0.14;
        // up on the toes, or off the ground, for a high one
        q.y = clamp(s.got.y - 1.68, 0, 0.35) * (1 - step(t, 0.03, 0.2));
        q.feet[0].y = q.feet[1].y = q.y;
        for (const n of [0, 1]) {
          q.hands[n].copy(s.got);
          q.hands[n].lerp(at(_v, q, 0.24, 0, 1.08), c);
          at(_v, q, 0, n ? -0.045 : 0.045, 0).sub(_d.set(q.x, 0, q.z));
          q.hands[n].add(_v);
        }
        return 'take';
      }
      s.dive = 0;
      s.two = false;
      const u = t - 0.42,
        j = u < 1.5 ? Math.abs(Math.sin(u * 5.2)) * 0.26 * (1 - step(u, 1, 1.6)) : 0;
      q.y = j;
      q.crouch = 0.05 + 0.08 * (1 - clamp(j * 8, 0, 1));
      q.lean = -0.06;
      at(q.hands[1], q, 0.12, -0.24, 1.72 + j);
      at(q.hands[0], q, 0.1, 0.42, 1.45 + j);
      for (const n of [0, 1]) q.feet[n].y = j * (n ? 0.8 : 1.1);
      q.elbow[1].set(0, 0, 0.4);
      return 'joy';
    }
    // the throw: gather to 0.16, side on with the arm back at 0.36, step, and let go at 0.5
    const to = ball.side ^ (ball.leg ? 1 : 0) ? -17 : 0,
      aim = Math.atan2(-f.x, (thrown ? thrown.to : to) - f.z),
      will = ball.leg || thrown,
      back = will ? step(t, 0.14, 0.36) : 0,
      go = will ? step(t, 0.38, 0.52) : 0,
      thru = thrown ? step(thrT, 0, 0.2) : 0,
      rest = thrown ? step(thrT, 0.28, 0.6) : 0,
      knee = down && t < 1.1;
    if (down && t < 0.13) {
      dive(s, Math.max(0.12, s.dive), null, 1);
      return 'held';
    }
    if (will) s.yaw = toward(s.yaw, aim, damp(16, dt));
    q.yaw = s.yaw;
    const g = 1 - soft;
    q.crouch = lerp(0.06, clamp(0.5 - s.got.y * 0.5, 0.05, 0.4), g) + 0.09 * back * (1 - go);
    q.lean = lerp(0.05, clamp(0.95 - s.got.y, 0.05, 0.8), g) - 0.16 * back * (1 - go) + 0.36 * go * (1 - rest);
    q.twist = -0.95 * back * (1 - go) + 0.55 * go * (1 - rest);
    for (const n of [0, 1]) {
      const l = n ? -1 : 1;
      at(_v, q, 0.24, l * 0.045, 1.02);
      q.hands[n].copy(s.got).addScaledVector(_d.subVectors(_v, s.got), soft);
    }
    if (will) {
      s.two = back < 0.12;
      const a = (1 - go) * back;
      // throwing arm: behind the ear, over the top, across the body
      at(_v, q, -0.32, -0.36, 1.46);
      q.hands[1].lerp(_v, back);
      at(_v, q, 0.34, -0.2, 1.62);
      q.hands[1].lerp(_v, go);
      at(_v, q, 0.36, 0.2, 0.72);
      q.hands[1].lerp(_v, thru * (1 - rest));
      if (rest) q.hands[1].lerp(at(_v, q, 0.07, -0.28, 0.8), rest);
      // other arm points at the stumps, then tucks in
      at(_v, q, 0.48, 0.16, 1.38);
      q.hands[0].lerp(_v, a);
      at(_v, q, 0.04, 0.26, 0.98);
      q.hands[0].lerp(_v, go);
      q.elbow[1].set(-Math.sin(q.yaw) * 0.2 - Math.cos(q.yaw), 0.1, -Math.cos(q.yaw) * 0.2 + Math.sin(q.yaw));
      const st = step(t, 0.24, 0.42);
      at(q.feet[0], q, lerp(0.05, 0.4, st) * (1 - rest * 0.7), 0.1, 0.12 * Math.sin(PI * st));
      at(q.feet[1], q, lerp(-0.1, -0.3, st) + 0.3 * rest, -0.1, 0.06 * go * (1 - rest));
      q.u1 = -1 * (1 - go);
      q.t1 = 0.7 * go * (1 - rest);
      if (knee) {
        // no time to stand: throw from one knee
        const d = 1 - step(t, 0.75, 1.1);
        q.crouch += 0.34 * d;
        at(_v, q, -0.42, -0.1, 0.02);
        q.feet[1].lerp(_v, d);
        for (const n of [0, 1]) q.hands[n].y -= 0.3 * d * step(t, 0.12, 0.25);
      }
    }
    if (t > 1.2) s.dive = 0;
    return will ? 'throw' : 'gather';
  }
  function cheer(s, i, t) {
    const q = s.q,
      u = Math.max(0, t - 0.12 - i * 0.07),
      j = calm ? 0 : Math.abs(Math.sin(u * 5.4 + i)) * 0.24 * step(u, 0, 0.1) * (1 - step(u, 1.3, 2.1)),
      w = Math.sin(u * 9 + i * 2);
    stand(s, clock + i, 0.16);
    q.y = j;
    q.crouch = 0.05 + 0.1 * (1 - clamp(j * 7, 0, 1)) * (1 - step(u, 1.3, 2.1));
    q.lean = -0.05;
    for (const n of [0, 1]) {
      const l = n ? -1 : 1;
      q.feet[n].y = j;
      if (i === 1 && n) at(q.hands[n], q, 0.25 + 0.1 * w, l * 0.2, 1.5 + j);
      else at(q.hands[n], q, 0.1, l * (0.36 + 0.03 * w), 1.68 + j - 0.05 * w * l);
      q.elbow[n].set(Math.cos(q.yaw) * l, -0.2, -Math.sin(q.yaw) * l);
    }
    return 'joy';
  }
  // watched it sail over: hands on the head, on the hips, or on the knees
  function slump(s, i, t) {
    const q = s.q,
      k = step(t, 0.25 + i * 0.1, 0.8 + i * 0.1);
    if (k <= 0) return 'watch';
    q.lean = 0.16;
    for (const n of [0, 1]) {
      const l = n ? -1 : 1;
      if (i === 0) at(q.hands[n], q, 0.12, l * 0.14, 1.62);
      else if (i === 1) at(q.hands[n], q, 0.1, l * 0.2, 0.9);
      else at(q.hands[n], q, 0.3, l * 0.16, 0.56);
      q.elbow[n].set(Math.cos(q.yaw) * l, i ? 0 : 0.3, -Math.sin(q.yaw) * l);
    }
    if (i === 2) {
      q.crouch = 0.12;
      q.lean = 0.75;
    }
    return i ? 'slump' : 'slump1';
  }

  // ---------- things that happen ----------
  let six = false,
    kick = 0,
    roll = 0,
    sq = 0,
    sqA = 0,
    zip = 0,
    hitN = null;
  const sqN = V(0, 1, 0);
  // will it clear the end wall without touching anything?
  function clears(h) {
    if (h.edge || h.v.y < 4) return false;
    const c = { p: { ...h.p }, v: { ...h.v }, w: { ...h.w }, sw: 0 };
    for (let i = 0; i < 1000; i++) {
      air(c);
      if (c.p.y < R || Math.abs(c.p.x) > HALF - R) return false;
      if (c.p.z < ENDZ) return c.p.y > ENDH;
    }
    return false;
  }
  function event(e) {
    if (e.k === 'hit') {
      const h = e.h,
        s = ball.swing,
        q = h.edge ? 0.25 : h.q;
      hitN = e;
      six = clears(h);
      if (s && !h.block) {
        // a clean lofted hit is admired, an edge turns the bat in the hands
        s.hold = s.loft && !h.edge && h.q > 0.55 ? 1.45 : 0.75;
        s.twist = h.edge ? (h.u > 0 ? -0.9 : 0.9) : 0;
      }
      // better hits stop time a little longer and push the camera a little harder
      stop = h.block ? 0.012 : h.edge ? 0.02 : 0.03 + 0.055 * q * q;
      shake = calm ? 0 : h.block ? 0.03 : 0.06 + 0.26 * q * q;
      kick = calm || h.block ? 0 : 0.25 + 0.75 * q * q;
      roll = clamp(-h.v.x / 20, -1, 1) * kick;
      if (!h.edge) wide = h.q * (calm ? 1 : 3.5);
      squash(e.h.v.x - 0, e.h.v.y, e.h.v.z - 18, 0.25 + 0.3 * q);
      zip = calm ? 0 : q;
      if (!h.block && !h.edge && h.q > 0.5) world.puff(shown.x - 0.6, 0.04, BATZ - 0.3, 4, 0xe3cfae, 0.1, 0.9);
    } else if (e.k === 'ground' && e.s > 2) squash(0, 1, 0, clamp(e.s * 0.03, 0.08, 0.34));
    else if (e.k === 'wall' && e.s > 3)
      squash(Math.abs(e.x) > HALF - 0.2 ? 1 : 0, 0, Math.abs(e.x) > HALF - 0.2 ? 0 : 1, clamp(e.s * 0.02, 0.08, 0.3));
    else if (e.k === 'catch' || e.k === 'gather') {
      const i = ball.f.indexOf(ball.holder),
        s = FS[i];
      if (s) {
        s.pick = 0;
        s.got.set(e.x, Math.max(0.08, e.y), e.z);
        thrT = 0;
        // within arm's length of the body, whatever the rules allowed
        const f = ball.holder,
          dx = e.x - f.x,
          dz = e.z - f.z,
          d = Math.hypot(dx, dz) || 1,
          far = s.dive ? 0.95 : 0.5;
        if (d > far) {
          s.got.x = f.x + (dx / d) * far;
          s.got.z = f.z + (dz / d) * far;
        }
        ballOff.set(e.x - s.got.x, e.y - s.got.y, e.z - s.got.z);
        if (e.k === 'gather' && e.y < 0.4) world.puff(s.got.x, 0.04, s.got.z, 3, 0xe3cfae, 0.08, 0.6);
      }
    } else if (e.k === 'throw') {
      const m = men[ball.f.indexOf(ball.holder)];
      if (m && m.hand) ballOff.set(m.hand.x - e.x, m.hand.y - 1.5, m.hand.z - e.z);
      thrT = 0;
    }
  }
  function squash(x, y, z, a) {
    const l = Math.hypot(x, y, z) || 1;
    sqN.set(x / l, y / l, z / l);
    sq = 1;
    sqA = a;
  }
  const _m = new THREE.Matrix4();
  // called once the ball has been placed for this frame
  function drawBall(m, dt) {
    // far up the street it is drawn a little bigger, so it can always be seen
    const far = m.position.distanceTo(cam.position) * Math.tan((cam.fov * PI) / 360) * 0.0135,
      g =
        ball.phase === 'hit' && (ph === 'live' || pt < SIX)
          ? clamp(far / R, 1, 5.4)
          : ball.phase === 'bowl' && bats()
            ? clamp((far / R) * 0.66, 1, 2.1)
            : 1;
    m.scale.setScalar(lerp(m.scale.x, g, damp(12, dt)));
    if (ballOff.lengthSq() > 1e-6) {
      m.position.add(ballOff);
      ballOff.multiplyScalar(Math.exp(-dt * Math.max(scale, 0.5) * 26));
    }
    sq *= Math.exp((-dt * (stop > 0 ? 4 : 1)) / 0.03);
    zip *= Math.exp(-dt / 0.09);
    let k = -sqA * sq,
      n = sqN;
    if (sq < 0.35 && zip > 0.05 && ball && ball.phase === 'hit') {
      // then it stretches the way it is going
      const v = ball.b.v;
      n = _s.set(v.x, v.y, v.z).normalize();
      k = 0.4 * zip;
    }
    if (Math.abs(k) < 0.015 || holdB) {
      m.matrixAutoUpdate = true;
      return;
    }
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    const a = 1 + k,
      c = 1 / Math.sqrt(a),
      d = a - c,
      p = m.position,
      e = _m.elements;
    e[0] = c + d * n.x * n.x;
    e[5] = c + d * n.y * n.y;
    e[10] = c + d * n.z * n.z;
    e[1] = e[4] = d * n.x * n.y;
    e[2] = e[8] = d * n.x * n.z;
    e[6] = e[9] = d * n.y * n.z;
    e[12] = e[13] = e[14] = 0;
    m.matrix.setPosition(0, 0, 0).premultiply(_m).setPosition(p.x, p.y, p.z);
    m.matrixWorldNeedsUpdate = true;
  }

  // ---------- the camera after a hit ----------
  // turn the camera no more than needed to hold the ball and the runner, and widen it if they are too far apart
  const eyeM = new THREE.Matrix4(),
    eyeI = new THREE.Matrix4(),
    UP = V(0, 1, 0);
  function both(P, L, f, b) {
    const short = innerHeight <= 480 && innerWidth > 560, // style.css puts the throw buttons in the corners here
      more = cam.aspect < 1.3 ? (1.3 - cam.aspect) * 26 : 0, // main.js widens an upright phone by this much
      far = P.distanceTo(L),
      top = 0.8,
      low = !iBat()
        ? short || (touch && cam.aspect > 1)
          ? 0.8 // a phone on its side, or a short window, has them in the corners
          : clamp(1 - (touch ? 336 : innerWidth <= 720 ? 346 : 330) / innerHeight, 0.3, 0.8) // the ball stays above the two throw buttons
        : cam.aspect < 1 && touch
          ? 0.5 // clear of the RUN button
          : touch
            ? 0.8
            : clamp(1 - (short ? 184 : 250) / innerHeight, 0.3, 0.8), // the ball stays above the yellow RUN prompt
      under = iBat() && touch && low > 0.5 ? 0.36 : 0;
    floor = low;
    for (let i = 0; i < 4; i++) {
      eyeM.lookAt(P, L, UP).setPosition(P);
      eyeI.copy(eyeM).invert();
      let x0 = 9,
        x1 = -9,
        y0 = 9,
        y1 = -9;
      for (let j = 0; j < 3; j++) {
        if (j) _v.set(LANE + (j - 1.5) * 0.7, j === 1 ? 0.15 : 1.75, ball.runZ);
        else _v.set(b.x, b.y, b.z);
        _v.applyMatrix4(eyeI);
        const w = Math.max(0.3, -_v.z);
        x0 = Math.min(x0, _v.x / w);
        x1 = Math.max(x1, _v.x / w);
        // the runner stays above the yellow RUN prompt, not behind it
        y0 = Math.min(y0, _v.y / w - (j ? under * Math.tan(((f + more) * PI) / 360) : 0));
        y1 = Math.max(y1, _v.y / w);
      }
      const need = Math.max((y1 - y0) / (top + low), (x1 - x0) / 2 / 0.84 / cam.aspect);
      f = Math.max(f, Math.min((Math.atan(need) * 360) / PI, 84) - more);
      const t = Math.tan(((f + more) * PI) / 360),
        tx = t * cam.aspect * 0.84,
        turn = (a, z, m, n) => (z - a > m + n ? (a + z + m - n) / 2 : z > n ? z - n : a < -m ? a + m : 0);
      // straight ahead moves by this much of the picture
      L.set(turn(x0, x1, tx, tx), turn(y0, y1, t * low, t * top), -1).multiplyScalar(far).applyMatrix4(eyeM);
    }
    return f;
  }
  let vt = 0,
    lead = V(),
    cz = 3.9,
    cy = 2.1,
    star = 0;
  // the bowler keeps their own view long enough to see the shot, then it cuts, as a broadcast does
  const cutNow = () => iBat() || ball.after > 0.24 || !!ball.res;
  let rim = 0.74, // how near the edge of the picture the ball may get
    floor = 1; // the same for the bottom edge while a prompt or buttons lie there
  function view(P, L, dt) {
    const b = ball.b.p,
      v = ball.b.v;
    let k = 3.6,
      f;
    if (vt === 0) {
      rim = 0.74;
      lead.set(b.x, b.y, b.z);
      cz = 3.9;
      cy = 2.1;
    }
    vt += dt;
    floor = 1;
    cam.quick = false;
    const up = clamp((-b.z - 6) / 34, 0, 1),
      // stay with the batter until the follow-through is done, and only then go after the ball
      go = calm ? 1 : ease((vt - 0.38) / 0.62),
      e = up * up * (3 - 2 * up) * go;
    if (ph === 'dead' && lastRes && !lastRes.out && lastRes.runs >= 6 && lastRes.how === 'over the wall' && pt > SIX) {
      // back to the batter, from low down, for a second
      const u = pt - SIX,
        x = BS.x,
        ran = ball.leg || ball.runs, // then they are somewhere down the pitch, not at the crease
        way = ran ? Math.sign(Math.cos(BS.yaw)) || 1 : -1,
        z = ran ? BS.z : -1.05;
      P.set(x + 1.25, 0.72, z + way * (3.35 + (calm ? 0 : u * 0.18)));
      L.set(x + 0.1, 1.42, z + way * 0.15);
      wantFov = 42;
      star++;
      return star === 1 || ball.leg ? 99 : 9;
    }
    const T = ball.thrown,
      hot = ball.leg || ball.held > 0 || T;
    if (six && !calm) {
      // over the top: rise and drift after it, slowly at both ends, always short of the washing lines
      const g = ease((vt - 0.45) / 2.2);
      if (!ball.res) {
        cz = lerp(3.9, clamp(b.z + 24, -3, 3.9), g);
        cy = 2.1 + 3.4 * ease((vt - 0.42) / 1.4);
      }
      P.set(clamp(b.x * 0.2, -1, 1), cy, cz);
      L.set(b.x * 0.9, Math.max(1, b.y * 0.86), Math.min(b.z, -8));
      if (ball.res) L.set(b.x * 0.9, clamp(b.y, 3.5, 8), ENDZ);
      f = lerp(50, 27, g);
      k = vt < 0.2 ? 2 : 7;
    } else {
      P.set(clamp(b.x * 0.2, -1, 1) + 0.5 * e, 2.1 + e * (six ? 2 : 3.6), 3.9);
      L.set(b.x * 0.6 * (0.4 + e * 0.6), Math.max(0.8, b.y * 0.6), Math.min(b.z * 0.8, -8));
      f = lerp(50, 33, e);
      k = vt < 0.18 ? 2 : 3.6;
      if (hot && !ball.res) {
        // running: keep the runner, the ball and the end it is going to in one picture
        const end = T ? T.to : ball.side ^ (ball.leg ? 1 : 0) ? -17 : 0,
          w = T ? clamp(T.t / Math.max(0.2, T.T), 0, 1) : 0.35;
        if (end) L.lerp(_v.set(-0.3, 0.7, -17), 0.35 + 0.4 * w);
        else {
          P.y += 0.9 * w;
          P.z = 4.4;
          L.lerp(_v.set(-0.3, 0.2, -5), 0.25 + 0.6 * w);
        }
        f = lerp(f, end ? 38 : 52, 0.4 + 0.5 * w);
        k = 4.5;
      }
      // it is near the batter's end or behind it: go up high, so the ball, both ends and whoever is running stay in one picture
      const bk = step(b.z, -6, -1);
      rim = lerp(0.74, 0.92, bk);
      if (bk > 0) {
        cam.quick = true; // widen in time to hold both the ball and the runner
        // above the road, just inside the wall behind the stumps, or that wall would hide a ball lying next to it
        P.x = lerp(P.x, clamp(b.x * 0.35, -1.5, 1.5), bk);
        P.y = lerp(P.y, cam.aspect < 1 ? 11.5 : 10, bk); // lower loses the runner or hides the ball, higher shows bare roofs and tiny people
        P.z = lerp(P.z, BACKZ - 0.2, bk);
        L.lerp(_v.set(P.x * 0.8, 0, clamp(b.z * 0.6 - 5, -6, -3.6)), bk);
        f = lerp(f, 60, bk);
        k = lerp(k, iBat() ? 6 : 8, bk); // the prompt or the throw buttons are up already: be quick
      }
    }
    if (go < 1 && !hot) {
      L.lerp(_v.set(b.x * 0.3, six ? lerp(1, 2.5, ease(vt / 0.4)) : 0.95, -8), 1 - go);
      f = lerp(six ? 58 : 52, f, go);
      if (vt >= 0.2) k = Math.max(k, 5);
    }
    // a run is on: whoever is running stays in the picture too
    if ((ball.leg || ball.runs || (!iBat() && b.z > -2.5)) && !ball.res) {
      f = both(P, L, f, b);
      rim = Math.max(rim, 0.88);
    }
    wantFov = f;
    if (!iBat() && !ball.cutBat) {
      ball.cutBat = 1;
      k = 99;
    }
    return k;
  }
  // last word on the camera: the ball may never leave the picture, and a good hit gives one small push
  const _c = V();
  const aimAt = V();
  // how far from the middle of the picture the ball is (1 = the edge) when looking part of the way (k) to it
  function edge(b, k) {
    _s.subVectors(camL, cam.position).normalize();
    _u.set(b.x, b.y, b.z).sub(cam.position).normalize();
    aimAt.copy(_s).lerp(_u, k).add(cam.position);
    cam.lookAt(aimAt);
    cam.updateMatrixWorld();
    _c.set(b.x, b.y, b.z).applyMatrix4(_m.copy(cam.matrixWorld).invert());
    if (_c.z > -0.05) return 9;
    const t = Math.tan((cam.fov * PI) / 360);
    return Math.max(Math.abs(_c.x / (t * cam.aspect)), Math.abs(_c.y / t) * (_c.y < 0 ? Math.max(1, rim / floor) : 1)) / -_c.z;
  }
  // the ball where it is drawn: in the hand, or easing out of it
  const seen = V();
  function drawn() {
    const m = holdB && !ball.thrown && men[ball.f.indexOf(holdB)];
    if (m && m.hand) seen.copy(m.hand);
    else seen.set(ball.b.p.x, ball.b.p.y, ball.b.p.z);
    return seen.add(ballOff);
  }
  function lens(dt) {
    let on = 0;
    if (ball && ball.phase === 'hit' && ph === 'live' && cam.was === 3 && !cut && edge(drawn(), 0) > rim) {
      // turn just enough. Worked out fresh each frame, so the camera can never shake against itself
      let a = 0,
        z = 1;
      for (let i = 0; i < 9; i++) {
        const k = (a + z) / 2;
        if (edge(seen, k) > rim) a = k;
        else z = k;
      }
      edge(seen, z);
      on = 1;
    }
    if (!on) aimAt.copy(camL);
    if (kick > 0.004) {
      kick *= Math.exp(-dt / 0.085);
      _c.subVectors(aimAt, cam.position).normalize();
      cam.position.addScaledVector(_c, -0.16 * kick);
      cam.lookAt(aimAt);
      cam.rotation.x += 0.012 * kick;
      cam.rotation.z += 0.012 * roll * kick;
    } else {
      kick = 0;
      cam.lookAt(aimAt);
    }
  }
  function reset() {
    for (const s of FS) s.dive = s.pick = s.low = 0;
    if (star) cam.was = 0; // cut back, do not glide through the batter
    six = false;
    mood = kick = vt = star = sq = zip = 0;
    thrT = 0;
    hitN = null;
    ballOff.set(0, 0, 0);
    shown.lift = 0;
    ballM.scale.setScalar(1);
    ballM.matrixAutoUpdate = true;
  }
  const men_ = (dt, sdt) => {
    for (let i = 0; i < men.length; i++) fielder(men[i], i, dt, sdt);
  };
  // someone else moved these people (toss, win scene, chase): begin from fresh next time
  const forget = () => {
    BS.tag = OS.tag = null;
    was.tag = '';
    planted.x = null;
    for (const s of FS) s.tag = null;
  };
  return {
    batsman,
    bowler,
    men: men_,
    event,
    view,
    lens,
    cut: cutNow,
    ball: drawBall,
    reset,
    forget,
    get six() {
      return six;
    },
  };
})();
