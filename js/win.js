// The win scene's fireworks and confetti. Two draw calls while it runs, none otherwise.
class Party {
  constructor(scene) {
    const inst = (g, n) => {
      const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), n);
      m.frustumCulled = false;
      for (let i = 0; i < n; i++) {
        m.setMatrixAt(i, Party.Z);
        m.setColorAt(i, Party.K.set(0xffffff));
      }
      scene.add(m);
      return m;
    };
    this.sp = inst(new THREE.IcosahedronGeometry(0.24, 0), 280);
    this.cf = inst(new THREE.PlaneGeometry(0.075, 0.05), 130);
    this.S = Array.from({ length: 280 }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.C = Array.from({ length: 130 }, () => ({ p: new THREE.Vector3(), v: 0, a: 0, r: 0, s: 0 }));
    this.R = [];
    this.n = 0;
    this.on = false;
  }
  start(snd, x, z, few, big) {
    this.on = true;
    this.end = big ? 14 : 9;
    this.gap = big ? 0.6 : 1;
    this.snd = snd;
    this.t = 0;
    this.next = 0.15;
    this.few = few;
    this.x = x;
    this.z = z;
    this.R = [];
    for (const s of this.S) s.l = 0;
    this.C.forEach((c, i) => {
      c.p.set(x + (Math.random() - 0.5) * 6, 2.6 + Math.random() * 5, z + (Math.random() - 0.5) * 5);
      c.v = 0.7 + Math.random() * 0.7;
      c.a = Math.random() * 6;
      c.r = 3 + Math.random() * 6;
      c.s = few && i % 4 ? 0 : 1;
      this.cf.setColorAt(i, Party.K.set(Party.COL[i % 6]));
    });
    this.cf.instanceColor.needsUpdate = true;
    this.sp.visible = this.cf.visible = true;
  }
  stop() {
    this.on = false;
    this.sp.visible = this.cf.visible = false;
  }
  pop(p, c) {
    const n = this.few ? 20 : 46;
    for (let i = 0; i < n; i++) {
      const s = this.S[this.n],
        y = 1 - (2 * (i + 0.5)) / n,
        r = Math.sqrt(1 - y * y),
        a = i * 2.4,
        v = 6.2 + Math.random() * 1.6;
      s.p.copy(p);
      s.v.set(Math.cos(a) * r * v, y * v, Math.sin(a) * r * v);
      s.l = s.m = 1.1 + Math.random() * 0.5;
      this.sp.setColorAt(this.n, Party.K.set(i % 5 ? c : 0xffffff));
      this.n = (this.n + 1) % 280;
    }
    this.sp.instanceColor.needsUpdate = true;
    this.snd.cracker(p.x / 12);
  }
  tick(dt) {
    if (!this.on) return;
    this.t += dt;
    const M = Party.M,
      q = Party.Q,
      e = Party.E,
      sc = Party.V;
    if (this.t > this.next && this.t < this.end) {
      this.next = this.t + (this.t < 3 ? 0.45 : 1.1) * (this.few ? 2 : 1) * this.gap * (0.8 + Math.random() * 0.5);
      const z = -34 - Math.random() * 8;
      this.R.push({
        p: new THREE.Vector3((Math.random() - 0.5) * 15, 5, z),
        y: 10 + Math.random() * 4.5,
        c: Party.COL[Math.floor(Math.random() * 6)],
      });
    }
    for (let i = this.R.length; i--;) {
      const r = this.R[i];
      r.p.y += dt * 17;
      const s = this.S[this.n];
      s.p.copy(r.p);
      s.v.set(0, -1, 0);
      s.l = 0.28;
      s.m = 0.6;
      this.sp.setColorAt(this.n, Party.K.set(0xffe9a8));
      this.sp.instanceColor.needsUpdate = true;
      this.n = (this.n + 1) % 280;
      if (r.p.y > r.y) {
        this.R.splice(i, 1);
        this.pop(r.p, r.c);
      }
    }
    q.identity();
    for (let i = 0; i < 280; i++) {
      const s = this.S[i];
      if (s.l > 0) {
        s.l -= dt;
        s.v.multiplyScalar(1 - 1.7 * dt);
        s.v.y -= 3.2 * dt;
        s.p.addScaledVector(s.v, dt);
        M.compose(s.p, q, sc.setScalar(Math.max(0, s.l / s.m)));
        this.sp.setMatrixAt(i, M);
      } else this.sp.setMatrixAt(i, Party.Z);
    }
    this.sp.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 130; i++) {
      const c = this.C[i];
      c.p.y -= c.v * dt;
      c.a += c.r * dt;
      c.p.x += Math.sin(c.a * 0.5) * 0.35 * dt;
      if (c.p.y < 0.03 && c.v) {
        if (this.t < 7) c.p.y = 5.5 + Math.random() * 1.5;
        else {
          c.p.y = 0.03;
          c.v = c.r = 0;
        }
      }
      q.setFromEuler(e.set(c.v ? c.a : Math.PI / 2, c.v ? c.a * 0.7 : 0, i));
      M.compose(c.p, q, sc.setScalar(c.s));
      this.cf.setMatrixAt(i, M);
    }
    this.cf.instanceMatrix.needsUpdate = true;
  }
}
Party.M = new THREE.Matrix4();
Party.Z = new THREE.Matrix4().makeScale(0, 0, 0);
Party.Q = new THREE.Quaternion();
Party.E = new THREE.Euler();
Party.V = new THREE.Vector3();
Party.K = new THREE.Color();
Party.COL = [0xffcf33, 0xff5a3c, 0x24b3a8, 0xff7fb0, 0x7ed957, 0x5aa9ff];
