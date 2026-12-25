// The people and animals of the street. Only for show: nothing here touches the ball.
// Everything is built once at the start and reused, so nothing stutters when it first appears.
const Life = (() => {
  const PI = Math.PI,
    Z0 = new THREE.Vector3(),
    DOWN = new THREE.Vector3(0, -1, 0),
    _a = new THREE.Vector3(),
    _b = new THREE.Vector3(),
    _p = new THREE.Vector3(),
    _m = new THREE.Matrix4(),
    _e = new THREE.Object3D(),
    _e2 = new THREE.Object3D(),
    R = Math.random,
    rnd = (a, b) => a + R() * (b - a),
    near = (k, dt) => 1 - Math.exp(-k * dt);
  const LINES_ = {
    window: [
      'Dei! Whose ball is this?!',
      'Aiyo! My new window glass!',
      'I am calling your father, now only!',
      'Every Sunday same story, da!',
      'First exam, then cricket!',
      'There is glass in my sambar!',
      'Who will pay? Your batting average?',
      'That window is older than you!',
      'Ball is mine now. Go home!',
      'This is a house, not a stadium!',
    ],
    wall: [
      'Dei! That is my wall!',
      'Again?! I just painted it!',
      'Go play near your own house!',
      'My baby is sleeping, da!',
      'One more thud and I am coming down!',
      'Is that a door bell or what?!',
    ],
    chase: [
      'Nillu da! Stop there!',
      'I know your mother!',
      'Running and all you can do, ah?',
      'This pin is not only for chapathi!',
      'I know which school you go to!',
      'Come here, champion!',
      'Why running? Come, pay!',
    ],
    caught: ['Now tell me. Who broke it?', 'Got you! Straight to your mother!', 'Sunday you will clean all my windows!'],
    gone: ['Come for water, then I will see you!', 'You have to come home sometime, da!', 'I will wait. I have all day!'],
    whine: ['Aiyo aunty, sorry aunty!', 'Aah! Ear, aunty, ear!', 'It was the wind, aunty!'],
    hide: ['Shhh...', 'I am not here.', 'She did not see, no?'],
    uShot: [
      'Good shot. Bad idea.',
      'In my time we hit it straight.',
      'Not bad, thambi. Not bad.',
      'This is a street or a stadium?',
    ],
    uOut: ['Footwork, thambi. Footwork!', 'Go home and study, da.', 'Even I would have hit that one.'],
    uNear: ['Dei, mind my tea!', 'Slowly, da. My BP!', 'I came here to read in peace!', 'Aiyo! Almost my head!'],
    uRoof: ['Who will climb now? Not me.', 'That roof has eleven balls already.'],
    kShot: ['Semma shot, anna!', 'Super, anna, super!', 'One more, one more!', 'Adi dhool!', 'Whaaat a hit!'],
    kOut: ['Aiyo, gone!', 'My turn now, anna!', 'Out-u! Out-u!'],
    kGlass: ['Anna... run!', 'Aunty is coming!', 'We did not see anything!'],
    kDrop: ['Butter fingers!', 'Catch it, no, anna!'],
    kNear: ['Missed us!', 'Anna, we are sitting here!'],
    kRoof: ['I will get it! Lift me!', 'Ball gone, game over?'],
    cycle: ['Side, side, side!', 'No brakes, thambi!', 'Move, move! Milk is late!'],
  };

  // ---------- building ----------
  let MAT;
  const part = (H, line = 1) => {
    const m = H.mesh();
    m.material.dispose();
    m.material = MAT ??= toon(0xffffff, { vertexColors: true });
    return line ? ink(m) : m;
  };
  const orbIn = (H, r, c, x, y, z, sx = 1, sy = 1, sz = 1, n = 14) => {
    const g = new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
    g.scale(sx, sy, sz);
    return H.add(g, c, x, y, z);
  };
  const rod = (H, a, b, r, r2, c) => {
    const A = V(...a),
      B = V(...b),
      d = B.clone().sub(A),
      l = d.length(),
      g = new THREE.CylinderGeometry(r2, r, l, 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    A.add(B).multiplyScalar(0.5);
    return H.add(g, c, A.x, A.y, A.z);
  };
  const grp = (p, ...k) => {
    const g = new THREE.Group();
    if (k.length) g.add(...k);
    if (p) p.add(g);
    return g;
  };
  // a light puppet: body, head, mouth and two arms. Faces +z, left hand is +x
  function puppet(o) {
    const S = o.skin || '#96603f',
      root = new THREE.Group(),
      tor = grp(root),
      H = new Heap();
    root.add(tor);
    tor.position.y = o.hip ?? 0.88;
    if (o.saree) {
      orbIn(H, 0.23, o.top, 0, 0.24, 0, 1.12, 1.18, 0.88);
      orbIn(H, 0.25, o.saree, 0, 0.02, 0, 1.12, 0.8, 0.95);
      for (let i = 0; i < 6; i++) {
        const k = i / 5;
        H.box(
          0.15,
          0.13,
          0.05,
          o.saree,
          lerp(-0.17, 0.2, k),
          lerp(0.04, 0.47, k),
          0.2 - Math.abs(k - 0.35) * 0.09,
          -0.2 * (k - 0.4),
          0,
          -0.75,
        );
        H.box(
          0.035,
          0.13,
          0.055,
          o.gold,
          lerp(-0.17, 0.2, k) - 0.075,
          lerp(0.04, 0.47, k) + 0.03,
          0.205 - Math.abs(k - 0.35) * 0.09,
          0,
          0,
          -0.75,
        );
      }
    } else {
      orbIn(H, 0.21, o.top, 0, 0.24, 0, 1.1, 1.25, 0.8);
      orbIn(H, 0.2, o.low, 0, 0, 0, 1.08, 0.7, 0.9);
      if (o.belly) orbIn(H, 0.19, o.top, 0, 0.12, 0.07, 1, 0.95, 0.9);
      if (o.vest) for (const s of [-1, 1]) orbIn(H, 0.085, S, s * 0.185, 0.42, 0, 1, 0.9, 0.9);
    }
    rod(H, [0, 0.4, 0], [0, 0.58, 0], 0.06, 0.055, S);
    tor.add(part(H));
    const h = grp(tor),
      K = new Heap(),
      dk = '#1b1430';
    h.position.y = 0.7;
    orbIn(K, 0.165, S, 0, 0, 0, 0.97, 1.08, 0.98, 18);
    const cap = new THREE.SphereGeometry(0.18, 18, 10, 0, 6.3, 0, o.bald ? 1.15 : o.saree ? 1.7 : 1.5);
    if (o.bald) {
      const c = new THREE.TorusGeometry(0.15, 0.04, 6, 16, 3.6);
      K.add(c, o.hair || '#ddd6cc', 0, 0.02, -0.03, PI / 2, 0, PI + 0.23);
    } else K.add(cap, o.hair || '#1f1722', 0, 0.018, -0.018, -0.34);
    if (o.saree) {
      orbIn(K, 0.095, '#1f1722', 0, 0.02, -0.2);
      for (let i = 0; i < 9; i++)
        orbIn(K, 0.026, '#fffaf0', Math.cos((i / 9) * 6.283) * 0.09, 0.02 + Math.sin((i / 9) * 6.283) * 0.09, -0.2, 1, 1, 1, 6);
    }
    for (const s of [-1, 1]) {
      orbIn(K, 0.04, '#ffffff', s * 0.063, 0.025, 0.147, 1, 1.1, 0.5, 10);
      orbIn(K, 0.018, dk, s * 0.058, 0.02, 0.167, 1, 1, 0.6, 8);
      orbIn(K, 0.036, S, s * 0.158, 0, 0, 1, 1, 1, 8);
      K.box(0.075, 0.018, 0.02, o.hair || dk, s * 0.062, o.angry ? 0.078 : 0.092, 0.158, 0, 0, s * (o.angry ? 0.5 : -0.12));
      if (o.saree) orbIn(K, 0.016, o.gold, s * 0.165, -0.04, 0.01, 1, 1, 1, 6);
      if (o.specs) K.add(new THREE.TorusGeometry(0.05, 0.008, 5, 14), dk, s * 0.063, 0.022, 0.17);
    }
    orbIn(K, 0.026, S, 0, -0.018, 0.17, 1, 1, 1, 8);
    if (o.tash) {
      for (const s of [-1, 1]) K.box(0.075, 0.028, 0.03, o.hair || dk, s * 0.034, -0.05, 0.16, 0, 0, -s * 0.25);
    }
    h.add(part(K));
    const mo = new Heap();
    orbIn(mo, 0.045, '#6d1f2b', 0, 0, 0, 1, 1, 0.45, 12);
    const mouth = part(mo, 0);
    mouth.position.set(0, -0.09, 0.142);
    mouth.scale.y = 0.2;
    h.add(mouth);
    const arm = [1, -1].map((s, i) => {
      const A = new Heap();
      rod(A, [0, 0, 0], [0, -0.27, -0.02], 0.062, 0.052, o.vest ? S : o.top);
      rod(A, [0, -0.27, -0.02], [0, -0.53, 0.02], 0.044, 0.036, S);
      orbIn(A, 0.052, S, 0, -0.56, 0.02);
      if (o.saree) for (const y of [-0.45, -0.48]) A.cyl(0.047, 0.047, 0.016, y < -0.46 ? '#2f9e8f' : '#ffcf33', 0, y, 0.01);
      if (o.pin && i) {
        A.cyl(0.04, 0.04, 0.34, '#d9a566', 0, -0.57, 0.2, PI / 2);
        A.cyl(0.017, 0.017, 0.52, '#a8743c', 0, -0.57, 0.2, PI / 2);
      }
      const m = part(A);
      m.position.set(s * (o.saree ? 0.235 : 0.215), 0.42, 0);
      m.rotation.z = s * 0.15;
      tor.add(m);
      return m;
    });
    root.scale.setScalar(o.s || 1);
    return { root, tor, head: h, mouth, arm, at: new THREE.Vector3() };
  }
  // point an arm at a place in the street, stretching a little if it has to
  function reach(P, i, w) {
    P.tor.updateWorldMatrix(true, false);
    const m = P.arm[i],
      d = P.tor.worldToLocal(_a.copy(w)).sub(m.position),
      l = d.length();
    m.quaternion.setFromUnitVectors(DOWN, d.multiplyScalar(1 / (l || 1)));
    m.scale.y = clamp(l / 0.58, 0.6, 1.5);
  }
  const swing = (P, i, rx, rz = 0) => {
    const m = P.arm[i];
    m.scale.y = 1;
    m.rotation.set(rx, 0, rz);
  };
  const face = (P, w, dt, k = 8) => {
    const h = P.head;
    P.tor.updateWorldMatrix(true, false);
    const d = P.tor.worldToLocal(_a.copy(w)).sub(h.position),
      y = clamp(Math.atan2(d.x, d.z), -1.3, 1.3),
      x = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.8, 0.7),
      q = near(k, dt);
    h.rotation.order = 'YXZ';
    h.rotation.y += (y - h.rotation.y) * q;
    h.rotation.x += (x - h.rotation.x) * q;
  };
  const talk = (P, on, t) => {
    P.mouth.scale.y = on ? 0.45 + 0.75 * Math.abs(Math.sin(t * 17) * Math.sin(t * 7.3 + 1)) : 0.2;
    P.mouth.scale.x = on ? 1.05 : 0.8;
  };
  const crown = (P) => {
    P.root.updateWorldMatrix(true, true);
    return P.at.setFromMatrixPosition(P.head.matrixWorld).add(_b.set(0, P.skirt ? 0.36 : 0.26, 0));
  };

  const LANE = [
      { s: 1, z: -18.25 },
      { s: -1, z: -20.75 },
    ],
    CROSS = 2.35;
  return class Life {
    constructor(scene, world, snd) {
      this.s = scene;
      this.w = world;
      this.snd = snd;
      this.used = {};
      this.t = 0;
      this.warm = 4;
      this.pool = [];
      this.quiet = 0;
      this.wait = 2;
      this.cr = null;
      this.ch = null;
      this.sc = null;
      this.nb = null;
      this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      this.ballP = V(0, 1, -8);
      this.people();
      this.animals();
      this.cycle();
      this.bubbles();
      // dust and sweat: one draw call
      const g = new THREE.IcosahedronGeometry(1, 1),
        d = (this.dust = new THREE.InstancedMesh(
          g,
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false }),
          36,
        ));
      d.frustumCulled = false;
      d.bits = Array.from({ length: 36 }, () => ({ l: 0, t: 1, p: V(), v: V(), s: 0 }));
      for (let i = 0; i < 36; i++) {
        d.setColorAt(i, COL('#e8d5b5'));
        d.setMatrixAt(i, _m.makeScale(0, 0, 0));
      }
      d.n = 0;
      scene.add(d);
      const sl = () => {
        const H = new Heap();
        H.box(0.1, 0.035, 0.25, '#2c7fb8', 0, 0, 0);
        H.box(0.11, 0.03, 0.03, '#ffcf33', 0, 0.035, 0.04, 0, 0, 0.3);
        const m = part(H);
        m.visible = false;
        m.v = V();
        m.r = V();
        scene.add(m);
        return m;
      };
      this.slip = [sl(), sl()];
      const yo = new Heap();
      orbIn(yo, 0.052, '#1b1430', 0, 0, 0, 1, 0.95, 0.5, 12);
      orbIn(yo, 0.03, '#c4574f', 0, -0.018, 0.016, 1, 0.7, 0.5, 10);
      this.yell = part(yo, 0);
      this.yell.position.set(0, -0.066, 0.148);
      this.hidden = [this.aunty.root, this.nbr.root, this.cyc.root, this.cow.root, ...this.slip];
    }

    people() {
      const s = this.s;
      // uncle with the paper on the right hand doorstep
      const u = (this.uncle = puppet({
        skin: '#8a5535',
        top: '#fff8ec',
        low: '#3f7fb0',
        vest: 1,
        belly: 1,
        bald: 1,
        tash: 1,
        specs: 1,
        hair: '#d8d2c8',
        hip: 0.14,
      }));
      const st = BOXES.find((b) => b.t === 'step' && b.x > 0) || { x: 4.95, z: -15.6, h: 0.34 };
      u.root.position.set(st.x + 0.02, st.h, st.z + 0.1);
      u.root.rotation.y = -PI / 2 + 0.35;
      const L = new Heap();
      for (const k of [-1, 1]) {
        rod(L, [k * 0.09, 0.13, 0.02], [k * 0.15, 0.2, 0.4], 0.115, 0.1, '#3f7fb0');
        rod(L, [k * 0.15, 0.2, 0.4], [k * 0.14, -0.12, 0.44], 0.1, 0.12, '#3f7fb0');
        rod(L, [k * 0.14, -0.1, 0.44], [k * 0.14, -0.3, 0.44], 0.045, 0.04, '#8a5535');
        L.box(0.1, 0.05, 0.24, '#6b4328', k * 0.14, -0.31, 0.5);
      }
      for (const y of [0.02, -0.08]) L.box(0.46, 0.02, 0.24, '#f4e3b2', 0, y, 0.45);
      u.root.add(part(L));
      const N = new Heap();
      for (const k of [-1, 1]) {
        N.box(0.27, 0.36, 0.012, '#f6f1e2', k * 0.13, 0, Math.abs(0.03), 0, k * 0.22);
        for (let i = 0; i < 5; i++) N.box(0.2, 0.012, 0.004, '#8c8578', k * 0.13, 0.02 - i * 0.035, 0.041, 0, k * 0.22);
        N.box(0.22, 0.045, 0.004, '#2a2440', k * 0.13, 0.12, 0.041, 0, k * 0.22);
      }
      N.box(0.1, 0.09, 0.004, '#c4452f', 0.13, 0.03, 0.044, 0, 0.22);
      const pp = (this.paper = part(N));
      pp.position.set(0, 0.33, 0.46);
      u.tor.add(pp);
      s.add(u.root);
      // tea glass beside him
      const T = new Heap();
      T.cyl(0.035, 0.028, 0.09, '#c98a4b', 0, 0, 0);
      T.cyl(0.036, 0.036, 0.015, '#fff3dc', 0, 0.05, 0);
      const tm = part(T, 0);
      tm.position.set(st.x - 0.08, st.h + 0.07, st.z + 0.52);
      s.add(tm);
      this.tea = tm;
      // two kids on the roof edge
      this.kids = [
        ['#ffcf33', '#2b6f9c', '#8a5535'],
        ['#ef5d6f', '#4d9a4f', '#a56b45'],
      ].map(([top, low, skin], i) => {
        const k = puppet({ top, low, skin, hip: 0.1, s: 0.86 }),
          G = new Heap();
        for (const j of [-1, 1]) {
          rod(G, [j * 0.09, 0, 0], [j * 0.1, 0.02, 0.3], 0.085, 0.075, low);
          rod(G, [j * 0.1, 0.02, 0.3], [j * 0.1, -0.32, 0.34], 0.05, 0.042, skin);
          G.box(0.09, 0.05, 0.2, '#2c2c38', j * 0.1, -0.35, 0.39);
        }
        k.leg = part(G);
        k.leg.position.y = 0.1;
        k.root.add(k.leg);
        k.i = i;
        k.up = 0;
        s.add(k.root);
        return k;
      });
      this.perch(0);
      // aunty: used both at the window and in the chase
      const a = (this.aunty = puppet({ skin: '#96603f', top: '#2f7f5b', saree: '#c2377c', gold: '#f7c23e', angry: 1, pin: 1 })),
        K = new Heap();
      {
        const g = new THREE.CylinderGeometry(0.255, 0.37, 0.86, 18, 1);
        K.add(g, '#c2377c', 0, 0.47, 0);
        K.cyl(0.372, 0.385, 0.07, '#f7c23e', 0, 0.075, 0, 0, 0, 0, 18);
        for (let i = -2; i < 3; i++) K.box(0.025, 0.74, 0.03, '#96245c', i * 0.055, 0.46, 0.31 - Math.abs(i) * 0.006, -0.13);
      }
      a.skirt = part(K);
      a.skirt.position.y = 0;
      a.root.add(a.skirt);
      const P = new Heap();
      for (let i = 0; i < 4; i++) P.box(0.26 + 0.03 * i, 0.2, 0.03, '#c2377c', 0, -0.1 - i * 0.18, -0.02 - i * 0.03, 0.14 * i);
      P.box(0.38, 0.06, 0.035, '#f7c23e', 0, -0.74, -0.13, 0.4);
      a.pallu = part(P);
      a.pallu.position.set(0.1, 0.46, -0.2);
      a.tor.add(a.pallu);
      a.foot = [1, -1].map((k) => {
        const F = new Heap();
        orbIn(F, 0.06, '#96603f', 0, 0.05, 0.03, 1, 0.8, 1.6);
        F.box(0.11, 0.03, 0.25, '#6b3f7a', 0, 0.015, 0.03);
        const m = part(F, 0);
        m.position.x = k * 0.12;
        a.root.add(m);
        return m;
      });
      s.add(a.root);
      // the neighbour who leans out
      this.nbr = puppet({ skin: '#7b4a2e', top: '#f2b134', low: '#f2b134', tash: 1, angry: 1 });
      s.add(this.nbr.root);
    }
    perch(k) {
      this.pk = k;
      const A = PLACE.perch
        ? PLACE.perch
        : k
        ? [
            [-2.7, ENDH + 0.14, ENDZ - 0.16, 0],
            [-1.75, ENDH + 0.14, ENDZ - 0.16, 0.1],
          ]
        : [
            [-HALF - 0.02, ROOF + 0.11, -17.4, PI / 2 - 0.35],
            [-HALF - 0.02, ROOF + 0.11, -18.45, PI / 2 - 0.5],
          ];
      this.kids.forEach((q, i) => {
        const [x, y, z, r] = A[i];
        q.root.position.set(x, y, z);
        q.y = y;
        q.root.rotation.y = r;
      });
    }

    animals() {
      const s = this.s;
      {
        // dog
        const c = '#c98f55',
          w = '#f4e3c8',
          root = new THREE.Group(),
          bod = grp(root),
          B = new Heap(),
          K = new Heap(),
          T = new Heap();
        orbIn(B, 0.13, c, 0, 0, 0, 0.92, 0.95, 2);
        orbIn(B, 0.115, w, 0, -0.03, 0.12, 0.9, 0.9, 1.2);
        rod(B, [0, 0.04, 0.2], [0, 0.17, 0.3], 0.075, 0.065, c);
        B.add(new THREE.TorusGeometry(0.073, 0.014, 5, 12), '#c4452f', 0, 0.12, 0.265, -0.915);
        bod.add(part(B));
        orbIn(K, 0.1, c, 0, 0, 0, 0.95, 0.95, 1.05);
        orbIn(K, 0.055, w, 0, -0.025, 0.11, 1, 0.8, 1.4);
        orbIn(K, 0.022, '#1b1430', 0, -0.005, 0.185);
        for (const k of [-1, 1]) {
          K.add(new THREE.ConeGeometry(0.042, 0.11, 6), '#8f5e33', k * 0.065, 0.1, -0.02, -0.2, 0, -k * 0.35);
          orbIn(K, 0.016, '#1b1430', k * 0.045, 0.025, 0.09);
        }
        const h = part(K);
        h.position.set(0, 0.23, 0.35);
        bod.add(h);
        rod(T, [0, 0, 0], [0, 0.14, -0.1], 0.026, 0.022, c);
        rod(T, [0, 0.14, -0.1], [0, 0.22, -0.03], 0.022, 0.014, w);
        const tl = part(T);
        tl.position.set(0, 0.06, -0.24);
        bod.add(tl);
        const G = new Heap();
        rod(G, [0, 0, 0], [0, -0.28, 0], 0.032, 0.024, c);
        orbIn(G, 0.034, w, 0, -0.29, 0.015, 1, 0.7, 1.4);
        const l0 = part(G),
          leg = [
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ].map(([a, b], i) => {
            const m = i ? ink(new THREE.Mesh(l0.geometry, l0.material)) : l0;
            m.castShadow = true;
            m.position.set(a * 0.07, 0.3, b * 0.18);
            root.add(m);
            return m;
          });
        bod.position.y = 0.36;
        s.add(root);
        this.dog = { root, bod, h, tl, leg, x: -3.1, z: -11, yaw: 0, m: 'nap', w: rnd(4, 8), ph: 0, lie: 1, go: null, at: V() };
      }
      {
        // cow, sitting down
        const c = '#f3ead8',
          d = '#b98252',
          root = new THREE.Group(),
          B = new Heap();
        orbIn(B, 0.42, c, 0, 0.42, -0.12, 0.92, 0.94, 1.85, 18);
        orbIn(B, 0.3, d, 0.12, 0.6, -0.42, 1, 0.72, 1.3);
        orbIn(B, 0.25, d, -0.2, 0.5, 0.12, 0.8, 0.8, 1);
        orbIn(B, 0.22, c, 0, 0.8, 0.32, 0.8, 0.7, 1.1);
        rod(B, [0, 0.52, 0.5], [0, 0.92, 0.86], 0.25, 0.16, c);
        orbIn(B, 0.13, c, 0, 0.5, 0.72, 0.6, 1.3, 1);
        for (const k of [-1, 1]) {
          rod(B, [k * 0.24, 0.14, 0.42], [k * 0.27, 0.09, 0.86], 0.1, 0.075, c);
          rod(B, [k * 0.27, 0.09, 0.86], [k * 0.2, 0.07, 0.6], 0.065, 0.055, c);
          orbIn(B, 0.07, '#4a3a3a', k * 0.2, 0.07, 0.58);
          orbIn(B, 0.2, c, k * 0.33, 0.22, -0.5, 0.75, 0.9, 1.6);
          rod(B, [k * 0.4, 0.08, -0.35], [k * 0.38, 0.07, 0.02], 0.075, 0.055, c);
          orbIn(B, 0.065, '#4a3a3a', k * 0.38, 0.07, 0.06);
        }
        B.add(new THREE.TorusGeometry(0.225, 0.024, 6, 18), '#c4452f', 0, 0.74, 0.7, -0.835);
        orbIn(B, 0.05, '#f7c23e', 0, 0.55, 0.86);
        root.add(part(B));
        const h = grp(root),
          K = new Heap();
        h.position.set(0, 1.02, 0.92);
        orbIn(K, 0.155, c, 0, 0.03, 0.02, 1, 1.02, 1.1);
        rod(K, [0, 0.02, 0.05], [0, -0.1, 0.32], 0.135, 0.1, c);
        orbIn(K, 0.108, '#d9a08c', 0, -0.11, 0.35, 1.12, 0.8, 0.8);
        for (const k of [-1, 1]) {
          orbIn(K, 0.02, '#5a3030', k * 0.05, -0.08, 0.43);
          orbIn(K, 0.034, '#ffffff', k * 0.118, 0.06, 0.12);
          orbIn(K, 0.024, '#1b1430', k * 0.13, 0.055, 0.135);
          K.box(0.02, 0.02, 0.085, d, k * 0.13, 0.09, 0.125, 0, 0, k * 0.2);
          rod(K, [k * 0.08, 0.15, -0.02], [k * 0.17, 0.27, -0.02], 0.036, 0.026, '#2b6f9c');
          rod(K, [k * 0.17, 0.27, -0.02], [k * 0.13, 0.41, 0.01], 0.026, 0.008, '#f7c23e');
        }
        orbIn(K, 0.07, d, 0, 0.12, 0.1, 1, 1, 0.7);
        h.add(part(K));
        const J = new Heap();
        orbIn(J, 0.088, '#e6c4ae', 0, 0, 0.05, 1, 0.5, 1.1);
        rod(J, [0.05, 0.01, 0.1], [0.2, -0.02, 0.16], 0.007, 0.004, '#5ba34d');
        rod(J, [0.05, 0.01, 0.1], [0.17, -0.07, 0.17], 0.007, 0.004, '#7cbb52');
        const jaw = part(J);
        jaw.position.set(0, -0.19, 0.28);
        h.add(jaw);
        const E = new Heap();
        orbIn(E, 0.1, d, 0.1, 0, 0, 1.15, 0.42, 0.6);
        const e0 = part(E),
          e1 = ink(new THREE.Mesh(e0.geometry, e0.material));
        e0.position.set(0.13, 0.09, -0.03);
        e1.position.set(-0.13, 0.09, -0.03);
        h.add(e0, e1);
        const T = new Heap();
        rod(T, [0, 0, 0], [0, -0.42, -0.1], 0.028, 0.02, c);
        orbIn(T, 0.055, '#4a3a3a', 0, -0.48, -0.12, 0.8, 1.5, 0.8);
        const tl = part(T);
        tl.position.set(0, 0.66, -0.88);
        root.add(tl);
        s.add(root);
        this.cow = { root, h, jaw, ear: [e0, e1], tl, look: 0, ly: 0, flick: 0, on: false };
      }
      {
        // pigeons: two draw calls for the lot
        const n = (this.pn = 9),
          B = new Heap(),
          W = new Heap();
        orbIn(B, 0.07, '#8f96a8', 0, 0, 0, 0.9, 0.9, 1.6, 10);
        orbIn(B, 0.045, '#4f6f78', 0, 0.07, 0.09, 1, 1.1, 1, 8);
        B.add(new THREE.ConeGeometry(0.012, 0.04, 5), '#e9a13b', 0, 0.07, 0.145, PI / 2);
        B.box(0.07, 0.012, 0.12, '#5b6072', 0, 0.01, -0.14);
        for (const k of [-1, 1]) B.box(0.008, 0.06, 0.008, '#d8604a', k * 0.025, -0.08, 0);
        W.box(0.2, 0.012, 0.12, '#aab0c0', 0.1, 0, 0);
        W.box(0.06, 0.014, 0.1, '#5b6072', 0.21, 0, -0.01);
        const mk = (H, k) => {
          const m = H.mesh(),
            i = new THREE.InstancedMesh(m.geometry, MAT, k);
          m.material.dispose();
          i.castShadow = true;
          i.frustumCulled = false;
          s.add(i);
          return i;
        };
        this.pb = mk(B, n);
        this.pw = mk(W, n * 2);
        this.pz = -25;
        this.px = 2.6;
        this.pig = Array.from({ length: n }, (_, i) => ({
          hx: rnd(-0.9, 0.9),
          hz: rnd(-1.4, 1.4),
          p: V(),
          v: V(),
          yaw: R() * 6,
          fly: 0,
          ph: R() * 9,
          i,
        }));
        this.settle(-25, 2.7);
      }
    }
    settle(z, x) {
      this.pz = z;
      this.px = x;
      for (const q of this.pig) {
        q.p.set(x + q.hx, 0.115, z + q.hz);
        q.fly = 0;
      }
    }
    scatter() {
      if (this.pig[0].fly) return;
      for (const q of this.pig) {
        q.fly = 0.001;
        q.dl = R() * 0.18;
        q.v.set(Math.sign(this.px) * rnd(0.4, 2.2) + q.hx, rnd(3, 4.6), rnd(-3, 1.5));
      }
      if (this.snd.ok)
        for (let i = 0; i < 7; i++)
          this.snd.hiss(
            this.snd.out(this.px / 6, 0.5),
            this.snd.x.currentTime + i * 0.062,
            'bandpass',
            900 + i * 70,
            1,
            0.05,
            0.03,
            0.012,
          );
    }

    cycle() {
      const root = new THREE.Group(),
        F = new Heap(),
        k = '#1d4f86';
      for (const [a, b] of [
        [
          [0, 0.36, 0],
          [0, 0.88, -0.17],
        ],
        [
          [0, 0.84, -0.15],
          [0, 0.86, 0.32],
        ],
        [
          [0, 0.36, 0],
          [0, 0.8, 0.34],
        ],
        [
          [0, 0.36, 0],
          [0, 0.33, -0.52],
        ],
        [
          [0, 0.8, -0.15],
          [0, 0.33, -0.52],
        ],
        [
          [0, 0.95, 0.3],
          [0, 0.33, 0.52],
        ],
      ])
        rod(F, a, b, 0.02, 0.02, k);
      rod(F, [-0.25, 1, 0.27], [0.25, 1, 0.27], 0.015, 0.015, '#d5d2ca');
      F.box(0.16, 0.06, 0.25, '#33283a', 0, 0.91, -0.18);
      F.box(0.18, 0.02, 0.36, '#8d8a86', 0, 0.7, -0.52);
      for (const s of [-1, 1]) {
        F.cyl(0.11, 0.11, 0.32, '#d5d2ca', s * 0.17, 0.62, -0.52);
        F.cyl(0.06, 0.07, 0.07, '#b7b3a8', s * 0.17, 0.81, -0.52);
      }
      orbIn(F, 0.035, '#ffcf33', 0.12, 1.04, 0.27);
      root.add(part(F));
      const W = new Heap();
      W.add(new THREE.TorusGeometry(0.31, 0.024, 6, 22), '#2a2733', 0, 0, 0, 0, PI / 2);
      for (let i = 0; i < 4; i++) W.box(0.01, 0.6, 0.01, '#d5d2ca', 0, 0, 0, (i * PI) / 4);
      const w0 = part(W, 0),
        w1 = new THREE.Mesh(w0.geometry, w0.material);
      w0.position.set(0, 0.335, -0.52);
      w1.position.set(0, 0.335, 0.52);
      w1.castShadow = true;
      root.add(w0, w1);
      const r = puppet({ skin: '#7b4a2e', top: '#e9e2d0', low: '#c7432e', belly: 1, tash: 1, hip: 1.02 });
      r.tor.position.z = -0.18;
      r.tor.rotation.x = 0.22;
      root.add(r.root);
      const lg = (a, b, c) => {
          const H = new Heap();
          H.cyl(b, a, 0.44, c, 0, 0, 0);
          const m = part(H);
          m.userData.l = 0.44;
          root.add(m);
          return m;
        },
        leg = [0, 1].map(() => [lg(0.1, 0.08, '#c7432e'), lg(0.05, 0.042, '#7b4a2e')]);
      this.s.add(root);
      this.cyc = { root, wh: [w0, w1], r, leg, ph: 0, at: V() };
      // the two lanes he uses, each behind a roller shutter so the wall looks shut the rest of the time
      this.gate = LANE.map((l) => {
        const D = new Heap(),
          x = l.s * (HALF - 0.05);
        D.box(0.03, 2.45, 1.6, '#fff3dc', x, 1.22, l.z);
        D.box(0.03, 2.25, 1.36, '#1d1830', x - l.s * 0.012, 1.12, l.z);
        D.box(0.2, 0.2, 1.6, '#8d8a86', x - l.s * 0.06, 2.36, l.z);
        const d = part(D, 0);
        this.s.add(d);
        const S = new Heap();
        for (let i = 0; i < 14; i++)
          S.box(0.03 + 0.02 * (i % 2), 0.16, 1.34, i % 2 ? '#4f8f9c' : '#5da3b0', 0, -0.08 - i * 0.16, 0);
        S.box(0.07, 0.06, 1.36, '#2f5d68', 0, -2.22, 0);
        const m = part(S, 0);
        m.position.set(x - l.s * 0.04, 2.27, l.z);
        this.s.add(m);
        m.o = 0;
        m.frame = d;
        return m;
      });
    }

    // ---------- speech ----------
    bubbles() {
      this.inset = { t: 0, r: 0, b: 0, l: 0 };
      const pr = document.createElement('div');
      pr.style.cssText =
        'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.body.append(pr);
      const f = () => {
        const c = getComputedStyle(pr);
        this.inset = {
          t: parseFloat(c.paddingTop) || 0,
          r: parseFloat(c.paddingRight) || 0,
          b: parseFloat(c.paddingBottom) || 0,
          l: parseFloat(c.paddingLeft) || 0,
        };
        for (const b of this.pool) {
          b.w = b.e.offsetWidth;
          b.h = b.e.offsetHeight;
        }
      };
      addEventListener('resize', f);
      for (let i = 0; i < 4; i++) {
        const e = document.createElement('p');
        e.className = 'say';
        e.style.opacity = 0;
        e.setAttribute('aria-hidden', 'true');
        document.body.append(e);
        this.pool.push({ e, t: 0, p: null, w: 0, h: 0, who: '' });
      }
      f();
    }
    // pos can be a moving Vector3, the bubble follows it
    say(text, pos, sec = 2, who = 'kid') {
      const b =
        this.pool.find((q) => q.t > 0 && q.who === who) ||
        this.pool.find((q) => q.t <= 0) ||
        this.pool.reduce((a, q) => (q.t < a.t ? q : a));
      b.e.textContent = text;
      b.e.className = 'say ' + who;
      b.t = sec;
      b.p = pos;
      b.who = who;
      b.w = b.e.offsetWidth;
      b.h = b.e.offsetHeight;
    }
    hush(who) {
      for (const b of this.pool)
        if (!who || b.who === who) {
          b.t = 0;
          b.e.style.opacity = 0;
        }
    }
    pick(k) {
      const L = LINES_[k];
      let i = (R() * L.length) | 0;
      if (i === this.used[k]) i = (i + 1) % L.length;
      this.used[k] = i;
      return L[i];
    }
    seen(p) {
      if (!this.cam) return false;
      _p.copy(p).project(this.cam);
      return _p.z < 1 && Math.abs(_p.x) < 1.02 && Math.abs(_p.y) < 1.02;
    }
    words(dt) {
      const c = this.cam,
        I = this.inset,
        W = innerWidth,
        H = innerHeight,
        done = [];
      if (!c) return;
      c.updateMatrixWorld();
      for (const b of this.pool) {
        if (b.t <= 0) continue;
        b.t -= dt;
        _p.copy(b.p).project(c);
        if (b.t <= 0 || _p.z > 1 || Math.abs(_p.x) > 1.5 || Math.abs(_p.y) > 1.6) {
          b.e.style.opacity = 0;
          continue;
        }
        const sx = ((_p.x + 1) / 2) * W,
          sy = ((1 - _p.y) / 2) * H,
          x = clamp(sx - b.w / 2, I.l + 8, Math.max(I.l + 8, W - I.r - b.w - 8));
        let y = clamp(sy - b.h - 12, I.t + 8, Math.max(I.t + 8, H - I.b - b.h - 14));
        for (const d of done)
          if (x < d.x + d.w && x + b.w > d.x && y < d.y + d.h + 8 && y + b.h + 8 > d.y)
            y = d.y - b.h - 8 > I.t + 8 ? d.y - b.h - 8 : d.y + d.h + 12;
        b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        b.e.style.setProperty('--t', clamp(sx - x, 20, b.w - 20).toFixed(0) + 'px');
        b.e.style.opacity = Math.min(1, b.t * 5);
        done.push({ x, y, w: b.w, h: b.h });
      }
    }
    chat(k, who) {
      if (this.quiet > 0 || this.ch || this.sc) return false;
      const P = who === 'kid' ? this.kids[(R() * 2) | 0] : this.uncle;
      crown(P);
      if (!this.seen(P.at)) return false;
      this.quiet = 2.4;
      P.talk = 1.6;
      this.say(this.pick(k), P.at, 2.1, who);
      return true;
    }

    // ---------- things that happen ----------
    on(kind, e) {
      const s = this.snd,
        p = e && Number.isFinite(e.x) ? _b.set(e.x, e.y || 0, e.z || 0).clone() : null,
        pan = p ? clamp(p.x / 6, -0.7, 0.7) : 0,
        both = (k, u, odds) => {
          if (R() < odds) R() < 0.6 ? this.chat(k, 'kid') || this.chat(u, 'uncle') : this.chat(u, 'uncle') || this.chat(k, 'kid');
        };
      if (kind === 'four' || kind === 'six') {
        for (const k of this.kids) k.up = kind === 'six' ? 2.4 : 1.6;
        s.kids('cheer', -0.3);
        if (kind === 'six' && R() < 0.6) setTimeout(() => s.whistle(0.2), 500);
        both('kShot', 'uShot', kind === 'six' ? 1 : 0.75);
        this.scatter();
      } else if (kind === 'out') {
        s.kids('groan', -0.3);
        both('kOut', 'uOut', 0.8);
      } else if (kind === 'glass') {
        this.scatter();
        s.aunty('gasp', pan);
        for (const k of this.kids) k.duck = 2.2;
      } else if (kind === 'roof') both('kRoof', 'uRoof', 1);
      else if (kind === 'drop') {
        if (this.chat('kDrop', 'kid')) s.kids('groan', -0.3);
      } else if (kind === 'near' && p) {
        if (this.uncle.root.position.distanceTo(p) < 3.2) {
          this.uncle.jump = 0.7;
          if (this.chat('uNear', 'uncle')) s.uncle(pan);
        } else if (this.kids[0].root.position.distanceTo(p) < 4) {
          for (const k of this.kids) k.duck = 0.8;
          this.chat('kNear', 'kid');
        }
        if (this.dog.at.set(this.dog.x, 0, this.dog.z).distanceTo(p) < 2.6) {
          this.wakeDog();
          s.dog(pan);
        }
      } else if (kind === 'wallbang' && p) {
        this.on('near', e);
        if (this.nb || this.sc || this.ch || this.lastBang > this.t - 9 || R() > 0.45) return;
        let best = -1,
          bd = 5.5;
        WINDOWS.forEach((w, i) => {
          const d = Math.abs(w.z - p.z) + Math.abs(w.y - p.y) * 0.4;
          if (w.s * p.x > 0 && d < bd && this.w.glass[i] && this.w.glass[i].visible) {
            bd = d;
            best = i;
          }
        });
        if (best < 0) return;
        this.lastBang = this.t;
        const A = R() < 0.6;
        this.nb = { P: A ? this.aunty : this.nbr, A, w: WINDOWS[best], t: 0, said: 0 };
        this.nb.i = best;
        this.w.glass[best].visible = false;
        this.quiet = 3;
      }
    }
    // a person at a window: k 0 inside, 1 leaning out
    lean(P, w, k, t, shout) {
      const s = w.s;
      P.root.visible = true;
      P.root.position.set(s * (HALF + 0.38 - 0.5 * k), w.y - 1.34, w.z);
      P.root.rotation.set(0, (-s * PI) / 2 + s * 0.55, 0);
      P.tor.rotation.set(0.16 + 0.08 * Math.sin(t * 5) * shout, 0, 0.05 * Math.sin(t * 3.1));
      P.tor.position.y = 0.88;
      if (P.skirt) {
        P.skirt.visible = P.pallu.visible = false;
        for (const f of P.foot) f.visible = false;
      }
      const S = P.root.position;
      reach(P, s > 0 ? 0 : 1, _b.set(S.x - s * 0.24, w.y - 0.4, w.z - 0.38));
      const o = s > 0 ? 1 : 0;
      if (P === this.aunty) {
        const pin = 1;
        swing(P, pin, -2.35 + Math.sin(t * 12) * 0.5 * shout, -0.35);
        if (pin !== o) reach(P, 0, _b.set(S.x - s * 0.3, w.y - 0.4, w.z + 0.34));
      } else swing(P, o, -1.6 + Math.sin(t * 10) * 0.35 * shout, o ? -0.3 : 0.3);
      talk(P, shout, t);
      crown(P);
    }
    dress() {
      const a = this.aunty;
      a.skirt.visible = a.pallu.visible = true;
      for (const f of a.foot) f.visible = true;
      a.root.visible = true;
      a.root.rotation.set(0, 0, 0);
      a.tor.position.y = 0.88;
    }

    // aunty at the broken window
    scoldStart(i) {
      this.nbOff(i);
      this.sc = { w: WINDOWS[i], t: 0, n: 0 };
      this.snd.aunty('gasp', WINDOWS[i].s * 0.4);
    }
    scoldTick(dt, t) {
      const c = this.sc;
      if (!c) return;
      c.t += dt;
      if (c.t < 0.3) {
        this.aunty.root.visible = false;
        return;
      }
      const k = 1 - Math.pow(1 - clamp((c.t - 0.3) * 4.5, 0, 1), 3);
      this.lean(this.aunty, c.w, k, t, k > 0.6 ? 1 : 0);
      this.aunty.head.rotation.set(
        0.1 + 0.1 * Math.sin(t * 9),
        (c.w.s > 0 ? 0.5 : -0.5) * 0 + 0.35 * Math.sin(t * 1.9),
        0.12 * Math.sin(t * 7),
      );
      if (c.t > 0.55 && c.n === 0) {
        c.n = 1;
        this.say(this.pick('window'), this.aunty.at, 2.3, 'aunty');
        this.snd.last.aunty = -99;
        this.snd.aunty('shout', c.w.s * 0.4);
      } else if (c.t > 1.95 && c.n === 1) {
        c.n = 2;
        this.snd.aunty('rant', c.w.s * 0.4);
      }
    }
    scoldOff() {
      if (!this.sc) return;
      this.sc = null;
      this.aunty.root.visible = false;
      this.hush('aunty');
    }
    nbOff(broken = -1) {
      if (!this.nb) return;
      this.nb.P.root.visible = false;
      if (this.nb.i !== broken) this.w.glass[this.nb.i].visible = true;
      this.nb = null;
      this.hush('aunty');
      this.hush('uncle');
    }

    // ---------- the chase ----------
    chaseStart(i, P, others = []) {
      this.cancel();
      this.nbOff(i);
      this.scoldOff();
      this.hush();
      this.dress();
      this.ch = {
        P,
        z: -49,
        t: 0,
        ph: 0,
        lead: 0.6,
        m: 'run',
        next: 0.5,
        sl: 0.35,
        fl: 0,
        cut: true,
        ob: others,
        w: WINDOWS[i] || WINDOWS[0],
      };
      P.head.add(this.yell);
    }
    path(z) {
      let x = Math.sin(z * 0.33) * 0.85;
      const O = [...this.ch.ob.map((m) => (m.cx !== undefined ? [m.cx, m.cz] : [m.x, m.z]))];
      if (this.cow.on) O.push([this.cow.root.position.x, this.cow.root.position.z, 1.7]);
      for (const [a, b, w = 1.25] of O)
        if (Number.isFinite(a)) {
          const d = x - a,
            g = Math.exp(-(((z - b) / 2.1) ** 2));
          if (Math.abs(d) < w) x += g * ((a > 0 ? -1 : 1) * w - d);
        }
      return clamp(x, -3.4, 3.4);
    }
    puff(x, y, z, n, sz = 0.09, col = '#e8d5b5', up = 1) {
      const d = this.dust,
        c = COL(col);
      while (n--) {
        const b = d.bits[d.n];
        d.setColorAt(d.n, c);
        b.p.set(x + rnd(-0.1, 0.1), y, z + rnd(-0.1, 0.1));
        b.v.set(rnd(-0.9, 0.9), rnd(0.3, 1.2) * up, rnd(-0.9, 0.5));
        b.t = 0;
        b.l = rnd(0.35, 0.6);
        b.s = sz * rnd(0.6, 1.3);
        d.n = (d.n + 1) % d.bits.length;
      }
      d.instanceColor.needsUpdate = true;
    }
    toss1(x, z) {
      const m = this.slip[(this.sn = 1 - (this.sn || 0))];
      m.visible = true;
      m.position.set(x, 0.15, z);
      m.v.set(rnd(-1, 1), rnd(3.2, 4.4), rnd(0.4, 2.2));
      m.r.set(rnd(8, 14), rnd(-6, 6), rnd(4, 9));
    }
    chaseTick(dt, lead = 0.5) {
      const c = this.ch;
      if (!c) return null;
      const A = this.aunty,
        P = c.P,
        s = this.snd,
        cam = { p: _b.clone(), l: V(), f: 50, cut: c.cut };
      c.cut = false;
      c.t += dt;
      const t = c.t;
      P.g.visible = true;
      this.yell.scale.y = 0.7 + 0.45 * Math.abs(Math.sin(t * 11));
      if (c.m === 'run') {
        c.lead += (clamp(lead, 0, 1) - c.lead) * near(5, dt);
        const g = lerp(0.85, 4.3, c.lead),
          sp = 5.3;
        c.z += sp * dt;
        if (c.z > -6) {
          c.z = -49;
          cam.cut = true;
        }
        const z = c.z,
          x = this.path(z),
          x2 = this.path(z + 0.3),
          yaw = Math.atan2(x2 - x, 0.3),
          az = z - g,
          ax = this.path(az),
          ay = Math.atan2(this.path(az + 0.3) - ax, 0.3),
          fl = t * 15,
          back = Math.sin(t * 2.3) > 0.45;
        c.x = x;
        const h = (k) =>
          V(
            x + k * (0.34 + 0.08 * Math.sin(fl * 0.7 + k)),
            1.72 + 0.17 * Math.sin(fl + k),
            z + 0.1 + 0.16 * Math.cos(fl * 1.1 + k * 2),
          );
        P.move(x, z, yaw, 6.2, dt, { hands: [h(1), h(-1)], lean: 0.1, look: back ? V(ax, 1.5, az) : V(x + 0.5, 1.35, z + 5) });
        const st = Math.floor(P.ph / PI);
        if (st !== c.st) {
          c.st = st;
          this.puff(x, 0.06, z - 0.15, 2, 0.1);
          s.step(0.55, 0.1);
        }
        // aunty shuffles fast with small steps
        c.ph += dt * 17;
        const b = Math.abs(Math.sin(c.ph));
        A.root.position.set(ax, b * 0.055, az);
        A.root.rotation.set(0, ay, Math.sin(c.ph) * 0.075);
        A.tor.rotation.set(0.2 + 0.05 * b, Math.sin(c.ph) * 0.16, 0);
        A.skirt.rotation.set(0.06 * Math.sin(c.ph * 2), Math.sin(c.ph) * 0.14, 0);
        A.foot.forEach((f, i) => {
          const q = Math.sin(c.ph + i * PI);
          f.position.z = 0.16 + q * 0.24;
          f.position.y = Math.max(0, Math.cos(c.ph + i * PI)) * 0.12;
          f.rotation.x = -q * 0.4;
        });
        A.pallu.rotation.x = 0.75 + 0.25 * Math.sin(t * 13);
        const hit = clamp(1 - c.lead * 2.2, 0, 1);
        swing(A, 1, -2.5 + Math.sin(t * (9 + hit * 7)) * (0.4 + 0.55 * hit), -0.2);
        swing(A, 0, back ? -1.5 : -0.75 + Math.sin(c.ph) * 0.5, 0.3);
        A.head.rotation.set(-0.05, 0, 0.08 * Math.sin(t * 8));
        talk(A, Math.sin(t * 2.1) > -0.5, t);
        crown(A);
        const st2 = Math.floor(c.ph / PI);
        if (st2 !== c.s2) {
          c.s2 = st2;
          if (st2 % 2) this.puff(ax, 0.05, az - 0.2, 1, 0.08);
        }
        if (t > c.next) {
          c.next = t + rnd(2.1, 2.7);
          this.say(this.pick('chase'), A.at, 1.8, 'aunty');
          s.aunty(R() < 0.4 ? 'rant' : 'shout', -0.15);
        }
        if (t > c.sl) {
          c.sl = t + rnd(1.7, 2.6);
          this.toss1(x, z - 0.1);
        }
        if (R() < dt * 7) this.puff(x + rnd(-0.15, 0.15), 1.75, z, 1, 0.028, '#bfeaf5', 1.6);
        const bob = this.calm ? 0 : Math.sin(c.ph) * 0.018;
        cam.p.set(lerp(this.path(z + 3.5), x, 0.5) + 1.15, 0.62 + bob, z + 3.5);
        cam.l.set(lerp(x, ax, 0.42), 1.08, lerp(z, az, 0.42));
        cam.f = 48;
      } else if (c.m === 'caught') {
        const x = c.x,
          z = c.z,
          y = 0.16 + 0.03 * Math.sin(t * 9),
          tw = Math.sin(t * 5.5),
          e = clamp(t * 4, 0, 1);
        P.pose({
          x,
          z,
          yaw: 0.12,
          tilt: e * (0.3 + 0.05 * tw),
          lean: 0.02,
          crouch: 0.02 - 0.03 * Math.abs(tw),
          twist: -0.1,
          look: V(x + 0.5, 1.5 + 0.2 * tw, z + 2),
          hands: [V(x + 0.4, 1.35 + 0.14 * Math.sin(t * 14), z + 0.22), V(x - 0.24, 1.42, z + 0.17)],
          feet: [V(x + 0.12, 0.05 * Math.max(0, tw), z), V(x - 0.08, 0.05 * Math.max(0, -tw), z + 0.04)],
          toe: [0.35, 0.35],
        });
        const hd = P.head.position;
        A.root.position.set(x - 0.68, 0, z - 0.02);
        A.root.rotation.set(0, 0.75, 0);
        A.tor.rotation.set(0.04, 0.12, 0.05 * tw);
        A.skirt.rotation.set(0, 0, 0);
        A.pallu.rotation.x = 0.08;
        A.foot.forEach((f, i) => {
          f.position.set(i ? -0.12 : 0.12, 0, 0.2);
          f.rotation.x = 0;
        });
        reach(A, 0, _b.set(hd.x - 0.18, hd.y + 0.01, hd.z + 0.02));
        swing(A, 1, -2.2 + Math.sin(t * 6) * 0.3, -0.4);
        face(A, hd, dt);
        talk(A, t % 2.6 < 1.5, t);
        crown(A);
        c.bp.set(hd.x + 0.3, hd.y + 0.22, hd.z);
        if (c.n === 0 && t > 0.25) {
          c.n = 1;
          this.say(this.pick('caught'), A.at, 2.6, 'aunty');
          s.aunty('caught', -0.2);
        }
        if (c.n === 1 && t > 1.35) {
          c.n = 2;
          this.say(this.pick('whine'), c.bp, 2.2, 'kid');
        }
        if (R() < dt * 5) this.puff(hd.x + 0.34, hd.y + 0.12, hd.z - 0.05, 1, 0.022, '#bfeaf5', 1.5);
        cam.p.set(x + 0.25, 1.3, z + 2.75);
        cam.l.set(x - 0.3, 1.22, z);
        cam.f = 44;
      } else {
        const q = c.sc,
          i = q.x < 0 ? 1 : -1,
          bx = q.x + i * 0.12,
          bz = q.z - q.d / 2 - 0.42,
          k = clamp(t / 0.5, 0, 1),
          x = lerp(q.x + i * 2.1, bx, k),
          z = lerp(bz - 1.2, bz, k),
          y = Math.sin(k * PI) * 0.5,
          peek = k === 1 && Math.sin(t * 2.2 - 2) > 0.35 ? 0.16 : 0;
        if (k < 1)
          P.pose({
            x,
            y,
            z,
            yaw: (-i * PI) / 2 + 0.4,
            lean: 0.95,
            crouch: 0.2,
            hands: [V(x - i * 0.5, y + 0.8, z + 0.3), V(x - i * 0.5, y + 0.8, z)],
            feet: [V(x + i * 0.55, y + 0.45, z - 0.25), V(x + i * 0.62, y + 0.3, z - 0.05)],
          });
        else {
          c.pk = (c.pk || 0) + (peek - (c.pk || 0)) * near(9, dt);
          P.pose({
            x,
            z,
            yaw: 0.25 * i,
            lean: 0.42,
            crouch: 0.47 - c.pk,
            look: peek ? V(q.x + i * 1.6, 1.3, q.z + 1.8) : V(q.x + i * 2.6, 0.7, q.z - 0.6),
            hands: [V(x + 0.17, 0.74 + c.pk, z + 0.32), V(x - 0.17, 0.74 + c.pk, z + 0.32)],
            feet: [V(x + 0.15, 0, z + 0.05), V(x - 0.15, 0, z - 0.12)],
          });
          if (!c.d) {
            c.d = 1;
            this.puff(x, 0.08, z, 8, 0.13);
            s.ground(5, 'road', 0, 0);
          }
        }
        const r = clamp((t - 0.35) / 1.05, 0, 1),
          az = lerp(q.z - 3.8, q.z + 1.55, r),
          ax = q.x + i * 1.35;
        c.ph += dt * (r < 1 ? 17 : 0);
        const b = r < 1 ? Math.abs(Math.sin(c.ph)) : 0,
          ty = r < 1 ? 0 : -i * 0.5 + Math.sin(t * 1.7) * 0.75;
        A.root.position.set(ax, b * 0.055, az);
        A.ry = (A.ry || 0) + (ty - (A.ry || 0)) * near(7, dt);
        A.root.rotation.set(0, A.ry, r < 1 ? Math.sin(c.ph) * 0.07 : 0);
        A.tor.rotation.set(r < 1 ? 0.2 : 0.05, 0, 0);
        A.skirt.rotation.set(0, r < 1 ? Math.sin(c.ph) * 0.14 : 0, 0);
        A.pallu.rotation.x = r < 1 ? 0.75 : 0.08;
        A.foot.forEach((f, j) => {
          f.position.set(j ? -0.12 : 0.12, 0, r < 1 ? 0.16 + Math.sin(c.ph + j * PI) * 0.24 : 0.2);
          f.rotation.x = 0;
        });
        swing(A, 1, -2.5 + Math.sin(t * 13) * 0.4, -0.2);
        swing(A, 0, r < 1 ? -0.8 : -0.35, r < 1 ? 0.2 : 0.75);
        A.head.rotation.set(0, r < 1 ? 0 : 0.45 * Math.sin(t * 2.6), 0);
        talk(A, t % 2.4 > 0.9, t);
        crown(A);
        c.bp.copy(P.head.position);
        c.bp.y += 0.25;
        if (c.n === 0 && t > 1.45) {
          c.n = 1;
          this.say(this.pick('gone'), A.at, 2.5, 'aunty');
          s.aunty('shout', -0.1);
        }
        if (c.n === 1 && t > 2.2) {
          c.n = 2;
          this.say(this.pick('hide'), c.bp, 1.9, 'kid');
        }
        cam.p.set(q.x + i * 4.7, 1.25, q.z + 0.9);
        cam.l.set(q.x + i * 0.55, 0.88, q.z + 0.05);
        cam.f = 48;
      }
      return cam;
    }
    chaseEnd(caught) {
      const c = this.ch;
      if (!c || c.m !== 'run') return;
      c.m = caught ? 'caught' : 'gone';
      c.t = 0;
      c.n = 0;
      c.cut = true;
      c.bp = V();
      c.x ??= 0;
      this.hush();
      this.snd.last.aunty = -99;
      if (caught) {
        c.x = clamp(this.path(c.z), -2, 2);
        c.z = clamp(c.z, -46, -4);
      } else {
        const L = BOXES.filter((b) => b.t === 'scooter');
        c.sc = L.reduce((a, b) => (Math.abs(b.z - c.z - 4) < Math.abs(a.z - c.z - 4) ? b : a), L[0]) || {
          x: -4.62,
          z: -12.6,
          d: 1.6,
        };
        this.aunty.ry = 0;
      }
    }
    chaseOff() {
      if (!this.ch) return;
      this.ch = null;
      this.yell.removeFromParent();
      this.aunty.root.visible = false;
      for (const m of this.slip) m.visible = false;
      this.hush();
    }

    // ---------- another place ----------
    // the same people move to where they belong there
    place(world) {
      this.w = world;
      this.nb = null;
      const u = this.uncle.root,
        st = BOXES.find((b) => b.t === 'step' && b.x > 0);
      u.position.set(st.x + 0.02, st.h, st.z + 0.1);
      this.tea.position.set(st.x - 0.08, st.h + 0.07, st.z + 0.52);
      for (const g of this.gate) g.visible = g.frame.visible = !PLACE.side;
      this.perch(this.pk);
    }
    // terrace: somebody in the lane below when the ball comes down
    below(x, z) {
      this.bl = { t: 0, hit: 0, x, z };
      const P = this.nbr;
      P.root.visible = true;
      P.root.position.set(x, PLACE.drop, z);
      P.root.rotation.set(0, x > 0 ? -0.9 : 0.9, 0);
      P.tor.position.y = 0.88;
      P.tor.rotation.set(0.1, 0, 0);
      const g = this.w.gateWall;
      g.visible = true;
      g.position.set(x, PLACE.drop + 0.48, z + 0.42);
    }
    belowHit(line) {
      const c = this.bl;
      if (!c || c.hit) return;
      c.hit = c.t + 0.001;
      this.say(line, this.nbr.at, 2.6, 'uncle');
      this.snd.uncle(Math.sign(c.x) * 0.3);
    }
    belowTick(dt, t, on) {
      const c = this.bl,
        P = this.nbr;
      c.t += dt;
      if (!on || c.t > 7) {
        this.bl = null;
        P.root.visible = this.w.gateWall.visible = false;
        this.hush('uncle');
        return;
      }
      const j = c.hit ? clamp((c.t - c.hit) / 0.45, 0, 1) : 0;
      P.root.position.y = PLACE.drop + Math.sin(j * PI) * 0.2;
      if (c.hit) {
        P.head.rotation.set(-0.85, 0, 0.08 * Math.sin(t * 9));
        swing(P, 1, -2.7 + 0.45 * Math.sin(t * 14), -0.25);
        swing(P, 0, -0.5, 0.7);
      } else {
        P.head.rotation.set(0.25, 0.3 * Math.sin(t), 0);
        swing(P, 1, -1.1, 0);
        swing(P, 0, -0.1, 0.1);
      }
      talk(P, !!c.hit, t);
      crown(P);
    }

    // ---------- between balls ----------
    between(force) {
      if (this.cr || this.ch || this.sc) return false;
      if (!force && (--this.wait > 0 || R() > 0.4)) return false;
      this.wait = 3;
      const k = force || (R() < 0.6 && !PLACE.side ? 'cycle' : 'dog'); // no cycling on a roof
      if (k === 'dog') {
        const d = this.dog;
        this.wakeDog();
        this.cr = { k, t: 0, x: d.x, to: -Math.sign(d.x || 1) * 3.2, z: d.z, z1: clamp(d.z - 1.6, -44, -7) };
        this.snd.dog(clamp(d.x / 6, -0.6, 0.6));
      } else {
        const f = R() < 0.5 ? 0 : 1;
        this.cr = { k: 'cycle', t: 0, a: LANE[f], b: LANE[1 - f], rang: 0 };
        this.snd.bell(LANE[f].s * 0.5);
      }
      return true;
    }
    cancel() {
      const c = this.cr;
      if (!c) return;
      if (c.k === 'dog') {
        const d = this.dog;
        d.x = Math.abs(d.x) < 2.6 ? c.to : d.x;
        d.m = 'sit';
        d.w = 2;
        d.go = null;
      }
      this.cyc.root.visible = false;
      this.cr = null;
      this.hush('rider');
    }
    crossing(dt) {
      const c = this.cr;
      if (c) c.t += dt;
      this.gate.forEach((m, i) => {
        const op = c && c.k === 'cycle' && c.t < CROSS - 0.15 && (LANE[i] === c.a || c.t > 0.7) ? 1 : 0;
        m.o += (op - m.o) * near(op ? 16 : 7, dt);
        m.scale.y = lerp(1, 0.06, m.o);
      });
      if (!c) return;
      if (c.k === 'dog') {
        const d = this.dog,
          k = clamp(c.t / 1.25, 0, 1);
        d.x = lerp(c.x, c.to, k);
        d.z = lerp(c.z, c.z1, k);
        d.yaw = Math.atan2(c.to - c.x, c.z1 - c.z);
        d.run = 6;
        if (k === 1) {
          this.cr = null;
          d.m = 'sit';
          d.w = rnd(2, 5);
          d.go = null;
        }
        return;
      }
      const k = clamp((c.t - 0.12) / (CROSS - 0.12), 0, 1),
        X = c.a.s * (HALF + 1.1),
        x = lerp(X, -X, k),
        z = lerp(c.a.z, c.b.z, clamp((k - 0.12) / 0.76, 0, 1)),
        g = this.cyc,
        sp = (2 * (HALF + 1.1)) / (CROSS - 0.12);
      g.root.visible = c.t > 0.12;
      g.root.position.set(x, 0, z);
      g.root.rotation.set(0, Math.atan2(-X * 2 * 0.76, c.b.z - c.a.z), 0);
      g.root.rotation.z = 0.05 * Math.sin(c.t * 8);
      g.ph += ((dt * sp) / 0.335) * 0.55;
      for (const w of g.wh) w.rotation.x += (dt * sp) / 0.335;
      g.root.updateMatrixWorld();
      g.leg.forEach((l, i) => {
        const s = i ? -1 : 1,
          a = g.ph + i * PI,
          h = V(s * 0.09, 1, -0.16),
          f = V(s * 0.11, 0.4 + Math.cos(a) * 0.15, 0.02 + Math.sin(a) * 0.15),
          kn = joint(h, f, 0.44, 0.44, V(s * 0.15, 0.1, 1), V());
        seg(l[0], h, kn);
        seg(l[1], kn, f);
      });
      for (const i of [0, 1]) reach(g.r, i, _b.set(i ? -0.23 : 0.23, 1.02, 0.27).applyMatrix4(g.root.matrixWorld));
      face(g.r, _b.set(this.cam ? this.cam.position.x : 0, 1.7, this.cam ? this.cam.position.z : 0), dt, 4);
      talk(g.r, 1, this.t);
      crown(g.r);
      if (c.t > 0.55 && !c.rang) {
        c.rang = 1;
        this.snd.bell(0);
        if (R() < 0.7) this.say(this.pick('cycle'), g.r.at, 1.5, 'rider');
      }
      if (c.t >= CROSS) {
        g.root.visible = false;
        this.cr = null;
      }
    }

    // ---------- cow ----------
    setCow(z, x) {
      const c = this.cow;
      c.on = true;
      c.root.visible = true;
      c.root.position.set(x, 0, z);
      c.root.scale.setScalar(0.86);
      c.root.rotation.y = x > 0 ? -0.42 : 0.42;
      c.look = c.ly = 0;
    }
    hideCow() {
      this.cow.on = false;
      this.cow.root.visible = false;
    }
    cowHit() {
      const c = this.cow;
      if (!c.on) return;
      c.look = 2.6;
      c.flick = 1;
      this.snd.cow(clamp(c.root.position.x / 6, -0.6, 0.6));
    }
    wakeDog() {
      const d = this.dog;
      if (d.m === 'nap') {
        d.m = 'sit';
        d.w = 2.5;
      }
    }

    // ---------- every frame ----------
    tick(dt, t, info = {}) {
      this.t = t;
      this.cam = info.cam || (typeof cam !== 'undefined' ? cam : null);
      if (this.warm > 0) {
        this.warm--;
        for (const r of this.hidden) {
          const on =
            (r === this.cow.root && this.cow.on) ||
            (r === this.aunty.root && (this.ch || this.sc)) ||
            (r === this.cyc.root && this.cr);
          if (!on) {
            r.visible = this.warm > 0;
            r.position.y = this.warm > 0 ? -60 : 0;
          }
          r.traverse((m) => (m.frustumCulled = !(this.warm > 0)));
        }
      }
      if (!dt) return;
      this.quiet -= dt;
      const b = info.ball && (info.ball.b ? info.ball.b.p : info.ball),
        live = b && (info.ph === 'live' || info.ph === 'dead'),
        cp = info.camPos || (this.cam && this.cam.position);
      if (live) this.ballP.set(b.x, b.y, b.z);
      else this.ballP.lerp(_b.set(0, 1.1, -1), near(2, dt));
      if (this.cam && cp) {
        const back = this.cam.matrixWorld.elements[10] > 0,
          k = back && cp.z < -14 ? 1 : !back || cp.z > -11 ? 0 : this.pk;
        if (k !== this.pk) this.perch(k);
      }
      this.uncleTick(dt, t, live, b);
      for (const k of this.kids) this.kidTick(k, dt, t, live);
      this.crossing(dt);
      if (this.bl) this.belowTick(dt, t, info.ph === 'live' || info.ph === 'dead');
      this.dogTick(dt, t, live);
      this.birds(dt, t, live);
      if (this.cow.on) this.cowTick(dt, t);
      const n = this.nb;
      if (n) {
        n.t += dt;
        const k = n.t < 2.5 ? clamp(n.t * 4.5, 0, 1) : clamp(1 - (n.t - 2.5) * 4, 0, 1);
        this.lean(n.P, n.w, k * k * (3 - 2 * k), t, k === 1 ? 1 : 0);
        if (n.t > 0.25 && !n.said) {
          n.said = 1;
          this.say(this.pick('wall'), n.P.at, 2, n.A ? 'aunty' : 'uncle');
          n.A ? this.snd.aunty('shout', n.w.s * 0.4) : this.snd.uncle(n.w.s * 0.4);
        }
        if (n.t > 2.8) this.nbOff();
      }
      for (const m of this.slip)
        if (m.visible) {
          m.v.y -= 9.8 * dt;
          m.position.addScaledVector(m.v, dt);
          if (m.position.y < 0.03) {
            m.position.y = 0.03;
            m.v.set(0, 0, 0);
            m.rotation.set(0, m.rotation.y, 0);
          } else {
            m.rotation.x += m.r.x * dt;
            m.rotation.y += m.r.y * dt;
            m.rotation.z += m.r.z * dt;
          }
        }
      const d = this.dust;
      let any = 0;
      d.bits.forEach((q, i) => {
        if (q.t >= q.l) {
          if (q.on) {
            q.on = 0;
            any = 1;
            d.setMatrixAt(i, _m.makeScale(0, 0, 0));
          }
          return;
        }
        q.on = any = 1;
        q.t += dt;
        q.v.y -= q.s < 0.04 ? 6 * dt : 0;
        q.p.addScaledVector(q.v, dt);
        const k = clamp(q.t / q.l, 0, 1),
          z = q.s * (q.s < 0.04 ? 1 : 0.5 + 1.1 * Math.sqrt(k)) * (k > 0.6 ? (1 - k) / 0.4 : 1);
        d.setMatrixAt(i, _m.makeScale(z, q.s < 0.04 ? z * 1.4 : z * 0.62, z).setPosition(q.p));
      });
      if (any) d.instanceMatrix.needsUpdate = true;
      this.words(dt);
    }
    uncleTick(dt, t, live) {
      const u = this.uncle,
        on = live || this.cr || (u.jump || 0) > 0;
      u.d = (u.d || 0) + ((on ? 1 : 0) - (u.d || 0)) * near(on ? 9 : 2.5, dt);
      u.jump = Math.max(0, (u.jump || 0) - dt);
      u.talk = Math.max(0, (u.talk || 0) - dt);
      const j = u.jump > 0 ? Math.sin(((0.7 - u.jump) / 0.7) * PI) : 0;
      u.tor.position.y = 0.14 + j * 0.16;
      u.tor.rotation.x = 0.05 - 0.12 * j + 0.012 * Math.sin(t * 1.6);
      const p = this.paper;
      p.position.set(0, lerp(0.36, 0.12, u.d) + j * 0.2, lerp(0.44, 0.4, u.d));
      p.rotation.x = lerp(-0.25, -0.95, u.d);
      for (const i of [0, 1]) {
        u.tor.updateWorldMatrix(true, false);
        reach(u, i, u.tor.localToWorld(_b.set(i ? -0.24 : 0.24, p.position.y - 0.04, p.position.z - 0.03)));
      }
      if (u.d > 0.4) face(u, this.cr && this.cr.k === 'cycle' ? this.cyc.root.position : this.ballP, dt);
      else {
        const h = u.head;
        h.rotation.y += (0.12 * Math.sin(t * 0.9) - h.rotation.y) * near(4, dt);
        h.rotation.x += (0.32 - h.rotation.x) * near(4, dt);
      }
      talk(u, u.talk > 0, t);
    }
    kidTick(k, dt, t, live) {
      k.up = Math.max(0, k.up - dt);
      k.duck = Math.max(0, (k.duck || 0) - dt);
      k.talk = Math.max(0, (k.talk || 0) - dt);
      const a = t * (9 + k.i) + k.i * 2,
        j = k.up > 0 ? Math.abs(Math.sin(a)) : 0;
      k.root.position.y = k.y + j * 0.2;
      k.leg.rotation.x = k.up > 0 ? 0.25 * Math.sin(a * 2) : 0.2 * Math.sin(t * 2.4 + k.i * 1.8);
      k.tor.rotation.x += ((k.duck > 0 ? 0.75 : 0.06) - k.tor.rotation.x) * near(9, dt);
      const wave = k.up > 0 || Math.sin(t * 0.37 + k.i * 2.6) > 0.86;
      if (k.duck > 0) {
        swing(k, 0, -2.5, -0.5);
        swing(k, 1, -2.5, 0.5);
      } else if (k.up > 0) {
        swing(k, 0, -2.9 + 0.25 * Math.sin(a * 1.3), 0.35);
        swing(k, 1, -2.9 - 0.25 * Math.sin(a * 1.3), -0.35);
      } else if (wave) {
        swing(k, 0, -0.35, 0.35);
        swing(k, 1, -2.8, -0.35 + 0.35 * Math.sin(t * 9));
      } else {
        swing(k, 0, -0.25, 0.35);
        swing(k, 1, -0.25, -0.35);
      }
      face(k, live ? this.ballP : _b.set(0, 1, -9), dt, 6);
      talk(k, k.up > 0 || k.talk > 0, t);
    }
    dogTick(dt, t, live) {
      const d = this.dog,
        cr = this.cr && this.cr.k === 'dog';
      if (!cr) {
        d.run = 0;
        d.w -= dt;
        if (d.w < 0) {
          const r = R();
          if (d.m === 'walk' || r < 0.35) {
            d.m = r < 0.5 ? 'nap' : 'sit';
            d.w = d.m === 'nap' ? rnd(8, 16) : rnd(2, 5);
          } else {
            d.m = 'walk';
            d.go = { x: Math.sign(d.x || 1) * rnd(2.8, 3.5), z: clamp(d.z + rnd(-9, 9), -43, -8) };
            d.w = 12;
          }
        }
        if (d.m === 'walk' && d.go) {
          const q = this.cow;
          if (q.on && Math.hypot(q.root.position.x - d.go.x, q.root.position.z - d.go.z) < 1.9) d.go.z += 3;
          const dx = d.go.x - d.x,
            dz = d.go.z - d.z,
            l = Math.hypot(dx, dz);
          if (l < 0.1) d.w = 0;
          else {
            const y = Math.atan2(dx, dz),
              e = Math.atan2(Math.sin(y - d.yaw), Math.cos(y - d.yaw));
            d.yaw += e * near(5, dt);
            d.run = 1.1;
            d.x += (dx / l) * 1.1 * dt;
            d.z += (dz / l) * 1.1 * dt;
          }
        }
      }
      const lie = d.m === 'nap' && !cr ? 1 : 0,
        sit = d.m === 'sit' && !cr ? 1 : 0,
        q = near(5, dt);
      d.lie += (lie - d.lie) * q;
      d.st = (d.st || 0) + (sit - (d.st || 0)) * q;
      const v = d.run || 0,
        k = clamp(v / 6, 0, 1);
      d.ph += dt * (v ? 7 + v * 2.2 : 0);
      const s = Math.sin(d.ph);
      d.root.position.set(d.x, 0, d.z);
      d.root.rotation.y = d.yaw;
      d.bod.position.y = 0.36 - 0.23 * d.lie - 0.07 * d.st + (v ? Math.abs(s) * (0.015 + 0.09 * k) : 0.004 * Math.sin(t * 2.2));
      d.bod.rotation.x = -0.42 * d.st + (k > 0.5 ? 0.16 * Math.sin(d.ph + 1) : 0);
      d.leg.forEach((m, i) => {
        const f = i < 2,
          o = k > 0.5 ? (f ? 0 : PI * 0.8) : i === 0 || i === 3 ? 0 : PI;
        m.rotation.x = v ? Math.sin(d.ph + o) * (0.42 + 0.55 * k) : f ? -1.45 * d.lie : 1.5 * d.lie - 1.2 * d.st;
        m.position.y = 0.3 - 0.24 * d.lie - (f ? 0 : 0.16 * d.st);
      });
      d.h.rotation.x = 0.45 * d.lie + 0.4 * d.st;
      d.h.position.y = 0.23 - 0.12 * d.lie;
      const by = live && !lie ? Math.atan2(this.ballP.x - d.x, this.ballP.z - d.z) - d.yaw : 0;
      d.h.rotation.y += (clamp(Math.atan2(Math.sin(by), Math.cos(by)), -1, 1) - d.h.rotation.y) * near(6, dt);
      d.tl.rotation.z = lie ? 0.9 : Math.sin(t * (v ? 13 : 8)) * 0.5;
    }
    birds(dt, t, live) {
      const P = this.pig;
      if (!P[0].fly) {
        const dz = this.dog;
        if (
          (live && Math.hypot(this.ballP.x - this.px, this.ballP.z - this.pz) < 3 && this.ballP.y < 3) ||
          Math.hypot(dz.x - this.px, dz.z - this.pz) < 1.6 ||
          (this.cr && this.cr.k === 'cycle' && Math.abs(this.cyc.root.position.x - this.px) < 1.5 && Math.abs(this.pz + 19) < 3)
        )
          this.scatter();
      }
      for (const q of P) {
        if (q.fly) {
          q.dl -= dt;
          if (q.dl < 0) {
            q.fly += dt;
            q.v.y += ((q.fly < 1.6 ? 2.6 : 0.4) - q.v.y) * near(1.2, dt);
            q.p.addScaledVector(q.v, dt);
            q.yaw = Math.atan2(q.v.x, q.v.z);
          }
        }
        const pk = q.fly ? 0 : Math.max(0, Math.sin(t * 2.6 + q.ph) - 0.55) * 2;
        if (!q.fly && Math.sin(t * 0.8 + q.ph * 3) > 0.9) {
          q.yaw += dt * 2.4;
        }
        _e.position.copy(q.p);
        _e.scale.setScalar(q.fly > 7 ? 0 : 1);
        _e.rotation.set(q.fly ? -0.2 : pk * 0.65, q.yaw, 0, 'YXZ');
        _e.updateMatrix();
        this.pb.setMatrixAt(q.i, _e.matrix);
        for (const s of [0, 1]) {
          const fl = q.fly && q.dl < 0;
          _m.copy(_e.matrix);
          _a.set(s ? -0.04 : 0.04, 0.035, 0);
          const w = _e2;
          w.position.copy(_a);
          w.rotation.set(0, fl ? 0 : s ? PI / 2 - 0.12 : PI / 2 + 0.12, 0);
          w.scale.set(s && fl ? -1 : 1, 1, 1);
          if (fl) w.rotation.z = (s ? -1 : 1) * Math.sin(t * 34 + q.ph) * 0.95;
          else if (s) w.rotation.y = PI / 2 - 0.12;
          w.updateMatrix();
          this.pw.setMatrixAt(q.i * 2 + s, _m.multiply(w.matrix));
        }
      }
      this.pb.instanceMatrix.needsUpdate = this.pw.instanceMatrix.needsUpdate = true;
      if (P[0].fly > rnd(9, 14)) {
        const z = [-25, -37, -12, -30][(R() * 4) | 0],
          x = (R() < 0.5 ? -1 : 1) * 2.8;
        if (
          !live &&
          (!this.cam || !this.seen(_a.set(x, 0.2, z)) || this.cam.position.distanceTo(_a) > 22) &&
          Math.hypot(this.dog.x - x, this.dog.z - z) > 4
        )
          this.settle(z, x);
      }
    }
    cowTick(dt, t) {
      const c = this.cow,
        h = c.h;
      c.look = Math.max(0, c.look - dt);
      c.flick = Math.max(0, c.flick - dt);
      const chew = c.look > 1.2 ? 0 : 1,
        a = t * 5.2;
      c.jaw.position.x = Math.sin(a) * 0.03 * chew;
      c.jaw.position.y = -0.19 - 0.022 * (1 + Math.cos(a)) * chew;
      let y = 0.25 * Math.sin(t * 0.45),
        x = 0.1 + 0.04 * Math.sin(t * 0.7);
      if (c.look > 0 && this.cam) {
        const p = this.cam.position,
          w = Math.atan2(p.x - c.root.position.x, p.z - c.root.position.z) - c.root.rotation.y;
        y = clamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.25, 1.25);
        x = -0.05;
      }
      const q = near(c.look > 0 ? 3.2 : 2, dt);
      h.rotation.order = 'YXZ';
      h.rotation.y += (y - h.rotation.y) * q;
      h.rotation.x += (x - h.rotation.x) * q;
      h.rotation.z = 0.03 * Math.sin(t * 0.9);
      const f = Math.max(0, Math.sin(t * 1.3) - 0.8) * 5 + (c.flick > 0 ? 1 : 0);
      c.ear[0].rotation.set(0, 0.2, -0.25 + f * 0.45 * Math.sin(t * 22));
      c.ear[1].rotation.set(0, PI - 0.2, 0.25 - f * 0.45 * Math.sin(t * 22 + 1));
      c.tl.rotation.z = 0.75 * Math.sin(t * 1.7) * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.5)));
      c.tl.rotation.x = 0.25;
    }
  };
})();
