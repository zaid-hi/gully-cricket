// Cartoon players. Limbs are placed from hand and foot targets, so the bat, ball and body always line up.
const UP = V(0, 1, 0),
  _q = new THREE.Quaternion(),
  _v = V(),
  _d = V(),
  _n = V(),
  _pl = V();
// short-lived vectors, handed out in a ring so a frame creates no garbage. Do not keep one past the current call
const ring_ = (n) => {
    const a = Array.from({ length: n }, () => V());
    let i = 0;
    return (x = 0, y = 0, z = 0) => a[(i = (i + 1) % n)].set(x, y, z);
  },
  tv = ring_(256),
  tb = ring_(96),
  cpy = (v) => tv(v.x, v.y, v.z);
const seg = (m, a, b) => {
  _d.subVectors(b, a);
  const l = _d.length();
  m.position.copy(a).addScaledVector(_d, 0.5);
  m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / (l || 1)));
  m.scale.y = l / m.userData.l;
};
// a limb bone from a to b that keeps the twist of the bone it hangs from, so skin does not wring at the joint
const DOWNQ = new THREE.Quaternion(1, 0, 0, 0),
  _pm = new THREE.Matrix4(),
  _fq = new THREE.Quaternion(),
  _fv = V();
const follow = (m, a, b, from) => {
  _d.subVectors(b, a);
  const l = _d.length();
  m.position.copy(a).addScaledVector(_d, 0.5);
  _fq.setFromUnitVectors(_fv.set(0, 1, 0).applyQuaternion(from), _d.multiplyScalar(1 / (l || 1)));
  m.quaternion.multiplyQuaternions(_fq, from);
  m.scale.y = l / m.userData.l;
};
// elbow or knee position for two equal bones
const joint = (a, b, l1, l2, pole, o) => {
  _d.subVectors(b, a);
  let d = _d.length(),
    M = (l1 + l2) * 0.999;
  if (d > M) {
    b.copy(a).addScaledVector(_d, M / d);
    d = M;
    _d.subVectors(b, a);
  }
  const n = _n.copy(_d).normalize(),
    k = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - k * k)),
    p = _pl.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
  return o.copy(a).addScaledVector(n, k).addScaledVector(p, h);
};
// one picture shared by everyone: a white corner for plain colours, shirt numbers, and the bat sticker along the bottom
let _atl;
// a thin light edge on the upper side of people and bats, so they stand out from the wall behind
const rim = (m) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight+=(diffuseColor.rgb*.55+.05)*smoothstep(.58,.66,1.-abs(dot(normalize(vViewPosition),normal)))*smoothstep(.05,.3,normal.y);
#include <opaque_fragment>`,
    );
  };
  return m;
};
const atlas = () => {
  if (!_atl) {
    const t = canvasTex(512, 512, (g) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#c4452f';
      g.fillRect(0, 384, 512, 128);
      g.fillStyle = '#ffd23e';
      g.font = '800 118px "Baloo Thambi 2",sans-serif';
      g.textAlign = 'center';
      g.fillText('THALA', 256, 490, 460);
    });
    _atl = {
      t,
      n: 0,
      got: {},
      body: rim(toon(0xffffff, { vertexColors: true, map: t })),
      bat: rim(toon(0xffffff, { vertexColors: true, map: t })),
      ink: INK.clone(),
    };
    _atl.ink.onBeforeCompile = INK.onBeforeCompile;
  }
  return _atl;
};
const cell = (num, shirt) => {
  const A = atlas(),
    key = num + '/' + shirt;
  let i = A.got[key];
  if (i === undefined) {
    i = A.got[key] = A.n = (A.n % 11) + 1;
    const c = A.t.image.getContext('2d'),
      x = (i % 4) * 128,
      y = (i >> 2) * 128;
    c.fillStyle = '#' + COL(shirt).getHexString();
    c.fillRect(x, y, 128, 128);
    c.fillStyle = '#fff8e6';
    c.font = '800 112px "Baloo Thambi 2",sans-serif';
    c.textAlign = 'center';
    c.fillText(num, x + 64, y + 102);
    A.t.needsUpdate = true;
  }
  const x = (i % 4) / 4,
    y = 1 - (i >> 2) / 4,
    e = 0.006;
  return [x + e, y - 0.25 + e, x + 0.25 - e, y - e];
};
// ---------- body shapes ----------
// A tube through rings [y, half width, half depth, z offset, x offset], round all the way so nothing shows a seam.
// weigh(y) says which two bones carry that height, which is what lets elbows, knees and the waist bend.
// fine: extra rings on a smooth curve between the given ones, so the light rolls over the shape instead of showing flats.
const fewer = (n, k = 0.6) => (LITE ? Math.max(6, Math.round(n * k)) : n); // phones get rounder-enough shapes with far fewer corners
const tube = (rings, n = 14, ends = 3, pow = 1, fine = 0) => {
  n = fewer(n);
  if (LITE) fine = fine && 1;
  if (fine) {
    const o = [],
      at = (i, k) => rings[clamp(i, 0, rings.length - 1)][k] || 0;
    for (let i = 0; i < rings.length - 1; i++)
      for (let q = 0; q < fine; q++) {
        const t = q / fine;
        o.push([0, 1, 2, 3, 4].map((k) => {
          const [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
          return k ? 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) : lerp(b, c, t);
        }));
      }
    rings = [...o, rings[rings.length - 1]];
  }
  const p = [],
    ix = [],
    R = rings.length;
  for (const [y, rx, rz, dz = 0, dx = 0] of rings)
    for (let j = 0; j < n; j++) {
      const t = (j / n) * 2 * Math.PI,
        c = Math.cos(t),
        s = Math.sin(t);
      p.push(dx + Math.sign(c) * Math.abs(c) ** pow * rx, y, dz + Math.sign(s) * Math.abs(s) ** pow * rz);
    }
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j,
        b = i * n + ((j + 1) % n);
      ix.push(a, a + n, b, a + n, b + n, b);
    }
  // flat ends get their own corners, so a sleeve or a hem keeps a crisp edge
  for (const e of [0, 1])
    if (ends & (e + 1)) {
      const r = e ? R - 1 : 0,
        k = p.length / 3,
        [y, , , dz = 0, dx = 0] = rings[r];
      for (let j = 0; j < n; j++) p.push(p[(r * n + j) * 3], p[(r * n + j) * 3 + 1], p[(r * n + j) * 3 + 2]);
      p.push(dx, y, dz);
      for (let j = 0; j < n; j++) e ? ix.push(k + n, k + ((j + 1) % n), k + j) : ix.push(k + n, k + j, k + ((j + 1) % n));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
};
// corners in the same place get the same shading: closes a ball's seam, and keeps an outline whole round a sharp hem
const weld = (g) => {
  const P = g.attributes.position,
    N = g.attributes.normal,
    v = V(),
    at = new Map();
  for (let i = 0; i < P.count; i++) {
    const k = [P.getX(i), P.getY(i), P.getZ(i)].map((q) => Math.round(q * 1e4)).join();
    (at.get(k) || at.set(k, []).get(k)).push(i);
  }
  for (const L of at.values())
    if (L.length > 1) {
      v.set(0, 0, 0);
      for (const i of L) v.add(_d.fromBufferAttribute(N, i));
      v.normalize();
      for (const i of L) N.setXYZ(i, v.x, v.y, v.z);
    }
  return g;
};
// move the corners of a shape about, then work the shading out again
const mould = (g, f) => {
  const P = g.attributes.position,
    v = V();
  for (let i = 0; i < P.count; i++) {
    f(v.fromBufferAttribute(P, i));
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return weld(g);
};
const bump = (t, a, b) => {
  t = clamp((t - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const SHIRT = [
  [-0.145, 0.24, 0.212, 0.014],
  [-0.075, 0.209, 0.17, 0.008],
  [0.0, 0.185, 0.143, 0.004],
  [0.08, 0.18, 0.137, 0.005],
  [0.17, 0.186, 0.138, 0.004],
  [0.25, 0.196, 0.139, 0.002],
  [0.32, 0.196, 0.13, -0.003],
  [0.37, 0.176, 0.114, -0.007],
  [0.405, 0.138, 0.097, -0.007],
  [0.43, 0.095, 0.082, -0.004],
];
const shirtAt = (y) => {
  let i = 0;
  while (i < SHIRT.length - 2 && SHIRT[i + 1][0] < y) i++;
  const [a, b] = [SHIRT[i], SHIRT[i + 1]],
    k = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
};
// the skull: a ball with a narrower jaw, a chin and a flatter face
const skull = (v, r = 0.165) => {
  const y = v.y / r;
  if (y < 0) {
    v.x *= 1 - 0.3 * y * y;
    v.z = v.z > 0 ? v.z * (1 - 0.1 * y * y) + 0.012 * bump(-y, 0.4, 0.9) : v.z * (1 - 0.26 * y * y);
  }
  if (v.z > 0) v.z *= 0.97;
  v.x *= 0.95;
  v.y *= 1.09;
};
// hair sits on the skull above a line that dips over the ears and down the neck; everything under the line tucks inside the head
const hairOf = (look, r = 0.165) => {
  const g = new THREE.SphereGeometry(r, fewer(30), fewer(22));
  return mould(g, (v) => {
    const az = Math.abs(Math.atan2(v.x, v.z)),
      y = v.y / r,
      line = az < 0.75 ? 0.5 - 0.1 * (az / 0.75) ** 2 : az < 1.35 ? lerp(0.4, -0.02, bump(az, 0.75, 1.2)) : lerp(-0.05, (look.nape ?? -0.56) + 0.03 * Math.sin(az * 14), bump(az, 1.4, 2.5)),
      up = bump(y, line - 0.05, line + 0.1) * (look.bald ? (1 - bump(y, 0.0, 0.2 + 0.05 * Math.sin(az * 11))) * bump(az, 1.0, 1.4) * 0.72 : 1),
      wave = look.curly
        ? 0.012 * Math.sin(v.x * 95) * Math.sin(v.y * 90 + 1) * Math.sin(v.z * 95 + 2)
        : 0.004 * Math.sin(az * 16 + v.y * 40);
    skull(v, r);
    v.multiplyScalar(lerp(0.93, 1 + (look.thick ?? 0.022) / r + (0.5 * wave) / r + (look.top ?? 0.02) * bump(y, 0.45, 1) * 4, up));
  });
};
// Heads are shared by the players and the people of the street. put(bone, shape, colour, outlined, place...) says where the pieces go.
const shade3 = (c, k) => COL(c).multiplyScalar(k),
  orb3 = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, fewer(a), fewer(b));
const faceOn = (put, h, o) => {
  const PI = Math.PI,
    skin = o.skin || 0x9a6240,
    hair = o.hair || 0x211820,
    lip = shade3(skin, 0.62);
  put(h, mould(new THREE.SphereGeometry(0.165, fewer(36), fewer(26)), (v) => skull(v)), skin, 1);
  for (const s of [-1, 1]) {
    // ears
    put(h, mould(orb3(0.04, 12, 10), (v) => ((v.x *= 0.42), (v.y *= 1.15), (v.z *= 0.8))), skin, 1, s * 0.158, -0.004, -0.004, 0, s * 0.35, s * -0.12);
    put(h, mould(orb3(0.024, 8, 7), (v) => (v.x *= 0.4)), lip, 0, s * 0.169, -0.002, 0.002, 0, s * 0.35, 0);
  }
  put(h, mould(orb3(0.027, 12, 10), (v) => ((v.y *= 0.9), v.y > 0 && ((v.y *= 1.9), (v.x *= 0.72), (v.z *= 0.8)))), skin, 0, 0, -0.022, 0.162);
  for (const s of [-1, 1]) {
    const br = tube([[-0.036, 0.006, 0.008], [-0.012, 0.012, 0.01], [0.016, 0.011, 0.01], [0.036, 0.004, 0.006]], 8); // prettier-ignore
    put(h, br, hair, 0, s * 0.063, 0.083, 0.146, 0, s * 0.35, PI / 2 + s * (o.angry ? 0.42 : -0.16));
  }
  // mouth: a small smile, or the other way up
  if (!o.talks) put(h, new THREE.TorusGeometry(0.04, 0.0065, 6, 14, 1.9), lip, 0, 0, o.angry ? -0.115 : -0.047, 0.146, o.angry ? 0.2 : 0.32, 0, o.angry ? PI / 2 - 0.95 : -PI / 2 - 0.95);
  if (o.tash) {
    for (const s of [-1, 1]) {
      const t = tube([[-0.034, 0.004, 0.006], [-0.008, 0.01, 0.01], [0.02, 0.013, 0.012], [0.032, 0.008, 0.01]], 8); // prettier-ignore
      put(h, t, hair, 0, s * 0.028, -0.054, 0.155, 0, s * 0.3, s * (PI / 2 + 0.22));
    }
  }
  if (o.beard) {
    const g2 = mould(new THREE.SphereGeometry(0.165, fewer(26), fewer(20)), (v) => {
      const az = Math.abs(Math.atan2(v.x, v.z)),
        y = v.y / 0.165,
        on = (1 - bump(y, -0.42 + 0.34 * bump(az, 0.35, 1.1), -0.26 + 0.34 * bump(az, 0.35, 1.1))) * (1 - bump(az, 1.35, 1.6));
      skull(v);
      v.multiplyScalar(lerp(0.94, 1.045, on));
    });
    put(h, g2, hair, 0);
  }
  if (o.cap) {
    const cg = mould(new THREE.SphereGeometry(0.165, fewer(28), fewer(18), 0, 2 * PI, 0, 1.62), (v) => {
      const y = v.y / 0.165;
      skull(v);
      v.multiplyScalar(1.12);
      if (y > 0.3) v.y *= 1.03;
    });
    put(h, hairOf({ thick: 0.008, top: 0, nape: -0.5 }), hair, 1);
    put(h, cg, o.cap, 1, 0, 0.03, -0.008, -0.3);
    put(h, orb3(0.013, 8, 6), shade3(o.cap, 0.7), 0, 0, 0.206, -0.066);
    // the peak: curved down at the sides
    const pk = tube([[-0.008, 0.128, 0.1], [0, 0.134, 0.106], [0.008, 0.128, 0.1]], 22); // prettier-ignore
    mould(pk, (v) => {
      v.z = Math.max(v.z, -0.02) * 1.25;
      v.y -= v.x * v.x * 1.7 + v.z * 0.12;
    });
    put(h, pk, o.peak || shade3(o.cap, 0.8), 1, 0, 0.094, 0.118, -0.1);
  } else {
    put(h, hairOf(o), hair, 1);
    if (!o.curly && !o.bun && !o.bald)
      // a combed front
      for (const [x, y, z, r, a] of [
        [-0.062, 0.128, 0.104, 0.052, 0.5],
        [-0.01, 0.14, 0.116, 0.058, 0.3],
        [0.05, 0.13, 0.106, 0.05, 0],
      ])
        put(h, mould(orb3(r, 12, 9), (v) => ((v.y *= 0.62), (v.x *= 1.15))), hair, 1, x, y, z, 0.55, 0, a - 0.3);
  }
  if (o.bun) put(h, orb3(0.09), hair, 1, 0, 0.05, -0.2);
};
const eyesOn = (put, e, o) => {
  const PI = Math.PI,
    skin = o.skin || 0x9a6240,
    bk = 0x1b1430;
  for (const s of [-1, 1]) {
    put(e, mould(orb3(0.034, 16, 12), (v) => ((v.y *= 1.08), (v.z *= 0.42))), 0xfffdf6, 0, s * 0.062, 0, 0.1385, 0, s * 0.36);
    put(e, mould(orb3(0.0205, 12, 9), (v) => (v.z *= 0.5)), 0x2a1712, 0, s * 0.0585, -0.001, 0.152, 0, s * 0.3);
    put(e, orb3(0.0062, 7, 5), 0xffffff, 0, s * 0.0585 + 0.008, 0.009, 0.1625);
    // upper lid, resting low enough that nobody looks startled, and its line
    put(e, mould(new THREE.SphereGeometry(0.0368, 16, 8, 0, 2 * PI, 0, 1.0), (v) => ((v.y *= 1.08), (v.z *= 0.5))), shade3(skin, 0.84), 0, s * 0.062, 0.0005, 0.139, 0.12, s * 0.36);
    put(e, new THREE.TorusGeometry(0.0335, 0.0045, 5, 12, 2.3), bk, 0, s * 0.062, -0.0015, 0.148, 0.05, s * 0.36, PI / 2 - 1.15, 1, 0.62, 1);
  }
};
// A person is one bending mesh plus one outline. arm, leg, head, chest and neck are the bones: move those and the mesh follows.
// Every bone has a resting place (home); shapes are built there, so one tube can run through two bones.
class Person {
  constructor(scene, o = {}) {
    const g = (this.g = new THREE.Group()),
      skin = o.skin || 0x9a6240,
      shirt = o.shirt || 0xe2503f,
      pant = o.pant || 0x2b3a67,
      slip = o.slip || 0x2f5d8c,
      bk = 0x1b1430,
      trim = o.trim || shade3(shirt, 0.62),
      H = new Heap(),
      K = new Heap(),
      A = atlas(),
      bones = [],
      PI = Math.PI;
    const bone = (l, y = 0) => {
      const b = new THREE.Object3D();
      b.userData.l = l;
      b.userData.y = y;
      b.userData.i = bones.length;
      bones.push(b);
      g.add(b);
      return b;
    };
    // l: also gets an ink outline. b: a bone, or a function of the height giving [bone, bone, share of the second]
    const put = (b, geo, col, l, x, y, z, rx, ry, rz, sx, sy, sz, uv) => {
      for (const h of l ? [H, K] : [H]) {
        const k = h.p.length / 3;
        h.add(h === K ? weld(geo.clone()) : geo, col, x, y, z, rx, ry, rz, sx, sy, sz, 0, h === H ? uv : undefined);
        for (let i = k; i < h.p.length / 3; i++) {
          const [p, q, w] = typeof b === 'function' ? b(h.p[i * 3 + 1]) : [b, b, 0];
          if (typeof b !== 'function') h.p[i * 3 + 1] += b.userData.y;
          h.b[i] = [p.userData.i, q.userData.i, w];
        }
      }
    };
    const c = (this.chest = bone()),
      hip = (this.hip = bone()),
      waist = (y) => [hip, c, bump(y, -0.06, 0.2)];
    put(waist, tube(SHIRT, 28, 1, 0.9, 3), shirt, 1);
    // hem, collar
    put(waist, tube([[-0.148, 0.2425, 0.2145, 0.014], [-0.118, 0.2325, 0.2, 0.012]], 28, 0, 0.9), trim); // prettier-ignore
    put(c, tube([[0.408, 0.104, 0.092, -0.004], [0.435, 0.078, 0.078, 0], [0.45, 0.073, 0.075, 0.003], [0.442, 0.058, 0.06, 0.003]], 20, 0, 1, 2), trim, 1); // prettier-ignore
    if (o.num !== '') {
      // the number is wrapped round the back of the shirt
      const q = new THREE.PlaneGeometry(0.23, 0.23, 8, 5);
      mould(q, (v) => {
        const [rx, rz, dz] = shirtAt(v.y + 0.24);
        v.z = -(rz * (1 - Math.min(1, Math.abs(v.x / rx)) ** 2.22) ** 0.45) + dz - 0.004;
        v.x = -v.x;
      });
      put(waist, q, 0xffffff, 0, 0, 0.24, 0, 0, 0, 0, 1, 1, 1, cell(o.num || 7, shirt));
    }
    // shorts: a seat, and two wide legs that swing with the thighs
    put(hip, tube([[-0.25, 0.08, 0.08], [-0.225, 0.15, 0.125], [-0.17, 0.188, 0.152], [-0.1, 0.192, 0.158], [-0.05, 0.172, 0.13]], 20, 0, 0.9, 2), pant, 1); // prettier-ignore
    this.neck = bone(0.25);
    put(this.neck, tube([[-0.13, 0.075, 0.07], [-0.05, 0.057, 0.057], [0.05, 0.054, 0.056], [0.13, 0.062, 0.07]], 14, 0), skin, 1); // prettier-ignore
    // ---------- head ----------
    const h = (this.head = bone());
    faceOn(put, h, o);
    // eyes are their own bone, so they can blink
    const e = (this.eyes = bone(0, 0.6));
    eyesOn(put, e, o);
    // ---------- arms: skin runs from the shoulder to the wrist through the elbow ----------
    this.arm = [0, 1].map((k) => {
      const m = k ? -1 : 1,
        a = [bone(0.27, 0.135), bone(0.27, 0.405), bone(0, 0.54)],
        bend = (y) => [a[0], a[1], bump(y, 0.215, 0.325)],
        wrist = (y) => [a[1], a[2], bump(y, 0.47, 0.53)];
      put(bend, tube([[0.06, 0.05, 0.05], [0.15, 0.051, 0.053], [0.22, 0.043, 0.046], [0.27, 0.042, 0.045], [0.33, 0.047, 0.047], [0.4, 0.041, 0.041], [0.44, 0.036, 0.037]], 16, 0, 1, 2), skin, 1); // prettier-ignore
      put(wrist, tube([[0.44, 0.036, 0.037], [0.48, 0.031, 0.033], [0.505, 0.031, 0.034], [0.53, 0.03, 0.03]], 14, 0), skin, 1); // prettier-ignore
      // sleeve
      put(a[0], tube([[-0.058, 0.01, 0.01], [-0.052, 0.034, 0.036], [-0.03, 0.057, 0.06], [0.01, 0.07, 0.073], [0.07, 0.075, 0.077], [0.16, 0.083, 0.083]], 20, 3, 1, 2), shirt, 1, 0, -0.135); // prettier-ignore
      put(a[0], tube([[0.137, 0.0835, 0.0835], [0.163, 0.0855, 0.0855]], 20, 2), trim, 0, 0, -0.135); // prettier-ignore
      // hand, closed round a handle that runs along x: back of the hand, four fingers, a thumb
      const n = a[2];
      put(n, mould(orb3(0.046, 14, 10), (v) => ((v.x *= 0.92), (v.y *= 0.98), (v.z *= 0.52))), skin, 1, 0, -0.008, -0.03, -0.25);
      put(n, mould(orb3(0.05, 14, 10), (v) => ((v.x *= 0.86), (v.y *= 0.62), (v.z *= 0.74))), skin, 1, 0, 0.026, 0.002);
      for (let i = 0; i < 4; i++)
        put(n, new THREE.TorusGeometry(0.033, 0.0135, 6, 8, 3.5), skin, 0, m * (0.034 - i * 0.0225), 0.002, 0, 0, PI / 2, 0, 1, i === 3 ? 0.88 : 1, 1);
      put(n, new THREE.CapsuleGeometry(0.0135, 0.034, 3, 8), skin, 0, m * 0.042, 0.0, 0.024, 0.9, 0, m * -0.5);
      return a;
    });
    // ---------- legs ----------
    this.leg = [0, 1].map(() => {
      const a = [bone(0.4, 0.2), bone(0.4, 0.6), bone()],
        bend = (y) => [a[0], a[1], bump(y, 0.32, 0.48)];
      put(bend, tube([[0.2, 0.07, 0.074], [0.3, 0.063, 0.066], [0.37, 0.056, 0.06], [0.41, 0.055, 0.061, 0.003], [0.46, 0.053, 0.055, -0.003], [0.54, 0.059, 0.064, -0.013], [0.62, 0.05, 0.054, -0.01], [0.7, 0.038, 0.04, -0.003], [0.76, 0.034, 0.038], [0.8, 0.036, 0.042]], 18, 0, 1, 2), skin, 1); // prettier-ignore
      put(bend, tube([[-0.04, 0.04, 0.05], [-0.015, 0.055, 0.06, -0.026], [0.05, 0.066, 0.06, -0.034], [0.11, 0.074, 0.066, -0.034], [0.16, 0.084, 0.082, -0.022], [0.22, 0.096, 0.099, -0.006], [0.3, 0.1, 0.102], [0.335, 0.101, 0.103]], 20, 3, 1, 2), pant, 1); // prettier-ignore
      put(bend, tube([[0.312, 0.1015, 0.1035], [0.338, 0.1025, 0.1045]], 20, 2), shade3(pant, 0.66)); // prettier-ignore
      const f = a[2],
        sole = (r) => {
          const s = tube([[-0.012, 0.046, 0.128], [-0.008, 0.05, 0.132], [0.006, 0.05, 0.132], [0.01, 0.047, 0.129]], 22, 3, 0.8); // prettier-ignore
          return mould(s, (v) => {
            const z = v.z / 0.13;
            v.x *= (z > 0 ? 1 + 0.14 * Math.sin(z * 2.2) : 1 - 0.12 * z * z) * r;
          });
        };
      put(f, sole(1.06), bk, 1, 0, -0.018, 0.012);
      put(f, sole(1.05), slip, 0, 0, -0.003, 0.012);
      // the foot: heel, arch and toes in one shape
      put(f, mould(new THREE.SphereGeometry(1, 18, 14), (v) => {
          const z = v.z;
          v.set(v.x * (0.04 + 0.008 * bump(z, -0.2, 0.7)), Math.max(v.y, -0.42) * (z > 0 ? lerp(0.05, 0.024, bump(z, 0, 0.9)) : 0.05), z * 0.125);
        }), skin, 0, 0, 0.026, 0.012);
      for (let i = 0; i < 5; i++) put(f, orb3(i ? 0.0115 : 0.0155, 8, 6), skin, 0, -0.03 + i * 0.0155, 0.021, 0.127 - Math.abs(i - 1) * 0.0055);
      put(f, new THREE.CapsuleGeometry(0.032, 0.04, 3, 12), skin, 0, 0, 0.05, -0.045);
      // slipper straps
      for (const s of [-1, 1]) put(f, new THREE.CapsuleGeometry(0.0095, 0.085, 3, 7), shade3(slip, 0.7), 0, s * 0.023, 0.046, 0.055, PI / 2 + 0.22, 0, s * -0.42);
      return a;
    });
    const sk = new THREE.Skeleton(
        bones,
        bones.map((b) => new THREE.Matrix4().makeTranslation(0, -b.userData.y, 0)),
      ),
      I = new THREE.Matrix4();
    this.ball = new THREE.Sphere(V(0, 0.9, 0), 1.7);
    this.body = new THREE.SkinnedMesh(H.geo(undefined, 1, 1), A.body);
    this.line = new THREE.SkinnedMesh(K.geo(undefined, 0, 1), A.ink);
    this.line.userData.ink = 1;
    this.line.castShadow = true;
    for (const m of [this.body, this.line]) {
      m.bind(sk, I);
      m.boundingSphere = this.ball;
      g.add(m);
    }
    scene.add(g);
    this.ph = Math.random() * 6;
    this.wink = Math.random() * 4;
    this._o = {};
    this._ft = [V(), V()];
    this._hn = [V(), V()];
  }
  // hands and feet are [left, right] in world space; anything missing hangs naturally.
  // grip: the way a held handle points, and hold says which hands are on it (1 left, 2 right, 3 both)
  pose(p) {
    const yaw = p.yaw || 0,
      F = tv(Math.sin(yaw), 0, Math.cos(yaw)),
      L = tv(F.z, 0, -F.x),
      root = tv(p.x, (p.y || 0) + 0.86 - (p.crouch || 0), p.z),
      lean = p.lean || 0,
      tilt = p.tilt || 0;
    const up = cpy(UP).addScaledVector(F, Math.tan(lean)).addScaledVector(L, -Math.tan(tilt)).normalize();
    this.chest.position.copy(root);
    _q.setFromUnitVectors(UP, up);
    this.chest.quaternion.setFromAxisAngle(UP, yaw + (p.twist || 0)).premultiply(_q);
    // the hips follow the legs, and only part of the lean
    this.hip.position.copy(root);
    this.hip.quaternion.setFromAxisAngle(UP, yaw).slerp(this.chest.quaternion, 0.35);
    const cy = yaw + (p.twist || 0),
      TL = tv(Math.cos(cy), 0, -Math.sin(cy)),
      sh = cpy(root).addScaledVector(up, 0.35),
      nk = cpy(root).addScaledVector(up, 0.42),
      hd = cpy(root).addScaledVector(up, 0.67);
    seg(this.neck, nk, hd);
    this.head.position.copy(hd);
    const look = p.look || cpy(hd).add(F);
    this.head.lookAt(look);
    this.eyes.quaternion.copy(this.head.quaternion);
    this.eyes.position.copy(tv(0, 0.022, 0).applyQuaternion(this.head.quaternion)).add(hd);
    // a blink now and then
    const now = performance.now() / 1000 + this.wink,
      b = now % 3.7;
    this.eyes.scale.y = b < 0.14 ? 0.12 + 0.88 * Math.abs(b / 0.07 - 1) : 1;
    for (const i of [0, 1]) {
      const s = i ? -1 : 1,
        S = cpy(sh).addScaledVector(TL, s * 0.176),
        H =
          p.hands && p.hands[i]
            ? cpy(p.hands[i])
            : cpy(S)
                .addScaledVector(TL, s * 0.1)
                .addScaledVector(F, 0.08)
                .add(tv(0, -0.5, 0)),
        E = joint(
          S,
          H,
          0.27,
          0.27,
          (p.elbow && p.elbow[i]) ||
            cpy(F)
              .multiplyScalar(-1)
              .addScaledVector(TL, s * 0.6)
              .add(tv(0, -0.4, 0)),
          tv(),
        );
      const A = this.arm[i];
      _q.copy(this.chest.quaternion).multiply(DOWNQ);
      follow(A[0], S, E, _q);
      follow(A[1], E, H, A[0].quaternion);
      const W = A[2];
      W.position.copy(H);
      if (p.grip && (p.hold >> i) & 1) {
        // knuckles across the handle, wrist in line with the forearm as far as that allows
        this.clutch(i, p.grip);
      } else W.quaternion.copy(A[1].quaternion);
      const h = cpy(root)
          .addScaledVector(L, s * 0.08)
          .add(tv(0, -0.05, 0)),
        f = p.feet && p.feet[i] ? cpy(p.feet[i]) : tv(p.x, p.y || 0, p.z).addScaledVector(L, s * 0.15);
      f.y += 0.07;
      const K = joint(h, f, 0.4, 0.4, cpy(F).addScaledVector(L, s * 0.25), tv()),
        G = this.leg[i];
      _q.copy(this.hip.quaternion).multiply(DOWNQ);
      follow(G[0], h, K, _q);
      follow(G[1], K, f, G[0].quaternion);
      G[2].position.set(f.x + F.x * 0.045, f.y - 0.04, f.z + F.z * 0.045);
      G[2].rotation.set((p.toe && p.toe[i]) || 0, yaw + ((p.turn && p.turn[i]) || 0), 0, 'YXZ');
    }
    this.ball.center.set(p.x, (p.y || 0) + 0.9, p.z);
  }
  // turn hand i so its fist closes round something pointing along d
  clutch(i, d) {
    const ax = cpy(d).multiplyScalar(i ? -1 : 1),
      W = this.arm[i][2],
      fy = tv().subVectors(W.position, this.arm[i][1].position);
    fy.addScaledVector(ax, -fy.dot(ax) / ax.lengthSq()).normalize();
    W.quaternion.setFromRotationMatrix(_pm.makeBasis(ax.normalize(), fy, tv().crossVectors(ax, fy)));
  }
  // jog or stand; sp in m/s
  move(x, z, yaw, sp, dt, o = {}) {
    this.ph += dt * (sp > 0.4 ? 5.5 + sp * 1.15 : 1.6);
    const k = clamp(sp / 5, 0, 1),
      F = tv(Math.sin(yaw), 0, Math.cos(yaw)),
      L = tv(F.z, 0, -F.x),
      a = this.ph,
      ft = this._ft,
      hn = this._hn,
      b = Math.sin(a);
    for (const i of [0, 1]) {
      const s = i ? -1 : 1,
        c = Math.sin(a + (i ? Math.PI : 0)),
        u = Math.max(0, Math.cos(a + (i ? Math.PI : 0)));
      ft[i].copy(
        tv(x, u * 0.26 * k, z)
          .addScaledVector(L, s * (k < 0.1 ? (o.stand ? 0.11 : 0.19) : 0.1))
          .addScaledVector(F, c * 0.42 * k),
      );
      hn[i].copy(
        k < 0.1
          ? o.stand
            ? tv(x, 0.8 + 0.01 * b, z)
                .addScaledVector(L, s * 0.29)
                .addScaledVector(F, 0.06)
            : tv(x, 0.66 + 0.012 * b, z)
                .addScaledVector(L, s * 0.21)
                .addScaledVector(F, 0.27)
          : tv(x, 1.02 + 0.1 * -c * k, z)
              .addScaledVector(L, s * 0.24)
              .addScaledVector(F, -c * 0.34 * k + 0.08),
      );
    }
    const p = this._o;
    for (const n in p) p[n] = undefined;
    p.x = x;
    p.z = z;
    p.yaw = yaw;
    p.lean = o.stand && k < 0.1 ? 0.02 : 0.1 + 0.18 * k;
    p.crouch = k < 0.1 ? (o.stand ? 0.03 : 0.17) + 0.012 * b : 0.05 + 0.05 * Math.abs(Math.cos(a)) * k;
    p.feet = ft;
    p.hands = hn;
    this.pose(Object.assign(p, o));
  }
}
function makeBat() {
  const H = new Heap(),
    s = new THREE.Shape();
  s.moveTo(-0.035, 0);
  s.lineTo(-0.062, -0.07);
  s.lineTo(-0.066, -0.5);
  s.quadraticCurveTo(-0.05, -0.57, 0, -0.57);
  s.quadraticCurveTo(0.05, -0.57, 0.066, -0.5);
  s.lineTo(0.062, -0.07);
  s.lineTo(0.035, 0);
  const e = new THREE.ExtrudeGeometry(s, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSize: 0.007,
    bevelThickness: 0.009,
    bevelSegments: 1,
    curveSegments: 5,
  });
  e.translate(0, -0.29, -0.018);
  H.add(tube(Array.from({ length: 25 }, (_, i) => [-0.31 + i * 0.0129, 0.0205 + (i % 2) * 0.0022, 0.0205 + (i % 2) * 0.0022]), 12, 3), 0x1f6fb0); // prettier-ignore
  H.cyl(0.026, 0.024, 0.016, 0x174f80, 0, 0.004, 0, 0, 0, 0, 14);
  H.cyl(0.0235, 0.0235, 0.02, 0xf4ead2, 0, -0.3, 0, 0, 0, 0, 14);
  {
    // willow gone darker at the edges and toe, with ball marks rubbed into the middle
    const a = H.p.length / 3,
      R = rngOf(11),
      dots = Array.from({ length: 9 }, () => [(R() - 0.5) * 0.09, -0.52 - R() * 0.2, 0.008 + R() * 0.012]);
    H.add(e.index ? e : e, 0xe9c07f);
    for (let i = a; i < H.p.length / 3; i++) {
      const [x, y] = [H.p[i * 3], H.p[i * 3 + 1]],
        k = 1 - 0.2 * bump(Math.abs(x), 0.035, 0.07) - 0.16 * bump(-y, 0.66, 0.86) - (dots.some((d) => Math.hypot(x - d[0], y - d[1]) < d[2]) ? 0.2 : 0);
      for (let q = 0; q < 3; q++) H.c[i * 3 + q] *= k;
    }
  }
  H.box(0.142, 0.07, 0.056, 0xc4452f, 0, -0.79, 0);
  H.add(
    new THREE.PlaneGeometry(0.3, 0.1),
    0xffffff,
    0,
    -0.5,
    -0.031,
    0,
    Math.PI,
    Math.PI / 2,
    1,
    1,
    1,
    0,
    [0.01, 0.01, 0.99, 0.24],
  );
  const m = new THREE.Mesh(H.geo(undefined, 1), atlas().bat);
  m.castShadow = true;
  return ink(m);
}
// batting pose as a function of time since the click. Returns grip point, blade direction and which way the face points
function batPose(a, ready, sw, t) {
  const k = bladeAt(a, ready, sw, t);
  BP.d.set(k.d.x, k.d.y, k.d.z);
  BP.n.set(k.n.x, k.n.y, k.n.z);
  BP.h.set(k.m.x, k.m.y, k.m.z).addScaledVector(BP.d, -BATMID);
  return BP;
}
const BP = { h: V(), d: V(), n: V() };
const _bm = new THREE.Matrix4(),
  _bx = V(),
  _by = V(),
  _bz = V();
function setBat(m, p) {
  _by.copy(p.d).multiplyScalar(-1);
  _bz.copy(p.n).addScaledVector(_by, -p.n.dot(_by)).normalize().multiplyScalar(-1);
  _bx.crossVectors(_by, _bz);
  m.quaternion.setFromRotationMatrix(_bm.makeBasis(_bx, _by, _bz));
  m.position.copy(p.h);
}
