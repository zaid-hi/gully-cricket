// The houses, trees and clouds. Drawn from photos of lanes in Triplicane: iron window grilles, baluster balconies,
// sloping sunshades, bundles of cable along the wall, white downpipes, meter boxes, and black rain marks under every ledge.
const GULLY = (() => {
  const PI = Math.PI,
    sway = { value: 0 };
  // ---------- one house front at a time. s: which side of the road, X(d): d metres out from the wall into the road
  const HOUSES = {
    '-1': [
      { a: 6, b: -5.2, c: '#eeb04a', t: '#fff0cf', d: '#27598f', bal: [-1.1, 3.4], gate: -2.9, meter: -4.45, top: 'jali', posters: -0.9, pipe: -5.0 },
      { a: -5.2, b: -15.2, c: '#df8a86', t: '#fbe9d9', d: '#6b3f7a', bal: [-12.4, 2.6], ac: -10.35, top: 'bal', pipe: -14.95, plate: -6.3 },
      { a: -15.2, b: -22, c: '#79b2d3', t: '#fff6e4', d: '#c25a2b', jali: [-17.3, 5.2], top: 'rail', pipe: -15.45, room: 1 },
      { a: -22, b: -27, c: '#ecd9b2', t: '#b8452f', d: '#2b7a63', bal: [-24.6, 2.9], top: 'solid', pipe: -26.8, tank: 1 },
      { a: -27, b: -34.2, c: '#9cc484', t: '#fff3d6', d: '#8a3b2c', ac: -28.6, top: 'jali', pipe: -27.2 },
      { a: -34.2, b: -37.6, c: '#df7b4e', t: '#ffe8bd', d: '#275c7a', bal: [-36, 2.2], top: 'bal', pipe: -37.4, room: 1 },
      { a: -37.6, b: -45.4, c: '#ae96ca', t: '#fff2dc', d: '#c99a22', bal: [-39.7, 2.6], top: 'rail', pipe: -45.2, tank: 1 },
      { a: -45.4, b: -52.5, c: '#3fa79c', t: '#f4e3b2', d: '#b8452f', bal: [-49.2, 2.6], top: 'solid', pipe: -45.6 },
      { a: -52.5, b: -58.4, c: '#eeb95a', t: '#fff3d6', d: '#27598f', jali: [-55, 5], top: 'jali', room: 1 },
    ],
    1: [
      { a: 6, b: -3.4, c: '#e6cfa6', t: '#c4452f', d: '#2b7a63', bal: [-0.6, 3.2], shop: -0.7, top: 'solid', pipe: -3.2, meter: -2.75 },
      { a: -3.4, b: -9.6, c: '#8fbf86', t: '#fff3d6', d: '#8a3b2c', bal: [-6.1, 2.6], top: 'bal', pipe: -9.4, posters: -4.6, tank: 1 },
      { a: -9.6, b: -17.2, c: '#df7b4e', t: '#ffe8bd', d: '#275c7a', ac: -14.3, top: 'jali', pipe: -17.0, meter: -16.9 },
      { a: -17.2, b: -26.2, c: '#b096cb', t: '#fff2dc', d: '#c99a22', bal: [-20.1, 2.7], top: 'rail', pipe: -26.0, room: 1 },
      { a: -26.2, b: -34.8, c: '#43a99f', t: '#f4e3b2', d: '#b8452f', bal: [-28.8, 2.6], ac: -32.4, top: 'solid', pipe: -34.6, tank: 1 },
      { a: -34.8, b: -40.6, c: '#eeb04a', t: '#fff3d6', d: '#27598f', top: 'bal', pipe: -35.0, jali: [-39.6, 5.1] },
      { a: -40.6, b: -46, c: '#df8a86', t: '#fbe9d9', d: '#6b3f7a', bal: [-43.4, 2.6], top: 'jali', pipe: -45.8, room: 1 },
      { a: -46, b: -53, c: '#79b2d3', t: '#fff6e4', d: '#c25a2b', ac: -50.6, top: 'rail', pipe: -46.2, tank: 1 },
      { a: -53, b: -58.4, c: '#ecd9b2', t: '#b8452f', d: '#2b7a63', jali: [-55.6, 5], top: 'solid' },
    ],
  };
  // washing on a line: hangs from two pegs, sags between them, ripples towards the hem. Runs along x
  const cloth = (w, h, k = 1) =>
    mould(new THREE.BoxGeometry(w, h, 0.014, 12, 8, 1), (v) => {
      const u = v.x / w,
        d = 0.5 - v.y / h;
      v.z += (0.055 * Math.sin(u * 13 + k * 2) + 0.03 * Math.sin(u * 23 + k)) * (0.15 + 0.85 * d) * Math.min(1, w);
      v.y -= 0.05 * (1 - Math.abs(Math.abs(u) - 0.4) * 2.5) * (1 - d) * w + 0.03 * Math.sin(u * 5 + k) * d;
      v.x *= 1 - 0.06 * Math.sin(d * PI) - 0.05 * d;
    });
  const pot = (H, x, z, k, c1, c2, seed, y = 0) => {
    H.add(lathe([[0, 0], [0.13, 0], [0.18, 0.26], [0.21, 0.27], [0.21, 0.33], [0.17, 0.33]], 14), '#b0593a', x, y, z, 0, 0, 0, k, k, k); // prettier-ignore
    sprig(H, x, y + 0.3 * k, z, 0.42 * k, c1, seed);
    sprig(H, x, y + 0.42 * k, z, 0.34 * k, c2, seed + 5);
  };
  const mul = (c, k) => '#' + COL(c).multiplyScalar(k).getHexString();
  const lathe = (pts, n = 8) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
  const BALUSTER = lathe([[0.03, 0], [0.045, 0.03], [0.03, 0.08], [0.062, 0.2], [0.05, 0.3], [0.025, 0.42], [0.045, 0.47], [0.045, 0.52]].filter((_, i) => !LITE || i % 2 === 1 || !i), LITE ? 6 : 8); // prettier-ignore

  // a perforated concrete block, the vent every stairwell has
  const jali = (H, X, s, y, z, w, h, col) => {
    H.box(0.04, h + 0.12, w + 0.12, mul(col, 0.92), X(0.01), y, z);
    H.box(0.02, h, w, '#3a3040', X(0.035), y, z);
    const n = Math.max(2, Math.round(w / 0.24)),
      m = Math.max(2, Math.round(h / 0.24)),
      a = w / n,
      b = h / m;
    for (let i = 0; i <= n; i++) H.box(0.05, h, 0.045, col, X(0.045), y, z - w / 2 + i * a);
    for (let j = 0; j <= m; j++) H.box(0.05, 0.045, w, col, X(0.045), y - h / 2 + j * b, z);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) H.box(0.045, 0.085, 0.085, col, X(0.045), y - h / 2 + (j + 0.5) * b, z - w / 2 + (i + 0.5) * a, PI / 4);
  };
  function balcony(H, X, s, z, w, h) {
    const y = 3.62,
      out = 0.3;
    // the room behind: a dark doorway with a curtain, and light on its frame
    H.box(0.03, 2.35, w - 0.3, mul(h.c, 0.78), X(0.012), y + 1.25, z);
    H.box(0.03, 2.02, 0.95, '#33283a', X(0.03), y + 1.06, z - w * 0.18);
    for (const k of [-1, 1]) H.box(0.06, 2.1, 0.07, h.t, X(0.04), y + 1.08, z - w * 0.18 + k * 0.5);
    H.box(0.06, 0.07, 1.08, h.t, X(0.04), y + 2.12, z - w * 0.18);
    H.box(0.03, 1.94, 0.4, ['#c4452f', '#e9b13c', '#2f7f5b'][Math.abs(Math.round(z)) % 3], X(0.045), y + 1.05, z - w * 0.18 + 0.24);
    // slab, sloping shade, corner posts, rail
    H.box(out, 0.16, w, h.t, X(out / 2), y - 0.02, z);
    H.box(out + 0.12, 0.05, w + 0.1, mul(h.t, 0.9), X(out / 2 + 0.03), y + 0.08, z);
    H.box(0.62, 0.07, w + 0.34, h.t, X(0.27), y + 2.52, z, 0, 0, s * 0.3);
    H.box(0.05, 0.16, w + 0.34, h.t, X(0.55), y + 2.4, z);
    for (const k of [-1, 1]) H.box(0.13, 0.86, 0.13, h.t, X(out - 0.05), y + 0.5, z + k * (w / 2 - 0.07));
    H.box(0.15, 0.08, w, h.t, X(out - 0.05), y + 0.94, z);
    H.box(0.1, 0.07, w, h.t, X(out - 0.05), y + 0.28, z);
    const n = Math.round((w - 0.3) / 0.21);
    for (let i = 0; i < n; i++) H.add(BALUSTER, mul(h.d, 1.12), X(out - 0.05), y + 0.36, z - w / 2 + 0.22 + (i * (w - 0.44)) / (n - 1));
  }
  function grille(H, X, w, i) {
    // iron bars with a row of diamonds, in the same paint as the frame
    const c = ['#2b5f86', '#9c3b2b', '#2f6f55', '#5e3d6d'][i % 4],
      z0 = w.z - w.w / 2,
      y0 = w.y - w.h / 2,
      bar = (h, d, y, z, rx = 0) => H.box(0.022, h, d, c, X(0.135), y, z, rx);
    bar(0.04, w.w, y0 + 0.03, w.z);
    bar(0.04, w.w, y0 + w.h - 0.03, w.z);
    bar(0.022, w.w, y0 + w.h * 0.36, w.z);
    bar(0.022, w.w, y0 + w.h * 0.64, w.z);
    if (w.z < -22) {
      // far down the lane the fine ironwork would only flicker
      for (let k = 0; k <= 4; k++) bar(w.h, 0.04, w.y, z0 + (k * w.w) / 4);
      return;
    }
    for (let k = 0; k <= 6; k++) bar(w.h, k % 6 ? 0.02 : 0.04, w.y, z0 + (k * w.w) / 6);
    for (let k = 0; k < 6; k++)
      for (const a of [-1, 1]) bar(0.018, Math.hypot(w.w / 6, w.h * 0.28), w.y, z0 + ((k + 0.5) * w.w) / 6, a * Math.atan2(w.h * 0.28, w.w / 6));
  }
  function window_(H, X, s, w, i, h) {
    const c = ['#2b5f86', '#9c3b2b', '#2f6f55', '#5e3d6d'][i % 4],
      f = h.t;
    // a deep frame, a sill, and the sloping concrete shade that throws the shadow
    H.box(0.05, w.h, w.w, h.c ? '#2a2440' : '#4a6f86', X(0.02), w.y, w.z);
    for (const k of [-1, 1]) H.box(0.14, w.h + 0.24, 0.12, f, X(0.06), w.y, w.z + k * (w.w / 2 + 0.06));
    H.box(0.14, 0.12, w.w + 0.24, f, X(0.06), w.y + w.h / 2 + 0.06, w.z);
    H.box(0.26, 0.09, w.w + 0.42, f, X(0.11), w.y - w.h / 2 - 0.05, w.z);
    H.box(0.56, 0.07, w.w + 0.62, f, X(0.25), w.y + w.h / 2 + 0.36, w.z, 0, 0, s * 0.32);
    H.box(0.05, 0.13, w.w + 0.62, mul(f, 0.95), X(0.51), w.y + w.h / 2 + 0.26, w.z);
    grille(H, X, w, i);
    if (i % 3 === 1) {
      // old wooden shutters, folded back flat
      for (const k of [-1, 1]) {
        const z = w.z + k * (w.w / 2 + 0.4);
        H.box(0.05, w.h + 0.06, 0.5, c, X(0.05), w.y, z);
        for (let q = 0; q < 7; q++) H.box(0.03, 0.05, 0.4, mul(c, 1.25), X(0.085), w.y - w.h * 0.4 + (q * w.h * 0.8) / 6, z, 0, 0, s * 0.5);
      }
    }
    if (w.y > 3 && i % 2 === 0) {
      // clay pots and a creeper on the sill
      for (const k of [-0.38, 0.3]) {
        const z = w.z + k;
        H.add(lathe([[0.05, 0], [0.085, 0.13], [0.1, 0.14], [0.1, 0.17], [0.08, 0.17]], 10), '#b0593a', X(0.21), w.y - w.h / 2, z); // prettier-ignore
        sprig(H, X(0.21), w.y - w.h / 2 + 0.16, z, 0.2, k > 0 ? '#5fa552' : '#3f8a4c', i * 7 + k * 10);
      }
    }
  }
  // a little plant: pointed leaves fanned out from one place
  function sprig(H, x, y, z, r, col, seed = 1) {
    const g = new THREE.ConeGeometry(0.055, 1, 4);
    g.scale(1, 1, 0.35).translate(0, 0.5, 0);
    const R = rngOf((seed * 97) | 0);
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4,
        t = 0.25 + R() * 0.8;
      H.add(g, k % 3 ? col : mul(col, 1.25), x, y, z, Math.cos(a) * t, a, Math.sin(a) * t, r * 1.6, r * (0.8 + R() * 0.5), r * 1.6);
    }
  }
  function gate(H, X, s, z, h) {
    // a dark passage behind a folding iron gate, two steps up
    H.box(0.05, 2.5, 1.5, h.t, X(0.0), 1.25, z);
    H.box(0.05, 2.32, 1.26, '#2c2233', X(0.02), 1.2, z);
    H.box(0.02, 1.7, 0.44, '#c9793a', X(0.05), 1.2, z + 0.22);
    H.box(0.1, 0.2, 1.7, '#b9aa95', X(0.05), 0.1, z);
    const c = '#2f6f6a';
    for (let k = 0; k <= 9; k++) H.box(0.03, 2.2, 0.03, c, X(0.09), 1.28, z - 0.6 + k * 0.133);
    for (const y of [0.24, 0.95, 1.6, 2.36]) H.box(0.035, 0.05, 1.24, c, X(0.095), y, z);
    for (let k = 0; k < 5; k++) H.add(new THREE.TorusGeometry(0.1, 0.012, 4, 12), c, X(0.1), 1.95, z - 0.5 + k * 0.25, 0, PI / 2);
    H.box(0.5, 0.07, 1.9, h.t, X(0.24), 2.72, z, 0, 0, s * 0.28);
  }
  function shop(H, X, s, z, h) {
    // a small shop: rolling shutter half up, sacks and jars inside, a striped sheet for shade
    const w = 2.7;
    H.box(0.06, 2.6, w + 0.3, h.t, X(0), 1.3, z);
    H.box(0.05, 2.35, w, '#3a2a35', X(0.03), 1.18, z);
    for (let k = 0; k < 9; k++) H.cyl(0.035, 0.035, w, k % 2 ? '#7f9aa6' : '#93adb8', X(0.09), 2.3 - k * 0.085, z, PI / 2, 0, 0, 6);
    H.box(0.3, 0.85, w - 0.1, '#7a4b2c', X(0.12), 0.42, z);
    H.box(0.4, 0.06, w, '#a56a3e', X(0.15), 0.88, z);
    for (let k = 0; k < 8; k++) {
      const c = ['#e2503f', '#f2b134', '#5fa552', '#e9d6ae'][k % 4];
      H.cyl(0.085, 0.085, 0.2, c, X(0.17), 1.01, z - 1.1 + k * 0.31, 0, 0, 0, 10);
      H.cyl(0.07, 0.07, 0.04, '#c4452f', X(0.17), 1.13, z - 1.1 + k * 0.31, 0, 0, 0, 10);
    }
    for (let k = 0; k < 12; k++) H.box(0.02, 0.34 + 0.1 * (k % 3), 0.1, ['#e2503f', '#f2b134', '#2b8f86', '#e58a8f'][k % 4], X(0.13), 1.36, z - 1.15 + k * 0.21); // packets on strings
    const n = 9;
    for (let k = 0; k < n; k++) H.box(0.95, 0.03, (w + 0.4) / n, k % 2 ? '#fff3dc' : '#c4452f', X(0.42), 2.72, z - w / 2 - 0.2 + ((k + 0.5) * (w + 0.4)) / n, 0, 0, s * 0.3);
    for (let k = 0; k < n; k++) H.box(0.02, 0.17, (w + 0.4) / n, k % 2 ? '#fff3dc' : '#c4452f', X(0.88), 2.5, z - w / 2 - 0.2 + ((k + 0.5) * (w + 0.4)) / n);
  }
  function acUnit(H, X, s, z, y) {
    H.box(0.3, 0.55, 0.8, '#e9e4d8', X(0.2), y, z);
    H.add(new THREE.TorusGeometry(0.21, 0.014, 5, 20), '#7d7a80', X(0.36), y, z - 0.1, 0, PI / 2);
    H.cyl(0.2, 0.2, 0.01, '#4a4650', X(0.352), y, z - 0.1, 0, 0, PI / 2, 18);
    for (let k = 0; k < 4; k++) H.box(0.012, 0.025, 0.4, '#8d8a90', X(0.362), y - 0.15 + k * 0.1, z - 0.1);
    for (const k of [-0.3, 0.3]) H.box(0.34, 0.04, 0.04, '#5d5a66', X(0.18), y - 0.3, z + k);
    H.cyl(0.022, 0.022, 1.3, '#d9d2c4', X(0.05), y - 0.75, z + 0.34, 0, 0, 0, 6);
  }
  const wire = (H, a, b, sag, c = '#241c2b', t = 0.013, n = 10) => {
    const m = a.clone().lerp(b, 0.5);
    m.y -= sag;
    H.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), n, t, 5), c);
  };
  function bicycle(H, x, z, s, c) {
    // leaning on the wall
    const G = new Heap(),
      rod = (a, b, r, col) => {
        const A = V(...a),
          B = V(...b),
          d = B.clone().sub(A),
          g = new THREE.CylinderGeometry(r, r, d.length(), 6);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
        A.add(B).multiplyScalar(0.5);
        G.add(g, col, A.x, A.y, A.z);
      };
    for (const k of [-0.52, 0.52]) {
      G.add(new THREE.TorusGeometry(0.32, 0.022, 6, 24), '#241f2b', 0, 0.34, k, 0, PI / 2);
      G.add(new THREE.TorusGeometry(0.295, 0.008, 4, 24), '#cfcac0', 0, 0.34, k, 0, PI / 2);
      for (let q = 0; q < 5; q++) G.box(0.011, 0.59, 0.011, '#b5b0aa', 0, 0.34, k, (q * PI) / 5);
    }
    rod([0, 0.34, 0.52], [0, 0.34, 0.05], 0.013, c);
    rod([0, 0.34, 0.05], [0, 0.84, 0.17], 0.016, c);
    rod([0, 0.34, 0.52], [0, 0.8, 0.16], 0.012, c);
    rod([0, 0.78, 0.15], [0, 0.82, -0.36], 0.016, c);
    rod([0, 0.34, 0.05], [0, 0.72, -0.38], 0.017, c);
    rod([0, 0.34, -0.52], [0, 0.96, -0.34], 0.015, c);
    rod([-0.24, 0.98, -0.28], [0.24, 0.98, -0.28], 0.013, '#cfcac0');
    G.box(0.13, 0.05, 0.25, '#33222a', 0, 0.88, 0.2);
    G.box(0.1, 0.02, 0.34, '#8d8a90', 0, 0.7, 0.55);
    G.add(new THREE.TorusGeometry(0.075, 0.012, 5, 14), '#cfcac0', 0.03, 0.34, 0.05, 0, PI / 2);
    graft(H, G, new THREE.Matrix4().makeRotationZ(s * -0.2).setPosition(x, 0, z));
  }
  // copy one heap into another, moved
  const graft = (H, G, m) => {
    const k = H.p.length / 3,
      v = V(),
      n = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < G.p.length; i += 3) {
      v.set(G.p[i], G.p[i + 1], G.p[i + 2]).applyMatrix4(m);
      H.p.push(v.x, v.y, v.z);
      v.set(G.n[i], G.n[i + 1], G.n[i + 2]).applyMatrix3(n).normalize();
      H.n.push(v.x, v.y, v.z);
      H.c.push(G.c[i], G.c[i + 1], G.c[i + 2]);
      H.b.push(0);
      H.u.push(0.03, 0.97);
    }
    for (const i of G.i) H.i.push(k + i);
  };
  // the round brass or plastic water pot carried from the street tap
  const POT = lathe([[0, 0], [0.1, 0.01], [0.17, 0.08], [0.19, 0.17], [0.15, 0.26], [0.075, 0.31], [0.07, 0.35], [0.105, 0.385], [0.1, 0.395], [0.06, 0.36]], 14); // prettier-ignore
  const kudam = (H, x, y, z, c) => H.add(POT, c, x, y, z);

  function roofline(H, X, s, h, zc, d) {
    const y = ROOF - 0.5;
    H.box(0.42, 0.13, d, h.t, X(0.1), y - 0.08, zc);
    H.box(0.3, 0.07, d, mul(h.t, 0.86), X(0.06), y - 0.18, zc);
    const n = Math.floor((d - 0.5) / 0.24);
    if (h.top === 'bal') {
      for (let i = 0; i <= n; i++) H.add(BALUSTER, h.t, X(0.06), y, zc - d / 2 + 0.25 + (i * (d - 0.5)) / n, 0, 0, 0, 1.25, 1, 1.25);
      H.box(0.22, 0.09, d - 0.06, h.t, X(0.06), y + 0.56, zc);
    } else if (h.top === 'rail') {
      for (let i = 0; i <= n; i++) H.box(0.025, 0.62, 0.025, '#3c5b66', X(0.05), y + 0.3, zc - d / 2 + 0.25 + (i * (d - 0.5)) / n);
      for (const q of [0.08, 0.6]) H.box(0.045, 0.045, d - 0.1, '#3c5b66', X(0.05), y + q, zc);
    } else {
      H.box(0.16, 0.62, d - 0.04, h.top === 'solid' ? h.c : mul(h.c, 0.95), X(-0.02), y + 0.28, zc);
      H.box(0.24, 0.07, d - 0.02, h.t, X(-0.01), y + 0.62, zc);
      if (h.top === 'jali') {
        const m = Math.floor(d / 1.5);
        for (let i = 0; i < m; i++) {
          const z = zc - d / 2 + ((i + 0.5) * d) / m;
          H.box(0.02, 0.36, 0.76, '#4a3c4e', X(0.07), y + 0.27, z);
          for (let q = 0; q < 6; q++) H.box(0.04, 0.05, 0.5, h.t, X(0.08), y + 0.27, z - 0.31 + q * 0.125, (q % 2 ? 1 : -1) * 0.95);
        }
      }
    }
    for (const k of [-1, 1]) H.box(0.24, 0.78, 0.24, h.t, X(0.03), y + 0.34, zc + k * (d / 2 - 0.13));
  }
  // what stands on the flat roofs: a stair room, a black water tank on legs, an aerial
  function onRoof(H, X, s, h, zc, d, i, K) {
    if (h.room) {
      H.box(2.3, 2.3, Math.min(3, d - 1), mul(h.c, 0.97), X(-2.6), ROOF + 0.7, zc);
      H.box(2.6, 0.14, Math.min(3, d - 1) + 0.3, h.t, X(-2.6), ROOF + 1.9, zc);
      H.box(0.05, 1.5, 0.8, '#5e3d2c', X(-1.44), ROOF + 0.35, zc - 0.4);
      dish(H, X(-1.7), ROOF + 2.2, zc + 0.8, s);
    }
    if (h.tank) {
      const x = X(-1.7),
        c = '#2b2a35';
      for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) H.box(0.12, 1.1, 0.12, '#9a9088', x + a, ROOF + 0.1, zc + b);
      H.box(1.5, 0.12, 1.5, '#b9b0a4', x, ROOF + 0.68, zc);
      H.add(lathe([[0, 0], [0.62, 0], [0.64, 0.1], [0.62, 0.2], [0.65, 0.3], [0.62, 0.4], [0.65, 0.5], [0.62, 0.6], [0.65, 0.7], [0.6, 0.82], [0.4, 0.98], [0.22, 1.04], [0.22, 1.12], [0, 1.13]], 20), c, x, ROOF + 0.74, zc); // prettier-ignore
    }
    if (i % 3 === 1) {
      const x = X(-0.9),
        y = ROOF + 1.4;
      K.cyl(0.02, 0.02, 3, '#6d6a72', x, y, zc + 1, 0, 0, 0, 5);
      K.box(0.02, 0.02, 1.3, '#6d6a72', x, y + 1.3, zc + 1);
      for (let k = 0; k < 6; k++) K.box(0.7 - k * 0.07, 0.016, 0.016, '#6d6a72', x, y + 1.3, zc + 0.45 + k * 0.22);
    }
  }
  function dish(H, x, y, z, s) {
    const g = lathe([[0, 0], [0.12, 0.012], [0.24, 0.05], [0.34, 0.11], [0.33, 0.12], [0.23, 0.065], [0, 0.02]], 18); // prettier-ignore
    H.add(g, '#d9d6d0', x, y + 0.35, z, -0.9, s * 0.7, 0);
    H.cyl(0.02, 0.02, 0.5, '#6d6a72', x, y + 0.1, z, 0, 0, 0, 6);
  }
  // a neighbour's house beyond the walls: floors, windows, a roof edge, sometimes a stair room. f: which way it faces along the road
  function block(B, x, z, h, f, c, t, n) {
    const w = 5.5,
      F = z + f * 2.52,
      d = mul(c, 0.8);
    B.box(w, h, 5, c, x, h / 2, z);
    B.box(w + 0.3, 0.16, 5.3, t, x, h - 0.05, z);
    B.box(w, 0.55, 5, mul(c, 0.94), x, h + 0.25, z);
    B.box(w + 0.16, 0.09, 5.16, t, x, h + 0.55, z);
    if (n % 2) B.box(2.2, 1.9, 2.4, d, x + (n % 4 ? 1 : -1), h + 1.4, z);
    else {
      B.cyl(0.62, 0.66, 1.1, '#2b2a35', x - 1.2, h + 1.5, z, 0, 0, 0, 14);
      B.cyl(0.24, 0.6, 0.22, '#2b2a35', x - 1.2, h + 2.15, z, 0, 0, 0, 14);
      for (const k of [-0.4, 0.4]) B.box(0.1, 0.6, 0.9, '#9a9088', x - 1.2 + k, h + 0.75, z);
    }
    for (let y = h - 1.7; y > 2.6; y -= 2.7) {
      B.box(w + 0.1, 0.1, 0.12, t, x, y - 1.25, F);
      for (const k of [-1.6, 0, 1.6]) {
        if ((n * 7 + k * 5 + y * 3) % 5 > 3.4) continue;
        const wide = k === 0 && n % 3 === 0 ? 1.4 : 0.9;
        B.box(wide + 0.2, 1.3, 0.06, t, x + k, y, F);
        B.box(wide, 1.1, 0.08, '#36445f', x + k, y, F);
        B.box(0.05, 1.1, 0.1, t, x + k, y, F);
        B.box(wide, 0.05, 0.1, t, x + k, y + 0.12, F);
        B.box(wide + 0.5, 0.07, 0.5, t, x + k, y + 0.8, F + f * 0.18, f * 0.3);
      }
    }
  }
  // paint and paper on the walls: posters in rows, old painted adverts gone pale, children's chalk
  function paint(tint) {
    const Q = new Heap(),
      A = 1024,
      jobs = [],
      F = '"Baloo Thambi 2",sans-serif',
      put = (x, y, w, h, f) => jobs.push([x, y, w, h, f]),
      on = (j, s, z, y, mw, mh, rz = 0) => {
        const [x, v, w, h] = jobs[j];
        Q.add(new THREE.PlaneGeometry(mw, mh), '#ffffff', s * (HALF - 0.022), y, z, 0, (-s * PI) / 2, rz, 1, 1, 1, 0, [(x + 1) / A, 1 - (v + h - 1) / A, (x + w - 1) / A, 1 - (v + 1) / A]);
      },
      poster = (bg, a, b, l1, l2, face) => (g, w, h) => {
        const R = rngOf(face + 5);
        g.fillStyle = bg;
        g.fillRect(4, 4, w - 8, h - 8);
        // rays behind a face
        g.fillStyle = a;
        for (let i = 0; i < 12; i += 2) {
          g.beginPath();
          g.moveTo(w / 2, h * 0.42);
          g.arc(w / 2, h * 0.42, w, (i * PI) / 6, ((i + 1) * PI) / 6);
          g.fill();
        }
        g.clearRect(0, h - 4, w, 4);
        g.fillStyle = b;
        g.beginPath();
        g.ellipse(w / 2, h * 0.68, w * 0.36, h * 0.18, 0, PI, 0);
        g.fill();
        g.fillStyle = '#8a5535';
        g.beginPath();
        g.ellipse(w / 2, h * 0.4, w * 0.17, h * 0.15, 0, 0, 7);
        g.fill();
        g.fillStyle = '#1f1722';
        g.beginPath();
        g.ellipse(w / 2, h * 0.31, w * 0.2, h * 0.09, 0, PI, 0);
        g.fill();
        g.fillRect(w * 0.36, h * 0.37, w * 0.12, h * 0.035);
        g.fillRect(w * 0.52, h * 0.37, w * 0.12, h * 0.035);
        g.fillRect(w * 0.42, h * 0.455, w * 0.16, h * 0.018);
        g.fillStyle = '#fff6e0';
        g.fillRect(4, h * 0.68, w - 8, h * 0.32 - 4);
        g.fillStyle = b;
        g.textAlign = 'center';
        g.font = `800 ${w * 0.21}px ${F}`;
        g.fillText(l1, w / 2, h * 0.82, w - 24);
        g.fillStyle = '#3a1f4a';
        g.font = `700 ${w * 0.11}px ${F}`;
        g.fillText(l2, w / 2, h * 0.93, w - 24);
        // torn edges
        g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9; i++) {
          const e = (R() * 4) | 0,
            q = R();
          g.beginPath();
          g.ellipse(e < 2 ? q * w : e === 2 ? 0 : w, e < 2 ? (e ? h : 0) : q * h, 5 + R() * 16, 4 + R() * 12, R() * 3, 0, 7);
          g.fill();
        }
      },
      ad = (l1, l2, c, bg) => (g, w, h) => {
        g.globalAlpha = 0.8;
        g.fillStyle = bg;
        g.fillRect(6, 6, w - 12, h - 12);
        g.fillStyle = c;
        g.textAlign = 'center';
        g.font = `800 ${h * 0.5}px ${F}`;
        g.fillText(l1, w / 2, h * 0.52, w - 40);
        g.font = `700 ${h * 0.24}px ${F}`;
        g.fillText(l2, w / 2, h * 0.84, w - 40);
        // flaked by the sun
        const R = rngOf(w + h);
        g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 260; i++) {
          g.globalAlpha = 0.25 + R() * 0.7;
          g.beginPath();
          g.ellipse(R() * w, R() * h, 1 + R() * 9, 1 + R() * 5, R() * 3, 0, 7);
          g.fill();
        }
      };
    put(0, 0, 240, 340, poster('#f2b134', '#f7cf5e', '#c4452f', 'SINGAM', 'FROM FRIDAY', 1));
    put(250, 0, 240, 340, poster('#2b8f86', '#45aaa0', '#6b3f7a', 'காதல்', 'HOUSE FULL', 2));
    put(500, 0, 240, 340, poster('#e2503f', '#ee7a5f', '#1d4f86', 'TIGER 2', '100th DAY', 3));
    put(0, 350, 700, 220, ad('LION SOAP', 'WASHES WHITER  ·  வெள்ளை', '#1d4f86', '#fff0c4'));
    put(0, 580, 700, 220, ad('அண்ணா மசாலா', 'ANNA MASALA', '#fff0c4', '#b8301f'));
    put(750, 0, 270, 270, (g, w, h) => {
      // chalk stumps and the day's score
      g.strokeStyle = g.fillStyle = 'rgba(255,253,244,.85)';
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (const k of [-1, 0, 1]) {
        g.beginPath();
        g.moveTo(80 + k * 26, 70);
        g.lineTo(82 + k * 26, 240);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(48, 66);
      g.lineTo(116, 62);
      g.stroke();
      g.font = `700 52px ${F}`;
      g.textAlign = 'center';
      g.fillText('42/3', 196, 120);
      g.fillText('41/5', 196, 180);
    });
    put(750, 290, 270, 200, (g, w, h) => {
      g.fillStyle = 'rgba(255,253,244,.8)';
      g.font = `800 70px ${F}`;
      g.textAlign = 'center';
      g.fillText('WALL HIT', w / 2, 80, w - 20);
      g.fillText('= 1 RUN', w / 2, 160, w - 20);
    });
    // where they go: which picture, side, z, height, size
    for (const q of [
      [0, -1, -1.05, 1.95, 0.78, 1.1, 0.02], [1, -1, -0.2, 1.95, 0.78, 1.1, -0.02], [2, -1, 0.65, 1.95, 0.78, 1.1],
      [3, -1, -6.85, 2.15, 2.5, 0.8], [5, -1, -10.6, 1.65, 0.85, 0.85], [4, 1, -10.0, 2.45, 0, 0],
      [2, 1, -4.5, 1.9, 0.78, 1.1, 0.02], [0, 1, -5.35, 1.9, 0.78, 1.1, -0.03],
      [4, 1, -19.3, 2.2, 0, 0], [6, 1, -11.35, 1.75, 1.15, 0.85], [3, 1, -28.9, 2.15, 2.6, 0.82],
      [1, -1, -20.6, 1.85, 0.78, 1.1, 0.03], [4, -1, -31.9, 1.5, 0, 0], [4, -1, -47.0, 2.2, 2.5, 0.8], [2, 1, -36.8, 1.9, 0.78, 1.1], [0, 1, -37.65, 1.9, 0.78, 1.1, 0.03],
      [3, 1, -32.6, 6.3, 2.8, 0.88],
    ]) if (q[4]) on(...q); // prettier-ignore
    const m = new THREE.Mesh(
      Q.geo(undefined, 1),
      toon(tint ?? 0xf4ecdf, {
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        map: canvasTex(A, A, (g) => {
          for (const [x, y, w, h, f] of jobs) {
            // each picture is drawn on its own sheet, so tearing one never cuts into the next
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            f(c.getContext('2d'), w, h);
            g.drawImage(c, x, y);
          }
        }),
      }),
    );
    m.receiveShadow = true;
    return m;
  }
  function build(H, r, K) {
    for (const s of [-1, 1]) {
      const X = (d) => s * (HALF - d);
      HOUSES[s].forEach((h, i) => {
        const d = h.a - h.b,
          zc = (h.a + h.b) / 2,
          top = ROOF - 0.5;
        H.box(6, top, d, h.c, s * (HALF + 3), top / 2, zc);
        // painted skirting and its line, a band at the first floor
        H.box(0.05, 0.82, d, h.d, X(0), 0.41, zc);
        H.box(0.07, 0.05, d, mul(h.d, 0.72), X(0.005), 0.84, zc);
        const kind = (i + (s > 0 ? 1 : 0)) % 4;
        if (kind === 1) {
          // two thin lines, painted the colour of the skirting
          for (const y of [3.36, 3.54]) H.box(0.09, 0.06, d, h.d, X(0.03), y, zc);
        } else if (kind === 3) H.box(0.12, 0.3, d, mul(h.c, 0.84), X(0.035), 3.4, zc);
        else {
          H.box(0.16, 0.13, d, h.t, X(0.04), 3.42, zc);
          H.box(0.1, 0.05, d, mul(h.t, 0.82), X(0.03), 3.33, zc);
        }
        if (h.b > -58) H.box(0.1, top, 0.12, mul(h.c, 0.86), X(0.02), top / 2, h.b);
        roofline(H, X, s, h, zc, d);
        onRoof(H, X, s, h, zc, d, i, K);
        if (h.bal) balcony(H, X, s, h.bal[0], h.bal[1], h);
        if (h.gate) gate(H, X, s, h.gate, h);
        if (h.shop) shop(H, X, s, h.shop, h);
        if (h.ac) acUnit(H, X, s, h.ac, 5.0);
        if (h.jali) jali(H, X, s, h.jali[1], h.jali[0], 1.2, 0.95, h.t);
        if (h.pipe) {
          // rain pipe: collars, brackets, an elbow at the foot
          const z = h.pipe,
            [pc, pk] = [['#e3ddd0', '#cfc8ba'], ['#4b4a55', '#5d5a66'], ['#b98a5c', '#9c7048']][(i * 2 + (s > 0 ? 1 : 0)) % 3];
          H.cyl(0.055, 0.055, top - 0.35, pc, X(0.09), top / 2 + 0.17, z, 0, 0, 0, 9);
          for (const y of [1.4, 3.1, 4.9, 6.6]) H.cyl(0.072, 0.072, 0.1, pk, X(0.09), y, z, 0, 0, 0, 9);
          H.cyl(0.055, 0.055, 0.22, pc, X(0.16), 0.3, z, 0, 0, s * 0.9, 9);
        }
        if (h.meter) {
          H.box(0.16, 0.46, 0.34, '#a9a49b', X(0.09), 1.72, h.meter);
          H.box(0.02, 0.2, 0.22, '#dfe9ea', X(0.18), 1.8, h.meter);
          H.box(0.03, 0.05, 0.12, '#c4452f', X(0.18), 1.58, h.meter);
          H.cyl(0.018, 0.018, 1.5, '#241c2b', X(0.06), 2.7, h.meter, 0, 0, 0, 5);
        }
      });
      // cables slung from bracket to bracket all the way along, never quite level
      let z = 5;
      const at = [];
      while (z > -57) {
        at.push(z);
        z -= 5.2 + r() * 2.6;
      }
      for (let i = 0; i < at.length; i++) {
        H.box(0.2, 0.04, 0.04, '#5d5a66', X(0.1), 3.12, at[i]);
        if (i)
          for (let k = 0; k < 3; k++) {
            const o = 0.11 + k * 0.035;
            wire(K, V(X(o), 3.1 - k * 0.03, at[i - 1]), V(X(o), 3.1 - k * 0.03, at[i]), 0.2 + r() * 0.35, k ? '#241c2b' : '#3a3140', 0.014 + r() * 0.01, 9);
          }
        if (i % 3 === 1) H.add(new THREE.TorusGeometry(0.16, 0.022, 6, 18), '#241c2b', X(0.1), 2.95, at[i], 0, PI / 2); // a spare coil
      }
    }
    // windows, each in its own house's trim
    WINDOWS.forEach((w, i) => {
      const h = HOUSES[w.s].find((q) => w.z <= q.a && w.z > q.b);
      window_(H, (d) => w.s * (HALF - d), w.s, w, i, h);
    });
    // things people leave by the wall
    bicycle(H, -HALF + 0.3, -6.75, -1, '#2b5f86');
    bicycle(H, HALF - 0.3, -19.9, 1, '#9c3b2b');
    for (const [x, z, c] of [
      [-4.86, -24.75, '#e2503f'],
      [-4.98, -25.15, '#2b8f86'],
      [4.95, -16.95, '#f2b134'],
      [4.8, -17.35, '#e58a8f'],
      [-4.95, -36.8, '#2b6f9c'],
      [-4.97, -4.1, '#f2b134'],
    ])
      kudam(H, x, 0, z, c);
    for (const [x, z, k] of [
      [4.92, -4.3, 1],
      [4.9, -5.0, 0.8],
      [-4.95, -14.4, 1.05],
      [4.92, -35.4, 1],
      [-4.95, -45.9, 1],
    ]) {
      pot(H, x, z, k, z < -10 ? '#4d9a4f' : '#3f8a4c', '#6fb85a', z * 3);
    }
    // a gas bottle and a stack of bricks
    H.add(lathe([[0, 0], [0.14, 0], [0.17, 0.06], [0.17, 0.42], [0.12, 0.52], [0.05, 0.54], [0.05, 0.6]], 14), '#c4452f', 4.95, 0, -2.65); // prettier-ignore
    for (let k = 0; k < 9; k++) H.box(0.11, 0.075, 0.23, k % 2 ? '#b5533c' : '#a34a35', -4.95 + (k % 2) * 0.03, 0.04 + ((k / 3) | 0) * 0.08, -21.6 + (k % 3) * 0.26, 0, 0.1 * ((k % 3) - 1));
  }

  // ---------- leaves: light comes from the shape of the whole crown, not from each card, and they move a little in the wind
  let leafMat, leafMap;
  const leafTex = () => {
    // a small spray of leaves, drawn once
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'),
      R = rngOf(3);
    g.translate(64, 64);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        d = 8 + Math.sqrt(i / 26) * 38;
      g.save();
      g.rotate(a);
      g.translate(d, 0);
      g.rotate((R() - 0.5) * 1.3);
      const v = 205 + ((R() * 50) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.moveTo(-13, 0);
      g.quadraticCurveTo(0, -9, 15, 0);
      g.quadraticCurveTo(0, 9, -13, 0);
      g.fill();
      g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const leaves = () => {
    if (leafMat) return leafMat;
    leafMap = leafTex();
    leafMat = toon(0xffffff, { vertexColors: true, map: leafMap, alphaTest: 0.5, side: THREE.DoubleSide });
    leafMat.onBeforeCompile = (s) => {
      s.uniforms.wind = sway;
      s.vertexShader = s.vertexShader
        .replace('void main() {', 'uniform float wind;\nvoid main() {')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{float w=wind*1.3+position.x*.5+position.z*.35;transformed.x+=sin(w)*.05*(position.y-4.)*.2;transformed.z+=cos(w*.8+position.y)*.035;}`,
        );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
      );
    };
    return leafMat;
  };
  class Leaves {
    constructor() {
      Object.assign(this, { p: [], n: [], c: [], u: [], i: [] });
    }
    quad(P, N, C, U = [0, 0, 1, 0, 1, 1, 0, 1]) {
      const k = this.p.length / 3;
      for (let j = 0; j < 4; j++) {
        this.p.push(P[j].x, P[j].y, P[j].z);
        const n = Array.isArray(N) ? N[j] : N;
        this.n.push(n.x, n.y, n.z);
        this.c.push(C.r, C.g, C.b);
        this.u.push(U[j * 2], U[j * 2 + 1]);
      }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    mesh() {
      const g = new THREE.BufferGeometry(),
        F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      F('position', this.p, 3);
      F('normal', this.n, 3);
      F('color', this.c, 3);
      F('uv', this.u, 2);
      g.setIndex(this.i);
      return new THREE.Mesh(g, leaves());
    }
  }
  // a rain tree or neem: a forked trunk and several leafy clumps
  function tree(H, L, x, z, h, w, seed, tint = ['#4c8f46', '#5fa552', '#7dbb5a'], y0 = 0) {
    const R = rngOf(seed),
      base = V(x, y0, z),
      fork = V(x + (R() - 0.5) * 0.5, y0 + h * 0.52, z),
      limb = (a, b, r1, r2) => {
        const d = b.clone().sub(a),
          g = new THREE.CylinderGeometry(r2, r1, d.length(), 8);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
        const m = a.clone().add(b).multiplyScalar(0.5);
        H.add(g, '#7a5a44', m.x, m.y, m.z);
      };
    limb(base, fork, 0.3, 0.2);
    const N = 9,
      a = V(),
      n = V(),
      e1 = V(),
      e2 = V(),
      col = COL(0);
    for (let k = 0; k < N; k++) {
      const t = k * 2.4,
        q = k ? 0.35 + 0.65 * Math.sqrt(k / N) : 0,
        c = V(x + Math.cos(t) * w * q, y0 + h * (0.8 + 0.22 * (1 - q)) + (R() - 0.5) * 0.6, z + Math.sin(t) * w * q * 0.8),
        rad = w * (0.4 + 0.14 * R()) * (LITE ? 1.05 : 1);
      if (k % 2 === 0) limb(fork, c, 0.13, 0.05);
      // a dark core, so gaps show shade rather than sky
      H.add(new THREE.IcosahedronGeometry(rad * 0.72, 1), '#2f6a3c', c.x, c.y, c.z, 0, 0, 0, 1, 0.78, 1);
      const M = LITE ? 46 : 84;
      for (let i = 0; i < M; i++) {
        const y = 1 - (2 * (i + 0.5)) / M,
          s = Math.sqrt(1 - y * y),
          f = i * 2.39996 + k;
        n.set(Math.cos(f) * s, y, Math.sin(f) * s);
        a.copy(c).addScaledVector(_hv.set(n.x, n.y * 0.8, n.z), rad * (0.82 + 0.22 * R()));
        // lie roughly along the surface, tipped at random
        e1.set(R() - 0.5, R() - 0.5, R() - 0.5).cross(n).normalize();
        e2.crossVectors(n, e1).addScaledVector(n, (R() - 0.5) * 1.1).normalize();
        const z2 = rad * (0.3 + 0.14 * R()),
          P = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([p, r]) => a.clone().addScaledVector(e1, p * z2).addScaledVector(e2, r * z2)),
          // shaded by the crown and the clump together
          nn = _hv.copy(a).sub(V(x, y0 + h * 0.78, z)).normalize().multiplyScalar(0.7).add(n).normalize().clone(),
          up = clamp((nn.y + 0.7) / 1.5, 0, 1);
        col.set(tint[0]).lerp(COL(tint[up > 0.62 ? 2 : 1]), clamp(up * 1.15 + (R() - 0.5) * 0.3, 0, 1));
        L.quad(P, nn, col);
      }
    }
  }
  // coconut palm: a ringed, leaning trunk and long fronds that arch over and hang, leaflets down both sides
  function palm(H, L, x, z, h, lean, seed, y0 = 0) {
    const R = rngOf(seed),
      rings = [],
      seg = 13,
      dir = R() * 6.28,
      at = (t) => V(x + Math.cos(dir) * lean * t * t, y0 + h * t, z + Math.sin(dir) * lean * t * t);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        p = at(t),
        w = 0.2 - 0.085 * t + (i === 0 ? 0.09 : 0);
      rings.push([p.y, w, w, p.z - z, p.x - x]);
      if (i < seg) rings.push([p.y + (h / seg) * 0.86, w * 0.88, w * 0.88, at((i + 0.86) / seg).z - z, at((i + 0.86) / seg).x - x]);
    }
    H.add(tube(rings, 9, 0), '#9b7d60', x, 0, z);
    const top = at(1);
    for (let k = 0; k < 7; k++) H.add(new THREE.SphereGeometry(0.16, 9, 7), k % 3 ? '#7fa24a' : '#b98a45', top.x + Math.cos(k * 0.9) * 0.24, top.y - 0.14 - 0.1 * (k % 2), top.z + Math.sin(k * 0.9) * 0.24, 0, 0, 0, 1, 1.15, 1);
    const n = LITE ? 13 : 18,
      col = COL(0),
      side = V(),
      T = V(),
      nn = V();
    for (let f = 0; f < n; f++) {
      const a = f * 2.4 + R() * 0.3,
        rise = f < 5 ? 1.15 : f < 11 ? 0.62 : 0.08,
        len = 2.5 + R() * 0.6,
        d = V(Math.cos(a), 0, Math.sin(a)),
        P = (t) => top.clone().addScaledVector(d, len * (t - 0.12 * t * t) * (1 - rise * 0.22)).add(V(0, len * (rise * t - (0.55 + rise * 0.55) * t * t) + 0.12, 0)),
        m = LITE ? 11 : 17;
      side.set(-d.z, 0, d.x);
      const pale = f >= 14;
      for (let i = 0; i < m; i++) {
        const t = 0.1 + (0.9 * i) / m,
          p = P(t),
          q = P(t + 0.92 / m);
        T.subVectors(q, p).normalize();
        // the stem
        L.quad([p.clone().addScaledVector(side, -0.022), p.clone().addScaledVector(side, 0.022), q.clone().addScaledVector(side, 0.018), q.clone().addScaledVector(side, -0.018)], V(0, 1, 0), COL('#a9b45c'), [0.5, 0.5, 0.52, 0.5, 0.52, 0.52, 0.5, 0.52]);
        for (const s of [-1, 1]) {
          // each leaflet points out and forward, then droops more towards the end of the frond
          const l = 0.66 * Math.sin(PI * (0.2 + 0.74 * t)) + 0.1,
            o = side.clone().multiplyScalar(s).addScaledVector(T, 0.62).normalize(),
            hang = 0.28 + 0.5 * t + R() * 0.12,
            b = p.clone().addScaledVector(o, l * 0.55).add(V(0, -hang * l * 0.24, 0)),
            e = p.clone().addScaledVector(o, l).add(V(0, -hang * l * 0.95, 0)),
            wd = T.clone().multiplyScalar(0.052);
          nn.set(d.x * 0.35, 0.9 - 0.35 * t, d.z * 0.35).addScaledVector(side, s * 0.25).normalize();
          col.set(pale ? '#9aa24c' : f % 2 ? '#3f8f49' : '#4fa352').lerp(COL('#86c25a'), 0.45 * (1 - t) * (f < 11 ? 1 : 0.3));
          const mid = [0.5, 0.5, 0.52, 0.5, 0.52, 0.52, 0.5, 0.52],
            N = nn.clone();
          L.quad([p.clone().sub(wd), p.clone().add(wd), b.clone().addScaledVector(wd, 0.95), b.clone().addScaledVector(wd, -0.95)], N, col, mid);
          L.quad([b.clone().addScaledVector(wd, -0.95), b.clone().addScaledVector(wd, 0.95), e.clone().addScaledVector(wd, 0.12), e.clone().addScaledVector(wd, -0.12)], N, col, mid);
        }
      }
    }
  }

  // ---------- clouds: real heaps of round shapes with flat undersides, lit from the sun's side, melting into the haze lower down
  function clouds(warm = 1) {
    const H = new Heap(),
      R = rngOf(12),
      ball = new THREE.IcosahedronGeometry(1, LITE ? 2 : 3),
      sun = V(16, 27, 13).normalize(),
      m = new THREE.Matrix4(),
      v = V(),
      n = V(),
      lit = COL('#fffdf7'),
      mid = COL('#f3ead9'),
      low = COL('#c9cfe0'),
      c = COL(0);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 + 0.35 + (R() - 0.5) * 0.35,
        e = 0.2 + R() * 0.34,
        s = 7 + R() ** 2 * 13,
        k = 5 + ((R() * 3) | 0),
        lean = R() < 0.5 ? -1 : 1,
        at = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(160);
      m.lookAt(V(), at, V(0, 1, 0)).setPosition(at);
      // one big head off to a side, a shoulder or two, and small puffs trailing off the other way
      for (let j = 0; j < k; j++) {
        const big = [1, 0.66, 0.5, 0.36, 0.42, 0.26, 0.2][j],
          rad = big * s * (0.5 + 0.08 * R()),
          cx = lean * s * [0, 0.62, -0.58, 1.15, -1.02, 1.62, -0.35][j] * (0.9 + 0.2 * R()),
          cy = s * [0.2, 0.04, 0.02, -0.03, -0.05, -0.06, 0.5][j],
          cz = (R() - 0.5) * s * 0.4,
          b = H.p.length / 3;
        H.add(ball, '#fff');
        for (let q = b; q < H.p.length / 3; q++) {
          v.set(H.p[q * 3], H.p[q * 3 + 1], H.p[q * 3 + 2]);
          n.copy(v);
          const wob = 1 + 0.13 * Math.abs(Math.sin(v.x * 3.1 + j) * Math.sin(v.y * 3.7 + i)) + 0.06 * Math.abs(Math.sin(v.x * 7 + j * 2) * Math.sin(v.y * 6.3)) + 0.03 * Math.sin(v.z * 11 + v.x * 9);
          v.multiplyScalar(rad * wob).add(_hv.set(cx, cy, cz));
          const floor = -s * (0.13 + 0.05 * Math.sin(v.x * 3 / s + i)),
            under = clamp((floor - v.y) / (rad * 0.6), 0, 1);
          v.y = Math.max(v.y, floor + (v.y - floor) * 0.22);
          n.transformDirection(m);
          const l0 = clamp(n.dot(sun) * 0.62 + 0.42 + (v.y / s) * 0.28 - under * 0.5, 0, 1),
            l = lerp(l0, bump(l0, 0.4, 0.56), 0.7); // mostly two flat tones, like the rest of the picture
          l > 0.5 ? c.copy(mid).lerp(lit, (l - 0.5) * 2) : c.copy(low).lerp(mid, l * 2);
          v.applyMatrix4(m);
          H.p[q * 3] = v.x;
          H.p[q * 3 + 1] = v.y;
          H.p[q * 3 + 2] = v.z;
          H.c[q * 3] = c.r;
          H.c[q * 3 + 1] = c.g;
          H.c[q * 3 + 2] = c.b;
        }
      }
    }
    const o = new THREE.Mesh(H.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    o.renderOrder = 4;
    return o;
  }
  return { barred: window_, cloth, pot, build, block, paint, tree, palm, Leaves, clouds, wire, kudam, sprig, lathe, jali, dish, bicycle, sway, mul, graft };
})();
