// The rooftop. Called by World in place of the street, with the same two heaps (H is in play, B is the city beyond).
function rooftop(H, B, r, still, frozen) {
  this.glass = []; // no windows up here
  const scene = this.s,
    leaf = new GULLY.Leaves(),
    F = '"Baloo Thambi 2",sans-serif',
    CUT = -20,
    road = (z0, z1, h) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(HALF * 2, z1 - z0),
        toon(0xffffff, { map: roadTex(z0, z1, LITE ? 768 : 1024, h) }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0, (z0 + z1) / 2);
      m.receiveShadow = true;
      m.renderOrder = 1;
      frozen(m);
    };
  road(CUT, BACKZ, 2048);
  road(ENDZ, CUT, LITE ? 1024 : 2048);
  const D = PLACE.drop,
    far = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), toon(0xb0a48c));
  far.rotation.x = -Math.PI / 2;
  far.position.set(0, D - 0.03, -80);
  far.renderOrder = 2;
  frozen(far);
  const T = PLACE.tall,
    WHITE = '#f3ead4',
    RED = '#b5533c',
    low = (s, a, b) => {
      // knee-high wall with a red top
      const d = b - a,
        z = (a + b) / 2;
      H.box(0.24, 0.95, d, WHITE, s * (HALF + 0.12), 0.475, z);
      H.box(0.34, 0.1, d, RED, s * (HALF + 0.12), 1, z);
      H.box(0.02, 0.16, d, '#5f9c94', s * (HALF - 0.005), 0.08, z);
    };
  for (const s of [-1, 1]) {
    const L = T.filter((q) => q.s === s && q.t !== 'cloth').sort((a, b) => a.z0 - b.z0);
    let z = ENDZ;
    for (const q of L) {
      low(s, z, q.z0);
      z = q.z1;
    }
  }
  // front wall, and the building under us
  H.box(HALF * 2 + 0.5, 1, 0.3, WHITE, 0, 0.5, ENDZ - 0.15);
  H.box(HALF * 2 + 0.6, 0.12, 0.42, RED, 0, 1.05, ENDZ - 0.15);
  H.box(HALF * 2 + 0.44, 9, BACKZ - ENDZ + 0.2, '#e58a8f', 0, -4.62, (BACKZ + ENDZ) / 2);
  {
    // stair room, with a tank and an aerial on top
    const q = T[0],
      z = (q.z0 + q.z1) / 2,
      d = q.z1 - q.z0,
      x = -HALF - 1.7;
    H.box(3.4, q.h - 0.12, d, '#7fb7d9', x, (q.h - 0.12) / 2, z);
    H.box(3.6, 0.12, d + 0.24, WHITE, x, q.h - 0.06, z);
    H.box(0.06, 2, 1.2, '#fff3dc', -HALF + 0.01, 1, z + 2.1);
    H.box(0.08, 1.86, 1, '#8a3b2c', -HALF + 0.02, 0.93, z + 2.1);
    for (const k of [-0.25, 0.25]) for (const y of [0.5, 1.3]) H.box(0.03, 0.62, 0.34, '#a34d38', -HALF + 0.07, y, z + 2.1 + k);
    H.box(0.6, 0.07, 1.7, WHITE, -HALF + 0.24, 2.2, z + 2.1, 0, 0, -0.28);
    H.cyl(0.8, 0.8, 1.3, '#2c2c38', x - 0.3, q.h + 0.65, z - 1.7, 0, 0, 0, 16);
    H.cyl(0.3, 0.8, 0.3, '#2c2c38', x - 0.3, q.h + 1.4, z - 1.7, 0, 0, 0, 16);
    H.cyl(0.03, 0.03, 2.4, '#8d8a86', x + 0.4, q.h + 1.2, z + 2.6);
    for (const k of [0.6, 0.9, 1.2]) H.box(0.03, 0.03, 1.3 - k * 0.5, '#8d8a86', x + 0.4, q.h + 1.2 + k, z + 2.6);
  }
  {
    // water tanks on a brick stand
    const q = T[1],
      z = (q.z0 + q.z1) / 2,
      d = q.z1 - q.z0,
      c = '#2c2c38';
    H.box(2.9, 0.9, d, RED, HALF + 1.45, 0.45, z);
    H.box(3, 0.1, d + 0.1, WHITE, HALF + 1.5, 0.92, z);
    for (const k of [-1, 1]) {
      const tz = z + k * d * 0.25;
      H.cyl(1.38, 1.42, 1.3, c, HALF + 1.44, 1.6, tz, 0, 0, 0, 22);
      for (const y of [1.25, 1.65, 2.05]) H.cyl(1.45, 1.45, 0.05, '#41414f', HALF + 1.46, y, tz, 0, 0, 0, 22);
      H.cyl(0.45, 1.36, 0.28, c, HALF + 1.44, 2.38, tz, 0, 0, 0, 22);
    }
    H.cyl(0.04, 0.04, 1, '#d9d2c4', HALF - 0.05, 0.5, q.z0 + 0.25, 0, 0, 0, 6);
  }
  // the city: roofs a little lower than ours close by, taller further off
  const P = ['#e9804f', '#7fb7d9', '#f2b134', '#a9cf8d', '#e58a8f', '#f0dcb4', '#b69bd0', '#2fa79b'],
    house = (x, z, w, d, top, i, f = 1) => {
      const h = top - D;
      B.box(w, h, d, P[i % 8], x, D + h / 2, z);
      B.box(w + 0.2, 0.3, d + 0.2, WHITE, x, top, z);
      if (i % 3) {
        const tx = x + w * 0.2,
          tz = z + d * 0.15;
        for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) B.box(0.12, 0.8, 0.12, '#9a9088', tx + a, top + 0.8, tz + b);
        B.add(GULLY.lathe([[0, 0], [0.68, 0], [0.7, 0.3], [0.67, 0.35], [0.7, 0.4], [0.7, 0.75], [0.67, 0.8], [0.7, 0.85], [0.66, 1.1], [0.3, 1.3], [0.26, 1.42], [0, 1.43]], 16), i % 2 ? '#2c2c38' : '#e3a62b', tx, top + 1.2, tz); // prettier-ignore
      }
      if (i % 4 === 1) B.box(w * 0.4, 2.4, d * 0.35, WHITE, x - w * 0.2, top + 1.2, z - d * 0.2);
      B.box(w + 0.12, 0.5, d + 0.12, GULLY.mul(P[i % 8], 0.92), x, top + 0.3, z);
      B.box(w + 0.24, 0.1, d + 0.24, WHITE, x, top + 0.58, z);
      const sx = -Math.sign(x) * (w / 2 + 0.02),
        side = Math.abs(x) > HALF + 5 && z > ENDZ - 6 && f > 0;
      for (let k = 0; k < 3; k++)
        for (let y = top - 1.7; y > top - 7; y -= 2.7) {
          if ((i * 5 + k * 3 + ((y * 7) | 0)) % 6 === 0) continue;
          const at = (dx, h, ww, c, o, yy, r = 0) =>
            side ? B.box(dx, h, ww, c, x + sx + Math.sign(sx) * o, yy, z + (k - 1) * d * 0.29, 0, 0, r * -Math.sign(sx)) : B.box(ww, h, dx, c, x + (k - 1) * w * 0.29, yy, z + f * (d / 2 + 0.02 + o), r * f);
          at(0.06, 1.42, 1.22, WHITE, 0, y);
          at(0.08, 1.2, 1, '#36445f', 0, y);
          at(0.1, 1.2, 0.05, WHITE, 0, y);
          at(0.5, 0.07, 1.6, WHITE, 0.2, y + 0.86, 0.3);
        }
      if (side) B.box(0.14, 0.12, d + 0.04, WHITE, x + sx, top - 3.1, z);
      else B.box(w + 0.04, 0.12, 0.14, WHITE, x, top - 3.1, z + (f * d) / 2);
    };
  // walls beside and behind the batter
  for (const s of [-1, 1]) {
    const q = T.find((k) => k.s === s && k.z1 > 0),
      d = BACKZ - q.z0,
      z = (BACKZ + 0.4 + q.z0) / 2;
    H.box(3, q.h, d + 0.4, '#2fa79b', s * (HALF + 1.5), q.h / 2, z);
    H.box(3.1, 0.14, d + 0.5, WHITE, s * (HALF + 1.5), q.h, z);
    // the next house's back wall: skirting, a barred window, a vent, a pipe
    const X = (k) => s * (HALF - k);
    H.box(0.03, 0.5, d - 0.02, '#1f6f78', X(0), 0.25, (BACKZ + q.z0) / 2);
    H.box(0.05, 0.05, d - 0.02, WHITE, X(0.005), 0.52, (BACKZ + q.z0) / 2);
    GULLY.barred(H, X, s, { y: 1.55, z: s > 0 ? 0.6 : 1.4, w: 1.25, h: 1.05 }, s > 0 ? 1 : 0, { t: WHITE });
    GULLY.jali(H, X, s, 1.75, s > 0 ? 3.4 : -0.9, 0.7, 0.5, WHITE);
    H.cyl(0.05, 0.05, q.h - 0.2, '#d9d2c4', X(0.08), q.h / 2, 4.6, 0, 0, 0, 9);
  }
  H.box(HALF * 2 + 0.2, 2.6, 0.3, '#e4d5b2', 0, 1.3, BACKZ + 0.15);
  H.box(HALF * 2 + 0.4, 0.14, 0.42, RED, 0, 2.65, BACKZ + 0.15);
  for (let i = 0; i < 5; i++)
    house(-19 + i * 9.6, BACKZ + 9 + (i % 2) * 2.5, 9, 8.5, 2.6 + ((i * 3) % 4) * 0.8, i + 2, -1);
  // things standing about
  for (const b of BOXES)
    if (b.t === 'pots')
      for (let i = 0; i < 4; i++) {
        const z = b.z - b.d / 2 + 0.33 + i * 0.65;
        GULLY.pot(H, b.x, z, 1, ['#3f9a4c', '#5ba34d'][i % 2], '#7dbb5a', i * 7 + 3);
        if (i % 2)
          for (let k = 0; k < 6; k++)
            H.add(new THREE.SphereGeometry(0.035, 8, 6), i > 2 ? '#f7c23e' : '#ef5d6f', b.x + Math.cos(k * 2.4) * 0.15, 0.72 + 0.05 * (k % 3), z + Math.sin(k * 2.4) * 0.15);
      }
    else {
      H.box(b.w, b.h, b.d, '#c9b79a', b.x, b.h / 2, b.z);
      H.box(b.w + 0.04, 0.05, b.d + 0.04, WHITE, b.x, b.h, b.z);
    }
  for (const p of POSTS) {
    H.cyl(p.r, p.r * 0.94, p.h, '#2e7dbd', p.x, p.h / 2, p.z, 0, 0, 0, 18);
    for (const y of [0.3, 0.62]) H.cyl(p.r + 0.02, p.r + 0.02, 0.05, '#1f5f95', p.x, y, p.z, 0, 0, 0, 18);
    H.cyl(p.r - 0.04, p.r - 0.04, 0.03, '#b9e4ef', p.x, p.h, p.z);
  }
  // washing: each line is its own mesh so it can swing
  this.wash = T.filter((q) => q.t === 'cloth').map((q) => {
    const K = new Heap(),
      z = (q.z0 + q.z1) / 2,
      d = q.z1 - q.z0,
      X = q.s * (HALF + 0.02),
      cs = ['#e2503f', '#fff3dc', '#f2b134', '#2b6f9c', '#e58a8f', '#2f9e8f', '#7a4a86'],
      n = 6,
      w = d / n - 0.12;
    for (const k of [q.z0, q.z1]) H.cyl(0.035, 0.035, 2.35, '#8d8a86', X, 1.17, k, 0, 0, 0, 7);
    K.cyl(0.012, 0.012, d, '#f5f1e4', 0, 0, 0, Math.PI / 2, 0, 0, 5);
    for (let i = 0; i < n; i++) {
      const l = i % 3 === 1 ? 1.45 : 1.15,
        zz = -d / 2 + (i + 0.5) * (d / n);
      const c = GULLY.cloth(w, l, i + (q.s < 0 ? 3 : 0)).rotateY(Math.PI / 2);
      K.add(c, cs[(i + (q.s < 0 ? 3 : 0)) % 7], 0, -l / 2, zz);
    }
    const m = K.mesh();
    m.position.set(X, 2.2, z);
    m.kick = 0;
    m.s = q.s;
    m.z = z;
    scene.add(m);
    return m;
  });
  // the compound wall the man in the lane stands behind
  this.gateWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 0.14), toon(0xf2b134));
  this.gateWall.visible = false;
  scene.add(this.gateWall);
  // the lane below on both sides: autos, a tea stall
  for (const s of [-1, 1]) {
    B.box(5, 0.04, 70, '#7d7a80', s * (HALF + 2.9), D, -24);
    for (let k = 0; k < 6; k++) {
      const z = 2 - k * 10.5 - (s > 0 ? 4 : 0),
        x = s * (HALF + 3.9);
      if (k % 3 === 2) {
        B.box(1.2, 0.9, 1.8, '#8b5a35', x, D + 0.5, z);
        B.add(new THREE.ConeGeometry(1.3, 0.5, 8), '#e2503f', x, D + 2.3, z);
        B.cyl(0.04, 0.04, 2, '#6b4328', x, D + 1.2, z);
      } else {
        B.box(1.2, 0.7, 2.3, '#f2b134', x, D + 0.75, z);
        B.box(1.16, 0.65, 1.7, '#2c2c38', x, D + 1.4, z + 0.2);
        B.box(1.24, 0.12, 1.9, '#f2b134', x, D + 1.78, z + 0.2);
        for (const q of [-0.8, 0.8]) B.cyl(0.24, 0.24, 1.3, '#2a2733', x, D + 0.26, z + q, 0, 0, Math.PI / 2);
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 8; k++)
      house(s * (HALF + 10 + (k % 3) * 0.6), 4 - k * 9.4, 9, 8.8, -3.2 + r() * 2.6 - (k % 2), k + (s > 0 ? 3 : 0));
    for (let k = 0; k < 6; k++) house(s * (HALF + 22 + r() * 5), -12 - k * 14, 10, 11, -1 + r() * 6, k + (s > 0 ? 5 : 1));
  }
  for (let k = 0; k < 9; k++) house(-44 + k * 11 + r() * 3, ENDZ - 13 - r() * 5, 9.4, 9, -4.4 + r() * 2.6, k);
  for (let k = 0; k < 11; k++) house(-66 + k * 13 + r() * 4, ENDZ - 34 - r() * 14, 10, 10, -1 + r() * 8, k + 2);
  {
    // temple tower far down the road
    const x = -17,
      z = ENDZ - 24;
    for (let k = 0; k < 8; k++) {
      const w = 9 - k * 0.85,
        y = D + 3 + k * 2.1;
      B.box(w, 2.1, w * 0.62, k % 2 ? '#e9c46a' : '#d98c5f', x, y, z);
      for (let i = 0; i < 5; i++)
        B.box(w * 0.1, 1.2, 0.3, ['#2fa79b', '#e2503f', '#f7ecd2'][(i + k) % 3], x + (i - 2) * w * 0.19, y, z + w * 0.31);
    }
    B.cyl(1.1, 1.1, 2.8, '#e9b13c', x, D + 20.4, z, 0, 0, Math.PI / 2, 12);
  }
  for (const [x, z, y] of [
    [-HALF - 5.6, -47, 0.4],
    [HALF + 5.4, -52, 1.2],
    [HALF + 5.2, -11, -0.6],
    [7, ENDZ - 5, 0.6],
    [-9, ENDZ - 6, -0.3],
  ]) {
    GULLY.palm(B, leaf, x, z, y - D + 0.6, 1.2, Math.round(x * 3 + z) + 200, D);
  }
  for (const [x, z, h, w] of [
    [-HALF - 4.8, -20, 4.2, 2.2],
    [HALF + 4.6, -33, 4.6, 2.5],
    [-2, ENDZ - 6.5, 4.8, 2.8],
    [13, ENDZ - 8, 5.2, 3],
    [-HALF - 5, -60, 5, 2.6],
  ])
    GULLY.tree(B, leaf, x, z, h, w, Math.round(z) + 90, undefined, D);
  {
    // the hoarding stands on something: a frame, two steel legs down to the roof, and struts behind
    const c = Math.cos(-0.12),
      s = Math.sin(-0.12),
      at = (u, y, v, w, h, d, col, rz = 0) => B.box(w, h, d, col, 11 + u * c + v * s, y, ENDZ - 25 - u * s + v * c, 0, -0.12, rz);
    at(0, 7.4, -0.14, 15.5, 5.7, 0.2, '#6d5a4a');
    for (const u of [-5.4, 0, 5.4]) at(u, 1, -0.3, 0.34, 9.4, 0.34, '#55606e');
    for (const u of [-2.7, 2.7]) for (const k of [-1, 1]) at(u, 2.6, -0.3, 0.16, 6.4, 0.16, '#55606e', k * 0.98);
    at(0, 4.35, 0.2, 15.5, 0.12, 0.9, '#8a8f99');
  }
  frozen(leaf.mesh());
  H.split([-14, -34]).forEach((m) => still(onlySeen(m)));
  still(onlySeen(B.mesh())).receiveShadow = false;
  {
    // words painted on the walls say the rule where it matters
    const Q = new Heap(),
      put = (w, h, x, y, z, ry, u) => Q.add(new THREE.PlaneGeometry(w, h), '#ffffff', x, y, z, 0, ry, 0, 1, 1, 1, 0, u);
    // twice, so whoever is fielding in the middle never hides it
    for (const x of [-3.3, 3.3]) put(5.6, 0.62, x, 0.55, ENDZ + 0.02, 0, [0, 0.67, 1, 1]);
    for (const [s, z] of [
      [-1, -6.9],
      [1, -7.0],
      [1, -28.6],
      [-1, -35.4],
    ])
      put(3.4, 0.56, s * (HALF - 0.02), 0.56, z, (-s * Math.PI) / 2, [0, 0.335, 0.62, 0.66]);
    // hoarding on a roof across the way
    put(15, 5.2, 11, 7.4, ENDZ - 25, -0.12, [0, 0, 0.73, 0.33]);
    const m = new THREE.Mesh(
      Q.geo(undefined, 1),
      toon(0xffffff, {
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        map: canvasTex(1024, 384, (g) => {
          const t = (s, x, y, z, c) => {
            g.font = `800 ${z}px ${F}`;
            g.fillStyle = c;
            g.fillText(s, x, y);
          };
          g.textAlign = 'center';
          t('OVER THIS WALL = 6', 512, 100, 104, '#c4452f');
          t('OVER = OUT', 317, 224, 106, '#27598f');
          g.fillStyle = '#c2377c';
          g.fillRect(0, 258, 747, 126);
          t('AMMA APPALAM', 373, 326, 78, '#fff3dc');
          t('Loud crunch. Quiet price.', 373, 370, 40, '#ffcf33');
        }),
      }),
    );
    m.receiveShadow = true;
    frozen(m);
  }
  // kites, all in one draw, each with a tail
  const g = new THREE.BufferGeometry(),
    K = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), 7),
    o = new THREE.Object3D();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0.75, 0, 0.55, 0, 0, -0.55, 0, 0, 0, -0.8, 0, 0.07, -0.8, 0, -0.07, -0.8, 0, 0.22, -2, 0.1, 0.1, -2, 0.1],
      3,
    ),
  );
  g.setIndex([0, 2, 1, 2, 3, 1, 4, 5, 6, 5, 7, 6]);
  K.frustumCulled = false;
  ['#e2503f', '#ffcf33', '#c2377c', '#2fa79b', '#7a4a86', '#fff3dc', '#e9804f'].forEach((c, i) => K.setColorAt(i, COL(c)));
  scene.add(K);
  // and a string from each, bellying down to whoever is flying it on the roofs below
  const N = 8,
    sg = new THREE.BufferGeometry(),
    sp = new Float32Array(7 * N * 6);
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const S = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.55, fog: false }));
  S.frustumCulled = false;
  scene.add(S);
  this.extra = (dt, t) => {
    for (let i = 0; i < 7; i++) {
      const a = t * (0.35 + i * 0.04) + i * 2.1;
      o.position.set(
        -24 + i * 8 + Math.sin(a) * 2.2,
        9.5 + ((i * 5) % 7) * 1.1 + Math.sin(a * 1.7),
        -46 - ((i * 13) % 5) * 8,
      );
      o.rotation.set(-0.25, 0.25 * Math.sin(a * 0.8), 0.45 * Math.sin(a * 1.3));
      o.scale.setScalar(1.3);
      o.updateMatrix();
      K.setMatrixAt(i, o.matrix);
      const p = o.position,
        gx = -24 + i * 8 + (i % 2 ? 7 : -7),
        gz = p.z + 9;
      for (let j = 0; j < N * 2; j++) {
        const u = ((j + 1) >> 1) / N,
          n = (i * N * 2 + j) * 3;
        sp[n] = p.x + (gx - p.x) * u;
        sp[n + 1] = p.y + (1.5 - p.y) * u - 2.2 * u * (1 - u);
        sp[n + 2] = p.z + (gz - p.z) * u;
      }
    }
    sg.attributes.position.needsUpdate = true;
    K.instanceMatrix.needsUpdate = true;
    for (const m of this.wash) {
      m.kick *= Math.exp(-2.2 * dt);
      m.rotation.z = 0.035 * Math.sin(t * 1.3 + m.z) + m.s * m.kick * Math.sin(t * 9);
    }
  };
}
