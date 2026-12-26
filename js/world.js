// The Chennai street. Everything is built from code: no downloaded models or photos.
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  COL = (h) => new THREE.Color(h);
const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 190, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (c, o) => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, ...o });
const INK = new THREE.MeshBasicMaterial({ color: 0x1b1430, side: THREE.BackSide });
INK.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    '#include <begin_vertex>',
    'vec3 transformed=position+normalize(position==vec3(0.)?vec3(0.,1.,0.):normal)*.014;',
  );
};
const ink = (m) => {
  const o = new THREE.Mesh(m.geometry, INK);
  o.userData.ink = 1;
  m.add(o);
  return m;
};
const LITE = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches; // phones and tablets: smaller textures
// Light 0 is the sun with the street's shadows, drawn once. Light 1 is black and only carries the moving shadows (people, ball, stumps).
// Both are read here with four taps each; three.js would use seventeen.
{
  const C = THREE.ShaderChunk,
    a = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),
    b = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
float gShade(sampler2D m,vec2 size,float bias,vec4 c){vec3 q=c.xyz/c.w;q.z+=bias;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.||q.z>1.)return 1.;
  vec2 p=q.xy*size-.5,f=fract(p),d=1./size,u=(floor(p)+.5)*d;
  return mix(mix(texture2DCompare(m,u,q.z),texture2DCompare(m,u+vec2(d.x,0.),q.z),f.x),mix(texture2DCompare(m,u+vec2(0.,d.y),q.z),texture2DCompare(m,u+d,q.z),f.x),f.y);}
#endif
`;
  C.lights_fragment_begin =
    C.lights_fragment_begin.slice(0, a) +
    `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo(directionalLights[0],directLight);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if(receiveShadow&&dot(geometryNormal,directLight.direction)>0.)directLight.color*=gShade(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,vDirectionalShadowCoord[0])*gShade(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,vDirectionalShadowCoord[1]);
  #endif
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
` +
    C.lights_fragment_begin.slice(b);
}
// gathers many coloured shapes into one mesh, so the whole street is cheap to draw
const _hm = new THREE.Matrix4(),
  _hq = new THREE.Quaternion(),
  _he = new THREE.Euler(),
  _hp = V(),
  _hs = V(),
  _hn = new THREE.Matrix3(),
  _hv = V();
let heapMat;
// Walls: soft patches of old plaster, a few rain streaks, and darker where a wall meets the ground or sits under a ledge.
// One small noise picture and a little arithmetic, so big walls stop looking like flat card.
const wear = { nz: { value: null }, ledge: { value: new THREE.Vector2() } };
const noiseTex = () => {
  const n = 128,
    d = new Uint8Array(n * n),
    r = rngOf(77),
    L = [6, 13, 31].map((k) => ({ k, v: Array.from({ length: k * k }, r) }));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      L.forEach(({ k, v }, i) => {
        const fx = (x / n) * k,
          fy = (y / n) * k,
          a = fx | 0,
          b = fy | 0,
          e = (t) => t * t * (3 - 2 * t),
          at = (p, q) => v[(q % k) * k + (p % k)],
          u = e(fx - a);
        s += lerp(lerp(at(a, b), at(a + 1, b), u), lerp(at(a, b + 1), at(a + 1, b + 1), u), e(fy - b)) * [0.55, 0.3, 0.15][i];
      });
      d[y * n + x] = s * 255;
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
};
const heapM = () => {
  if (heapMat) return heapMat;
  wear.nz.value = noiseTex();
  heapMat = toon(0xffffff, { vertexColors: true });
  heapMat.onBeforeCompile = (s) => {
    s.uniforms.wNz = wear.nz;
    s.uniforms.wLedge = wear.ledge;
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'varying vec3 wP;varying vec3 wN;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;wN=mat3(modelMatrix)*objectNormal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'varying vec3 wP;varying vec3 wN;uniform sampler2D wNz;uniform vec2 wLedge;\nvoid main() {')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 n=abs(wN);
  float side=1.-smoothstep(.3,.7,n.y),h=max(wP.y,0.);
  vec2 q=vec2(n.x>.5?wP.z:wP.x,wP.y);
  float k=1.;
${
  LITE
    ? ''
    : `  float a=texture2D(wNz,q*.055).r,b=texture2D(wNz,vec2(q.x*.31,q.y*.018+.37)).r;
  k=1.+smoothstep(.53,.56,a)*.13-smoothstep(.5,.68,b)*.24;`
}
  k*=1.-.42*exp(-h*1.9)*step(-.3,wP.y);
  float u1=wLedge.x-wP.y,u2=wLedge.y-wP.y;
  k*=1.-.2*(u1>0.?exp(-u1*3.):0.)-.2*(u2>0.?exp(-u2*2.4):0.);
${
  LITE
    ? ''
    : `  float d=texture2D(wNz,vec2(q.x*.83,q.y*.035+.11)).r;
  k*=1.-.62*smoothstep(.47,.74,d+.16*exp(-max(u2,0.)*1.5)-.05)*(u2>0.?exp(-u2*.75):0.)-.46*smoothstep(.49,.72,d)*(u1>0.?exp(-u1*1.4):0.);`
}
  diffuseColor.rgb*=mix(1.,k,side);
}`,
      );
  };
  return heapMat;
};
// cables and aerials: never thinner on screen than about a pixel, so they do not crawl and sparkle as the camera moves
const wireM = () => {
  const b = heapM(),
    m = toon(0xffffff, { vertexColors: true });
  m.onBeforeCompile = (s) => {
    b.onBeforeCompile(s);
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed+=normalize(normal)*.00055*distance(cameraPosition,(modelMatrix*vec4(position,1.)).xyz);',
    )
      .replace('#include <common>', '#include <common>\nvarying float vHigh;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHigh=(modelMatrix*vec4(transformed,1.)).y;');
    // the power lines high over the road are left out when the camera is above them: they would cross the players
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHigh;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vHigh>7.&&cameraPosition.y>vHigh)discard;');
  };
  m.customProgramCacheKey = () => 'wire';
  return m;
};
class Heap {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.u = [];
    this.b = [];
    this.i = [];
  }
  add(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, bone = 0, uv) {
    const m = _hm.compose(_hp.set(x, y, z), _hq.setFromEuler(_he.set(rx, ry, rz)), _hs.set(sx, sy, sz)),
      P = g.attributes.position,
      N = g.attributes.normal,
      q = _hn.getNormalMatrix(m),
      v = _hv,
      c = COL(col),
      k = this.p.length / 3;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(q).normalize();
      this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b);
      this.b.push(bone);
      if (uv) {
        const U = g.attributes.uv;
        this.u.push(uv[0] + U.getX(i) * (uv[2] - uv[0]), uv[1] + U.getY(i) * (uv[3] - uv[1]));
      } else this.u.push(0.03, 0.97);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(k + g.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.i.push(k + i);
    return this;
  }
  box(w, h, d, col, x, y, z, rx, ry, rz) {
    return this.add(new THREE.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz);
  }
  cyl(r, r2, h, col, x, y, z, rx, ry, rz, n = 10) {
    return this.add(new THREE.CylinderGeometry(r, r2, h, n), col, x, y, z, rx, ry, rz);
  }
  geo(ix = this.i, uv, skin) {
    const g = new THREE.BufferGeometry(),
      F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    F('position', this.p, 3);
    F('normal', this.n, 3);
    F('color', this.c, 3);
    if (uv) F('uv', this.u, 2);
    if (skin) {
      const n = this.b.length,
        a = new Uint8Array(n * 4),
        w = new Float32Array(n * 4);
      this.b.forEach((b, i) => {
        const [p, q, k] = b.length ? b : [b, 0, 0];
        a[i * 4] = p;
        a[i * 4 + 1] = q;
        w[i * 4] = 1 - k;
        w[i * 4 + 1] = k;
      });
      g.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    }
    g.setIndex(ix);
    return g;
  }
  mesh(o) {
    const m = new THREE.Mesh(this.geo(), o ? toon(0xffffff, { vertexColors: true, ...o }) : heapM());
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  // the same shapes cut into pieces along the street, so what is behind the camera is skipped
  split(zs) {
    const L = zs.map(() => []).concat([[]]);
    for (let i = 0; i < this.i.length; i += 3) {
      const z = (this.p[this.i[i] * 3 + 2] + this.p[this.i[i + 1] * 3 + 2] + this.p[this.i[i + 2] * 3 + 2]) / 3;
      let k = 0;
      while (k < zs.length && z < zs[k]) k++;
      L[k].push(this.i[i], this.i[i + 1], this.i[i + 2]);
    }
    return L.filter((l) => l.length).map((l) => {
      const h = new Heap(),
        map = new Map();
      for (const a of l) {
        let b = map.get(a);
        if (b === undefined) {
          b = h.b.length;
          map.set(a, b);
          h.b.push(0);
          for (const k of ['p', 'n', 'c']) h[k].push(this[k][a * 3], this[k][a * 3 + 1], this[k][a * 3 + 2]);
        }
        h.i.push(b);
      }
      return h.mesh();
    });
  }
}
// Every camera in the game stays inside this box, above the road and between the walls. A face that turns its back on all of it
// (the back of a window frame, the underside of a step) can never be seen, so it goes to the end of the list and is only drawn
// when the sun's shadow map is made
const EYES = [-4.6, 0.1, -62, 4.6, 24, 12],
  onlySeen = (m) => {
    const g = m.geometry,
      P = g.attributes.position.array,
      I = g.index.array,
      a = [],
      b = [];
    for (let i = 0; i < I.length; i += 3) {
      const [p, q, r] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3],
        ux = P[q] - P[p],
        uy = P[q + 1] - P[p + 1],
        uz = P[q + 2] - P[p + 2],
        vx = P[r] - P[p],
        vy = P[r + 1] - P[p + 1],
        vz = P[r + 2] - P[p + 2],
        n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
        best = n.reduce((s, k, j) => s + k * EYES[k > 0 ? j + 3 : j], 0);
      (best > n[0] * P[p] + n[1] * P[p + 1] + n[2] * P[p + 2] ? a : b).push(I[i], I[i + 1], I[i + 2]);
    }
    g.setIndex(a.concat(b));
    g.setDrawRange(0, a.length);
    m.onBeforeShadow = () => g.setDrawRange(0, Infinity);
    m.onAfterShadow = () => g.setDrawRange(0, a.length);
    return m;
  };
function canvasTex(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const plane = (w, h, tex, o) => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    toon(0xffffff, { map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, ...o }),
  );
  m.receiveShadow = true;
  return m;
};

// one piece of road from z0 (far) to z1 (near). Marks are placed in metres, so pieces join up
function roadTex(z0, z1, W, Hh) {
  return canvasTex(W, Hh, (g, w, h) => {
    const r = rngOf(5),
      RW = HALF * 2,
      sx = w / RW,
      sz = h / (z1 - z0),
      px = w / 1024,
      LEN = BACKZ - ENDZ,
      X = (x) => (x + HALF) * sx,
      Z = (z) => (z - z0) * sz,
      rz = () => Z(ENDZ + r() * LEN);
    g.fillStyle = '#b9a58f';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = ['#c4b19a55', '#a8947f55', '#cdbba255', '#9c8a7844'][i % 4];
      g.beginPath();
      g.ellipse(r() * w, rz(), (0.17 + r()) * sx, (0.09 + r() * 0.55) * sz, r() * 0.6 - 0.3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 12000; i++) {
      g.fillStyle = r() < 0.5 ? '#8b796a55' : '#dccab255';
      g.fillRect(r() * w, rz(), (2 + r() * 3) * px, (2 + r() * 3) * px);
    }
    // concrete slabs and side drains
    g.strokeStyle = '#8f7d6b';
    g.lineWidth = 5 * px;
    for (let z = ENDZ + 3; z < BACKZ; z += 5.3) {
      g.beginPath();
      g.moveTo(0, Z(z));
      g.lineTo(w, Z(z) + (r() * 8 - 4) * px);
      g.stroke();
    }
    g.fillStyle = '#8d7b6c';
    g.fillRect(0, 0, 0.32 * sx, h);
    g.fillRect(w - 0.32 * sx, 0, 0.32 * sx, h);
    g.strokeStyle = '#6d5c50';
    g.lineWidth = 3 * px;
    for (let z = ENDZ; z < BACKZ; z += 0.65) {
      g.strokeRect(0, Z(z), 0.32 * sx, 0.65 * sz);
      g.strokeRect(w - 0.32 * sx, Z(z), 0.32 * sx, 0.65 * sz);
    }
    const A = ART[PLACE.id] || {};
    if (A.floor) A.floor(g, w, h, X, Z, px, sx, sz, r);
    // worn pitch
    const gr = g.createLinearGradient(0, Z(-17), 0, Z(0));
    gr.addColorStop(0, '#d9c5a600');
    gr.addColorStop(0.2, '#d9c5a6aa');
    gr.addColorStop(0.9, '#d9c5a6aa');
    gr.addColorStop(1, '#d9c5a600');
    g.fillStyle = gr;
    g.globalAlpha = 0.12;
    for (let i = 0; i < 9; i++) {
      const q = 1.45 - i * 0.085;
      g.beginPath();
      for (let z = 1; z >= -18; z -= 0.5) g.lineTo(X(-q + 0.09 * Math.sin(z * 1.7 + i) + 0.05 * Math.sin(z * 4.1)), Z(z));
      for (let z = -18; z <= 1; z += 0.5) g.lineTo(X(q + 0.09 * Math.sin(z * 1.3 + i * 2) + 0.05 * Math.sin(z * 3.7)), Z(z));
      g.fill();
    }
    g.globalAlpha = 1;
    const chalk = (x0, z0, x1, z1, lw = 10) => {
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = 'rgba(255,252,240,' + (0.45 + 0.2 * r()) + ')';
        g.lineWidth = lw * px * (0.6 + r() * 0.5);
        g.setLineDash([(30 + r() * 60) * px, (2 + r() * 7) * px]);
        g.beginPath();
        g.moveTo(X(x0) + r() * 4 * px, Z(z0) + r() * 4 * px);
        g.lineTo(X(x1) + r() * 4 * px, Z(z1) + r() * 4 * px);
        g.stroke();
      }
      g.setLineDash([]);
    };
    chalk(-1.3, -1.25, 1.3, -1.25);
    chalk(-1.3, 0, 1.3, 0, 6);
    {
      const f = typeof FARZ === 'number' ? FARZ : -15.8;
      chalk(-1.3, f, 1.3, f);
    }
    chalk(-1.05, -1.25, -1.05, 0.3, 6);
    chalk(1.05, -1.25, 1.05, 0.3, 6);
    chalk(-1.3, -17, 1.3, -17, 6);
    // spots worth aiming at
    for (const q of PATCH) {
      const x = X(q.x),
        z = Z(q.z),
        a = q.r * sx,
        b = q.r * sz;
      if (q.t === 'slick' || q.t === 'puddle') continue; // drawn as real water
      if (q.t === 'wet') {
        // a damp patch where somebody emptied a bucket: dark in the middle, drying from the edge in, a little run-off towards the drain
        for (const [k, c] of [
          [1.12, '#7d6c6130'],
          [1, '#75645a4a'],
          [0.86, '#6d5c5358'],
          [0.62, '#66554e58'],
        ]) {
          g.fillStyle = c;
          g.beginPath();
          for (let i = 0; i <= 48; i++) {
            const t = (i / 48) * 6.283,
              w = k * (0.9 + 0.1 * Math.sin(t * 3 + 1) + 0.05 * Math.sin(t * 7 + k * 3) + 0.35 * Math.max(0, Math.cos(t - 0.35)) ** 14);
            g.lineTo(x + Math.cos(t) * a * w, z + Math.sin(t) * b * w);
          }
          g.fill();
        }
      } else if (q.t === 'lid') {
        g.fillStyle = PLACE.drop ? '#b9bcc4' : '#5d5a66';
        g.beginPath();
        g.ellipse(x, z, a, b, 0, 0, 7);
        g.fill();
        g.strokeStyle = PLACE.drop ? '#8d909b' : '#3d3a48';
        g.lineWidth = 6 * px;
        g.stroke();
        g.lineWidth = 5 * px;
        g.strokeStyle = '#7d7a88';
        if (PLACE.drop) {
          // up on a roof it is a steel tank lid with a handle, not a street drain
          g.beginPath();
          g.ellipse(x, z, a * 0.84, b * 0.84, 0, 0, 7);
          g.moveTo(x - a * 0.3, z);
          g.lineTo(x + a * 0.3, z);
          g.stroke();
        } else for (let i = -3; i < 4; i++) {
          g.beginPath();
          g.moveTo(x + i * a * 0.24, z - b * 0.62);
          g.lineTo(x + i * a * 0.24, z + b * 0.62);
          g.stroke();
        }
      } else {
        // broken concrete: a pale worn patch with one long crack that forks, thinning towards its ends
        g.fillStyle = '#d9c7ad8c';
        g.beginPath();
        for (let i = 0; i <= 14; i++) {
          const t = (i / 14) * 6.283,
            k = 0.86 + 0.14 * Math.sin(i * 2.7);
          g.lineTo(x + Math.cos(t) * a * k, z + Math.sin(t) * b * k);
        }
        g.fill();
        const path = [],
          arm = (cx, cz, t, n, wd) => {
            for (let k = 0; k < n; k++) {
              const u = t + (k % 2 ? 0.45 : -0.4) + (r() - 0.5) * 0.9,
                l = 0.1 + r() * 0.08,
                nx = cx + Math.cos(u) * l,
                nz = cz + Math.sin(u) * l;
              if (Math.hypot(nx, nz) > 0.95) break;
              path.push([cx, cz, nx, nz, wd * (1 - (k / n) * 0.75)]);
              cx = nx;
              cz = nz;
              if (k % 3 === 1 && wd > 3) arm(cx, cz, t + (k % 2 ? 1 : -1) * 0.95, 3, wd * 0.6);
            }
          };
        for (const [t, n] of [
          [0.5, 9],
          [3.7, 9],
        ])
          arm(0, 0, t + r() * 0.3, n, 5.5);
        g.lineCap = 'round';
        for (const [col, o, k] of [
          ['#efe0c8', 2.5, 1.2],
          ['#6a574e', 0, 1],
        ]) {
          g.strokeStyle = col;
          for (const [x0, z0, x1, z1, wd] of path) {
            g.lineWidth = wd * px * k;
            g.beginPath();
            g.moveTo(x + x0 * a + o * px, z + z0 * b + o * px);
            g.lineTo(x + x1 * a + o * px, z + z1 * b + o * px);
            g.stroke();
          }
        }
        g.lineCap = 'butt';
      }
    }
    // kolams at the doorsteps
    for (const b of BOXES)
      if (b.t === 'step') {
        g.save();
        g.translate(X(b.x - Math.sign(b.x) * (b.w / 2 + 0.8)), Z(b.z));
        g.scale(sx / 119, sz / 119);
        g.strokeStyle = '#fffdf4';
        g.lineWidth = 5;
        for (let i = 0; i < 8; i++) {
          g.rotate(Math.PI / 4);
          g.beginPath();
          g.ellipse(34, 0, 30, 14, 0, 0, 7);
          g.stroke();
          g.beginPath();
          g.arc(66, 0, 7, 0, 7);
          g.stroke();
        }
        g.beginPath();
        g.arc(0, 0, 72, 0, 7);
        g.stroke();
        g.restore();
      }
    // the road is darker where it meets the walls
    for (const s of [0, 1]) {
      const k = g.createLinearGradient(s * w, 0, s * w + (s ? -1 : 1) * 1.1 * sx, 0);
      k.addColorStop(0, '#3a2c4a70');
      k.addColorStop(0.35, '#3a2c4a2c');
      k.addColorStop(1, '#3a2c4a00');
      g.fillStyle = k;
      g.fillRect(s ? w - 1.1 * sx : 0, 0, 1.1 * sx, h);
    }
    if (A.road) A.road(g, w, h, X, Z, px, sx, sz);
  });
}
const sign = (lines, bg, fg) => (g, w, h) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = 8;
  g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach(([t, s], i) => {
    g.font = '800 ' + s + 'px "Baloo Thambi 2",sans-serif';
    g.fillText(t, w / 2, (h * (i + 0.55)) / lines.length + 4, w - 50);
  });
  g.textBaseline = 'alphabetic';
};
// one stump (or bail) as a single mesh. Move it freely; geometry is shared
const _st = [];
function stump(bail) {
  const k = bail ? 1 : 0;
  if (!_st[k]) {
    const H = new Heap();
    if (bail) H.cyl(0.013, 0.013, 0.1, '#c7432e', 0, 0, 0, 0, 0, Math.PI / 2, 8);
    else H.cyl(0.02, 0.021, 0.7, '#8d5a35', 0, 0, 0).cyl(0.0225, 0.0225, 0.05, '#fff3d6', 0, 0.23, 0); // dark wood, so the pale bat reads in front of it
    _st[k] = H.geo();
  }
  const m = new THREE.Mesh(_st[k], heapM());
  m.castShadow = true;
  return ink(m);
}

class World {
  constructor(scene) {
    this.s = scene;
    const had = new Set(scene.children),
      A = (this.art = ART[PLACE.id] || {}); // looks that differ by place, in placeart.js
    const H = new Heap(),
      B = new Heap(),
      r = rngOf(21),
      still = (m) => {
        m.userData.still = 1;
        m.castShadow = true;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        scene.add(m);
        return m;
      },
      frozen = (m) => {
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        scene.add(m);
        return m;
      };
    scene.background = COL(A.bg ?? 0x8fd0ea);
    scene.fog = new THREE.Fog(...(A.fog || [0xbfe3ea, 55, 150]));
    // sky
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 24, 12),
      new THREE.MeshBasicMaterial({
        side: THREE.BackSide,
        fog: false,
        map: canvasTex(1024, 512, (g, w, h) => {
          if (A.sky) return A.sky(g, w, h);
          const k = g.createLinearGradient(0, 0, 0, h);
          k.addColorStop(0, '#3f9fd8');
          k.addColorStop(0.36, '#86cfe9');
          k.addColorStop(0.5, '#ffe9c0');
          k.addColorStop(1, '#ffe9c0');
          g.fillStyle = k;
          g.fillRect(0, 0, w, h);
          for (let i = 0; i < 48; i++) r(); // keeps every house where it was
        }),
      }),
    );
    sky.renderOrder = 3;
    frozen(sky);
    if (!A.sky) scene.add((this.clouds = onlySeen(GULLY.clouds())));
    wear.ledge.value.set(...(A.ledge || (PLACE.id === 'terrace' ? [-9, -9] : [3.36, ROOF - 0.62])));
    (A.build || this.street).call(this, H, B, r, still, frozen);
    if (A.add) A.add.call(this, still, frozen);
    this.common(A);
    this.own = scene.children.filter((o) => !had.has(o));
  }
  // take the whole place out again, giving back everything it put on the graphics card
  dispose() {
    for (const o of this.own) {
      this.s.remove(o);
      o.traverse((m) => {
        if (m.geometry && !_st.includes(m.geometry)) m.geometry.dispose();
        if (m.isInstancedMesh || m.isLight) m.dispose();
        for (const q of m.material ? [].concat(m.material) : [])
          if (q !== heapMat && q !== INK) {
            if (q.map) q.map.dispose();
            q.dispose();
          }
      });
    }
    this.own = [];
  }
  street(H, B, r, still, frozen) {
    const scene = this.s,
      A = this.art;
    const K = new Heap(), // cables: drawn, but too thin to throw a clean shadow
      L = new GULLY.Leaves(),
      CUT = -20,
      tw = LITE ? 768 : 1024,
      road = (z0, z1, h) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, z1 - z0), toon(0xffffff, { map: roadTex(z0, z1, tw, h) }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, 0, (z0 + z1) / 2);
        m.receiveShadow = true;
        m.renderOrder = 1;
        frozen(m);
      };
    road(CUT, BACKZ, 2048);
    road(ENDZ, CUT, LITE ? 1024 : 2048);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), toon(0xa9b98a));
    far.rotation.x = -Math.PI / 2;
    far.position.y = -0.06;
    far.renderOrder = 2;
    frozen(far);
    // houses
    const SIGNS = [
      { s: -1, z: -12.75, y: 2.2, w: 2.3, h: 0.9 },
      { s: 1, z: -24.2, y: 2.25, w: 2.4, h: 0.94 },
      { s: 1, z: -13.1, y: 2.3, w: 2.1, h: 0.82 },
      { s: -1, z: -32.3, y: 2.45, w: 2.4, h: 0.56 },
    ];
    const P = [
      ['#2fa79b', '#f4e3b2', '#c4452f'],
      ['#f2b134', '#fff3d6', '#27598f'],
      ['#e58a8f', '#fbe9d9', '#6b3f7a'],
      ['#7fb7d9', '#fff6e4', '#d1622b'],
      ['#f0dcb4', '#c4452f', '#2b7a63'],
      ['#a9cf8d', '#fff3d6', '#8a3b2c'],
      ['#e9804f', '#ffe8bd', '#275c7a'],
      ['#b69bd0', '#fff2dc', '#c99a22'],
    ];
    GULLY.build(H, r, K);
    // window glass: one draw for all panes; each entry still has .visible and .position
    {
      const tex = canvasTex(128, 128, (g) => {
          g.scale(0.5, 0.5);
          const k = g.createLinearGradient(0, 0, 256, 256);
          k.addColorStop(0, '#9adbe8');
          k.addColorStop(1, '#3f7fa6');
          g.fillStyle = k;
          g.fillRect(0, 0, 256, 256);
          g.fillStyle = '#ffffff66';
          g.beginPath();
          g.moveTo(40, 256);
          g.lineTo(130, 0);
          g.lineTo(175, 0);
          g.lineTo(85, 256);
          g.fill();
          g.strokeStyle = '#fff3dc';
          g.lineWidth = 14;
          g.strokeRect(0, 0, 256, 256);
          g.beginPath();
          g.moveTo(128, 0);
          g.lineTo(128, 256);
          g.moveTo(0, 128);
          g.lineTo(256, 128);
          g.stroke();
        }),
        M = (this.panes = new THREE.InstancedMesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({ map: tex }),
          WINDOWS.length,
        )),
        o = new THREE.Object3D();
      M.frustumCulled = false;
      scene.add(M);
      this.glass = WINDOWS.map((w, i) => {
        const p = V(w.s * (HALF - 0.06), w.y, w.z);
        let on = true;
        const put = () => {
          o.position.copy(p);
          o.rotation.y = (-w.s * Math.PI) / 2;
          o.scale.set(on ? w.w : 0, on ? w.h : 0, on ? 1 : 0);
          o.updateMatrix();
          M.setMatrixAt(i, o.matrix);
          M.instanceMatrix.needsUpdate = true;
        };
        put();
        return {
          position: p,
          get visible() {
            return on;
          },
          set visible(v) {
            if (v !== on) {
              on = v;
              put();
            }
          },
        };
      });
    }
    // doors with steps
    BOXES.filter((b) => b.t === 'step').forEach((b, i) => {
      const s = Math.sign(b.x),
        X = (d) => s * (HALF - d),
        c = ['#8a3b2c', '#1f6f78', '#6b3f7a'][i],
        dk = GULLY.mul(c, 0.72);
      H.box(0.16, 2.42, 1.3, '#fff3dc', X(0.0), 1.5, b.z);
      H.box(0.2, 0.1, 1.5, '#fff3dc', X(0.03), 2.74, b.z);
      H.box(0.16, 2.16, 1.04, dk, X(0.02), 1.42, b.z);
      for (const k of [-0.26, 0.26]) {
        H.box(0.06, 2.12, 0.5, c, X(0.1), 1.42, b.z + k);
        for (const [y, h] of [
          [0.72, 0.5],
          [1.4, 0.62],
          [2.1, 0.5],
        ]) {
          H.box(0.02, h, 0.36, dk, X(0.132), y, b.z + k);
          H.box(0.03, h - 0.1, 0.26, GULLY.mul(c, 1.14), X(0.137), y, b.z + k);
        }
        H.add(new THREE.TorusGeometry(0.045, 0.01, 5, 14), '#d9a93c', X(0.15), 1.42, b.z + k * 0.3, 0, Math.PI / 2);
      }
      H.box(b.w, b.h, b.d, '#b5533c', b.x, b.h / 2, b.z);
      H.box(b.w + 0.05, 0.055, b.d + 0.05, '#e8d9bd', b.x, b.h, b.z);
      // a string of mango leaves and marigolds over the door
      for (let k = 0; k < 13; k++) {
        const t = k / 12,
          y = 2.66 - Math.sin(t * Math.PI) * 0.15,
          z = b.z - 0.6 + t * 1.2;
        if (k % 2) H.add(new THREE.SphereGeometry(0.052, 8, 6), k % 4 === 1 ? '#f6a21e' : '#f7d23e', X(0.13), y, z);
        else H.add(new THREE.ConeGeometry(0.05, 0.2, 4), '#4d9a4f', X(0.13), y - 0.08, z, Math.PI, 0, 0, 0.35, 1, 1);
      }
    });
    // scooters
    BOXES.filter((b) => b.t === 'scooter').forEach((b, i) => {
      const c = i ? '#d8453b' : '#3aa6a0',
        s = Math.sign(b.x),
        L = (dx, y, dz) => [b.x + dx, y, b.z + dz];
      for (const k of [-0.55, 0.55]) {
        H.cyl(0.24, 0.24, 0.12, '#2a2733', ...L(0, 0.24, k), 0, 0, Math.PI / 2);
        H.cyl(0.12, 0.12, 0.14, '#d5d2ca', ...L(0, 0.24, k), 0, 0, Math.PI / 2);
      }
      H.box(0.3, 0.34, 0.7, c, ...L(0, 0.55, 0.38));
      H.add(new THREE.SphereGeometry(0.24, 12, 8), c, ...L(0, 0.5, 0.62));
      H.box(0.28, 0.1, 0.72, '#33283a', ...L(0, 0.78, 0.34));
      H.box(0.3, 0.07, 0.5, c, ...L(0, 0.3, -0.12));
      H.box(0.36, 0.62, 0.08, c, ...L(0, 0.6, -0.44), -0.2);
      H.cyl(0.03, 0.03, 0.6, '#444', ...L(0, 0.85, -0.5), -0.25);
      H.box(0.56, 0.05, 0.05, '#33283a', ...L(0, 1.05, -0.44));
      H.add(new THREE.SphereGeometry(0.1, 10, 8), '#fff2b8', ...L(0, 0.98, -0.56));
    });
    // tender coconut cart
    {
      const b = BOXES.find((q) => q.t === 'cart');
      H.box(b.w, 0.12, b.d, '#8b5a35', b.x, 0.72, b.z);
      for (const k of [-0.6, 0.6])
        for (const m of [-1, 1]) {
          H.cyl(0.33, 0.33, 0.06, '#3a2d3a', b.x + m * 0.5, 0.33, b.z + k, 0, 0, Math.PI / 2);
          H.cyl(0.08, 0.08, 0.08, '#d9b24a', b.x + m * 0.5, 0.33, b.z + k, 0, 0, Math.PI / 2);
        }
      for (let i = 0; i < 16; i++)
        H.add(
          new THREE.IcosahedronGeometry(0.17, 1),
          i % 3 ? '#5ba34d' : '#7cbb52',
          b.x - 0.35 + (i % 4) * 0.24,
          0.92 + (i > 11 ? 0.2 : 0),
          b.z - 0.65 + ((i >> 2) % 3) * 0.45,
        );
      H.cyl(0.03, 0.03, 1.5, '#6b4328', b.x, 1.5, b.z);
      H.add(new THREE.ConeGeometry(1.15, 0.45, 8), '#e2503f', b.x, 2.4, b.z);
    }
    // drums, poles, wires, washing
    POSTS.forEach((p, i) => {
      if (p.t === 'drum') {
        const c = i % 2 ? '#2e7dbd' : '#2e7dbd';
        H.cyl(p.r, p.r * 0.94, p.h, c, p.x, p.h / 2, p.z, 0, 0, 0, 18);
        for (const y of [0.3, 0.62]) H.cyl(p.r + 0.02, p.r + 0.02, 0.05, '#1f5f95', p.x, y, p.z, 0, 0, 0, 18);
        H.cyl(p.r - 0.04, p.r - 0.04, 0.03, '#b9e4ef', p.x, p.h, p.z);
      } else {
        H.cyl(p.r * 0.8, p.r, p.h, '#8d8a86', p.x, p.h / 2, p.z);
        H.box(1.2, 0.09, 0.09, '#6d5a4a', p.x, p.h - 0.5, p.z);
        for (const k of [-0.5, 0, 0.5]) H.cyl(0.05, 0.05, 0.14, '#d7ece8', p.x + k, p.h - 0.38, p.z);
        H.box(0.3, 0.45, 0.2, '#b7b3a8', p.x, 1.8, p.z + 0.12);
      }
    });
    const wire = (a, b, sag, c, t) => GULLY.wire(K, a, b, sag, c, t);
    const [p1, p2] = POSTS.filter((p) => p.t === 'pole');
    for (let k = -1; k < 2; k++) {
      const a = V(p1.x + k * 0.5, 8.6, p1.z),
        b = V(p2.x + k * 0.5, 8.6, p2.z);
      wire(a, b, 0.9);
      wire(b, V(p1.x + 1 + k, 8.7, ENDZ - 1), 1.2);
      wire(a, V(p2.x - 1 + k, 8.7, BACKZ + 1.4), 1);
    }
    // the next poles along, standing outside the two end walls
    for (const [x, z] of [
      [p1.x + 1, ENDZ - 1],
      [p2.x - 1, BACKZ + 1.4],
    ]) {
      B.cyl(0.1, 0.13, 9, '#8d8a86', x, 4.5, z);
      B.box(2.4, 0.09, 0.09, '#6d5a4a', x, 8.55, z);
      for (const k of [-1, 0, 1]) B.cyl(0.05, 0.05, 0.14, '#d7ece8', x + k, 8.67, z);
    }
    for (const [z, y] of [
      [-26, 6.1],
      [-34.5, 6],
    ]) {
      wire(V(-HALF, y, z), V(HALF, y, z), 0.35, '#f5f1e4');
      const cs = ['#e2503f', '#fff3dc', '#f2b134', '#2b6f9c', '#e58a8f', '#2f9e8f'];
      // nobody hangs washing out in the rain: only the pegs are left on the line
      for (let k = 0; k < 7; k++) {
        const x = (k - 3) * HALF * 0.255,
          yy = y - 0.175 * (1 - (x / HALF) ** 2) - 0.02;
        const h = k % 3 ? 0.75 : 1.15;
        if (PLACE.id !== 'monsoon') H.add(GULLY.cloth(0.62 + 0.2 * (k % 2), h, k), cs[(k + (z < -30 ? 2 : 0)) % 6], x, yy - h / 2, z);
        for (const q of [-0.4, 0.4]) H.box(0.02, 0.08, 0.03, '#c98a4b', x + q * (0.62 + 0.2 * (k % 2)), yy + 0.01, z);
      }
    }
    // end wall, gate behind the batter, neighbours beyond
    const WW = HALF * 2 + 0.2;
    H.box(WW, ENDH, 0.4, '#e9d6ae', 0, ENDH / 2, ENDZ - 0.2);
    H.box(WW + 0.2, 0.18, 0.6, '#c4452f', 0, ENDH + 0.05, ENDZ - 0.2);
    H.box(WW, 0.9, 0.42, '#2b6f9c', 0, 0.45, ENDZ - 0.19);
    H.box(WW, 2.6, 0.3, '#d9b98a', 0, 1.3, BACKZ + 0.15);
    H.box(WW, 0.14, 0.42, '#c4452f', 0, 2.65, BACKZ + 0.15);
    for (let i = 0; i < 10; i++) {
      const x = -30 + i * 6.5 + r() * 2,
        h = 6 + r() * 7,
        z = ENDZ - 7 - r() * 8;
      GULLY.block(B, x, z, h, 1, P[i % 8][0], P[i % 8][1], i);
    }
    // and behind the batter, seen while bowling
    for (let i = 0; i < 6; i++) GULLY.block(B, -15 + i * 6.1, BACKZ + 7 + (i % 3) * 2.2, 5.4 + ((i * 37) % 5) * 0.9, -1, P[(i + 3) % 8][0], P[(i + 3) % 8][1], i + 20);
    for (const [x, z, h, l, n] of [
      [-HALF - 2.4, ENDZ - 4, 11.4, 1.7, 3],
      [HALF + 3.3, ENDZ - 6, 13, 2.2, 7],
      [2, ENDZ - 3.6, 12.2, 1.5, 11],
      [-HALF - 3.8, -32, 12.6, 1.6, 5],
      [HALF + 4.8, -15, 12.2, 1.3, 9],
      [HALF + 4.3, -46, 11.8, 1.8, 14],
    ])
      GULLY.palm(B, L, x, z, h, l, n);
    GULLY.palm(B, L, -3.6, BACKZ + 3.6, 9.6, 1.4, 21);
    GULLY.tree(B, L, 3.1, BACKZ + 4.2, 6.4, 2.4, 12);
    GULLY.tree(B, L, -HALF - 3.6, -51.5, 9.4, 3.1, 6);
    GULLY.tree(B, L, HALF + 2.6, ENDZ - 2.6, 8.6, 2.9, 8);
    GULLY.tree(B, L, -3.4, ENDZ - 5, 7.4, 2.7, 4, ['#5a8a3c', '#74a548', '#9cbf5c']);
    if (A.shade) A.shade(H, B, K, L);
    H.split([-14, -34]).forEach((m) => still(onlySeen(m)));
    still(onlySeen(B.mesh())).receiveShadow = false;
    const cables = frozen(K.mesh());
    cables.material = wireM();
    cables.castShadow = false;
    frozen(L.mesh());
    frozen(GULLY.paint(A.signs));
    // painted signs
    {
      const Q = new Heap(),
        A = 1024,
        jobs = [],
        q = (f, x, y, w, h, mw, mh, px, py, pz, ry) => {
          jobs.push([f, x, y, w, h]);
          Q.add(new THREE.PlaneGeometry(mw, mh), '#ffffff', px, py, pz, 0, ry, 0, 1, 1, 1, 0, [
            (x + 1) / A,
            1 - (y + h - 1) / A,
            (x + w - 1) / A,
            1 - (y + 1) / A,
          ]);
        };
      [
        sign(
          [
            ['சாலை தேநீர்', 74],
            ['ROADSIDE TEA', 50],
          ],
          '#c4452f',
          '#ffe9a8',
        ),
        sign(
          [
            ['KUTTY CYCLE MART', 50],
            ['சைக்கிள்', 70],
          ],
          '#1d4f86',
          '#ffd23e',
        ),
        sign(
          [
            ['NO BALL GAMES', 60],
            ['விளையாடாதே', 66],
          ],
          '#fff3dc',
          '#b8301f',
        ),
        sign([['XEROX  STD  TAILOR', 52]], '#f2b134', '#3a1f4a'),
      ].forEach((f, i) => {
        const s = SIGNS[i];
        q(
          f,
          (i % 2) * 512,
          i > 1 ? 200 : 0,
          512,
          i === 3 ? 120 : 200,
          s.w,
          s.h,
          s.s * (HALF - 0.05),
          s.y,
          s.z,
          (-s.s * Math.PI) / 2,
        );
      });
      const mw = HALF * 1.72,
        mh = mw / 2.45;
      q(
        (g, W0, H0) => {
          g.scale(W0 / 1520, H0 / 620);
          const w = 1520,
            h = 620,
            F = '"Baloo Thambi 2",sans-serif';
          g.textAlign = 'center';
          g.font = '800 330px ' + F;
          g.fillStyle = 'rgba(43,111,156,.92)';
          g.fillText('4', w * 0.5, h * 0.86);
          g.font = '800 92px ' + F;
          g.fillStyle = 'rgba(196,69,47,.95)';
          g.fillText('OVER THE WALL = 6', w * 0.5, h * 0.2);
          g.fillStyle = 'rgba(29,42,92,.85)';
          g.font = '700 70px ' + F;
          g.save();
          g.translate(w * 0.17, h * 0.62);
          g.rotate(-0.09);
          g.fillText('Ravi ♥ Bat', 0, 0);
          g.restore();
          g.save();
          g.translate(w * 0.83, h * 0.6);
          g.rotate(0.07);
          g.fillText('OUT is OUT', 0, 0);
          g.restore();
        },
        0,
        420,
        1024,
        418,
        mw,
        mh,
        0,
        ENDH - 0.15 - mh / 2,
        ENDZ + 0.03,
        0,
      );
      const m = new THREE.Mesh(
        Q.geo(undefined, 1),
        toon(A.signs ?? 0xffffff, {
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          map: canvasTex(A, A, (g) =>
            jobs.forEach(([f, x, y, w, h]) => {
              g.save();
              g.beginPath();
              g.rect(x, y, w, h);
              g.clip();
              g.translate(x, y);
              f(g, w, h);
              g.restore();
            }),
          ),
        }),
      );
      m.receiveShadow = true;
      frozen(m);
    }
  }
  common(art) {
    const scene = this.s;
    {
      // something to look at behind the batter while you bowl
      const w = HALF * 2,
        m = plane(w, 2.6, canvasTex(LITE ? 1024 : 2048, Math.round(((LITE ? 1024 : 2048) * 2.6) / w), ART.backWall(PLACE.id)));
      m.position.set(0, 1.3, BACKZ - 0.012);
      m.rotation.y = Math.PI;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      scene.add(m);
    }
    // light
    scene.add((this.hemi = new THREE.HemisphereLight(...(art.hemi || [0xc6d2ff, 0xe3a878, 1.6]))));
    const D = V(...(art.from || [16, 27, 13])).normalize(),
      mid = V(0, 0, (ENDZ + BACKZ) / 2),
      ax = V()
        .crossVectors(V(0, 0, -1), D)
        .normalize(),
      ay = V().crossVectors(D, ax);
    // each shadow camera covers the whole street, turned so the long side of its picture runs along the road
    const light = (col, pw, hi, w, h) => {
      const L = new THREE.DirectionalLight(col, pw),
        c = L.shadow.camera;
      L.castShadow = true;
      L.shadow.mapSize.set(w, h);
      let a = 0,
        b = 0,
        a0 = 0,
        b0 = 0;
      for (const x of [-HALF, HALF])
        for (const y of [0, hi])
          for (const z of [ENDZ - 0.3, BACKZ + 0.3]) {
            const v = V(x, y, z).sub(mid),
              p = v.dot(ax),
              q = v.dot(ay);
            a = Math.max(a, p);
            a0 = Math.min(a0, p);
            b = Math.max(b, q);
            b0 = Math.min(b0, q);
          }
      Object.assign(c, { left: a0 - 0.4, right: a + 0.4, top: b + 0.4, bottom: b0 - 0.4, near: 1, far: 120 });
      c.up.set(0, 0, -1);
      c.updateProjectionMatrix();
      L.shadow.bias = -0.0004;
      L.shadow.normalBias = 0.03;
      L.target.position.copy(mid);
      L.position.copy(mid).addScaledVector(D, 60);
      scene.add(L, L.target);
      return L;
    };
    const sun = (this.sun = light(...(art.sun || [0xffdfa6, 2.8]), PLACE.hi ?? ROOF, LITE ? 640 : 1024, LITE ? 2560 : 4096)),
      mov = (this.mov = light(0, 0, 2.4, LITE ? 384 : 512, LITE ? 1536 : 2048));
    sun.shadow.autoUpdate = false;
    this.bake();
    // the street is drawn into the sun's map once, then only moving things are drawn into the other
    let held = null;
    const base = sun.shadow.updateMatrices,
      flip = (on) => {
        if (on) {
          held = [];
          scene.traverse((m) => {
            if (m.isMesh) {
              if (m.castShadow && !m.userData.still) {
                held.push(m);
                m.castShadow = false;
              } else if (m.userData.still) m.castShadow = true;
            }
          });
        } else {
          scene.traverse((m) => {
            if (m.userData.still) m.castShadow = false;
          });
          held.forEach((m) => (m.castShadow = true));
          held = null;
        }
      };
    sun.shadow.updateMatrices = function (l) {
      base.call(this, l);
      flip(true);
    };
    mov.shadow.updateMatrices = function (l) {
      base.call(this, l);
      if (held) flip(false);
    };
    // crows
    {
      const m = toon(0x2b2838),
        I = (g, n) => {
          const o = new THREE.InstancedMesh(g, m, n);
          o.frustumCulled = false;
          scene.add(o);
          return o;
        },
        b = new THREE.SphereGeometry(0.13, 8, 6),
        w = new THREE.ConeGeometry(0.17, 0.62, 4);
      b.scale(0.9, 0.9, 1.6);
      // a wing that narrows and sweeps back
      w.rotateZ(-Math.PI / 2)
        .scale(1, 0.1, 1)
        .translate(0.3, 0.02, 0);
      for (let i = 0, p = w.attributes.position; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 0.55);
      this.crowB = I(b, 4);
      this.crowW = I(w, 8);
      this.crowB.visible = this.crowW.visible = art.crows !== false;
    }
    // broken glass and dust are made now and reused, so nothing new is built when the ball hits
    this.N = 60;
    this.shards = new THREE.InstancedMesh(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute([0, 1, 0, 0.8, -0.4, 0, -0.6, -0.6, 0], 3),
      ),
      new THREE.MeshBasicMaterial({ color: 0xbfeef5, side: THREE.DoubleSide }),
      this.N,
    );
    this.shards.frustumCulled = false;
    this.shards.visible = false;
    scene.add(this.shards);
    this.sh = Array.from({ length: this.N }, () => ({ p: V(), v: V(), r: V(), e: new THREE.Euler(), a: 0, t: 9 }));
    this.shN = 0;
    const n = (this.M = 120),
      g = new THREE.BufferGeometry(),
      A = (k, s) => {
        const a = new THREE.BufferAttribute(new Float32Array(n * s), s);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(k, a);
        return a;
      };
    this.dA = A('position', 3);
    this.dC = A('tint', 4);
    this.dS = A('size', 1);
    this.du = Array.from({ length: n }, () => ({ p: V(), v: V(), c: COL(0), t: 9, l: 1, s: 0 }));
    this.duN = 0;
    this.dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { hh: { value: 400 } },
        vertexShader:
          'attribute vec4 tint;attribute float size;varying vec4 c;uniform float hh;void main(){c=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*projectionMatrix[1][1]*hh/max(.05,-m.z);}',
        fragmentShader:
          'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*(1.-smoothstep(.6,.78,d)));\n#include <colorspace_fragment>\n}',
      }),
    );
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    const hs = new THREE.Vector2();
    this.dust.onBeforeRender = (r, s, c, q, m) => {
      m.uniforms.hh.value = r.getDrawingBufferSize(hs).y / 2;
    };
    scene.add(this.dust);
    this.o = new THREE.Object3D();
    this.o2 = new THREE.Object3D();
    this.m4 = new THREE.Matrix4();
    this.tick(0, 0);
  }
  // redraw the street's own shadows (call if something marked userData.still is added or moved)
  bake() {
    this.sun.shadow.needsUpdate = true;
  }
  shadowSize(h) {
    const s = this.mov.shadow;
    if (s.mapSize.y === h) return;
    s.mapSize.set(h / 4, h);
    if (s.map) {
      s.map.dispose();
      s.map = null;
    }
  }
  focus() {} // shadows cover the whole street now
  puff(x, y, z, n, col = 0xe8d5b5, sz = 0.12, sp = 1.2) {
    // a wet road throws up drops, never dust
    if (PLACE.id === 'monsoon' && (col === 0xe8d5b5 || col === 0xe3cfae)) (col = 0xb9d3dc), (sz *= 0.6), (sp *= 1.3);
    for (let i = 0; i < n; i++) {
      const u = this.du[(this.duN = (this.duN + 1) % this.M)],
        a = Math.random() * 6.28;
      u.p.set(x, y, z);
      u.v.set(Math.cos(a) * sp * Math.random(), Math.random() * sp, Math.sin(a) * sp * Math.random());
      u.c.set(col);
      u.l = 0.45 + Math.random() * 0.3;
      u.t = 0;
      u.s = sz * (0.6 + Math.random());
    }
    this.dust.visible = true;
  }
  smash(i, spd) {
    this.glass[i].visible = false;
    const w = WINDOWS[i];
    for (let k = 0; k < 46; k++) {
      const u = this.sh[(this.shN = (this.shN + 1) % this.N)];
      u.a = 0.05 + Math.random() * 0.14;
      u.t = 0;
      u.p.set(w.s * (HALF - 0.1), w.y + (Math.random() - 0.5) * w.h, w.z + (Math.random() - 0.5) * w.w);
      u.v.set(-w.s * (1 + Math.random() * 3.5), Math.random() * 2.5, (Math.random() - 0.5) * 3);
      u.r.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      u.e.set(0, 0, 0);
    }
    this.shards.visible = true;
  }
  mend() {
    for (const p of this.glass) p.visible = true;
  }
  tick(dt, t) {
    const o = this.o,
      q = this.o2,
      m = this.m4;
    if (this.extra) this.extra(dt, t);
    GULLY.sway.value = t % 1000;
    if (this.clouds) this.clouds.rotation.y = t * 0.0025;
    for (let i = 0; i < 4; i++) {
      const a = t * (0.16 + 0.03 * i) + i * 1.7,
        R1 = 11 + i * 4,
        f = Math.sin(t * (7 + i)) * (0.5 + 0.5 * Math.sin(t * 0.6 + i * 2) > 0.4 ? 0.7 : 0.08);
      o.position.set(Math.cos(a) * R1, 13 + i * 1.3 + Math.sin(t * 0.7 + i), -34 + Math.sin(a) * R1);
      o.rotation.y = -a;
      o.updateMatrix();
      this.crowB.setMatrixAt(i, o.matrix);
      for (const k of [0, 1]) {
        q.rotation.set(0, k * Math.PI, f);
        q.updateMatrix();
        this.crowW.setMatrixAt(i * 2 + k, m.multiplyMatrices(o.matrix, q.matrix));
      }
    }
    this.crowB.instanceMatrix.needsUpdate = this.crowW.instanceMatrix.needsUpdate = true;
    if (this.shards.visible) {
      let on = false;
      q.position.set(0, 0, 0);
      for (let i = 0; i < this.N; i++) {
        const u = this.sh[i];
        u.t += dt;
        const live = u.t < 2.6;
        if (live) {
          on = true;
          u.v.y -= 9.8 * dt;
          u.p.addScaledVector(u.v, dt);
          if (u.p.y < 0.02) {
            u.p.y = 0.02;
            u.v.set(0, 0, 0);
            u.e.x = Math.PI / 2;
          } else {
            u.e.x += u.r.x * dt;
            u.e.y += u.r.y * dt;
          }
        }
        q.position.copy(u.p);
        q.rotation.copy(u.e);
        q.scale.setScalar(live ? u.a : 0);
        q.updateMatrix();
        this.shards.setMatrixAt(i, q.matrix);
      }
      q.position.set(0, 0, 0);
      q.scale.setScalar(1);
      this.shards.instanceMatrix.needsUpdate = true;
      this.shards.visible = on;
    }
    if (this.dust.visible) {
      let n = 0;
      for (const u of this.du) {
        u.t += dt;
        if (u.t >= u.l) continue;
        u.p.addScaledVector(u.v, dt);
        u.v.multiplyScalar(Math.max(0, 1 - 2.5 * dt));
        const k = u.t / u.l;
        this.dA.setXYZ(n, u.p.x, u.p.y, u.p.z);
        this.dC.setXYZW(n, u.c.r, u.c.g, u.c.b, 0.85 * (1 - k));
        this.dS.setX(n, u.s * (1 + k * 2.2));
        n++;
      }
      this.dust.geometry.setDrawRange(0, n);
      this.dA.needsUpdate = this.dC.needsUpdate = this.dS.needsUpdate = true;
      this.dust.visible = n > 0;
    }
  }
}
