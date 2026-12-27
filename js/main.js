const $ = (s) => document.querySelector(s),
  TEST = new URLSearchParams(location.search).has('t'),
  snd = new Sound(),
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const gfx = new Gfx($('#c')),
  ren = gfx.ren;
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(48, 1, 0.05, 400);
let world,
  batter,
  bowler,
  men,
  aunty,
  bat,
  ballM,
  ghost,
  blob,
  trail,
  spot,
  coin,
  stumps = [],
  farS = [],
  life = null,
  bonusM;
const fit = () => gfx.fit(cam);
addEventListener('resize', fit);
fit();
let touch = matchMedia('(hover:none) and (pointer:coarse)').matches;
const setTouch = (v) => {
  touch = v;
  document.body.classList.toggle('touch', v);
};
document.body.classList.toggle('touch', touch);
const store = (k, d) => {
    try {
      return localStorage[k] ?? d;
    } catch (e) {
      return d;
    }
  },
  save = (k, v) => {
    try {
      localStorage[k] = v;
    } catch (e) {}
  };
const net = new Net({
  ready: () => onReady(),
  msg: (m) => onMsg(m),
  four: (m) => {
    solo = false;
    foeHold = sent = false;
    rivals.meet();
    T2 = new Team(false);
    T2.take(m);
    setTimeout(syncHold, 0);
  },
  end: (t) => {
    const four = !!T2;
    toMenu();
    $('#err').textContent = four ? 'The host left, so the match is over. Anyone can host a new room.' : t;
  },
  state: (d) => {
    if (Array.isArray(d) && d.every(Number.isFinite) && G1 && !iBat())
      foeAim = { x: clamp(d[0], -1.15, 1.15), y: clamp(d[1], 0.1, 1.6) };
  },
});

// ---------- scene ----------
function build() {
  usePlace(PLACES[PlacePick.next()]);
  world = new World(scene);
  const K = [
    // a lean teenager with a quiff, and a broad man with curls and a moustache. Same height: the bat and stumps are fitted to them
    { shirt: 0xe2503f, num: 7, pant: 0x2b3a67, trim: 0xffd23e, quiff: 1, fat: -0.5, face: { w: 0.94, l: 1.05, j: 1.15, nose: [0.85, 1], brow: 1.15 } },
    { shirt: 0x1f8f95, num: 18, pant: 0x5a4030, skin: 0x7d4c2f, trim: 0xf6efdc, curly: 1, top: 0.045, thick: 0.045, tash: 1, fat: 0.45, bulk: 1.12, face: { w: 1.07, l: 0.98, j: 0.55, nose: [1.4, 1.15], brow: 1.35 } },
  ];
  batter = [new Person(scene, K[0]), new Person(scene, K[1])];
  bowler = batter;
  men = [
    // a small boy in a big cap, somebody's father, and a girl with a plait
    { shirt: 0xf2b134, num: 10, cap: 0x27598f, trim: 0x27598f, pant: 0x4a5568, skin: 0xa56b45, size: 0.84, head: 1.14, bulk: 0.92, grin: 1, face: { w: 1.05, l: 0.93, j: 0.7, c: 0.1, nose: [0.85, 0.75], ear: 1.35, brow: 0.8 } },
    { shirt: 0x7a4a86, num: 45, skin: 0x6f432a, hair: 0x5d5760, beard: 1, bald: 1, old: 1, glasses: 1, pant: 0xb9a27c, fat: 1, bulk: 1.1, face: { w: 1.08, l: 1, j: 0.6, c: 0.05, nose: [1.35, 1.2], brow: 1.3 } },
    { shirt: 0x4d9a4f, num: 3, skin: 0xb98055, tail: 0xe2503f, band: 0xffd23e, trim: 0xf6efdc, pant: 0x34495e, size: 0.94, fat: -0.7, bulk: 0.88, top: 0.01, nape: -0.62, grin: 1, face: { w: 0.96, l: 1, j: 1.25, nose: [0.75, 0.85], brow: 0.7 } },
  ].map((o) => new Person(scene, o));
  life = new Life(scene, world, snd);
  life.place(world);
  bat = makeBat();
  bat.scale.set(1.5, 1, 1.15);
  scene.add(bat);
  ballM = ink(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 20, 14),
      toon(0xffffff, {
        map: canvasTex(256, 128, (g) => {
          g.fillStyle = '#d9ee4a';
          g.fillRect(0, 0, 256, 128);
          g.fillStyle = '#e23a2e';
          g.fillRect(0, 46, 256, 36);
          g.fillRect(96, 0, 34, 128);
          g.fillStyle = '#fff';
          g.fillRect(0, 60, 256, 5);
        }),
      }),
    ),
  );
  ballM.castShadow = true;
  // drawn only where something is in front of the ball, so it is never lost behind the runner
  const seen = (r, color, opacity, order) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(r, 16, 10),
      new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth }),
    );
    m.renderOrder = order;
    return m;
  };
  ghost = new THREE.Group();
  ghost.add(seen(0.066, 0x1b1430, 0.75, 6), seen(0.05, 0xe4f53c, 1, 7));
  ballM.add(ghost);
  scene.add(ballM);
  ballLook();
  blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.075, 20),
    new THREE.MeshBasicMaterial({ color: 0x2a1c30, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  scene.add(blob);
  const ringOf = (a, b, c, o) =>
    new THREE.Mesh(
      new THREE.RingGeometry(a, b, 40),
      new THREE.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: o,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
  spot = ringOf(0.19, 0.245, 0xffcf33, 0.95);
  spot.add(ringOf(0, 0.055, 0xffcf33, 0.95));
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.02;
  scene.add(spot);
  duelBuild(scene, spot);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
  tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(40 * 4), 4));
  const ix = [];
  for (let i = 0; i < 19; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  tg.setIndex(ix);
  trail = new THREE.Mesh(
    tg,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
    }),
  );
  trail.frustumCulled = false;
  trail.p = [];
  trail.old = [];
  scene.add(trail);
  // stumps on bricks, both ends
  const mk = (x, y, z, bail) => {
    const g = stump(bail);
    g.position.set(x, y, z);
    g.home = g.position.clone();
    g.v = V();
    g.r = V();
    g.bail = bail;
    scene.add(g);
    return g;
  };
  for (const [L, z] of [
    [stumps, 0],
    [farS, -17],
  ]) {
    for (const x of [-0.105, 0, 0.105]) L.push(mk(x, 0.39, z));
    for (const x of [-0.052, 0.052]) L.push(mk(x, 0.755, z, 1));
  }
  const H = new Heap();
  for (const z of [0, -17]) for (const x of [-0.16, 0, 0.16]) H.box(0.15, 0.08, 0.11, x ? '#b5533c' : '#c9674e', x, 0.04, z);
  scene.add(H.mesh());
  const face = (t) =>
    canvasTex(256, 256, (g) => {
      g.fillStyle = '#f0c34a';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#8f6418';
      g.lineWidth = 10;
      g.beginPath();
      g.arc(128, 128, 108, 0, 7);
      g.stroke();
      g.fillStyle = '#6b4710';
      g.textAlign = 'center';
      g.font = '800 56px "Baloo Thambi 2",sans-serif';
      g.fillText(t, 128, 148);
    });
  coin = new THREE.Group();
  const cy = ink(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.035, 36), toon(0xd9a534)));
  coin.add(cy);
  for (const [t, s] of [
    ['HEADS', 1],
    ['TAILS', -1],
  ]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.25, 36), toon(0xffffff, { map: face(t) }));
    m.position.y = s * 0.019;
    m.rotation.x = (-s * Math.PI) / 2;
    coin.add(m);
  }
  coin.traverse((m) => (m.castShadow = true));
  scene.add(coin);
  bonusM = new THREE.Mesh(
    new THREE.CircleGeometry(0.8, 36),
    new THREE.MeshBasicMaterial({
      map: canvasTex(256, 256, (g) => {
        for (const [q, c] of [
          [126, '#fffaeb'],
          [108, '#c7432e'],
          [84, '#fffaeb'],
          [62, '#ffcf33'],
        ]) {
          g.fillStyle = c;
          g.beginPath();
          g.arc(128, 128, q, 0, 7);
          g.fill();
        }
        g.fillStyle = '#241a45';
        g.textAlign = 'center';
        g.font = '800 84px "Baloo Thambi 2",sans-serif';
        g.fillText('+4', 128, 158);
      }),
      transparent: true,
    }),
  );
  scene.add(bonusM);
}
// ---------- places ----------
const placeSnd = new PlaceSound(snd);
let halo = null;
// at night the ball is lit from inside and has a soft glow round it
function ballLook() {
  const on = !!world.art.glow,
    m = ballM.material;
  if (!on && !halo) return;
  m.emissiveMap = on ? m.map : null;
  m.emissive.set(on ? 0xffffff : 0);
  m.emissiveIntensity = 0.75;
  m.needsUpdate = true;
  if (!halo) {
    halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        color: 0xd9ee4a,
        opacity: 0.5,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        map: canvasTex(64, 64, (g) => {
          const k = g.createRadialGradient(32, 32, 4, 32, 32, 32);
          k.addColorStop(0, '#fffc');
          k.addColorStop(1, '#fff0');
          g.fillStyle = k;
          g.fillRect(0, 0, 64, 64);
        }),
      }),
    );
    halo.scale.setScalar(0.36);
    ballM.add(halo);
  }
  halo.visible = on;
}
// swap the place being played: the old one is thrown away before the new one is built
function goPlace(id) {
  if (!world || PLACE.id === id) return;
  world.dispose();
  usePlace(PLACES[id]);
  world = new World(scene);
  life.place(world);
  ballLook();
  for (const m of men) m.at = null;
  gfx.warm(scene, cam, world);
}
function wishPlace(k) {
  placeWish = k === 'any' ? 'any' : placeOk(k);
  save('gullyPlace', placeWish);
  PlacePick.show();
  menuRule();
  snd.start();
  snd.click();
  // the menu shows the place you picked, once the button has had a chance to light up
  if (ph === 'menu' && placeWish !== 'any') setTimeout(() => ph === 'menu' && placeWish === k && goPlace(k), 40);
}
const menuRule = () => ($('#mrule').textContent = PLACES[placeWish === 'any' ? 'street' : placeWish].rule);
function placeTick() {
  placeSnd.tick(PLACE.id);
  if (world.cut > 0) lightsOut = true;
  if (lightsOut && (ph !== 'wait' || !(world.cut > 0))) {
    // back on, and always before the ball is
    lightsOut = false;
    world.cut = 0;
    placeSnd.cut(true);
  }
}
let lightsOut = false;
// the ball has gone over a low wall: look down after it if it went over the side
function goneOver(e) {
  if (!e.s || e.top || ball.phase !== 'hit') return;
  const v = ball.b.v;
  let x = e.x,
    y = e.y,
    z = e.z,
    vx = v.x,
    vy = v.y,
    vz = v.z;
  while (y > PLACE.drop) {
    vy -= 9.8 / 60;
    x += vx / 60;
    y += vy / 60;
    z += vz / 60;
    if (Math.abs(x) > HALF + 3.6 && x * vx > 0) {
      vx *= -0.15;
      vz *= 0.25;
    }
  }
  life.below(x + e.s * 0.55, z - 0.45);
  cut = { p: V(e.s * (HALF + 1.1), PLACE.drop + 2.5, z + 4.8), l: V(x, PLACE.drop + 2.1, z), t: -0.3, f: 48, low: 1 };
}
function landedBelow() {
  ball.fell = true;
  if (ball.low > 0) return;
  placeSnd.crash();
  if (life.bl) life.belowHit(FALL.side[(Math.random() * FALL.side.length) | 0]);
  else if (ball.b.p.z < ENDZ)
    life.say(FALL.front[(Math.random() * FALL.front.length) | 0], V(clamp(ball.b.p.x, -3, 3), 1.3, ENDZ), 2, 'uncle');
}
function resetStumps() {
  for (const s of [...stumps, ...farS]) {
    s.position.copy(s.home);
    s.rotation.set(0, 0, 0);
    s.fly = 0;
  }
}
function blast(e) {
  (e.far ? farS : stumps).forEach((s, i) => {
    const near = Math.max(0.25, 1 - Math.abs(s.home.x - e.x) * 4.5),
      h = e.y;
    s.fly = 1;
    s.v.set(
      (s.home.x - e.x) * 9 + e.vx * 0.2 + (Math.random() - 0.5) * 1.4,
      s.bail ? 3 + Math.random() * 2.6 : 1.5 + near * 2.6 + Math.random() * 0.8,
      e.vz * (s.bail ? 0.13 : 0.23) * near + 0.4,
    );
    s.r.set((h > 0.36 ? 1 : -1) * (6 + near * 12) * (s.bail ? 1.5 : 1), (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 9);
  });
}
// a run-out is seen from behind the stumps, with the runner coming in, from whichever side has nobody standing in the way
function runOutCam(far) {
  const s = far ? -1 : 1,
    z = far ? -17 : 0,
    all = T2 ? T2.cast() : [...batter, ...men],
    l = V(-0.42, 0.75, z - s * 1.6);
  let best = null,
    room = -1;
  for (const [x, y] of [[1.15, 0.62], [-1.5, 0.62], [0.5, 0.8], [1.9, 0.8], [0.8, 2]]) {
    const p = V(x, y, z + s * 2.9);
    let r = 9;
    for (const m of all) {
      if (!m.g.visible) continue;
      const c = m.chest.position,
        k = clamp(((c.x - p.x) * (l.x - p.x) + (c.z - p.z) * (l.z - p.z)) / ((l.x - p.x) ** 2 + (l.z - p.z) ** 2), 0, 0.55); // from the camera to just in front of the stumps
      r = Math.min(r, Math.hypot(c.x - lerp(p.x, l.x, k), c.z - lerp(p.z, l.z, k)));
    }
    if (r > 0.9) return { p, l, t: 0, f: 46 };
    if (r > room) {
      room = r;
      best = p;
    }
  }
  return { p: best, l, t: 0, f: 46 };
}
function stepStumps(dt) {
  for (const L of [stumps, farS])
    for (const s of L)
      if (s.fly) {
        s.v.y -= 9.81 * dt;
        s.position.addScaledVector(s.v, dt);
        s.rotation.x += s.r.x * dt;
        s.rotation.z += s.r.z * dt;
        s.rotation.y += s.r.y * dt;
        const len = s.bail ? 0.03 : 0.35 * Math.abs(Math.cos(s.rotation.x) * Math.cos(s.rotation.z)) + 0.022;
        if (s.position.y < len) {
          s.position.y = len;
          if (s.v.y < -0.5) s.v.y *= -0.32;
          else s.v.y = 0;
          s.v.x *= 0.72;
          s.v.z *= 0.72;
          s.r.multiplyScalar(0.62);
          if (!s.bail && Math.abs(s.v.y) < 0.4) {
            const to = Math.round(s.rotation.x / Math.PI - 0.5) * Math.PI + Math.PI / 2;
            s.rotation.x += (to - s.rotation.x) * Math.min(1, dt * 11);
            s.r.x *= 0.8;
          }
        }
        if (s.position.z > 5) {
          s.position.z = 5;
          s.v.z *= -0.3;
        }
      }
}

// ---------- match ----------
let G1 = null,
  me = 0,
  solo = true,
  level = +store('gullyLv', 0),
  overs = +store('gullyOvers', 1),
  best = +store('gullyBest', 1) === 3 ? 3 : 1,
  players = +store('gullyPlayers', 2) === 4 ? 4 : 2, // what 'Host a room' opens: 1v1 or 2v2
  series = new Series(),
  rivals = new Rivals(),
  awards = new Awards(),
  goals = new Goals(),
  talk,
  cup,
  kind = 0,
  field = 'Balanced',
  tossN = 0,
  toss = null;
let ph = 'menu',
  pt = 0,
  ball = null,
  ballNo = 0,
  acc = 0,
  scale = 1,
  stop = 0,
  slow = 0,
  rate = 1,
  remote = null,
  foeAim = { x: 0, y: 0.6 },
  aim = { x: 0, y: 0.6 },
  shown = { x: 0, y: 0.6 },
  steer = 0,
  run = null,
  foeRdy = -1,
  myRdy = -1,
  late = null,
  botPlan = null,
  shake = 0,
  cut = null,
  relT = 0,
  holdB = null,
  paused = false,
  wide = 0,
  deadT = 0,
  env = {},
  goQ = [],
  lastRes = null,
  lastBig = false,
  CH = null,
  trialUsed = [0, 0],
  inbox = {},
  heldMsgs = [], // a friend's run-up or ball that came in while this screen was still paused
  stepA = 0;
let names = ['You', 'Computer'];
const other = (i) => 1 - i,
  batSide = () => (G1.inn % 2 ? other(G1.first) : G1.first),
  iBat = () => !!G1 && (T2 ? T2.is('st') : batSide() === me),
  cur = () => G1.inns[G1.inn],
  lim = () => (G1.inn < 2 ? { b: G1.overs * 6, w: 3 } : { b: 1, w: 1 }),
  send = (m) => {
    if (!solo) net.tx(T2 ? T2.stamp(m) : m);
  };
const show = (id, v) => {
    $(id).hidden = !v;
  },
  page = (s) => {
    document.body.dataset.s = s;
    $('#menu').style.display = s === 'menu' ? '' : 'none';
  };
function toMenu(stay) {
  if (!stay) {
    talk.clear();
    net.leave();
    if (T2) T2.quit();
  }
  ask = foeAsk = false;
  talk.clear();
  cut = null;
  ph = 'menu';
  G1 = null;
  ball = null;
  toss = null;
  for (const i of ['#lobby', '#toss', '#set', '#over']) show(i, false);
  paused = false;
  foeHold = sent = false;
  back = 0;
  page('menu');
  goals.drop();
  goals.draw();
  $('#goal').className = '';
  holdUI();
  document.body.classList.remove('aim', 'bowl', 'bat', 'running');
  $('#err').textContent = '';
  world.mend();
  resetStumps();
  life.scoldOff();
  life.chaseOff();
  life.cancel();
  life.hideCow();
  CH = null;
  show('#chase', false);
  show('#trial', false);
  bonusM.visible = false;
}
function onReady() {
  solo = false;
  ask = foeAsk = false;
  foeHold = sent = false;
  setTimeout(syncHold, 0);
  me = net.isHost ? 0 : 1;
  if (net.foe === 'Player') net.foe = 'Your friend'; // they left the name box empty
  names = net.isHost ? ['You', net.foe] : [net.foe, 'You'];
  show('#lobby', false);
  tossN = 0;
  series.begin(best);
  rivals.meet();
  send(rivals.hello());
  if (net.isHost) {
    hostToss();
  }
}
const newSeed = () => (Math.random() * 1e9) | 0;
function hostToss() {
  if (T2) T2.beforeToss();
  const s = newSeed();
  const p = PlacePick.next();
  series.roll(best);
  const c = series.call ?? 1 - (tossN % 2);
  send({ k: 'cfg', o: overs, s, c, p, ...(T2 ? { lv: level } : null), ...series.wire() });
  series.call = c;
  startToss(overs, s, p);
}
function startToss(o, seed = newSeed(), place = PlacePick.next()) {
  goPlace(place);
  if (T2) T2.newToss();
  $('#rule').textContent = 'House rule: ' + PLACE.rule;
  awards.reset();
  goals.drop();
  talk.clear();
  trialUsed = [0, 0];
  foeRdy = myRdy = -1;
  /* reset here, not later: the friend's first 'ready' can arrive before our own */ cut = holdB = run = null;
  CH = null;
  show('#chase', false);
  show('#trial', false);
  page('play');
  $('#hud').style.visibility = 'hidden';
  show('#over', false);
  G1 = null;
  ball = null;
  ph = 'toss';
  world.mend();
  resetStumps();
  life.scoldOff();
  life.chaseOff();
  life.cancel();
  document.body.classList.remove('aim', 'bowl', 'bat', 'running');
  toss = { o, seed, t: 0, caller: series.call ?? (solo ? 0 : 1 - (tossN % 2)), st: 'up', res: null };
  tossN++;
  snd.coin();
  const T = toss;
  tossTop();
  if (solo && toss.caller !== me)
    setTimeout(() => {
      if (toss === T) call(Math.random() < 0.5 ? 'H' : 'T');
    }, 1500);
  tossAsk();
}
function tossAsk() {
  const mine = leads(toss.caller);
  tossUI(
    (series.played ? (toss.caller === me ? 'You lost the last one. ' : names[toss.caller] + ' lost the last one. ') : '') +
      (mine ? 'Coin is up. Call it!' : who(toss.caller) + ' is calling'),
    mine
      ? [
          ['Heads', () => call('H')],
          ['Tails', () => call('T')],
        ]
      : [],
  );
}
// series and running score, above the toss
function tossTop() {
  const S = series,
    n = [names[me], names[other(me)]],
    L = rivals.line(n);
  $('#ts').textContent =
    (S.n > 1 ? `Best of 3, match ${S.played + 1}` + (S.played ? ': ' + S.long(names) : '') + '\n' : '') +
    (L && 'All matches: ' + L);
}
const SAY = { 'Bat first': 'Set a score', 'Bowl first': 'Then chase it' };
function tossUI(t, b) {
  show('#toss', true);
  $('#tt').textContent = t;
  const r = $('#tb');
  r.replaceChildren(
    ...b.map(([n, f]) => {
      const e = document.createElement('button');
      e.textContent = n;
      if (SAY[n]) e.dataset.say = SAY[n];
      e.onclick = () => {
        snd.click();
        f();
      };
      return e;
    }),
  );
  r.hidden = !b.length;
}
function call(c) {
  if (!toss || toss.call) return;
  toss.call = c;
  send({ k: 'call', c });
  tossUI(who(toss.caller) + (names[toss.caller] === 'You' ? ' called ' : ' called ') + (c === 'H' ? 'heads' : 'tails'), []);
  if (solo || net.isHost) flip(Math.random() < 0.5 ? 'H' : 'T');
}
function flip(r) {
  if (!toss) return;
  if (!solo && net.isHost) send({ k: 'res', r });
  toss.res = r;
  toss.st = 'down';
  toss.t = 0;
  toss.win = toss.call === r ? toss.caller : other(toss.caller);
}
function landed() {
  toss.st = 'pick';
  const w = toss.win,
    f = toss.res === 'H' ? 'Heads. ' : 'Tails. ';
  if (leads(w))
    tossUI(f + 'You won the toss', [
      ['Bat first', () => pick('bat')],
      ['Bowl first', () => pick('bowl')],
    ]);
  else {
    tossUI(f + who(w) + ' won the toss', []);
    const T = toss;
    if (solo)
      setTimeout(() => {
        if (ph === 'toss' && toss === T) pick(Math.random() < 0.5 ? 'bat' : 'bowl', 1);
      }, 1300);
  }
}
let picked = null; // the latest choice, so a timer left over from an older toss does nothing
function pick(c, far) {
  const w = toss.win,
    first = c === 'bat' ? w : other(w);
  if (!far) send({ k: 'pick', c });
  tossUI(who(w) + (w === me && names[w] === 'You' ? ' chose to ' : ' chose to ') + c, []);
  const o = toss.o,
    seed = toss.seed,
    mark = (picked = {});
  toss = null;
  setTimeout(
    () => {
      if (ph === 'toss' && !toss && picked === mark) {
        show('#toss', false);
        $('#hud').style.visibility = '';
        G1 = { first, seed, overs: o, inn: -1, inns: [] };
        ballNo = 0;
        nextInns();
      }
    },
    solo ? 500 : 800,
  );
}
// what this innings is about, in one line
function innsText() {
  if (G1.inn > 1) return 'Tied! One ball each';
  const b = lim().b,
    n = G1.inn ? G1.inns[G1.inn - 1].r + 1 : 0;
  // in a chase the box at the top already says how many are needed
  if (n) return bats() ? 'Chase it down' : `Don't let them get to ${n}`;
  return bats() ? `Score as many as you can in ${b} balls` : `Keep the score down for ${b} balls`;
}
function nextInns() {
  lastBig = false;
  HIST = [];
  LAST = null;
  REP = 0;
  fresh = true;
  G1.inn++;
  G1.inns.push({ r: 0, w: 0, b: 0, log: [] });
  if (T2) T2.inns();
  banner(iBat() ? 'You bat' : 'You bowl', innsText(), 0);
  newBall(2.2);
}
function newBall(wait = 0) {
  if (T2) T2.newBall();
  if (touch) mouse.set(0, iBat() ? 0 : -0.3);
  ballNo++;
  $('#tag').className = '';
  ball = null;
  late = null;
  run = null;
  remote = null;
  holdB = null;
  cut = null;
  stop = slow = 0;
  FEEL.reset();
  scale = 1;
  duelReset();
  ph = 'wait';
  pt = -wait;
  botPlan = null;
  trail.p.length = 0;
  resetStumps();
  life.nbOff();
  world.mend();
  life.scoldOff();
  life.chaseOff();
  life.cancel();
  goalUp();
  kinds();
  goQ = [];
  inbox = {};
  heldMsgs = [];
  lastRes = null;
  CH = null;
  show('#chase', false);
  show('#trial', false);
  env = envOf(G1.seed, G1.inn, Math.floor(cur().b / 6));
  {
    const q = env.bonus;
    bonusM.visible = true;
    bonusM.position.set(q.s * (HALF - 0.07), q.y, q.z);
    bonusM.rotation.y = (-q.s * Math.PI) / 2;
    bonusM.scale.setScalar(q.r / 0.8);
    if (env.cow) life.setCow(env.cow.z, env.cow.x);
    else life.hideCow();
  }
  if (PLACE.id === 'night' && ballNo > 2 && rngOf(G1.seed + ballNo * 71)() < 0.1) {
    // a power cut, both players see the same one, over before the next ball
    pt = Math.min(pt, -2.2);
    world.cut = 1.7;
    placeSnd.cut();
    banner('Power cut!', '', 0);
  } else if (ballNo > 1 && life.between()) pt = Math.min(pt, -1.5);
  if (T2 ? T2.host && cpuCatch() : solo && iBat()) {
    const k = Object.keys(FIELDS);
    field = k[Math.floor((ballNo + tossN) / 3) % 3];
    kinds();
  }
  men.forEach((m, i) => {
    m.at = { x: FIELDS[field][i][0], z: FIELDS[field][i][1] };
  });
  hud();
  myRdy = ballNo;
  send({ k: 'rdy', i: ballNo });
}
function kinds() {
  for (const b of $('#kind').children) b.setAttribute('aria-pressed', +b.dataset.v === kind);
  duelKinds();
  $('#fld span').textContent = field;
}
function startRun(spin = iBowl() && kind > 3) {
  if (held()) return;
  const plan = cpuBowls() ? duelBall(lv(), HIST, lastBig) : null;
  run = { t: 0, rel: 0, u: null, say: '', plan, len: RUNLEN(plan ? plan.spin > 0 : spin) };
  ph = 'run';
  if (iBowl() || cpuBowls()) send({ k: 'run', f: field, s: (plan ? plan.spin > 0 : spin) ? 1 : 0 });
}
function release(d, far) {
  // the arm comes over first; what was picked goes to the friend now, so the trip is hidden by it
  if (ph !== 'run' || run.load) return;
  run.load = { d, t: run.t };
  if (iBowl() || cpuBowls()) send({ k: 'del', d });
}
function letFly(d) {
  d.rx = 0.45;
  ball = new Ball(d, FIELDS[field], env);
  if (T2) ball.both = true; // two batters running: both ends are worth a throw
  duelGo(ball, iBat(), easy());
  life.cancel();
  ball.see = foresee(d);
  ph = 'live';
  acc = 0;
  run.rel = run.t;
  relT = 0;
  trail.p.length = 0;
  rate = 1;
  if (!iBat()) {
    if (!decides()) {
      ball.remote = true;
      const g = clamp(lagOf('rate'), 20, T2 ? 600 : 420) / 1000 + 0.13;
      rate = ball.see.t / (ball.see.t + g);
    } else {
      const s = duelSwing(d, lv(), HIST, REP);
      botPlan = s;
    }
  }
  snd.whoosh(d.pace);
  if (!bats()) {
    const k = !d.k && Math.abs(d.curl) > 0.3 ? (d.curl < 0 ? 'In swing' : 'Out swing') : d.k ? BALLS[d.k].n : 'Straight';
    tag(`${k}, ${Math.round(d.pace * 3.6)} km/h` + (run.note ? '\n' + run.note : ''));
  } else if (DU.again) tag('Same ball again');
}
// on a phone, bringing the bat across to one side of the ball sends it that way
const touchSteer = (o, loft) => clamp((o - Math.sign(o) * Math.min(0.06, Math.abs(o))) / 0.32, -1, 1) * (loft ? 0.8 : 1);
function swing(loft) {
  if (held()) return;
  if (ph === 'chase' || (ball && ball.phase === 'hit')) {
    if (ph === 'chase' || ball.after > RUNAT) doRun(); // a nervous second click is not a call for a run
    return;
  }
  if (ph !== 'live' || !iBat() || !ball || ball.swing) return; // a click always swings the bat, even when the ball has gone: then it is plainly too late
  const f = helpTo(ball.see, DU.decoy, aim, ball.pitched ? ball.t - DU.pt : -1),
    n = Math.hypot(aim.x - f.x, aim.y - f.y),
    off = clamp((Math.abs(aim.x - f.x) - 0.35) / 0.6, 0, 1),
    // how far the bat reaches across to the ball by itself: a lot when it is close, less when it is well off.
    // On Easy nearly all the way from anywhere, for those who never move the mouse or finger
    // On Medium and against friends about two thirds of the way from far off, on Hard a third
    mild = gentle(),
    k = easy() ? lerp(0.92, 0.89, off) : touch ? (n < 0.9 ? (mild ? 0.82 : 0.75) : mild ? 0.6 : 0.35) : mild ? lerp(0.85, 0.65, off) : lerp(0.75, 0.3, off),
    // up and down it finds most of the way with a mouse. A ball far up the street looks high on the screen, so whoever
    // follows it with the mouse has the bat much too high, through no fault of their own
    ky = easy() ? 0.92 : touch ? k : mild ? 0.86 : 0.8,
    best = ball.see.t - TC, // the perfect moment for the swing to start
    late = ball.t - HEAD - best, // seconds after it, less than 0 for early
    s = {
      x0: shown.x,
      y0: shown.y,
      x: lerp(aim.x, f.x, touch ? Math.max(k, n < 0.6 ? 0.9 : 0) : k),
      y: lerp(aim.y, f.y, ky),
      // a click a little early or late is moved towards the perfect moment: most of the way on Easy, part of the way
      // on Medium and against friends, not at all on Hard. Wild ones still miss
      t: late > -GREEN() - 0.06 && late < 0.09 ? best + late * (easy() ? 0.4 : mild ? 0.42 : 1) : ball.t - HEAD,
      h: HEAD,
      loft: !!loft,
    };
  s.steer = touch ? touchSteer(aim.x - f.x, loft) : steer;
  ball.setSwing(s);
  send({ k: 'sw', s });
}
// seconds after the hit from which a click calls a run. "RUN!" shows from the same moment, never before
const RUNAT = 0.2;
// a run called just before the ball is hit, or in the first instant after it, still counts:
// owed is that ball, until the batter can set off
let early = 0,
  owed = null;
function doRun() {
  if (held()) return;
  if (ph === 'chase') {
    tapRun();
    return;
  }
  if (T2) {
    T2.press();
    return;
  }
  if (ph === 'live' && ball && iBat()) {
    if (ball.phase === 'bowl') early = performance.now();
    else if (ball.go()) send({ k: 'go', n: ball.n });
    else if (!ball.leg && ball.after < 0.12) owed = ball;
  }
}
let noRun = 0;
function finish(res) {
  if (ph !== 'live') return;
  ph = 'dead';
  lastRes = res;
  lastBig = res.runs > 3;
  if (iBat() && ball && !ball.hitInfo) tag([whyMissed(), ball.d.k ? `It was a${ball.d.k === 5 ? 'n' : ''} ` + BALLS[ball.d.k].n.toLowerCase() + (ball.d.k === 3 ? ' ball' : '') : ''].filter(Boolean).join('\n'));
  // a hit that nobody ran for looks like nothing happened, so say so
  else if (!res.out && !res.wide && !res.runs) tag(iBat() && !ball.hitInfo.block && noRun++ < 3 ? 'No run\n' + (touch ? 'Tap RUN' : 'Click') + ' after a hit to score' : 'No run');
  const S = cur();
  if (res.wide) {
    S.r++;
    S.log.push('wd');
  } else {
    S.b++;
    S.r += res.runs;
    if (res.out) S.w++;
    S.log.push(res.out ? 'W' : res.runs);
  }
  talk.react(res);
  awards.ball(batSide(), res);
  if (!T2) goals.ball(iBat(), res);
  const big = res.how === 'over the wall' || res.how === 'boundary',
    mine = bats();
  deadT = res.how === 'over the side' ? 3.6 : res.out ? 2.3 : big ? 2.4 : res.wide ? 1 : res.runs ? 1 : 0.8;
  if (replay.judge(res)) deadT = Math.min(deadT, 1.9);
  pt = 0;
  if (ball && ball.runs && (big || res.out)) $('#tag').className = ''; // '1 run' next to FOUR! reads like a mistake
  if (res.out) {
    const T = {
      bowled: 'BOWLED!',
      'played on': 'BOWLED!',
      caught: 'CAUGHT!',
      'run out': 'RUN OUT!',
      'on the roof': 'OUT!',
      'broke a window': 'OUT!',
    };
    banner(
      T[res.how] || 'OUT!',
      res.how === 'played on'
        ? 'Off the bat and into the stumps'
        : res.how === 'on the roof'
          ? 'Ball is on the roof'
          : res.how === 'broke a window'
            ? 'Aunty is coming!'
            : res.how === 'over the side'
              ? ball.low > 0
                ? 'Nobody can climb up there'
                : 'Ball is gone, lost in the street'
              : res.how === 'run out' && res.runs
                ? `${res.runs} ${res.runs === 1 ? 'run' : 'runs'} counted`
                : '',
      1,
    );
    if (!mine || solo) snd.drums(0);
    life.on(res.how === 'on the roof' ? 'roof' : 'out');
  } else if (big) {
    const six = res.runs === 6 || res.runs === 12;
    banner(six ? 'SIX!' : 'FOUR!', res.dbl ? `Hit the target! ${res.runs} runs` : '', 0);
    snd.drums(six);
    life.on(six ? 'six' : 'four');
  } else if (res.dbl) banner(res.runs + ' runs', 'Hit the target', 0, 1);
  else if (res.wide) banner('Wide', res.how === 'too high' ? 'Over head height' : '', 0);
  else if (res.runs) banner(res.runs === 1 ? '1 run' : res.runs + ' runs', '', 0, 1);
  if (T2) T2.scored(res);
  hud();
}
// after a wicket: aunty's chase if a window broke, then the batter may call it a trial ball, once a match
function post() {
  if (replay.start()) return;
  const R = lastRes,
    bat = bats();
  if (R && R.out) {
    if (R.how === 'broke a window' && !CH) {
      life.scoldOff();
      cut = null;
      ph = 'chase';
      pt = 0;
      CH = { lead: 0.55, t: 0, end: 0, sent: 0, bot: 4.2 + Math.random() * 2.4 };
      life.chaseStart(ball.broken ?? 0, batter[batSide()]);
      show('#chase', true);
      $('#chase p').textContent = bat
        ? touch
          ? 'Tap RUN fast!'
          : 'Run! Click or tap Space fast'
        : names[batSide()] + ' is running from aunty';
      return;
    }
    const won = G1.inn === 1 && cur().r > G1.inns[0].r; // a run-out after the winning run: nothing left to undo
    if (!trialUsed[batSide()] && G1.inn < 2 && !R.asked && !won) {
      R.asked = 1;
      ph = 'trial';
      pt = 0;
      if (chooses()) {
        show('#trial', true);
      } else banner('', names[batSide()] + ' may call trial ball', 0);
      return;
    }
  }
  after();
}
function tapRun() {
  if (T2) {
    T2.tap();
    return;
  }
  if (CH && !CH.end && iBat()) {
    CH.lead = Math.min(1, CH.lead + 0.075);
    snd.step(0.8, 0);
  }
}
function chaseTick(dt) {
  const C = CH,
    bat = decides();
  C.t += dt;
  if (!C.end) {
    if (bat) {
      if (cpuBats() && !(T2 && T2.human(T2.R.ru))) C.lead = Math.min(1, C.lead + 0.075 * C.bot * dt);
      C.lead -= dt * (0.27 + C.t * 0.035);
      if (!solo && C.t - C.sent > 0.12) {
        C.sent = C.t;
        send({ k: 'lead', v: +C.lead.toFixed(3) });
      }
      if (C.lead <= 0 || C.t > 5) {
        const c = C.lead <= 0;
        send({ k: 'cend', c });
        chaseOver(c);
      }
    } else {
      C.lead += ((inbox.lead ?? 0.55) - C.lead) * Math.min(1, dt * 9);
      if (inbox.cend !== undefined) chaseOver(inbox.cend);
      else if (C.t > 14) chaseOver(false);
    }
  }
  C.view = life.chaseTick(dt, clamp(C.lead, 0, 1));
  $('#chase i').style.width = clamp(C.lead, 0, 1) * 100 + '%';
  if (C.end && C.t - C.end > 3) {
    life.chaseOff();
    show('#chase', false);
    post();
  }
}
function chaseOver(c) {
  CH.end = CH.t;
  life.chaseEnd(c);
  awards.chase(batSide(), c);
  if (!T2 && iBat() && !c) goals.wait.push('aunty');
  if (c) {
    const S = cur(),
      n = Math.min(2, S.r);
    S.r -= n;
    CH.took = n;
    banner('CAUGHT!', n ? `Aunty takes ${n} ${n === 1 ? 'run' : 'runs'} away` : 'By the ear', 1);
  } else banner('ESCAPED!', 'Aunty will remember this', 0);
  hud();
}
function trialAns(y) {
  show('#trial', false);
  if (ph !== 'trial') return;
  if (chooses() || cpuTrial()) send({ k: 'trial', y });
  if (y && T2) T2.nx = 0;
  if (!y) {
    after();
    return;
  }
  const S = cur();
  trialUsed[batSide()] = 1;
  awards.undo();
  goals.undo();
  S.w--;
  S.b--;
  S.r -= lastRes.runs - (CH?.took || 0); // the ball never happened, so aunty gives the runs back
  S.log.pop();
  S.log.push('TB');
  lastRes = null;
  banner('TRIAL BALL!', 'Not out. That was the only one', 0);
  snd.claps(1);
  hud();
  ph = 'dead';
  pt = 0;
  deadT = 1.7;
}
// the last ball stands, so whatever goal it finished is done: a small note at the side while nothing else is going on
function goalUp() {
  const L = T2 ? [] : goals.settle(null),
    e = $('#goal');
  e.className = '';
  if (!L.length) return;
  e.replaceChildren(...[L.length > 1 ? 'Goals done' : 'Goal done', ...L].map((t, i) => Object.assign(document.createElement(i ? 'span' : 'b'), { textContent: t })));
  void e.offsetWidth;
  e.className = 'on';
  life.keepOff([$('#big'), $('#sub'), e], 3);
  snd.claps(0.6);
}
function after() {
  const S = cur(),
    L = lim(),
    I = G1.inns,
    chase = G1.inn % 2 === 1,
    won = chase && S.r > I[G1.inn - 1].r;
  if (S.w >= L.w || S.b >= L.b || won) {
    if (chase) {
      if (S.r === I[G1.inn - 1].r) {
        nextInns();
        return;
      }
      gameOver();
      return;
    }
    nextInns();
    return;
  }
  newBall();
}
function gameOver() {
  ph = 'over';
  const I = G1.inns,
    n = G1.inn,
    w = I[n].r > I[n - 1].r ? batSide() : other(batSide()),
    S = I[n],
    mine = w === me;
  $('#oh').textContent = mine ? 'You won!' : names[w] + ' won';
  const by =
    n > 1
      ? `Shootout: ${names[batSide()]} ${I[n].r}, ${names[other(batSide())]} ${I[n - 1].r}.`
      : w === batSide()
        ? `Chased it down with ${3 - S.w} ${3 - S.w === 1 ? 'wicket' : 'wickets'} left.`
        : `By ${I[0].r - S.r} ${I[0].r - S.r === 1 ? 'run' : 'runs'}.`;
  $('#ot').replaceChildren(
    ...[0, 1].map((i) => {
      const p = i ? other(G1.first) : G1.first,
        e = document.createElement('p'),
        s = document.createElement('b');
      s.textContent = `${I[i].r}/${I[i].w}`;
      e.append(names[p] + ' ', s);
      if (p === w) e.className = 'w';
      return e;
    }),
    by,
  );
  series.end(w);
  {
    const n = [names[me], names[other(me)]],
      J = [me === G1.first ? 0 : 1, me === G1.first ? 1 : 0],
      L = (rivals.count(mine ? 0 : 1, [I[J[0]].r, I[J[1]].r], G1.seed), rivals.line(n));
    if (series.n > 1 && series.done) $('#oh').textContent = (mine ? 'You' : names[w]) + ' won the series!';
    $('#os').textContent = (series.n > 1 ? `Series: ${series.long(names)}\n` : '') + (L && 'All matches: ' + L);
    $('#or').textContent = rivals.bests(n);
    $('#aw').textContent = awards.line(names);
    goalCard(mine);
  }
  $('#again').textContent = series.next;
  $('#again').disabled = false;
  show('#move', solo || net.isHost);
  show('#places2', false);
  placeBtn();
  document.body.classList.remove('aim', 'bowl', 'bat', 'running');
  $('#need').hidden = true;
  if (T2) T2.over(w);
  startWin(w, mine, series.n > 1 && series.done);
}
// goals on the result card: what this match finished, and what to try next
function goalCard(mine) {
  const e = $('#gl');
  e.textContent = '';
  $('#goal').className = '';
  $('#over').classList.remove('goal');
  if (T2) return;
  const I = G1.inns[me === G1.first ? 0 : 1];
  if (mine) goals.won({ mine: I, vs: solo ? 'cpu' : 'friend', lv: level, place: PLACE.id });
  const L = goals.settle(I),
    n = goals.next;
  $('#over').classList.toggle('goal', L.length > 0);
  e.textContent = (L.length ? (L.length > 1 ? 'Goals done: ' : 'Goal done: ') + L.join(', ') + '\n' : '') + (n ? 'Next goal: ' + goals.text(n) : 'All goals done!');
}
// winner in the middle with the bat up, friends run in, fireworks behind; the result card comes after it
let WIN = null,
  party;
const WX = 0.1,
  WZ = -6.6;
function startWin(w, mine, big) {
  WIN = { w, mine, big, t: 0, beat: 0, card: false };
  cut = null;
  slow = stop = 0;
  const q = $('#sub');
  q.className = '';
  const b = $('#big');
  b.className = '';
  void b.offsetWidth;
  b.textContent = big ? (mine ? 'The cup is yours!' : names[w] + ' takes the cup!') : mine ? 'You won!' : names[w] + ' won!';
  b.className = 'win';
  document.body.classList.add('won');
  party.start(snd, WX, WZ, calm, big);
  snd.drums(1);
  snd.claps(1);
  snd.kids(mine ? 'cheer' : 'groan');
}
function endWin() {
  WIN = null;
  cup.visible = false;
  party.stop();
  for (const m of [...men, ...batter]) m.g.position.y = 0;
  $('#big').className = '';
  document.body.classList.remove('won');
}
function winTick(dt, now) {
  const W = WIN;
  W.t += dt;
  party.tick(dt);
  if (!W.card && W.t > 2.9) {
    W.card = true;
    show('#over', true);
  }
  if (W.t > W.beat + 1.7 && W.t < 7) {
    W.beat = W.t;
    snd.claps(0.7);
    if (W.mine) snd.kids('cheer');
  }
  const hop = (f, h, o = 0) => (calm ? 0 : Math.abs(Math.sin(now * f + o)) * h * clamp(W.t * 2, 0, 1)),
    A = batter[W.w],
    L = batter[other(W.w)],
    s = Math.sin(now * 5),
    y = hop(5, W.big ? 0.2 : 0.34),
    up = clamp((W.t - 0.5) / 0.7, 0, 1),
    lift = up * up * (3 - 2 * up),
    cy = lerp(1.02, 1.7, lift),
    cz = WZ + lerp(0.36, 0.14, lift);
  A.move(WX, WZ, 0.12, 0, dt, {
    stand: 1,
    hands: W.big
      ? [V(WX + 0.15, cy + 0.06, cz), V(WX - 0.15, cy + 0.06, cz)]
      : [V(WX + 0.4, 1.68, WZ + 0.06), V(WX - 0.46, 1.6 + 0.1 * s, WZ + 0.06)],
    elbow: [V(1, -0.3, 0), V(-1, -0.3, 0)],
    look: V(WX, 2, WZ + 4),
    grip: V(0.3 + 0.12 * s, 1, 0.12).normalize(),
    hold: W.big ? 0 : 1,
  });
  A.g.position.y = y;
  const H = A.arm[0][2].position;
  bat.visible = !W.big;
  cup.visible = !!W.big;
  cup.position.set(WX, cy + y, cz);
  cup.rotation.y = Math.sin(now * 1.7) * 0.35;
  setBat(bat, { h: V(H.x, H.y + y, H.z), d: V(0.3 + 0.12 * s, 1, 0.12).normalize(), n: V(0, -0.1, 1).normalize() });
  // on the left: the result card covers the right
  L.move(-1.85, WZ + 0.55, 0.35, 0, dt, {
    stand: 1,
    lean: 0.16,
    crouch: 0.08,
    // both hands on top of the head, elbows out
    hands: [V(-1.66, 1.55, WZ + 0.75), V(-1.97, 1.55, WZ + 0.65)],
    elbow: [V(1, 0.3, 0.1), V(-1, 0.3, 0.1)],
    look: V(-1.4, 0.1, WZ + 2.4),
  });
  L.g.position.y = 0;
  men.forEach((m, i) => {
    m.g.visible = true;
    const a = [
        [-1.15, -0.35],
        [1.05, -1],
        [-0.75, -1.5],
      ][i % 3],
      x = WX + a[0],
      z = WZ + a[1];
    m.cx ??= x;
    m.cz ??= z - 8;
    if (!W['s' + i]) {
      W['s' + i] = 1;
      const d = Math.hypot(m.cx - x, m.cz - z);
      if (d > 8) {
        m.cx = x + ((m.cx - x) * 8) / d;
        m.cz = z + ((m.cz - z) * 8) / d;
      }
    }
    const dx = x - m.cx,
      dz = z - m.cz,
      d = Math.hypot(dx, dz),
      st = Math.min(d, dt * 6);
    if (d > 0.04) {
      m.cx += (dx / d) * st;
      m.cz += (dz / d) * st;
      m.g.position.y = 0;
      m.move(m.cx, m.cz, Math.atan2(dx, dz), 6, dt, {});
    } else {
      const k = Math.sin(now * 6 + i * 2);
      m.move(x, z, -a[0] * 0.35, 0, dt, {
        stand: 1,
        hands: [V(x + 0.46, 1.62 - 0.1 * k, z + 0.06), V(x - 0.46, 1.62 + 0.1 * k, z + 0.06)],
        elbow: [V(1, -0.3, 0), V(-1, -0.3, 0)],
        look: V(WX, 1.9, WZ + 2),
      });
      m.g.position.y = hop(5.6, 0.26, i * 1.3);
    }
  });
  if (T2) T2.cheer(dt, now, hop);
}
let ask = false,
  foeAsk = false;
function again() {
  if (T2) {
    T2.again();
    return;
  }
  if (solo) {
    series.roll(best);
    startToss(overs);
    return;
  }
  ask = true;
  send({ k: 'again' });
  $('#again').textContent = 'Waiting for ' + net.foe;
  $('#again').disabled = true;
  both();
}
function both() {
  if (ask && foeAsk && net.isHost) {
    ask = foeAsk = false;
    hostToss();
  }
}
const num = (o, ...k) => o && typeof o === 'object' && k.every((q) => Number.isFinite(o[q]));
// ---------- pausing for both ----------
// either player leaving the window or opening the menu stops the match on both screens; it restarts after a short count
let away = false,
  foeHold = false,
  sent = false,
  back = 0,
  gc = 0;
const inMatch = () => !!(G1 || toss) && ph !== 'over' && ph !== 'menu',
  held = () => inMatch() && (waits() || back > 0);
function syncHold() {
  const h = paused || away;
  if (h !== sent && !solo && net.live) {
    sent = h;
    send({ k: 'hold', v: h });
  }
  if (inMatch() && !(T2 && T2.seats[T2.my].st === 2)) back = 1.5;
  holdUI();
}
function setAway(v) {
  if (v === away) return;
  away = v;
  if (v && run && run.u === null && !run.rel && iBowl()) run.u = 0.55;
  /* the bowler left in the run-up: it goes on with a plain good one */ syncHold();
}
let holdWas = '';
function holdUI() {
  const on = held() && !paused,
    t = !on
      ? ''
      : T2
        ? T2.holdText()
        : away
          ? 'Paused|' + (touch ? 'Tap' : 'Click') + ' here to carry on'
          : foeHold
            ? names[other(me)] + ' stepped away|Paused until they are back'
            : 'Get ready|';
  if (t !== holdWas) {
    holdWas = t;
    const [a, b] = t.split('|');
    $('#hold').hidden = !on;
    if (on) {
      $('#hold b').textContent = a;
      $('#hold span').textContent = b;
    }
  }
  const T = away && !solo && inMatch() ? (T2 ? 'Your friends are waiting' : names[other(me)] + ' is waiting') : 'Gully Cricket';
  if (document.title !== T) document.title = T;
}
addEventListener('blur', () => setAway(true));
addEventListener('focus', () => {
  if (!document.hidden) setAway(false);
});
document.addEventListener('visibilitychange', () => setAway(document.hidden || !document.hasFocus()));
addEventListener('pagehide', () => setAway(true));
addEventListener('pageshow', () => {
  if (!document.hidden) setAway(false);
});
addEventListener('pointerdown', () => setAway(false), true);
function onMsg(m, again) {
  if (T2 && !again && !(m = T2.take(m))) return;
  if (held() && (m.k === 'run' || m.k === 'del')) {
    heldMsgs.push(m);
    return;
  }
  if (duelMsg(m)) return;
  if (m.k === 'hold') {
    foeHold = net.away = !!m.v;
    if (inMatch()) back = 1.5;
    holdUI();
    return;
  }
  if (m.k === 'tn') return talk.recv(m);
  if (m.k === 'id') {
    const r = rivals.know(m, net.foe);
    if (r) send(r);
    return;
  }
  if (m.k === 'vs') {
    rivals.merge(m, net.isHost);
    if (toss) tossTop();
    return;
  }
  if (m.k === 'cfg' && !net.isHost) {
    ask = foeAsk = false;
    series.take(m);
    series.call = m.c === 0 ? 0 : 1;
    startToss([1, 2, 5].includes(m.o) ? m.o : 2, m.s | 0, placeOk(m.p));
  } else if (m.k === 'call' && toss && !leads(toss.caller) && (m.c === 'H' || m.c === 'T')) call2(m.c);
  else if (m.k === 'res' && toss && !net.isHost) flip(m.r === 'H' ? 'H' : 'T');
  else if (m.k === 'pick' && toss && !leads(toss.win)) {
    if (toss.st !== 'pick') landed();
    pick(m.c === 'bat' ? 'bat' : 'bowl', 1);
  } else if (m.k === 'rdy') foeRdy = m.i | 0;
  else if (m.k === 'again') {
    foeAsk = true;
    if (!ask) $('#ot').textContent += ' ' + net.foe + ' wants a rematch.';
    both();
  } else if (!G1) return;
  else if (m.k === 'run' && !iBowl() && (ph === 'wait' || ph === 'aim')) {
    if (FIELDS[m.f]) setField(m.f);
    startRun(!!m.s);
  } else if (m.k === 'fld' && (T2 ? ph === 'wait' || ph === 'aim' : iBat()) && FIELDS[m.f] && ph !== 'live') setField(m.f);
  else if (m.k === 'del' && !iBowl() && num(m.d, 'tx', 'tz', 'pace', 'curl', 'spin', 'seed')) {
    const d = cleanBall(m.d);
    if (ph !== 'run') startRun(d.spin > 0);
    if (ph !== 'run') return;
    run.t = Math.max(run.t, run.len - 0.25);
    release(d);
  } else if (m.k === 'sw' && !decides() && ball && num(m.s, 'x', 'y', 't')) {
    if (!ball.swing) snd.swish(!!m.s.loft);
    ball.swing = {
      x: clamp(m.s.x, -1.3, 1.3),
      y: clamp(m.s.y, 0, 1.8),
      t: m.s.t,
      h: clamp(+m.s.h || 0, 0, 0.1),
      loft: !!m.s.loft,
      steer: clamp(+m.s.steer || 0, -1.3, 1.3),
    };
  } else if (m.k === 'go' && !decides() && ball) goQ.push(m.n | 0);
  else if (m.k === 'lead' && Number.isFinite(m.v)) inbox.lead = clamp(m.v, 0, 1);
  else if (m.k === 'cend') inbox.cend = !!m.c;
  else if (m.k === 'trial') inbox.trial = !!m.y;
  else if (
    m.k === 'meet' &&
    !decides() &&
    ball &&
    Number.isFinite(m.n) &&
    (!m.h || (num(m.h.v, 'x', 'y', 'z') && num(m.h.p, 'x', 'y', 'z') && num(m.h.w, 'x', 'y', 'z')))
  )
    remote = { n: m.n | 0, h: m.h };
  else if (m.k === 'done' && !decides() && m.i === ballNo && m.r) {
    late = {
      runs: clamp(m.r.runs | 0, 0, 12),
      dbl: !!m.r.dbl,
      out: !!m.r.out,
      wide: !!m.r.wide,
      how: String(m.r.how).slice(0, 20),
      at: gc,
      sw: m.r.sw,
    };
  }
}
function call2(c) {
  toss.call = c;
  tossUI(who(toss.caller) + ' called ' + (c === 'H' ? 'heads' : 'tails'), []);
  if (net.isHost) flip(Math.random() < 0.5 ? 'H' : 'T');
}
function setField(f) {
  field = f;
  kinds();
  men.forEach((m, i) => {
    m.at = { x: FIELDS[f][i][0], z: FIELDS[f][i][1] };
  });
}

// ---------- words on screen ----------
// side: a run count goes under the score, off the road, where it cannot lie over the runner
function banner(t, s, out, side) {
  const b = $('#big'),
    q = $('#sub');
  $('#tag').className = ''; // the result takes over from how it was hit
  b.className = q.className = '';
  void b.offsetWidth;
  b.textContent = t;
  q.textContent = s || '';
  b.className = q.className = side ? 'tally' : '';
  life?.keepOff([b, q], out ? 2.6 : 2); // speech bubbles stay clear of these words
  b.className += ' on' + (out ? ' out stay' : '');
  q.className += ' on';
}
let tagT;
function tag(t) {
  const e = $('#tag');
  e.textContent = t;
  e.className = 'on';
  clearTimeout(tagT);
  tagT = setTimeout(() => (e.className = ''), 1700);
}
let hudInn = 0;
function hud() {
  if (!G1) return;
  const S = cur(),
    L = lim(),
    o = (n) => Math.floor(n / 6) + '.' + (n % 6);
  const bn = names[batSide()];
  $('#sn').textContent = (bn === 'You' ? "You're" : T2 ? bn.replace(' team', '') : bn) + ' batting';
  const sc = S.r + '/' + S.w,
    sr = $('#sr');
  if (sr.textContent !== sc) {
    const by = S.r - parseInt(sr.textContent),
      up = G1.inn === hudInn && by > 0;
    hudInn = G1.inn;
    sr.textContent = sc;
    sr.classList.remove('up');
    sr.style.setProperty('--by', by > 3 ? 1.5 : 1.16);
    if (up) {
      void sr.offsetWidth;
      sr.classList.add('up');
    }
  }
  $('#sg').textContent = series.short(me);
  document.body.classList.toggle('ser', series.n > 1);
  $('#so').textContent = G1.inn > 1 ? 'One-ball shootout' : `Over ${o(S.b)} of ${G1.overs}`;
  const wl = L.w - S.w;
  $('#wl').textContent = G1.inn > 1 ? '' : wl < 1 ? '' : wl === 1 ? 'Last wicket' : wl + ' wickets left';
  const n = G1.inn % 2 ? G1.inns[G1.inn - 1].r + 1 - S.r : 0;
  const lb = L.b - S.b,
    w = names[batSide()],
    nd = $('#need');
  nd.hidden = !(n > 0 && lb > 0);
  if (!nd.hidden) {
    // in two parts, so a long name is shortened and never the number
    const [a, b] = nd.children[0].children;
    a.textContent = w;
    b.textContent = ` ${w === 'You' ? 'need' : 'needs'} ${n}`;
    nd.children[1].textContent = `from ${lb} ${lb === 1 ? 'ball' : 'balls'}`;
  }
  let c = 0;
  const l = [];
  for (let i = S.log.length - 1; i >= 0; i--) {
    const x = S.log[i] === 'wd' || S.log[i] === 'TB';
    if (!x && c === ((S.b - 1) % 6) + 1 && S.b) break;
    if (!x) c++;
    l.unshift(S.log[i]);
  }
  $('#log').replaceChildren(
    ...l.slice(-9).map((v) => {
      const e = document.createElement('li');
      e.textContent = v === 0 ? '•' : v;
      e.className = v === 'W' ? 'W' : v >= 4 ? 'b' : '';
      return e;
    }),
  );
}
// one thing at a time, over the first three balls, and nothing on screen while the ball is on its way
function batHint(n) {
  if (ph === 'live' || n > 2) return '';
  return touch
    ? [
        'Drag the bat to the ball. Tap HIT on green',
        'LOB goes over the top',
        'Bat to one side of the ball sends it that way',
      ][n]
    : ['The bat follows your mouse. Click when the ring turns green', 'Right click or Space lobs it', 'Hold A or D to hit it left or right'][n];
}
// swung and missed: say what was wrong, the biggest mistake first
function whyMissed() {
  const s = ball.swing,
    f = ball.see;
  if (!s) return ball.res && ball.res.wide ? '' : 'No shot';
  const t = (s.t - (f.t - TC)) / 0.1,
    x = (s.x - f.x) / 0.13,
    y = (s.y - f.y) / 0.3,
    m = Math.max(Math.abs(t), Math.abs(x), Math.abs(y));
  if (m === Math.abs(t)) return t < 0 ? 'Too early, wait for it' : `Too late, ${touch ? 'tap' : 'click'} sooner`;
  if (m === Math.abs(x)) return x < 0 ? 'Bat too far left' : 'Bat too far right';
  return y < 0 ? 'Bat too low' : 'Bat too high';
}
// a ring that closes on the bat as the ball arrives, the same idea as the catch ring. It shows when to click, never where the ball is
let ringOn = store('gullyRing', '1') === '1',
  ringWas = '';
// green is only shown while a click will really hit. Except on Hard it starts early enough to see it and then click
const gentle = () => !solo || lv() < 2,
  GREEN = () => (easy() ? 0.26 : gentle() ? 0.22 : 0.11);
function timing() {
  const on = ringOn && G1 && ph === 'live' && iBat() && ball && ball.phase === 'bowl' && !ball.swing && ball.see,
    left = on ? (ball.see.t - TC + HEAD - ball.t) / duelScale() : 9,
    k = !on || left > (easy() ? 0.62 : 0.5) || left < -0.08 ? '' : left < GREEN() && left > -0.05 ? 'hot' : 'on',
    e = $('#beat');
  if (k !== ringWas) {
    ringWas = k;
    e.hidden = !k;
    e.className = k;
    e.lastElementChild.textContent = k && cur().b < 2 ? (touch ? 'Tap' : 'Click') + ' on green' : '';
  }
  if (!k) return;
  const p = onScreen(shown.x, shown.y, BATZ);
  e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
  e.firstElementChild.style.transform = `scale(${(1 + clamp(left, -0.08, 0.5) * 2.4).toFixed(3)})`;
}
// how far the batter has got: end to end, green when the bat is in
let progWas = false;
function runBar() {
  const on = G1 && ph === 'live' && bats() && ball && ball.phase === 'hit' && ball.leg > 0;
  if (on !== progWas) {
    progWas = on;
    $('#prog').hidden = !on;
  }
  if (on) $('#prog').firstElementChild.style.transform = `translateX(${(clamp(ball.prog, 0, 1) * 200).toFixed(1)}px)`;
}
function hint() {
  timing();
  runBar();
  let t = T2 ? T2.hint() : '',
    go = false;
  if (
    G1 &&
    !T2 &&
    iBat() &&
    ph === 'live' &&
    ball &&
    ball.phase === 'hit' &&
    !ball.thrown &&
    !(ball.held > 0) &&
    ball.after > RUNAT &&
    !(ball.b.p.y > 4 && ball.b.v.y > 0) // still climbing towards the roofs: watch it first
  ) {
    go = true;
    t = ball.leg
      ? ball.prog > 0.45 && !ball.want
        ? touch
          ? 'Tap RUN for another'
          : 'Click for another run'
        : ''
      : touch
        ? 'Tap RUN to take a run'
        : 'RUN! Click anywhere';
  }
  if (
    G1 &&
    !T2 &&
    ((ph === 'wait' && pt > (cur().b ? -0.4 : -1.5)) || ph === 'aim' || ph === 'run' || (ph === 'live' && ball && ball.phase === 'bowl'))
  ) {
    const n = cur().b;
    if (iBat()) t = !solo && foeRdy < ballNo ? 'Waiting for ' + net.foe : batHint(n);
    else if (!solo && foeRdy < ballNo) t = 'Waiting for ' + net.foe;
    else if (ph === 'run') t = run.load || run.u !== null ? '' : (touch ? 'Tap' : 'Click') + ' to stop it on blue';
    else if (ph !== 'live') t = duelHint();
  }
  if ($('#hint').textContent !== t) {
    $('#hint').textContent = t;
    $('#hint').className = go ? 'go' : '';
  }
}

// ---------- controls ----------
const ray = new THREE.Raycaster(),
  mouse = new THREE.Vector2(),
  hitP = V(),
  pBat = new THREE.Plane(V(0, 0, 1), 0.82),
  pRoad = new THREE.Plane(V(0, 1, 0), 0);
let mark = { x: 0, z: -4.5 },
  fresh = false; // a new innings: the bat waits in a normal stance until the mouse moves, wherever the last button was
function point() {
  ray.setFromCamera(mouse, cam);
  if (!G1) return;
  if (iBat()) {
    if (touch) {
      aim.x = clamp(mouse.x * 1.1, -1.15, 1.15);
      aim.y = clamp(0.65 + mouse.y * (mouse.y > 0 ? 0.96 : 0.75), 0.12, 1.6);
    } else if (fresh) {
      aim.x = 0;
      aim.y = 0.52;
    } else if ((ph === 'wait' || ph === 'aim' || ph === 'run' || ph === 'live') && ray.ray.intersectPlane(pBat, hitP)) {
      aim.x = clamp(hitP.x, -1.15, 1.15);
      aim.y = clamp(hitP.y, 0.12, 1.6);
    }
  } else if (ph === 'wait' || ph === 'aim') {
    // the marker is where the pointer meets the road
    if (cam.was === 2 && ray.ray.intersectPlane(pRoad, hitP)) {
      mark.x = clamp(hitP.x, -0.95, 0.95);
      mark.z = clamp(hitP.z, -9, -1.5);
    }
  }
}
const cv = $('#c');
cv.addEventListener('contextmenu', (e) => e.preventDefault());
// a thumb moves the same few centimetres whichever way the phone is held
const unitPx = () => (touch ? Math.min(innerWidth, innerHeight) : innerHeight);
// Bowling is two presses: the first starts the run, the second stops the bar. ts: when it was really pressed, so a slow
// frame never costs the bowler anything
function bowlPress(ts) {
  if (!G1 || !iBowl() || paused || held()) return;
  if (ph === 'aim') {
    point();
    startRun();
    snd.click();
    return;
  }
  if (ph !== 'run' || run.u !== null || run.load) return;
  const t = run.t + (STEP ? 0 : clamp((ts - lt) / 1000, -0.03, 0.05) || 0);
  if (t < 0.15) return; // a double click
  run.u = meterAt(t);
  run.say = { under: 'Too little!', over: 'Too much!', best: 'Perfect!', slow: kind > 3 ? 'Little turn' : 'Slower ball' }[bandOf(run.u)] || 'Good';
  bandOf(run.u) === 'best' ? snd.neat() : snd.click();
}
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    if (drag && drag.id === e.pointerId) {
      const m = Math.min(innerWidth, innerHeight) * 0.62;
      mouse.set(clamp(drag.mx + (e.clientX - drag.x) / m, -1, 1), clamp(drag.my - (e.clientY - drag.y) / m, -1, 1));
    }
    return;
  }
  at(e);
});
const at = (e) => ((fresh = false), mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2));
let drag = null;
cv.addEventListener('mousedown', (e) => {
  if (touch || paused || !G1 || !bats()) return;
  if (T2 && e.button === 2 && T2.refuse()) return;
  at(e);
  point();
  swing(e.button === 2);
});
cv.addEventListener('pointerdown', (e) => {
  snd.start();
  const t = e.pointerType === 'touch';
  if (t !== touch) setTouch(t);
  if (paused || !G1) return;
  if (duelPress(t ? 0 : e.button === 2 ? 2 : 1)) return;
  // on a phone, the left thumb drags the bat or the landing spot from wherever it is
  if (t) {
    if (ph === 'run' && iBowl()) return bowlPress(e.timeStamp);
    if (!drag) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mx: mouse.x, my: mouse.y };
      cv.setPointerCapture(e.pointerId);
    }
    return;
  }
  at(e);
  if (!iBowl()) return;
  if (e.button === 2) {
    duelPick(kind > 3 ? 0 : 4);
    return;
  }
  if (e.button === 0) bowlPress(e.timeStamp);
});
cv.addEventListener('wheel', (e) => duelPick((kind + (e.deltaY > 0 ? 1 : 6)) % 7), { passive: true });
const dropDrag = (e) => {
  if (drag && drag.id === e.pointerId) drag = null;
};
cv.addEventListener('pointerup', dropDrag);
cv.addEventListener('pointercancel', dropDrag);
for (const [id, l] of [
  ['#hit', false],
  ['#lob', true],
])
  $(id).addEventListener('pointerdown', (e) => {
    e.preventDefault();
    snd.start();
    swing(l);
  });
$('#run').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  snd.start();
  doRun();
});
$('#ty').onclick = () => trialAns(true);
$('#tn').onclick = () => trialAns(false);
{
  const b = $('#ball');
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    snd.start();
    bowlPress(e.timeStamp);
  });
}
for (const q of ['#pad', '#hud']) $(q).addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
function bowlNow() {
  const { d, say } = bowlBall(kind, mark, run.u ?? NOSTOP);
  run.note = say;
  release(d);
}
const keys = {};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'escape' && G1 && ph !== 'over') {
    pause(!paused);
    return;
  }
  if (paused || held()) return;
  keys[k] = 1;
  if (e.repeat) return;
  if (k === ' ' && bats()) {
    e.preventDefault();
    swing(true);
  }
  if ((k === 'w' || k === 'arrowup') && G1) doRun();
  if (k === 't' && ph === 'trial' && chooses()) trialAns(true);
  if ((k === 's' || k === 'arrowdown') && T2) T2.refuse();
  if ((k === 'a' || k === 'd') && ph === 'chase') tapRun();
  if (k >= '1' && k <= '7') duelPick(k - 1);
  if ((k === ' ' || k === 'a' || k === 'arrowleft') && !duelPress(k === ' ' ? 0 : 1) && k === ' ') bowlPress(e.timeStamp);
  if (k === 'd' || k === 'arrowright') duelPress(2);
  if (k === 'f') cycle();
  if (k === 'm') snd.set(snd.vol ? 0 : 0.8);
});
addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = 0));
addEventListener('blur', () => {
  for (const k in keys) keys[k] = 0;
});
function cycle() {
  if (!G1 || !catches() || ph === 'live' || ph === 'run') return;
  const k = Object.keys(FIELDS);
  setField(k[(k.indexOf(field) + 1) % 3]);
  send({ k: 'fld', f: field });
  snd.click();
}
function pause(v) {
  paused = v;
  talk.show(false);
  syncHold();
  show('#set', v);
  $('#sh').textContent = 'Paused';
  $('#v1').value = snd.vol;
  $('#v2').value = snd.street;
  if (v) $('#res').focus();
  else document.activeElement.blur();
}

// ---------- each frame ----------
const camP = V(3, 2.6, 3),
  camL = V(0, 1.2, -10);
let fov = 48,
  wantFov = 48;
function events() {
  for (const e of ball.ev.splice(0)) {
    replay.ev(e);
    const far = clamp(-e.z / 45, 0, 1),
      pan = (e.x / 6) * (iBat() || ball.phase === 'hit' ? 1 : -1);
    FEEL.event(e);
    if (e.k === 'swing') snd.swish(e.s.loft);
    else if (e.k === 'hit') {
      const h = e.h;
      snd.bat(h.q, h.edge, 0);
      world.puff(e.x, e.y, e.z, h.edge ? 3 : 5 + Math.round(h.q * 8), h.q > 0.8 ? 0xffe27a : 0xfff6df, 0.07, 2.4);
      if (iBat() || solo) {
        const a = Math.abs(h.te);
        if (iBat())
          tag(
            h.edge
              ? 'Edged'
              : h.block
                ? 'Blocked'
                : (a < 0.42 ? (h.q > 0.8 ? 'Middled!' : 'Good timing') : h.te > 0 ? 'Early' : 'Late') +
                  `\n${Math.round(h.speed * 3.6)} km/h`,
          );
      }
      hitAt = performance.now();
      if (iBat()) buzz(h.q > 0.8 && !h.edge ? 30 : 18);
      if (early && hitAt - early < 300 && !T2 && !h.edge && !h.block) owed = ball;
      early = 0;
    } else if (e.k === 'ground') {
      const wet = e.t === 'wet' || e.t === 'slick' || e.t === 'puddle';
      snd.ground(e.s, wet ? 'wet' : e.t, pan, far);
      if (ball.lost && !ball.fell) landedBelow();
      if (e.t === 'puddle' && e.s > 1) world.puff(e.x, 0.05, e.z, 9, 0xd5e6ee, 0.1, 2.2);
      if (e.s > 1.2) world.puff(e.x, e.y + 0.02, e.z, e.s > 4 ? 5 : 3, wet ? 0xb9d3dc : 0xe3cfae, 0.08, 0.8);
    } else if (e.k === 'roof') snd.wall(7, 'drum', pan, far);
    else if (e.k === 'wall') {
      snd.wall(e.s, onTin(e) ? 'tin' : e.t, pan, far);
      if (e.t === 'cloth') for (const m of world.wash) if (m.s * e.x > 0) m.kick = 0.35;
      if (e.t === 'cow') {
        life.cowHit();
        tag('Moo');
      } else if (e.t === 'wall' && e.s > 2) life.on(e.s > 9 ? 'wallbang' : 'near', e);
      if (e.s > 3) world.puff(e.x, e.y, e.z, 4, 0xfff0d0, 0.12, 0.9);
    } else if (e.k === 'stumps') {
      snd.stumps();
      buzz([35, 40, 25]);
      blast(e);
      slow = 1.15;
      shake = calm ? 0 : 0.6;
      cut = ball.thrown ? runOutCam(e.far) : { p: V(1.75, 0.62, -2.5), l: V(0, 0.55, 0.3), t: 0, f: 42 };
      world.puff(e.x, 0.3, e.far ? -17 : 0, 6, 0xe3cfae, 0.12, 1.4);
    } else if (e.k === 'over') goneOver(e);
    else if (e.k === 'bonus') {
      snd.coin();
      tag('Target! +4 runs');
    } else if (e.k === 'home') {
      // still running after a run-out or a four: that one does not count, so do not say it does
      if (!ball.res) {
        snd.run(ball.runs);
        tag(ball.runs + (ball.runs === 1 ? ' run' : ' runs'));
      }
    } else if (e.k === 'throw') snd.swish(false);
    else if (e.k === 'glass') {
      snd.glass(pan);
      world.smash(e.w, e.s);
      const w = WINDOWS[e.w];
      cut = { p: V(w.s * (HALF - 4.6), w.y + 0.4, w.z + 3.6), l: V(w.s * HALF, w.y + 0.75, w.z), t: -0.35, f: 44 };
      life.scoldStart(e.w);
      life.on('glass', e);
    } else if (e.k === 'catch' || e.k === 'gather') {
      snd.catch();
      holdB = ball.holder;
      if (e.k === 'catch') slow = 0.35;
    } else if (e.k === 'drop') {
      snd.catch();
      tag('Dropped!');
      life.on('drop', e);
    } else if (e.k === 'misfield') snd.catch();
    else if (e.k === 'dead') {
      if (decides() && !late) {
        if (T2) ball.res.sw = T2.crossed(ball.res, ball);
        send({ k: 'done', i: ballNo, r: ball.res });
        finish(ball.res);
      }
    }
  }
}
// a small knock in the hand, on phones that can
function buzz(p) {
  if (gfx.touch && !calm && navigator.vibrate) navigator.vibrate(p);
}
let hitAt = 0,
  stT = 0;
const EASE = [0.55, 0.72]; // how slow, on Easy and Medium
function live(dt) {
  relT += dt;
  if (cpuBats() && botPlan && ball.t >= botPlan.t && !ball.swing) ball.setSwing({ x0: shown.x, y0: shown.y, ...botPlan });
  // batting on Easy, and a little on Medium, against the computer: time eases down as the ball arrives, so a click a moment late still meets it.
  // Full speed again as soon as the bat swings
  if (solo && level < 2 && iBat() && ball.phase === 'bowl' && ball.see) {
    const to = ball.swing ? 1 : lerp(EASE[level], 1, clamp((ball.see.t - TC + HEAD - ball.t - 0.16) / 0.24, 0, 1));
    rate += (to - rate) * damp(30, dt);
  }
  acc += dt * scale * (ball.phase === 'bowl' ? rate : 1);
  let n = 0;
  while (acc >= DT && n++ < 60) {
    acc -= DT;
    if (ball.remote && ball.phase === 'bowl') {
      if (!remote && ball.b.p.z + ball.b.v.z * DT * 1.02 >= HOLDZ) {
        acc = 0;
        break;
      }
      if (remote && remote.h && ball.n + 1 >= remote.n) {
        ball.n = remote.n;
        ball.apply(remote.h);
        ball.rest(ball.b.p.z - 0.01);
        remote = null;
        continue;
      }
    }
    if (cpuBats() && botPlan && !ball.swing && ball.t >= botPlan.t) ball.setSwing({ x0: shown.x, y0: shown.y, ...botPlan });
    if (ball.phase === 'hit') {
      if (ball.remote && goQ.length && ball.n >= goQ[0] && !ball.leg) {
        goQ.shift();
        ball.go();
        if (T2) T2.ran();
      } else if (ball.remote && goQ.length && ball.n >= goQ[0] && ball.prog > 0.45) {
        goQ.shift();
        ball.go();
        if (T2) T2.ran();
      }
      if (T2) T2.step();
      else if (solo && !iBat() && ball.n % 12 === 0 && botRun(ball, [0.4, 0.22, 0.1][level])) ball.go();
    }
    duelStep();
    ball.step();
    replay.sub();
    if (ball.met && !ball.told && decides()) {
      ball.told = true;
      const h = ball.hitInfo;
      send({
        k: 'meet',
        n: ball.n,
        h: h && { block: h.block, v: h.v, w: h.w, p: h.p, q: h.q, edge: h.edge, te: h.te, u: h.u, speed: h.speed },
      });
    }
  }
  events();
  if (owed && (owed !== ball || ball.leg || ball.after >= 0.12)) {
    const o = owed;
    owed = null;
    if (o === ball && !ball.leg) doRun();
  }
  if (late && ph === 'live' && (ball.res || gc - late.at > 2.2)) finish(late);
}
// the bat follows the mouse; this same position is what the ball is checked against
function trackBat(dt) {
  if (!G1) return;
  const src =
      ball && ball.swing
        ? ball.swing
        : iBat()
          ? aim
          : cpuBats()
            ? ball
              ? { x: lerp(shown.x, ball.see.x, 0.12), y: 0.55 }
              : { x: 0, y: 0.55 }
            : foeAim,
    k = damp(iBat() ? 60 : 18, dt);
  shown.x += (src.x - shown.x) * k;
  shown.y += (src.y - shown.y) * k;
  if (ball && !ball.remote) ball.bat = shown;
}
const damp = (k, dt) => 1 - Math.exp(-k * dt);
function frame(dt, now) {
  if (T2) T2.tick(dt);
  if (held()) {
    if (!waits()) back -= dt;
    holdUI();
    if (held()) {
      draw(0, now);
      return;
    }
  } else back = 0;
  for (const m of heldMsgs.splice(0)) onMsg(m, true);
  gc += dt;
  pt += dt;
  if (stop > 0) {
    stop -= dt;
    scale = 0.04;
  } else if (slow > 0) {
    slow -= dt;
    scale = slow > 0.25 ? 0.16 : lerp(1, 0.16, slow / 0.25);
  } else scale = duelScale();
  const sg = (keys.a || keys.arrowleft ? -1 : 0) + (keys.d || keys.arrowright ? 1 : 0);
  steer += (sg - steer) * damp(22, dt);
  placeTick();
  if (ph === 'toss') tossTick(dt);
  if (ph === 'wait' && pt >= 0 && (T2 ? T2.ready() : solo || (foeRdy >= ballNo && myRdy === ballNo))) {
    ph = 'aim';
    pt = 0;
  }
  if (ph === 'aim' && cpuBowls() && pt > 0.45) startRun();
  if (ph === 'run') {
    run.t += dt;
    if (run.load) {
      if (run.t - run.load.t >= LOAD) letFly(run.load.d);
    } else if (!iBowl()) {
      if (cpuBowls() && run.plan && run.t >= run.len) release(run.plan);
    } else if (run.t >= run.len) bowlNow();
  } else if (run && run.rel) run.t += dt * scale;
  if (G1) point();
  trackBat(dt);
  if (ball && (ph === 'live' || ph === 'dead')) live(dt);
  if (ph === 'dead' && pt > deadT) post();
  if (ph === 'chase') chaseTick(dt);
  if (ph === 'trial') {
    if (chooses()) {
      if (pt > 3.2) trialAns(false);
    } else if (cpuTrial()) {
      if (pt > 1) trialAns(Math.random() < 0.5);
    } else if (inbox.trial !== undefined) trialAns(inbox.trial);
    else if (pt > 15) trialAns(false);
  }
  if (G1 && iBat() && !solo && (stT += dt) > 0.05) {
    stT = 0;
    net.state([+aim.x.toFixed(3), +aim.y.toFixed(3)]);
  } else if (T2 && cpuBats() && (stT += dt) > 0.05) {
    stT = 0;
    net.state([+shown.x.toFixed(3), +shown.y.toFixed(3)]);
  }
  draw(dt, now);
}
function tossTick(dt) {
  const T = toss;
  if (!T) return;
  T.t += dt;
  if (T.st === 'up') {
    const k = 1 - Math.exp(-T.t * 3.2);
    coin.position.set(0, 0.9 + 1.05 * k + Math.sin(T.t * 2) * 0.04, -5.2);
    coin.rotation.x += dt * (20 * Math.exp(-T.t * 0.8) + 7);
  } else if (T.st === 'down') {
    const k = Math.min(1, T.t / 0.62),
      e = T.res === 'H' ? 0 : Math.PI;
    if (T.from === undefined) {
      T.from = coin.rotation.x;
      T.to = Math.ceil((T.from + 9 - e) / 6.28319) * 6.28319 + e;
      T.y = coin.position.y;
    }
    coin.position.y = lerp(T.y, 0.035, k * k);
    coin.rotation.x = lerp(T.from, T.to, k);
    if (k === 1 && !T.snd) {
      T.snd = 1;
      snd.coinLand();
    }
    if (T.t > 1) landed();
  }
}
function people(dt, sdt, now) {
  if (WIN) {
    if (ph === 'over') {
      FEEL.forget();
      winTick(dt, now);
      return;
    }
    endWin();
  }
  const B = batter[G1 ? batSide() : 0],
    O = batter[G1 ? other(batSide()) : 1],
    b = ball && ball.b.p;
  if (ph === 'toss' || !G1) {
    FEEL.forget();
    batter[0].move(-1.05, -5.6, 0.9, 0, dt, { stand: 1, look: coin.position.clone() });
    batter[1].move(1.05, -5.6, -0.9, 0, dt, { stand: 1, look: coin.position.clone() });
    if (!G1 && ph === 'menu') {
      batter[0].move(-1.6, -6.2, 0.35, 0, dt, { stand: 1 });
      batter[1].move(1.9, -9.5, -0.3, 0, dt, { stand: 1 });
    }
    bat.visible = false;
  } else {
    FEEL.batsman(B, dt, sdt);
    FEEL.bowler(O, dt, sdt);
  }
  FEEL.men(dt, sdt);
  if (ph === 'live' || ph === 'dead') life.scoldTick(dt, now);
  if (T2) T2.people(dt);
}
const hold = V();
function view(dt) {
  let P = V(),
    L = V(),
    k = 5;
  wantFov = 48;
  const b = ball && ball.b.p,
    t2 = T2 && !(ball && ball.phase === 'hit' && FEEL.cut()) && T2.view(P, L); // the runner's and the fielder's own places
  if (ph === 'menu' || (!G1 && ph !== 'toss')) {
    const t = performance.now() / 9000;
    P.set(2.4 + Math.sin(t) * 0.5, 1.75, 1.6);
    L.set(-0.3, 2.1, -14);
    k = 2;
  } else if (ph === 'toss') {
    P.set(0, 1.25, -1.9);
    L.set(0, toss && toss.st !== 'up' ? 0.45 : 1.4, -5.4);
    k = 3.5;
    if (toss && toss.st !== 'up' && toss.t > 0.35) {
      P.set(0, 1.55, -3.9);
      L.set(0, 0.0, -5.3);
    }
  } else if (WIN && ph === 'over') {
    const u = WIN.t,
      a = calm ? 0 : Math.sin(u * 0.32) * 0.42,
      low = clamp((u - 2.6) / 0.8, 0, 1),
      tall = low * clamp((1 - cam.aspect) / 0.4, 0, 1), // an upright phone's card fills the lower half, so everyone moves up and back
      far = lerp(4.6, 7.4, tall);
    P.set(WX + Math.sin(a) * far, 1.15 + Math.min(0.5, u * 0.12) + tall * 0.5, WZ + Math.cos(a) * far);
    L.set(lerp(WX + 0.3, WX - 0.4, tall), lerp(lerp(2, WIN.big ? 1.15 : 1.35, low), -1.3, tall), WZ - 1);
    wantFov = lerp(lerp(40, 50, clamp(u / 2.5, 0, 1)), 60, tall);
    k = WIN.cam ? 6 : 99;
    WIN.cam = 1;
  } else if (ph === 'chase' && CH && CH.view) {
    P.copy(CH.view.p);
    L.copy(CH.view.l);
    wantFov = CH.view.f;
    k = CH.on ? 14 : 99;
    CH.on = 1;
  } else if (cut && (cut.t += dt) > 0) {
    P.copy(cut.p);
    L.copy(cut.l);
    wantFov = cut.f;
    k = cut.on ? 3 : 99;
    cut.on = 1;
  } else if (ball && ball.phase === 'hit' && FEEL.cut()) {
    k = FEEL.view(P, L, dt);
  } else if (t2) {
    wantFov = t2.f;
    if (cam.was !== t2.r) k = 99;
  } else if (iBat()) {
    // straight down the pitch from behind the batter: the view the owner likes. `ghost` keeps the ball in sight behind the bat
    P.set(shown.x * 0.22 + 0.16, 1.98, 3.75);
    L.set(0.1 + shown.x * 0.1, 0.98, -9);
    if (ph === 'live') wantFov = 45;
    // from up the street the camera cuts back: gliding would take it through the batter
    if (!cam.was || (T2 && cam.was !== 1 && cam.was !== 3) || (cam.was === 3 && camP.z < 2.5)) k = 99;
  } else {
    const z = run && !run.rel ? clamp(run.t / run.len, 0, 1) : run ? 1 : 0,
      q = z * z * (3 - 2 * z);
    P.set(-0.7, lerp(3.3, 3, q), lerp(-35.6, -23.6, q));
    L.set(-0.05, 0.55, -3.2);
    wantFov = lerp(23, 28, q);
    k = z ? 9 : 5;
    // choosing the spot: from above, so the whole pitch is there to point at. The run-up starts with a cut
    const high = iBowl() && (ph === 'wait' || ph === 'aim');
    if (high) {
      // the numbers keep a short ball clear of the buttons on each kind of screen
      const side = touch && innerHeight < innerWidth;
      P.set(0, 6.6, side ? -15.6 : -14.6);
      L.set(0, 0, side ? -8 : touch ? -8.2 : -5.9);
      wantFov = side ? 51 : 46;
    }
    if (cam.was !== 2 || high !== cam.high) k = 99;
    cam.high = high;
  }
  // the look down into the lane is below the roof, so come back with a cut, not a glide through the building
  if (cut && cut.low && cut.t > 0) cam.low = 1;
  else if (cam.low) {
    cam.low = 0;
    k = 99;
  }
  cam.was = G1 ? (cut && cut.t > 0 ? 3 : ball && ball.phase === 'hit' && FEEL.cut() ? 3 : t2 ? t2.r : iBat() ? 1 : 2) : 0;
  const d = damp(k, dt);
  if (k > 90) {
    camP.copy(P);
    camL.copy(L);
    fov = wantFov;
  } else {
    camP.lerp(P, d);
    camL.lerp(L, damp(k * 1.5, dt));
    fov += (wantFov - fov) * damp(cam.quick ? 9 : 5, dt);
  }
  shake *= Math.exp(-9 * dt);
  wide *= Math.exp(-7 * dt);
  cam.position.copy(camP);
  cam.position.y = Math.max(cam.low ? -99 : 0.35, cam.position.y);
  const T = performance.now() / 1000;
  cam.position.x += Math.sin(T * 71) * shake * 0.05;
  cam.position.y += Math.sin(T * 83 + 1) * shake * 0.05;
  const f = fov + wide * 1 + (cam.aspect < 1.3 ? (1.3 - cam.aspect) * 26 : 0);
  if (Math.abs(cam.fov - f) > 0.01) {
    cam.fov = f;
    cam.updateProjectionMatrix();
  }
  FEEL.lens(dt);
  cam.rotation.z += Math.sin(T * 61) * shake * 0.012;
  world.focus(0, b && ball.phase === 'hit' ? clamp(b.z + 2, -44, -6) : -6);
}
// the path the blade has just taken, drawn behind it, so a swing can be seen going away from the camera
let sweep;
const SWN = 12;
function swoosh(on) {
  if (!sweep) {
    const g = new THREE.BufferGeometry(),
      ix = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SWN * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SWN * 8), 4));
    for (let i = 0; i < SWN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    sweep = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
      }),
    );
    sweep.frustumCulled = false;
    scene.add(sweep);
  }
  const s = on && ball.swing,
    t = s ? ball.t - s.t : -1,
    t0 = s ? s.h || 0.04 : 0;
  sweep.visible = !!s && t > t0 && t < 0.62 && bat.visible;
  if (!sweep.visible) return;
  const A = sweep.geometry.attributes,
    q = ball.hitInfo ? ball.hitInfo.q : 0,
    c = q > 0.75 ? [1, 0.82, 0.2] : [1, 1, 0.94],
    fade = clamp((0.62 - t) / 0.2, 0, 1);
  for (let i = 0; i < SWN; i++) {
    const k = bladeAt(shown, 1, s, Math.max(t0, t - i * 0.013)),
      w = 1 - i / (SWN - 1);
    A.position.setXYZ(i * 2, k.m.x + k.d.x * BLADEL, k.m.y + k.d.y * BLADEL, k.m.z + k.d.z * BLADEL);
    A.position.setXYZ(
      i * 2 + 1,
      k.m.x - k.d.x * BLADEL * 0.7 * w,
      k.m.y - k.d.y * BLADEL * 0.7 * w,
      k.m.z - k.d.z * BLADEL * 0.7 * w,
    );
    for (const j of [0, 1]) A.color.setXYZW(i * 2 + j, ...c, (j ? 0.15 : 0.7) * w * fade);
  }
  A.position.needsUpdate = A.color.needsUpdate = true;
}
const GOLD = [1, 0.82, 0.2],
  PALE = [1, 1, 0.94],
  _t = V();
const lastB = V(),
  rq = new THREE.Quaternion();
function draw(dt, now) {
  if (replay.frame(dt)) return;
  if (dt) {
    people(dt, dt * scale, now);
    stepStumps(dt * scale);
    world.tick(dt * (slow > 0 ? scale : 1), now);
    life.tick(dt, now, { ph, ball, iBat: iBat(), camPos: cam.position, cam });
    view(dt);
    talk.tick(dt);
  }
  const S = G1 && ball && !WIN,
    p = S ? ball.b.p : null,
    on = G1 && ph !== 'over';
  ghost.visible = !!(S && (ball.phase === 'hit' || iBat()) && ph === 'live' && !holdB && !ball.res);
  ballM.visible = blob.visible = !!(S || (on && run) || (on && (ph === 'wait' || ph === 'aim')));
  if (S) {
    if (holdB && ball.thrown) holdB = null; // let go: show the throw
    if (holdB) {
      const m = men[ball.f.indexOf(holdB)];
      if (m && m.hand) ballM.position.copy(m.hand);
    } else {
      const x = ball.held > 0 || ball.thrown || ball.res ? 0 : Math.min(acc, DT);
      ballM.position.set(p.x + ball.b.v.x * x, p.y + ball.b.v.y * x, p.z + ball.b.v.z * x);
    }
    const w = ball.b.w,
      a = Math.hypot(w.x, w.y, w.z);
    if (a > 1 && !holdB) {
      rq.setFromAxisAngle(_v.set(w.x / a, w.y / a, w.z / a), Math.min(a, 70) * dt * scale);
      ballM.quaternion.premultiply(rq);
    }
    FEEL.ball(ballM, dt);
  } else ballM.position.copy(hold);
  const low = S && ball.lost ? ball.low : 0,
    up = ballM.position.y - low;
  blob.position.set(ballM.position.x, low + 0.012, ballM.position.z);
  // the shadow stays big enough to read far up the street: it shows where the ball will come down
  blob.scale.setScalar(Math.max(1 + up * 0.22, ballM.scale.x * (1 + up * 0.05)));
  blob.material.opacity = Math.max(0.72 / (1 + up * 0.5), S && ball.phase === 'hit' ? 0.3 : 0);
  // streak behind the ball, the same length on any screen: points are kept by time, not by frame, and reused
  const T = trail.p,
    q = ballM.position;
  if (S && dt && scale > 0.1 && !(holdB && !ball.thrown)) {
    if (!T.length) T.unshift((trail.old.pop() || V()).copy(q));
    T[0].copy(q);
    trail.due = Math.min((trail.due || 0) + dt, 0.05);
    for (; trail.due >= 1 / 75; trail.due -= 1 / 75) T.unshift((trail.old.pop() || V()).copy(q));
    while (T.length > 19) trail.old.push(T.pop());
  } else if (holdB && T.length) trail.old.push(T.pop());
  const A = trail.geometry.attributes,
    c = ball && ball.phase === 'hit' && ball.hitInfo.q > 0.75 ? GOLD : PALE,
    wide = 0.045 * Math.max(1, ballM.scale.x * 0.8);
  for (let i = 0; i < 20; i++) {
    const u = T[Math.min(i, T.length - 1)] || q,
      n = T[Math.min(i + 1, T.length - 1)] || q,
      s = _t
        .subVectors(u, n)
        .cross(_d.copy(cam.position).sub(u))
        .normalize()
        .multiplyScalar(wide * (1 - i / 18));
    if (i >= T.length - 1 || !(s.lengthSq() > 0)) s.set(0, 0, 0);
    for (let k = 0; k < 2; k++) {
      const e = k ? -1 : 1;
      A.position.setXYZ(i * 2 + k, u.x + e * s.x, u.y + e * s.y, u.z + e * s.z);
      A.color.setXYZW(i * 2 + k, c[0], c[1], c[2], Math.max(0, 0.62 * (1 - i / 17)));
    }
  }
  A.position.needsUpdate = A.color.needsUpdate = true;
  trail.visible = !!S;
  swoosh(S);
  const mineB = on && iBat(),
    pre = ph === 'wait' || ph === 'aim' || ph === 'run' || (ph === 'live' && ball && ball.phase === 'bowl');
  spot.visible =
    on &&
    (T2
      ? !!T2.spot(pre)
      : mineB
        ? ph === 'live' && ball && ball.phase === 'bowl' && !ball.pitched && (DU.again || (solo && level === 0))
        : pre && !(ball && ball.pitched));
  if (spot.visible) {
    const m = mineB ? { x: ball.d.tx, z: ball.d.tz } : ball ? { x: ball.d.tx, z: ball.d.tz } : spotFor(kind, mark);
    spot.position.x = m.x;
    spot.position.z = m.z;
    mineB ? spot.scale.setScalar(0.8) : ph === 'run' || ph === 'live' ? spot.scale.set(1.25, 2.7, 1) : spot.scale.set(1.3, 1.7, 1);
  }
  document.body.classList.toggle('runup', ph === 'run');
  document.body.classList.toggle('shot', !!(on && iBat() && ball));
  coin.visible = ph === 'toss';
  document.body.classList.toggle('aim', !!(on && !paused && pre && (!T2 || iBat() || iBowl())));
  document.body.classList.toggle('bowl', !!(on && iBowl() && pre && ph !== 'live'));
  document.body.classList.toggle('bat', !!(on && iBat() && pre));
  document.body.classList.toggle(
    'running',
    !!(on && bats() && ((ph === 'live' && ball && ball.phase === 'hit') || (ph === 'chase' && !CH?.end))),
  );
  barDraw();
  duelDraw();
  if (T2) T2.ui();
  hint();
  replay.rec(dt);
  Person.fit(cam);
  if (!mute) ren.render(scene, cam);
}

// ---------- buttons ----------
const pickOne = (id, get, set) => {
  const r = () => {
    for (const b of $(id).children) b.setAttribute('aria-pressed', +b.dataset.v === get());
  };
  $(id).onclick = (e) => {
    const b = e.target.closest('button');
    if (b) {
      snd.start();
      snd.click();
      set(+b.dataset.v);
      r();
    }
  };
  r();
};
pickOne(
  '#lv',
  () => level,
  (v) => {
    level = v;
    save('gullyLv', v);
  },
);
pickOne(
  '#ov',
  () => overs,
  (v) => {
    overs = v;
    save('gullyOvers', v);
  },
);
pickOne('#kind', () => kind, duelPick);
pickOne(
  '#sr1',
  () => best,
  (v) => {
    best = v;
    save('gullyBest', v);
  },
);
{
  const w = store('gullyPlace', 'street');
  placeWish = w === 'any' ? 'any' : placeOk(w);
  menuRule();
  PlacePick.make($('#places'), wishPlace);
  PlacePick.make($('#places2'), (k) => {
    wishPlace(k);
    show('#places2', false);
    placeBtn();
  });
}
// result card: the host, or a solo player, can move the next match somewhere else
function placeBtn() {
  const name = placeWish === 'any' ? 'Surprise me' : PLACES[placeWish].name;
  $('#move').textContent = $('#places2').hidden ? 'Change place (' + name + ')' : 'Where next?';
}
$('#move').onclick = () => {
  snd.click();
  show('#places2', $('#places2').hidden);
  placeBtn();
};
$('#nm').value = store('gullyName', '');
const myName = () => {
  const n = cleanName($('#nm').value, 'Player');
  save('gullyName', $('#nm').value);
  return n;
};
$('#solo').onclick = () => {
  snd.start();
  net.leave();
  solo = true;
  me = 0;
  names = ['You', 'Computer'];
  tossN = 0;
  series.begin(best);
  rivals.meet(true);
  startToss(overs);
};
pickOne(
  '#pl',
  () => players,
  (v) => {
    players = v;
    save('gullyPlayers', v);
    $('#host').textContent = v === 4 ? 'Host a 2v2 room' : 'Host a room';
  },
);
$('#host').textContent = players === 4 ? 'Host a 2v2 room' : 'Host a room';
pickOne(
  '#lv2',
  () => level,
  (v) => {
    level = v;
    save('gullyLv', v);
    for (const b of document.querySelectorAll('#lv button')) b.setAttribute('aria-pressed', +b.dataset.v === v);
  },
);
$('#go2').onclick = () => {
  snd.start();
  if (T2) T2.start();
};
$('#tolob').onclick = () => {
  snd.click();
  if (T2) T2.toLobby();
};
$('#host').onclick = async (e) => {
  snd.start();
  const b = e.currentTarget;
  $('#err').textContent = '';
  b.disabled = true;
  b.textContent = 'Opening a room';
  try {
    const four = players === 4,
      nm = myName(),
      c = await net.host(nm, four);
    if (c) {
      $('#code').textContent = c;
      if (four) {
        solo = false;
        foeHold = sent = false;
        for (const b of document.querySelectorAll('#lv2 button')) b.setAttribute('aria-pressed', +b.dataset.v === level);
        rivals.meet();
        T2 = new Team(true);
        T2.openRoom(nm);
        setTimeout(syncHold, 0);
      }
      Lobby.draw(T2);
      if (!four)
        $('#lset').textContent =
          (overs === 1 ? '1 over' : overs + ' overs') +
          (best > 1 ? ', best of 3' : '') +
          (placeWish === 'any' ? ', any place' : ', ' + PLACES[placeWish].name);
      show('#lobby', true);
      $('#menu').style.display = 'none';
    }
  } catch (x) {
    $('#err').textContent = x.message;
  }
  b.disabled = false;
  b.textContent = players === 4 ? 'Host a 2v2 room' : 'Host a room';
};
$('#jf').onsubmit = async (e) => {
  e.preventDefault();
  snd.start();
  const c = $('#cd')
      .value.toUpperCase()
      .replace(/[^A-Z]/g, ''),
    b = e.target.querySelector('button');
  if (c.length !== 5) {
    $('#err').textContent = 'Room codes are 5 letters.';
    return;
  }
  $('#err').textContent = '';
  b.disabled = true;
  b.textContent = 'Joining';
  try {
    await net.join(c, myName());
  } catch (x) {
    $('#err').textContent = x.message;
  }
  b.disabled = false;
  b.textContent = 'Join';
};
const WEB = location.protocol.startsWith('http');
{
  const c = (new URLSearchParams(location.search).get('room') || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 5);
  if (c.length === 5) {
    $('#cd').value = c;
    $('#jf label').textContent = "Your friend's room code is filled in";
    $('#jf button').classList.add('go');
    $('#nm').focus();
  }
}
const copier = (id, label, text) => {
  let tm;
  $(id).onclick = async () => {
    let t = 'Copied';
    try {
      await navigator.clipboard.writeText(text());
    } catch (e) {
      t = 'Could not copy';
      getSelection().selectAllChildren($('#code'));
    }
    $(id).textContent = t;
    clearTimeout(tm);
    tm = setTimeout(() => ($(id).textContent = label), 1500);
  };
};
copier('#copy', 'Copy code', () => $('#code').textContent);
copier('#copyl', 'Copy link', () => location.origin + location.pathname + '?room=' + $('#code').textContent);
show('#copyl', WEB);
$('#lback').onclick = $('#quit').onclick = $('#om').onclick = () => toMenu();
$('#res').onclick = () => pause(false);
$('#cog').onclick = () => pause(true);
goals.draw();
$('#again').onclick = again;
$('#fld').onclick = (e) => {
  cycle();
  e.currentTarget.blur();
};
const ringBtn = () => ($('#ring').textContent = 'Timing ring: ' + (ringOn ? 'on' : 'off'));
ringBtn();
$('#ring').onclick = () => {
  ringOn = !ringOn;
  save('gullyRing', ringOn ? '1' : '0');
  ringBtn();
  snd.click();
};
$('#v1').oninput = (e) => snd.set(+e.target.value);
$('#v2').oninput = (e) => snd.setAir(+e.target.value);
let mute = 0;
const STEP = new URLSearchParams(location.search).has('step');
let lt = 0;
const loop = (t) => {
  if (replay.filming(t)) {
    lt = t;
    requestAnimationFrame(loop);
    return;
  }
  gfx.calm = ph !== 'live' && ph !== 'run';
  gfx.frame(t - lt);
  const dt = clamp((t - lt) / 1000 || 0, 0, 0.05);
  lt = t;
  if (dt) frame(dt, t / 1000);
  requestAnimationFrame(loop);
};
Promise.race([document.fonts.load('800 40px "Baloo Thambi 2"', 'Aதே'), new Promise((r) => setTimeout(r, 2500))])
  .catch(() => {})
  .then(() => {
    build();
    party = new Party(scene);
    cup = makeCup();
    scene.add(cup);
    talk = new Taunts();
    view(0);
    gfx.warm(scene, cam, world);
    party.stop();
    if (!STEP) requestAnimationFrame(loop);
    if (TEST)
      window.__g = {
        ballM,
        gfx,
        step(n, dt = 1 / 60) {
          mute = 1;
          for (let i = 0; i < n; i++) {
            lt += dt * 1000;
            if (i === n - 1) mute = 0;
            frame(dt, lt / 1000);
          }
        },
        run(f, max = 1200) {
          for (let i = 0; i < max; i++) {
            mute = 1;
            frame(1 / 60, (lt += 16.67) / 1000);
            if (f()) {
              mute = 0;
              frame(1e-4, lt / 1000);
              return i;
            }
          }
          mute = 0;
          return -1;
        },
        ren,
        cam,
        get world() {
          return world;
        },
        net,
        snd,
        series,
        rivals,
        awards,
        goals,
        gameOver,
        get talk() {
          return talk;
        },
        get life() {
          return life;
        },
        doRun,
        get T2() {
          return T2;
        },
        goPlace,
        wishPlace,
        get place() {
          return PLACE;
        },
        placeSnd,
        envOf,
        botRun,
        get s() {
          return {
            held: held(),
            CH,
            env,
            trialUsed,
            ph,
            ball,
            G1,
            me,
            run,
            toss,
            rate,
            scale,
            ballNo,
            foeRdy,
            remote,
            names,
            field,
          };
        },
        aim,
        get DU() {
          return DU;
        },
        duelPress,
        duelPick,
        duelBall,
        mark,
        mouse,
        swing,
        release,
        startRun,
        startToss,
        call,
        pick,
        foresee,
        botBall,
        cam3: { camP, camL },
        batter,
        men,
        set level(v) {
          level = v;
        },
      };
  });
