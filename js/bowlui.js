// Bowling on screen: the picker, what gives each ball away, the catch ring, which stumps, and the messages for a friend.
const RUNLEN = (spin) => (spin ? 2.5 : 2.2); // spinners stroll in, and that much the batter may know
let DU = {},
  HIST = [],
  LAST = null, // the ball before this one
  REP = 0; // how many times running it has been the same
const duelReset = () => (DU = { again: false, decoy: null, pt: 0, soon: undefined, v: undefined, end: 0 });
// the ball leaves the hand
function duelGo(b, bats, circle) {
  b.d.k = b.d.k | 0;
  DU.again = HIST.length > 0 && sameBall(LAST, b.d);
  REP = DU.again ? REP + 1 : 0;
  LAST = b.d;
  HIST.push(b.d.k);
  b.ask = true;
  if (bats) DU.decoy = decoyOf(b.d, DU.again || circle);
}
// how kind catching is. Both screens must get the same answer, as it also sets how slowly the ball falls
const catchKind = () => ((solo || (T2 && !T2.human(T2.R.st))) && lv() === 0 ? 2 : gentle() ? 1 : 0),
  winOf = (q) => catchWin(q ? q.ch : 0, catchKind());
const bowling = () => !!G1 && catches() && ph === 'live' && !!ball && ball.phase === 'hit' && !ball.res;
// before every physics step after the bat
function duelStep() {
  const b = ball;
  if (b.pitched && !DU.pt) DU.pt = b.t;
  if (b.phase !== 'hit' || b.res) return;
  const mine = decides();
  if (DU.soon === undefined) DU.soon = foreCatch(b);
  // the bowler never pressed
  if (catches() && DU.v === undefined && (DU.soon || b.cup)) {
    const over = DU.soon ? (b.n - DU.soon.n) * DT : 1;
    if (over > winOf(DU.soon)[1] + 0.06) {
      grab(2);
      if (solo && b.cup && !b.cup.own) {
        DU.say = 'Too late';
        DU.err = 0.15;
      }
    }
  }
  const c = b.cup;
  if (c && b.verdict === undefined && c.t >= 0.12) {
    let v;
    if (mine && DU.done) v = b.n >= DU.done.n ? DU.done.v : undefined; // the player who was settling this ball has gone
    else if (mine && cpuCatch()) v = compHands(c.ch, lv()) ? 1 : 0;
    else if (mine && catches()) v = DU.v;
    else if (mine) {
      v = DU.v;
      if (v === undefined && c.t > clamp(0.45 + (lagOf('catch') * 1.6) / 1000, 0.5, 1.5)) v = 2;
    } else if (DU.done && b.n >= DU.done.n) v = DU.done.v;
    else if (c.t > 3) v = 2;
    if (v !== undefined) {
      b.verdict = v === 2 ? c.own : !!v;
      if (!solo && mine) send({ k: 'held', i: ballNo, n: b.n, v: b.verdict ? 1 : 0 });
    }
  }
  if (b.held > 0 && b.held <= DT * 1.5 && !b.sure && b.leg) {
    if (mine && (cpuCatch() || catches())) {
      b.pick = cpuCatch() ? compEnd(b, lv()) : DU.end;
      b.sure = true;
      send({ k: 'thrown', i: ballNo, n: b.n, v: b.pick });
    } else if (mine) {
      if (DU.end || DU.none || (b.windup || 0) > clamp(0.12 + (lagOf('catch') * 1.3) / 1000, 0.15, 0.6)) {
        b.pick = DU.end;
        b.sure = true;
        send({ k: 'thrown', i: ballNo, n: b.n, v: b.pick });
      }
    } else {
      if (catches() && !DU.end && !DU.none) {
        DU.none = true;
        send({ k: 'end', i: ballNo, v: 0 });
      }
      if (DU.thr ? b.n >= DU.thr.n : b.windup > 3) {
        b.pick = DU.thr ? DU.thr.v : DU.end;
        b.sure = true;
      }
    }
  }
}
// short, hard catches play a little slower on both screens so there is time to see them
function duelScale() {
  const q = DU.soon;
  if (!ball || !q || ball.cup || ball.res || ball.phase !== 'hit' || ball.n >= q.n) return 1;
  return clamp(((q.n - q.from) * DT) / (cpuCatch() ? 0.85 : [0.85, 1.1, 1.3][catchKind()]), 0.25, 1);
}
// v: 1 held, 0 dropped, 2 never pressed
function grab(v) {
  DU.v = v;
  if (!solo) send({ k: 'grab', i: ballNo, v });
}
// the bowler clicked, tapped or pressed a key while the ball is in play. end: 1 near stumps, 2 far stumps
function duelPress(end) {
  if (!bowling() || held()) return false;
  const q = DU.soon;
  if (q && DU.v === undefined) {
    if ((ball.n - q.from) * DT < 0.05 || stop > 0) return true;
    const e = ((ball.n - q.n) * DT) / duelScale(),
      [lo, hi] = winOf(q),
      ok = e >= -lo && e <= hi;
    // pressed before green: on Easy it never costs the catch, on Medium and with friends the first time is free
    if (e < -lo && (catchKind() === 2 || (catchKind() && (!DU.wait || gc - DU.wait < 0.3)))) {
      DU.wait = DU.wait || gc;
      snd.click();
      return true;
    }
    grab(ok ? 1 : 0);
    DU.say = ok ? 'Caught it!' : e < 0 ? 'Too early' : 'Too late';
    DU.err = e;
    ok ? snd.neat() : snd.click();
    return true;
  }
  if (end && ball.leg && !ball.thrown && !ball.cup) {
    DU.end = end;
    if (!solo) send({ k: 'end', i: ballNo, v: end });
    snd.click();
  }
  return true;
}
function duelMsg(m) {
  if (!['grab', 'held', 'end', 'thrown'].includes(m.k)) return false;
  if (!G1 || m.i !== ballNo || !Number.isFinite(m.v)) return true;
  const v = clamp(m.v | 0, 0, 2);
  if (decides()) {
    if (m.k === 'grab' && DU.v === undefined) DU.v = v;
    else if (m.k === 'end') v ? (DU.end = v) : (DU.none = true);
  } else if (Number.isFinite(m.n)) {
    if (m.k === 'held') DU.done = { n: m.n | 0, v: v ? 1 : 0 };
    else if (m.k === 'thrown') DU.thr = { n: m.n | 0, v };
  }
  return true;
}
// a soft tick for a good release or a good catch
Sound.prototype.neat = function () {
  if (!this.ok) return;
  const t = this.x.currentTime,
    o = this.out(0, 0.12);
  this.tone(o, t, 1250, 0.09, 0.05, 1180);
  this.tone(o, t + 0.045, 1870, 0.07, 0.07, 1840);
};
// ---------- what gives each ball away ----------
// sling: arm out wide, tilt: body tips over, back and bend: leans back then folds, slow: arm speed
const TELL = [
  { sling: 0, tilt: 0, back: 0, bend: 0, slow: 1 },
  { sling: 0.36, tilt: 0.04, back: 0, bend: 0.05, slow: 1.1 },
  { sling: 0, tilt: 0, back: 0.3, bend: 0.42, slow: 1.1 },
  { sling: 0.05, tilt: 0, back: 0, bend: -0.12, slow: 0.5 },
  { sling: 0.42, tilt: 0.1, back: 0, bend: -0.1, slow: 0.75 },
  { sling: -0.08, tilt: -0.14, back: 0, bend: -0.1, slow: 0.75 },
  { sling: 0.12, tilt: 0.3, back: 0, bend: -0.1, slow: 0.75 },
];
// how far the bowler runs on after letting go
const bowlOn = (u) => 2.6 * (1 - Math.exp(-u / 0.7));
// u: seconds since the ball left the hand, below 0 while the arm comes over
function bowlPose(u, z, k) {
  const T = TELL[k] || TELL[0],
    w = u < 0 ? -u / LOAD : 0,
    U = Math.max(0, u),
    a = clamp((U / 0.2) * T.slow, 0, 1),
    q = Math.PI * 0.5 + Math.pow(w, T.slow < 0.6 ? 0.6 : 1) * 2.2 - a * 2.6,
    zz = z + bowlOn(U),
    up = Math.sin(q),
    out = T.sling * Math.max(0, up) * (1 - 0.6 * a),
    f = Math.sin(Math.min(1, U / 0.5) * Math.PI * 0.6),
    st = clamp(U / 0.6, 0, 1);
  return {
    x: 0.7 + U * 0.35,
    z: zz,
    yaw: -0.1,
    twist: 0.5 - a * 1.1,
    tilt: T.tilt * (1 - w) * (1 - 0.5 * a),
    lean: 0.12 - (0.18 + T.back) * w + (0.5 + T.bend) * f,
    crouch: 0.04 + (0.04 + Math.max(0, T.bend) * 0.35) * a,
    hands: [
      V(0.98, lerp(1.72, 0.8, Math.pow(a, 0.6)), zz + 0.42 - 0.75 * a),
      V(0.47 + a * 0.3 - out, 1.42 + up * 0.54 * (1 - 0.35 * Math.abs(T.sling)), zz + Math.cos(q) * 0.54),
    ],
    feet: [V(0.76, 0, z + 0.5), V(0.62, 0.02 + 0.25 * Math.sin(st * 3.14), z - 0.45 + st * 1.7)],
  };
}
// how the ball sits in the fingers: slower ball deep at the back, spin out to one side
const GRIP = [
  [0, 0.05, 0.03],
  [0, 0.05, 0.03],
  [0, 0.05, 0.03],
  [0, 0.03, -0.09],
  [0.09, 0.03, 0],
  [-0.09, 0.03, 0],
  [0.03, 0.09, -0.05],
];
// ---------- pictures: spin swirl round the ball, curve arrow at the marker ----------
let swirl, arrow;
function duelBuild(scene, spot) {
  const pic = (w, h, f, o) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: canvasTex(w, h, f),
        transparent: true,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
        ...o,
      }),
    );
    m.visible = false;
    scene.add(m);
    return m;
  };
  // clockwise as the viewer sees it
  swirl = pic(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.lineCap = 'round';
    for (const [c, w] of [
      ['#241a45', 17],
      ['#fffaeb', 9],
    ])
      for (const s of [0, Math.PI]) {
        g.strokeStyle = g.fillStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.arc(64, 64, 46, s, s + 1.7);
        g.stroke();
      }
  });
  arrow = pic(
    128,
    256,
    (g) => {
      g.clearRect(0, 0, 128, 256);
      g.lineCap = g.lineJoin = 'round';
      for (const [c, w] of [
        ['#241a45', 34],
        ['#fffaeb', 17],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(20, 236);
        g.quadraticCurveTo(24, 100, 98, 48);
        g.moveTo(52, 38);
        g.lineTo(100, 46);
        g.lineTo(92, 96);
        g.stroke();
      }
    },
    { depthTest: false },
  );
  arrow.renderOrder = 3;
  // dark edge, so the yellow marker shows on the tan road
  const e = new THREE.Mesh(
    new THREE.RingGeometry(0.155, 0.285, 40),
    new THREE.MeshBasicMaterial({
      color: 0x241a45,
      transparent: true,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  spot.add(e);
  e.renderOrder = 1;
  spot.renderOrder = 2;
  spot.children[0].renderOrder = 2;
}
// which way the chosen ball will bend, -1..1
function curveNow() {
  const P = PICKS[kind];
  return P.k === 4 ? 0.75 : P.k > 4 ? -0.6 : P.c * 0.6;
}
// the bar, only during the run-up
let barWas = '';
function barDraw() {
  const on = !!G1 && iBowl() && ph === 'run' && !!run,
    at = on ? (run.u === null ? 'go' : bandOf(run.u)) : '';
  if (at !== barWas) {
    barWas = at;
    const e = $('#bar');
    e.hidden = !on;
    e.className = at;
    $('#bv').textContent = at && at !== 'go' ? run.say : '';
    if (touch) {
      $('#ball').textContent = at === 'go' ? 'STOP' : 'BOWL';
      $('#ball').classList.toggle('done', !!at && at !== 'go');
    }
  }
  if (on) $('#pin').style.transform = `translateY(${(-100 * (run.u ?? meterAt(run.t))).toFixed(2)}%)`;
}
const gp = { x: 0, y: 0 };
let gv;
function onScreen(x, y, z) {
  gv ||= V();
  gv.set(x, y, z).project(cam);
  gp.x = (gv.x * 0.5 + 0.5) * innerWidth;
  gp.y = (0.5 - gv.y * 0.5) * innerHeight;
  return gp;
}
let grabWas = '',
  endWas = '';
function duelDraw() {
  const S = G1 && ball && ph === 'live' && ball.phase === 'bowl' && ball.d.spin > 0;
  swirl.visible = !!S;
  if (S) {
    const c = ball.d.curl > 0 ? 1 : -1;
    swirl.position.copy(ballM.position);
    swirl.quaternion.copy(cam.quaternion);
    // seen from the other end it turns the other way
    const e = iBat() ? c : -c;
    swirl.rotateZ(-e * ball.t * 15);
    const z = 0.32 + 0.022 * cam.position.distanceTo(ballM.position);
    swirl.scale.set(e * z, z, 1);
    swirl.material.opacity = clamp(ball.t / 0.2, 0, 1) * 0.9;
  }
  const A = G1 && iBowl() && (ph === 'aim' || ph === 'run') && spot.visible,
    c = A ? curveNow() : 0;
  arrow.visible = Math.abs(c) > 0.08;
  if (arrow.visible) {
    const w = 0.45 + 1.05 * Math.abs(c);
    arrow.rotation.x = -Math.PI / 2;
    // flat on the road, its tail on the marker and its head towards the batter
    arrow.scale.set(Math.sign(c) * w, -3.6, 1);
    arrow.position.set(spot.position.x + (Math.sign(c) * w) / 2.8, 0.025, spot.position.z + 2.5);
  }
  // catch ring
  const q = DU.soon,
    on = bowling() && q && (DU.v === undefined || (DU.say && !ball.thrown && (ball.n - q.n) * DT < 0.45));
  let t = '';
  if (on) {
    const left = ((q.n - ball.n) * DT) / duelScale(),
      // on the ball, as that is what everyone watches. It ends up in the fielder's hands by itself
      p = onScreen(ballM.position.x, ballM.position.y, ballM.position.z),
      [lo, hi] = winOf(q),
      hot = DU.v === undefined && left <= lo && left >= -hi;
    t = DU.v === undefined ? (hot ? (touch ? 'TAP!' : 'CLICK!') : DU.wait ? 'Wait...' : 'Catch!') : DU.say;
    const g = $('#grab');
    g.style.transform = `translate(${clamp(p.x, 130, innerWidth - 130).toFixed(1)}px,${clamp(p.y, 110, innerHeight - 150).toFixed(1)}px)`;
    g.firstElementChild.style.transform = `scale(${(DU.v === undefined ? 1 + clamp(left, -0.12, 1.1) * 1.4 : 1 - clamp(DU.err, -0.5, 0.15) * 1.4).toFixed(3)})`;
    g.className = DU.v === 1 || hot ? 'hot' : DU.v === 0 ? 'bad' : '';
  }
  if (t !== grabWas) {
    grabWas = t;
    $('#grab').hidden = !t;
    if (t) $('#tag').className = ''; // the speed of the ball sat right behind 'Catch!'
    $('#grab').lastElementChild.textContent = t;
  }
  // which stumps to throw at
  const go = bowling() && ball.leg && !ball.thrown && !ball.cup && !(q && DU.v === undefined);
  let turn = false;
  if (go && ball.want) {
    // the batter has called another run: a throw that lands after the turn has to go to the other end
    const h = ball.held > 0 && ball.holder;
    turn = h ? (1 - ball.prog) * RUNT < ball.held + throwT(ball, Math.hypot(h.x, h.z - (ball.side ? 0 : -17))) : true;
  }
  const k = go ? (DU.end || 0) + (ball.side ? 'n' : 'f') + (turn ? 't' : '') : '';
  if (k !== endWas) {
    endWas = k;
    $('#ends').hidden = !k;
    if (k) {
      // 1 near stumps, 2 far stumps. With two batters running (2v2) both ends are good, so neither is marked
      const good = ball.both ? 0 : !!ball.side !== turn ? 1 : 2;
      for (const b of $('#ends').children) {
        const v = +b.dataset.v;
        b.setAttribute('aria-pressed', v === DU.end);
        b.classList.toggle('best', v === good);
        b.lastElementChild.textContent = T2 ? T2.runsTo(v) : v === good ? (turn ? 'Coming back here' : 'Batter runs here') : '';
      }
    }
  }
}
// ---------- picking ----------
function duelPick(k) {
  if (!G1 || !iBowl() || ph === 'run' || ph === 'live') return;
  kind = k;
  kinds();
  document.activeElement?.blur();
}
function duelKinds() {
  for (const b of $('#kind').children) b.classList.toggle('seen', !!LAST && HIST.length > 0 && LAST.k > 0 && PICKS[+b.dataset.v].k === LAST.k);
}
function duelHint() {
  const n = cur().b,
    P = PICKS[kind],
    s = spotFor(kind, mark);
  if (HIST.length && sameBall(LAST, { k: P.k || (s.z > FULL ? 1 : 0), tx: s.x, tz: s.z, curl: P.c })) return 'They are ready for that one. Move the spot or change the ball';
  if (n < 1) return touch ? 'Drag to pick a spot, then tap BOWL' : 'Pick a spot, then click to bowl';
  if (n < 2) return 'Stop low in the yellow for a slower ball';
  return ['', 'Swings in to the batter', 'Swings away from the batter', 'Up at the chest', 'Turns away from the batter', 'Turns in to the batter', 'Looks like leg spin, turns in'][kind];
}
document.querySelector('#ends').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  e.preventDefault();
  if (b) duelPress(+b.dataset.v);
});
document.querySelector('#ends').addEventListener('contextmenu', (e) => e.preventDefault());
