// three.js shares one shadow material between plain, bending and repeated meshes, and works its shader out again at every change
// from one kind to the next. One material for each kind keeps the answer. Cut-out leaves already get their own
const shades = {};
const shadeOf = (o) => {
  const k = o.isSkinnedMesh ? 'bend' : o.isInstancedMesh ? (o.instanceColor ? 'many2' : 'many') : 'plain';
  return (shades[k] ??= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
};
// Draws the game and keeps it smooth: watches real frame time and trades sharpness for speed, between balls when it can.
class Gfx {
  constructor(canvas) {
    const touch = matchMedia('(pointer:coarse)').matches;
    this.touch = touch;
    const r = (this.ren = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap; // softened in world.js with four taps
    // sharpness against the screen's own, and the height of the moving-shadow map
    this.steps = [
      [1, 2048],
      [0.85, 2048],
      [0.72, 1536],
      [0.6, 1024],
      [0.5, 1024],
      [0.42, 768],
    ];
    this.level = touch ? 1 : 0;
    this.best = 0;
    this.calm = true;
    this.world = null;
    this.cam = null;
    this.n = 0;
    this.sum = 0;
    this.skip = 1500;
    this.good = 0;
    this.wait = 20000;
    this.from = null;
    this.lock = 0;
    this.hold = 60000;
    canvas.addEventListener('webglcontextrestored', () => this.world && this.world.bake());
    this.size();
  }
  size() {
    const cap = this.touch ? 1.6 : 1.75,
      k = this.steps[this.level],
      pr = Math.max(0.5, Math.min(devicePixelRatio || 1, cap) * k[0]);
    if (this.ren.getPixelRatio() !== pr) this.ren.setPixelRatio(pr);
    this.ren.setSize(innerWidth, innerHeight, false);
    if (this.world) this.world.shadowSize(Math.min(k[1], this.touch ? 1536 : 2048));
  }
  fit(cam) {
    this.cam = cam || this.cam;
    this.size();
    if (this.cam) {
      this.cam.aspect = innerWidth / innerHeight;
      this.cam.updateProjectionMatrix();
    }
  }
  // draw everything once, hidden things too, so nothing has to be prepared in the middle of a ball
  warm(scene, cam, world) {
    this.world = world || this.world;
    this.size();
    const was = [],
      seen = new Set();
    scene.traverse((o) => {
      was.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
      if (o.isMesh && !o.material.alphaTest) o.customDepthMaterial ??= shadeOf(o);
      for (const m of o.material ? [].concat(o.material) : [])
        for (const k of ['map', 'gradientMap', 'alphaMap'])
          if (m[k] && !seen.has(m[k])) {
            seen.add(m[k]);
            this.ren.initTexture(m[k]);
          }
    });
    this.ren.compile(scene, cam);
    this.ren.render(scene, cam);
    for (const [o, v, f] of was) {
      o.visible = v;
      o.frustumCulled = f;
    }
    this.ren.render(scene, cam);
    this.skip = 1500;
    this.n = this.sum = 0;
  }
  go(l) {
    this.level = l;
    this.size();
    this.n = this.sum = 0;
    this.skip = 250;
    this.good = 0;
  }
  // call once a frame, before drawing, with the real time since the last one
  frame(ms) {
    if (!(ms > 0) || ms > 250) {
      this.n = this.sum = 0;
      this.skip = 400;
      return;
    } // tab was hidden or something else stalled
    if (this.skip > 0) {
      this.skip -= ms;
      return;
    }
    this.sum += ms;
    this.n++;
    const bad = this.n >= 15 && this.sum / this.n > 45;
    if (this.n < 50 && !bad) return;
    const avg = this.sum / this.n;
    this.n = this.sum = 0;
    this.lock -= avg * 50;
    // did the last step down help? A phone held at 30 by battery saver gets no faster, so give the sharpness back
    if (this.from && this.from.k !== this.level) this.from = null;
    if (this.from && avg > this.from.ms * 0.93) {
      if (++this.from.miss >= 2 && this.calm) {
        const l = this.from.l;
        this.from = null;
        this.lock = this.hold;
        this.hold *= 4;
        this.go(l);
        return;
      }
    } else if (this.from) this.from = null;
    if (avg > 19.6) {
      this.good = 0;
      if (this.lock > 0 || this.level >= this.steps.length - 1) return;
      if (this.calm || bad) {
        const f = this.from || { l: this.level, ms: avg, miss: 0 };
        this.go(this.level + 1);
        this.from = f;
        f.k = this.level;
        if (this.up) {
          this.wait = Math.min(this.wait * 4, 1200000);
          this.up = 0;
        }
      }
    } else if (avg < 17.6 && this.level > this.best) {
      this.good += avg * 50;
      if (this.good > this.wait && this.calm) {
        this.up = 1;
        this.go(this.level - 1);
      }
    } else if (this.good < 0) this.good = 0;
  }
}
