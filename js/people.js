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
const limb = (r, r2, l, mat) => {
  const g = new THREE.CylinderGeometry(r, r2, l, 10, 1),
    m = ink(new THREE.Mesh(g, mat));
  m.userData.l = l;
  m.castShadow = true;
  return m;
};
const orb = (r, mat, line = 1) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
  m.castShadow = true;
  return line ? ink(m) : m;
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
// A person is one bending mesh plus one outline. arm, leg, head, chest and neck are the bones: move those, or hide one and its part disappears.
class Person {
  constructor(scene, o = {}) {
    const g = (this.g = new THREE.Group()),
      skin = o.skin || 0x9a6240,
      shirt = o.shirt || 0xe2503f,
      pant = o.pant || 0x2b3a67,
      hair = 0x1f1722,
      slip = o.slip || 0x2c2c38,
      bk = 0x1b1430,
      H = new Heap(),
      K = new Heap(),
      A = atlas(),
      bones = [],
      PI = Math.PI;
    const bone = (l) => {
      const b = new THREE.Object3D();
      b.userData.l = l;
      b.userData.i = bones.length;
      bones.push(b);
      g.add(b);
      return b;
    };
    // l: also gets an ink outline
    const put = (b, geo, col, l, x, y, z, rx, ry, rz, sx, sy, sz) => {
      H.add(geo, col, x, y, z, rx, ry, rz, sx, sy, sz, b.userData.i);
      if (l) K.add(geo, col, x, y, z, rx, ry, rz, sx, sy, sz, b.userData.i);
    };
    const S = (r, a = 10, b = 8, ...k) => new THREE.SphereGeometry(r, a, b, ...k),
      C = (r, r2, l, n = 8) => new THREE.CylinderGeometry(r, r2, l, n);
    this.yaw = 0;
    const c = (this.chest = bone());
    put(c, new THREE.CapsuleGeometry(0.165, 0.27, 4, 12), shirt, 1, 0, 0.2, 0, 0, 0, 0, 1.12, 1, 0.78);
    if (o.num !== '')
      H.add(new THREE.PlaneGeometry(0.24, 0.24), 0xffffff, 0, 0.25, -0.138, 0, PI, 0, 1, 1, 1, 0, cell(o.num || 7, shirt));
    put(c, new THREE.CapsuleGeometry(0.15, 0.08, 3, 10), pant, 1, 0, -0.05, 0, 0, 0, 0, 1.1, 0.9, 0.85);
    this.neck = bone(0.12);
    put(this.neck, C(0.055, 0.06, 0.12), skin, 1);
    const h = (this.head = bone());
    put(h, S(0.165, 16, 12), skin, 1, 0, 0, 0, 0, 0, 0, 0.95, 1.08, 0.98);
    put(h, S(0.178, 14, 8, 0, 6.2832, 0, o.bun ? 1.75 : 1.5), hair, 1, 0, 0.018, -0.018, -0.32);
    if (o.cap) {
      put(h, S(0.185, 14, 7, 0, 6.2832, 0, 1.35), o.cap, 1, 0, 0.035, 0);
      put(h, C(0.13, 0.13, 0.02, 14), o.cap, 1, 0, 0.085, 0.15, 0, 0, 0, 1, 1, 1.1);
    }
    if (o.bun) put(h, S(0.09), hair, 1, 0, 0.05, -0.2);
    for (const s of [-1, 1]) {
      put(h, S(0.035, 8, 6), 0xffffff, 0, s * 0.062, 0.02, 0.15, 0, 0, 0, 1, 1, 0.5);
      put(h, S(0.018, 6, 5), bk, 0, s * 0.06, 0.018, 0.168);
      put(h, new THREE.BoxGeometry(0.06, 0.014, 0.02), bk, 0, s * 0.062, 0.075, 0.158, 0, 0, s * (o.angry ? 0.45 : -0.1));
      put(h, S(0.036, 8, 6), skin, 1, s * 0.157);
    }
    put(h, new THREE.TorusGeometry(0.036, 0.009, 4, 8, PI), bk, 0, 0, -0.055, 0.152, 0, 0, o.angry ? 0 : PI);
    this.arm = [0, 1].map(() => {
      const a = [bone(0.27), bone(0.27), bone()];
      put(a[0], C(0.06, 0.052, 0.27), shirt, 1);
      put(a[1], C(0.042, 0.036, 0.27), skin, 1);
      put(a[2], S(0.05, 8, 6), skin, 1);
      return a;
    });
    this.leg = [0, 1].map(() => {
      const a = [bone(0.4), bone(0.4), bone()];
      put(a[0], C(0.088, 0.075, 0.4), pant, 1);
      put(a[1], C(0.052, 0.042, 0.4), skin, 1);
      put(a[2], new THREE.BoxGeometry(0.1, 0.05, 0.24), slip, 1);
      return a;
    });
    this.limbs = [...this.arm.flat(), ...this.leg.flat()];
    const sk = new THREE.Skeleton(
        bones,
        bones.map(() => new THREE.Matrix4()),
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
    this._o = {};
    this._ft = [V(), V()];
    this._hn = [V(), V()];
  }
  hideLegs(v = false) {
    for (const m of this.leg.flat()) m.visible = v;
  }
  // hands and feet are [left, right] in world space; anything missing hangs naturally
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
    const cy = yaw + (p.twist || 0),
      TL = tv(Math.cos(cy), 0, -Math.sin(cy)),
      sh = cpy(root).addScaledVector(up, 0.4),
      nk = cpy(root).addScaledVector(up, 0.47),
      hd = cpy(root).addScaledVector(up, 0.72);
    seg(this.neck, nk, hd);
    this.head.position.copy(hd);
    const look = p.look || cpy(hd).add(F);
    this.head.lookAt(look);
    for (const i of [0, 1]) {
      const s = i ? -1 : 1,
        S = cpy(sh).addScaledVector(TL, s * 0.2),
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
      seg(A[0], S, E);
      seg(A[1], E, H);
      A[2].position.copy(H);
      const h = cpy(root)
          .addScaledVector(L, s * 0.09)
          .add(tv(0, -0.04, 0)),
        f = p.feet && p.feet[i] ? cpy(p.feet[i]) : tv(p.x, p.y || 0, p.z).addScaledVector(L, s * 0.15);
      f.y += 0.07;
      const K = joint(h, f, 0.4, 0.4, cpy(F).addScaledVector(L, s * 0.25), tv()),
        G = this.leg[i];
      seg(G[0], h, K);
      seg(G[1], K, f);
      G[2].position.set(f.x + F.x * 0.045, f.y - 0.04, f.z + F.z * 0.045);
      G[2].rotation.set((p.toe && p.toe[i]) || 0, yaw + ((p.turn && p.turn[i]) || 0), 0, 'YXZ');
    }
    this.ball.center.set(p.x, (p.y || 0) + 0.9, p.z);
    for (const m of this.limbs)
      if (!m.visible) m.scale.set(0, 0, 0);
      else if (!m.scale.x) m.scale.set(1, m.scale.y || 1, 1);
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
  H.cyl(0.021, 0.021, 0.31, 0x1f6fb0, 0, -0.155, 0, 0, 0, 0, 8);
  H.add(e, 0xe9c07f);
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
