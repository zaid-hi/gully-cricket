// How each place looks. The rules for them are in js/places.js, the street itself in js/world.js, sound and the picker in js/placeui.js.
// World calls: sky, floor, road (paint), shade (tint the street), build (instead of the street), add (extras).
const ART = (() => {
  const F = '"Baloo Thambi 2",sans-serif',
    smooth = (a, b, v) => {
      const k = clamp((v - a) / (b - a), 0, 1);
      return k * k * (3 - 2 * k);
    },
    // soft round glow, used for every lamp
    glowTex = () =>
      canvasTex(64, 64, (g) => {
        const k = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        k.addColorStop(0, '#fff');
        k.addColorStop(0.3, '#777');
        k.addColorStop(1, '#000');
        g.fillStyle = k;
        g.fillRect(0, 0, 64, 64);
      }),
    // points that move by themselves on the graphics card
    specks = (n, fill, vert, frag) => {
      const g = new THREE.BufferGeometry(),
        a = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) fill(a, i * 4, i);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('q', new THREE.BufferAttribute(a, 4));
      const u = { t: { value: 0 }, hh: { value: 400 }, hw: { value: HALF } },
        m = new THREE.Points(
          g,
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: u,
            vertexShader:
              'attribute vec4 q;uniform float t,hh,hw;varying float a;void main(){vec3 p;float s;' +
              vert +
              'vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=s*projectionMatrix[1][1]*hh/max(.05,-m.z);}',
            fragmentShader:
              'varying float a;void main(){vec2 c=gl_PointCoord*2.-1.;' + frag + '\n#include <colorspace_fragment>\n}',
          }),
        ),
        v = new THREE.Vector2();
      m.frustumCulled = false;
      m.onBeforeRender = (r) => (u.hh.value = r.getDrawingBufferSize(v).y / 2);
      m.u = u;
      return m;
    };

  // ---------- the wall behind the batter, which the bowler looks at. The middle stays plain so the ball is easy to see
  const WALLS = {
    street: { base: '#d9b98a', low: '#c79f6d', gate: '#1f7a72' },
    monsoon: { base: '#a99a80', low: '#87785f', gate: '#24655f', wet: 1 },
    night: { base: '#a08f8c', low: '#7d6d76', gate: '#2c6b70', dim: 1 },
    terrace: { base: '#e4d5b2', low: '#c98d62', door: 1 },
  };
  const backWall = (id) => (g, w, h) => {
    const o = WALLS[id] || WALLS.street,
      S = h / 260, // 100 units to the metre
      W = w / S,
      M = W / 2,
      r = rngOf(8);
    g.scale(S, S);
    g.fillStyle = o.base;
    g.fillRect(0, 0, W, 260);
    g.fillStyle = o.low;
    g.fillRect(0, 205, W, 55);
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      if (Math.abs(x - M) < 175) continue;
      g.fillStyle = i % 2 ? '#0000000c' : '#ffffff14';
      g.beginPath();
      g.ellipse(x, r() * 250, 20 + r() * 40, 8 + r() * 22, 0, 0, 7);
      g.fill();
    }
    const text = (t, x, y, s, c, a = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.font = `800 ${s}px ${F}`;
      g.fillStyle = c;
      g.textAlign = 'center';
      g.fillText(t, 0, 0);
      g.restore();
    };
    const L = M - 335; // middle of the left group
    if (o.door) {
      // stair door and a switch box
      g.fillStyle = '#f7ecd2';
      g.fillRect(L - 62, 42, 124, 218);
      g.fillStyle = '#2b6f9c';
      g.fillRect(L - 52, 52, 104, 208);
      g.fillStyle = '#215a80';
      for (const y of [64, 160]) g.fillRect(L - 40, y, 80, 82);
      g.fillStyle = '#ffcf33';
      g.fillRect(L + 34, 150, 8, 20);
      g.fillStyle = '#8d8a86';
      g.fillRect(L + 84, 90, 26, 36);
      text('TO LET', L + 98, 60, 22, '#c4452f');
    } else {
      // painted sheet-metal gate
      g.fillStyle = '#5a4030';
      g.fillRect(L - 118, 34, 236, 226);
      g.fillStyle = o.gate;
      for (const k of [-1, 1]) g.fillRect(L + (k < 0 ? -110 : 3), 42, 107, 218);
      g.strokeStyle = '#ffffff30';
      g.lineWidth = 4;
      for (const k of [-1, 1]) {
        const x = L + (k < 0 ? -100 : 13);
        g.strokeRect(x, 54, 87, 84);
        g.strokeRect(x, 150, 87, 96);
        g.beginPath();
        g.arc(x + 43, 96, 24, 0, 7);
        g.stroke();
      }
      g.fillStyle = '#ffcf33';
      g.fillRect(L - 12, 138, 8, 26);
      g.fillRect(L + 6, 138, 8, 26);
      text('NO PARKING', L, 205, 26, '#fff3dcd0');
    }
    // chalk scoreboard
    const C = M + 268;
    g.fillStyle = o.dim ? '#1c2b2c' : '#2c4a42';
    g.fillRect(C - 62, 52, 124, 116);
    g.strokeStyle = '#7b5230';
    g.lineWidth = 7;
    g.strokeRect(C - 62, 52, 124, 116);
    text('SUNDAY', C, 79, 22, '#ffffffd0');
    text('RAVI 42', C, 108, 23, '#ffe9a8d0', -0.03);
    text('KUMAR 41', C, 135, 23, '#ffffffd0', 0.02);
    text('Kumar cheated!', C, 158, 15, '#ffb3a8d0', -0.02);
    // old posters, a corner peeling
    const poster = (x, y, a, bg, fg, t, u) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = bg;
      g.fillRect(-36, -50, 72, 100);
      g.fillStyle = fg;
      g.beginPath();
      g.arc(0, -12, 21, 0, 7);
      g.fill();
      g.fillStyle = bg;
      g.fillRect(-14, -17, 28, 6);
      text(t, 0, 28, 17, fg);
      text(u, 0, 43, 11, fg);
      g.fillStyle = o.base;
      g.beginPath();
      g.moveTo(37, -51);
      g.lineTo(12, -51);
      g.lineTo(37, -27);
      g.fill();
      g.restore();
    };
    poster(C + 112, 98, 0.05, '#e9b13c', '#7a2218', 'THALA', '100 DAYS');
    if (W > 1080) poster(C + 200, 104, -0.06, '#c4574f', '#fff3dc', 'MASS', 'HIT FILM');
    if (o.wet)
      for (let i = 0; i < 22; i++) {
        const x = (i / 22) * W + r() * 20;
        if (Math.abs(x - M) < 160) continue;
        g.fillStyle = '#2f353522';
        g.fillRect(x, 0, 6 + r() * 22, 60 + r() * 190);
      }
    if (o.dim) {
      g.fillStyle = '#1a1f4426';
      g.fillRect(0, 0, W, 260);
    }
  };

  // ---------- monsoon ----------
  // puddles mirror the two rows of houses and the sky by working out where the reflected line of sight lands: no second drawing
  const RIP = `
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 ring(vec2 p,float t){vec2 c=floor(p),f=fract(p)-.5;float k=h1(c),a=fract(t*.9+k);vec2 o=(vec2(h1(c+7.),h1(c+13.))-.5)*.5;
  vec2 d=f-o;float r=length(d);return d/max(r,.01)*sin((r-a*.45)*42.)*(1.-smoothstep(0.,.12,abs(r-a*.45)))*(1.-a);}`;
  function water(world) {
    const pos = [],
      e = [],
      ix = [];
    for (const q of PATCH) {
      if (q.t !== 'slick' && q.t !== 'puddle') continue;
      const k = pos.length / 3,
        n = 28,
        deep = q.t === 'puddle' ? 1 : 0;
      pos.push(q.x, 0.008, q.z);
      e.push(0, deep);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          r = q.r * (1.02 + 0.09 * Math.sin(a * 3 + q.x * 5) + 0.05 * Math.sin(a * 5 + q.z));
        pos.push(q.x + Math.cos(a) * r, 0.008, q.z + Math.sin(a) * r);
        e.push(1, deep);
        ix.push(k, k + 1 + ((i + 1) % n), k + 1 + i);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('e', new THREE.Float32BufferAttribute(e, 2));
    g.setIndex(ix);
    const u = {
        t: { value: 0 },
        hw: { value: HALF },
        roof: { value: ROOF },
        sky: { value: COL(0x94a8b3) },
        c: { value: ['#2fa79b', '#f2b134', '#e58a8f', '#7fb7d9', '#f0dcb4', '#a9cf8d', '#e9804f', '#b69bd0'].map((c) => COL(c)) },
      },
      m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          uniforms: u,
          vertexShader:
            'attribute vec2 e;varying vec2 k;varying vec3 w;void main(){k=e;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
          fragmentShader:
            'varying vec2 k;varying vec3 w;uniform float t,hw,roof;uniform vec3 sky;uniform vec3 c[8];' +
            RIP +
            `void main(){
  float D=distance(w,cameraPosition),near=1.-smoothstep(7.,17.,D);
  vec2 rp=(ring(w.xz*2.4,t)+ring(w.xz*3.3+5.,t*1.2))*near;
  vec3 I=normalize(w-cameraPosition),n=normalize(vec3(rp.x*.09,1.,rp.y*.09)),r=reflect(I,n);
  float s=r.x>0.?1.:-1.,d=(s*hw-w.x)/(abs(r.x)<.001?.001*s:r.x),y=r.y*d,z=w.z+r.z*d;
  float hz=-z/7.8+(s>0.?3.:0.),id=mod(floor(hz),8.),ie=mod(id+1.,8.);vec3 q=c[0],q2=c[0];
  for(int i=1;i<8;i++){if(float(i)==id)q=c[i];if(float(i)==ie)q2=c[i];}
  q=mix(q,q2,smoothstep(.8,1.,fract(hz)));q=mix(vec3(dot(q,vec3(.33))),q,.18)*.42;q=mix(q,vec3(.12,.1,.18),smoothstep(.55,.7,fract(z*.23))*smoothstep(.75,.4,abs(y-2.1))*near*.8);
  vec3 rf=mix(q,sky,smoothstep(roof-1.2,roof+1.2,y));
  float fr=mix(.34,.82,pow(1.-clamp(-I.y,0.,1.),2.2));
  vec3 base=mix(vec3(.17,.15,.13),vec3(.13,.12,.11),k.y);
  vec3 o=mix(base,rf,fr)+max(0.,rp.x+rp.y)*.12;
  float edge=1.-smoothstep(.8,1.,k.x);
  // one long glint of sky, and a dark wet rim soaking into the road
  o=mix(o,sky*1.08,.55*smoothstep(.16,.02,abs(k.x*sin(w.x*1.3+w.z*.7)-.28))*(1.-smoothstep(.55,.8,k.x)));
  o=mix(o,vec3(.1,.09,.1),smoothstep(.74,.9,k.x)*.75);
  gl_FragColor=vec4(o,edge*mix(.62,.93,k.y));
  #include <colorspace_fragment>
}`,
        }),
      );
    m.renderOrder = 4;
    m.frustumCulled = false;
    world.s.add(m);
    return u;
  }
  function umbrella(c, d) {
    const K = new Heap();
    K.add(new THREE.ConeGeometry(0.62, 0.26, 10), c, 0, 0.8, 0);
    K.add(new THREE.ConeGeometry(0.4, 0.2, 10), d, 0, 0.86, 0);
    K.cyl(0.013, 0.013, 1, '#3a2d3a', 0, 0.42, 0, 0, 0, 0, 6);
    return K.mesh();
  }
  function rainOn() {
    const scene = this.s,
      u = water(this),
      n = LITE ? 300 : 460,
      a = new Float32Array(n * 6),
      e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random(),
        y = Math.random(),
        z = Math.random();
      a.set([x, y, z, x, y, z], i * 6);
      e[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    // a box of rain that always sits in front of the camera
    const rain = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: u.t },
        vertexShader: `attribute float e;uniform float t;varying float a;void main(){vec3 B=vec3(11.,8.,17.),c=cameraPosition+vec3(0.,0.,viewMatrix[2][2]>0.?-9.:9.);
  vec3 p=position*B;p.y-=t*(8.5+fract(position.x*37.)*2.);p.x+=t*.5;p=mod(p-c+B*.5,B)-B*.5+c;p.y+=e*.3;p.x-=e*.018;
  float d=distance(p,cameraPosition);a=.3*smoothstep(1.4,3.5,d)*(1.-e*.8)*step(.02,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.9,.96,1.,a);\n#include <colorspace_fragment>\n}',
      }),
    );
    rain.frustumCulled = false;
    rain.renderOrder = 6;
    scene.add(rain);
    const sp = specks(
      LITE ? 90 : 150,
      (q, i) => q.set([Math.random(), Math.random(), Math.random(), Math.random()], i),
      'float k=t*2.1+q.x*9.,c=floor(k),f=fract(k);p=vec3((fract(sin((c+q.y*91.)*12.9)*437.5)*2.-1.)*hw,.02,3.-pow(fract(sin((c+q.z*57.)*78.2)*437.5),1.6)*42.);s=.05+.1*f;a=(1.-f)*.5;',
      'float d=length(c*vec2(1.,2.6));if(d>1.||d<.62)discard;gl_FragColor=vec4(.93,.97,1.,a);',
    );
    sp.renderOrder = 4;
    scene.add(sp);
    // uncle and the kids stay out with umbrellas up
    const U = umbrella('#2c2c38', '#4a4a5c'),
      K = umbrella('#e2503f', '#ffcf33');
    K.scale.set(1.5, 1, 1.5);
    scene.add(U, K);
    this.extra = (dt, t) => {
      u.t.value = sp.u.t.value = t % 600;
      if (!life) return;
      const p = life.uncle.root.position,
        a = life.kids[0].root.position,
        b = life.kids[1].root.position;
      U.position.set(p.x + 0.02, p.y + 0.42, p.z - 0.12);
      U.rotation.z = 0.12 + 0.02 * Math.sin(t * 1.7);
      K.position.set((a.x + b.x) / 2, a.y + 0.25, (a.z + b.z) / 2);
      K.rotation.x = 0.06 * Math.sin(t * 2.1);
    };
  }

  // ---------- night ----------
  const TUBES = [
      [-1, -5.5, 4.15],
      [1, -14.4, 3.95],
      [-1, -24.4, 4.05],
    ],
    // old orange street lamps on an arm: two on the poles, the rest on the walls further down. Side, how far out, height, along
    LAMPS = [
      [-1, HALF - 1.15, 6.9, -15.6],
      [1, HALF - 1.15, 6.9, -30.5],
      [-1, HALF - 0.95, 6.2, -42],
      [1, HALF - 0.95, 6.2, -52.5],
    ],
    SHOPZ = -0.7, // the little shop, right of the batter (js/gully.js)
    // how much lamp light reaches a spot
    warm = (x, y, z) => {
      let k = 0;
      for (const [s, a, h, b] of LAMPS) {
        const d = (x - s * a) ** 2 + ((y - h + 2.4) * 0.8) ** 2 + (z - b) ** 2;
        k += Math.exp(-d / 26);
      }
      return Math.min(k, 1);
    },
    lit = (z) => lerp(1, 0.42, smooth(-15, -44, z));
  function nightOn(still, frozen) {
    const scene = this.s,
      L = new Heap(),
      G = new Heap(),
      H2 = new Heap(),
      quad = new THREE.PlaneGeometry(1, 1),
      halo = (x, y, z, w, h, c, ry = 0) => G.add(quad, c, x, y, z, 0, ry, 0, w, h, 1, 0, [0, 0, 1, 1]),
      line = [];
    for (const [s, z, y] of TUBES) {
      L.box(0.05, 0.06, 1.25, '#f4fbff', s * (HALF - 0.16), y, z);
      halo(s * (HALF - 0.09), y - 0.5, z, 6.8, 5.6, '#667a90', (-s * Math.PI) / 2);
      halo(s * (HALF - 0.3), y, z, 1.9, 0.6, '#6f7f8f', (-s * Math.PI) / 2);
    }
    for (const [s, a, y, z] of LAMPS) {
      const arm = HALF - a - (z > -35 ? 0.28 : 0);
      H2.box(arm + 0.1, 0.05, 0.05, '#5d6070', s * (a + arm / 2), y + 0.16, z, 0, 0, s * 0.12);
      H2.box(0.62, 0.1, 0.24, '#767a8c', s * a, y + 0.1, z, 0, 0, s * 0.12);
      L.box(0.46, 0.07, 0.17, '#ffd894', s * a, y + 0.02, z, 0, 0, s * 0.12);
      halo(s * a, y - 0.02, z, 2.6, 2.6, '#b0712c');
      halo(s * a, y - 0.02, z, 0.95, 0.95, '#ffcf8a');
      halo(s * (HALF - 0.1), y - 1.9, z, 7.4, 7, '#7a4b1e', (-s * Math.PI) / 2);
    }
    // the shop's own bulb, hanging under its awning
    {
      const x = HALF - 0.62;
      H2.box(0.015, 0.34, 0.015, '#1b1a2c', x, 2.62, SHOPZ);
      L.add(new THREE.SphereGeometry(0.065, 10, 8), '#fff0c0', x, 2.42, SHOPZ);
      halo(x, 2.42, SHOPZ, 1.5, 1.5, '#c98a3c');
      halo(HALF - 0.14, 1.7, SHOPZ, 4.2, 3.4, '#8f5a22', -Math.PI / 2);
    }
    still(H2.mesh());
    // warm light spilling out round the lit windows
    WINDOWS.forEach((q, i) => {
      if (i % 3 === 1) halo(q.s * (HALF - 0.12), q.y - 0.25, q.z, 4.6, 3.8, '#c98440', (-q.s * Math.PI) / 2);
    });
    // strings of bulbs, wall to wall
    let k = 0;
    for (let z = -17.2; z > -36; z -= 6.2) {
      // none nearer: it would hang across the bowler's view from above
      const s = k % 2 ? 1 : -1;
      for (let i = 0; i <= 10; i++) {
        const q = i / 10,
          x = s * lerp(-HALF, HALF, q),
          y = 6.5 - Math.sin(q * Math.PI) * 0.75,
          zz = z - q * 3,
          c = ['#ffd27a', '#ff9a6b', '#ffe9a8', '#9fe0c8'][(i + k) % 4];
        line.push([x, y + 0.07, zz, i]);
        if (i && i < 10) {
          L.add(new THREE.IcosahedronGeometry(0.055, 0), c, x, y, zz);
          halo(x, y, zz, 0.62, 0.62, new THREE.Color(c).multiplyScalar(0.42).getStyle());
        }
      }
      k++;
    }
    const w = new Heap();
    for (let i = 1; i < line.length; i++) {
      const [x, y, z, n] = line[i],
        [a, b, c] = line[i - 1];
      if (n) w.add(new THREE.TubeGeometry(new THREE.LineCurve3(V(a, b, c), V(x, y, z)), 1, 0.01, 3), '#14122a');
    }
    frozen(w.mesh()).castShadow = false;
    const lamps = new THREE.Mesh(L.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })),
      glow = new THREE.Mesh(
        G.geo(undefined, 1),
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          map: glowTex(),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
    glow.renderOrder = 4;
    frozen(lamps);
    frozen(glow);
    // the moon is a real shape in the painted sky's glow, so its edge stays sharp
    {
      const M = new Heap(),
        a = 0.79 * 2 * Math.PI,
        b = 0.365 * Math.PI,
        dot = (q, c, x, y, z) => M.add(new THREE.CircleGeometry(q, 40), c, x, y, z);
      dot(7.4, '#fff3cf', 0, 0, 0);
      dot(1.5, '#efdcae', -2.6, 2.2, 0.3);
      dot(0.9, '#efdcae', 2.4, 3.1, 0.3);
      dot(2, '#efdcae', 2, -2.4, 0.3);
      const m = new THREE.Mesh(M.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
      m.position.set(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)).multiplyScalar(168);
      m.lookAt(0, 0, 0);
      m.renderOrder = 4;
      frozen(m);
    }
    // neighbours on the steps, one mesh, up on their feet for a boundary
    const N = new Heap(),
      orb = (r, c, x, y, z, sy = 1) => N.add(new THREE.SphereGeometry(r, 10, 7), c, x, y, z, 0, 0, 0, 1, sy, 1);
    for (const b of BOXES)
      if (b.t === 'folk')
        [
          ['#e58a8f', '#7a4a86', '#8a5535', '#1f1722'],
          ['#fff8ec', '#3f7fb0', '#7b4a2e', '#ddd6cc'],
        ].forEach(([top, bottom, skin, hair], i) => {
          const z = b.z + (i ? 0.34 : -0.34),
            x = b.x,
            d = -Math.sign(b.x),
            y = 0.36;
          orb(0.19, bottom, x, y + 0.06, z, 0.8);
          orb(0.19, top, x, y + 0.34, z, 1.25);
          orb(0.145, skin, x + d * 0.02, y + 0.74, z, 1.08);
          orb(0.15, hair, x - d * 0.03, y + 0.78, z, 1);
          for (const e of [-1, 1]) {
            N.box(0.34, 0.13, 0.13, bottom, x + d * 0.2, y + 0.06, z + e * 0.1);
            N.box(0.1, 0.36, 0.1, skin, x + d * 0.36, y - 0.16, z + e * 0.1);
            N.box(0.3, 0.08, 0.08, top, x + d * 0.12, y + 0.34, z + e * 0.2, 0, 0, -d * 0.5);
            N.add(new THREE.SphereGeometry(0.026, 6, 5), '#ffffff', x + d * 0.155, y + 0.76, z + e * 0.05);
            N.add(new THREE.SphereGeometry(0.015, 6, 5), '#1b1430', x + d * 0.178, y + 0.76, z + e * 0.05);
          }
        });
    const folk = N.mesh();
    scene.add(ink(folk));
    const moth = specks(
      15,
      (q, i, n) => {
        const [s, z, y] = TUBES[n % 3];
        q.set([s * (HALF - 0.55), y, z, Math.random() * 60], i);
      },
      'float f=t*2.6+q.w;p=q.xyz+vec3(sin(f*1.7+q.w)*.42,sin(f*2.3)*.34+sin(f*.7)*.2,cos(f*1.3)*.75);s=.017+.011*abs(sin(f*13.));a=.7;',
      'float d=max(abs(c.x)*.7+abs(c.y),abs(c.y)*1.3);if(d>1.)discard;gl_FragColor=vec4(.95,.92,.8,a);',
    );
    scene.add(moth);
    // light in the windows: a television here and there, warm lamps, some asleep
    const kind = WINDOWS.map((q, i) => (i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0)),
      col = COL(0),
      base = [this.art.hemi[2], this.art.sun[1]];
    let was = null;
    this.cut = 0;
    this.extra = (dt, t) => {
      moth.u.t.value = t % 600;
      const blink = this.cut > 0 && this.cut < 0.35 && Math.sin(this.cut * 60) > 0, // the tube light catches before it stays on
        off = this.cut > 0 && !blink;
      if (this.cut > 0) this.cut -= dt;
      if (off !== was) {
        was = off;
        if (this.hemi) {
          this.hemi.intensity = base[0] * (off ? 0.55 : 1);
          this.sun.intensity = base[1] * (off ? 0.12 : 1);
        }
        lamps.visible = glow.visible = moth.visible = !off;
      }
      for (let i = 0; i < kind.length; i++) {
        const f = 0.75 + 0.25 * Math.sin(t * (3 + (i % 4)) + i) * Math.sin(t * 7.3 + i * 2);
        if (off || !kind[i]) col.setRGB(0.05, 0.06, 0.13);
        else if (kind[i] === 1) col.setRGB(1.25, 0.78, 0.32);
        else col.setRGB(0.42 * f, 0.72 * f, 1.3 * f);
        this.panes.setColorAt(i, col);
      }
      this.panes.instanceColor.needsUpdate = true;
      const j = life ? life.kids[0].up : 0;
      folk.position.y = j > 0 ? Math.abs(Math.sin(t * 8)) * 0.16 : 0;
    };
    this.extra(0, 0);
  }

  return {
    backWall,
    street: {},
    terrace: {
      bg: 0xa9d6e6,
      fog: [0xf3d9b4, 60, 190],
      hemi: [0xccd6ff, 0xe6ae80, 1.55],
      sun: [0xffd79a, 2.9],
      build(...a) {
        rooftop.apply(this, a); // js/terrace.js
      },
      floor(g, w, h, X, Z, px, sx, sz, r) {
        // baked clay tiles, some patched with lime
        g.fillStyle = '#c98f70';
        g.fillRect(0, 0, w, h);
        const s = 0.46;
        for (let z = ENDZ; z < BACKZ; z += s)
          for (let x = -HALF; x < HALF; x += s) {
            const k = r();
            if (Z(z) < -40 || Z(z) > h + 40) continue;
            g.fillStyle = k < 0.07 ? '#dcb79a' : k < 0.4 ? '#c4886a' : k < 0.75 ? '#cd9576' : '#bf8264';
            g.fillRect(X(x) + 1.5 * px, Z(z) + 1.5 * px, s * sx - 3 * px, s * sz - 3 * px);
          }
        for (let i = 0; i < 30; i++) {
          const x = X((r() * 2 - 1) * HALF),
            y = Z(ENDZ + r() * (BACKZ - ENDZ));
          g.fillStyle = i % 2 ? '#f3ead41c' : '#7a4a3820';
          g.beginPath();
          g.ellipse(x, y, (0.5 + r()) * sx, (0.4 + r() * 1.2) * sz, 0, 0, 7);
          g.fill();
        }
      },
    },
    monsoon: {
      bg: 0x8d9fa9,
      fog: [0x9fb0b8, 26, 105],
      hemi: [0xdbe6ec, 0x9a9184, 2.35],
      sun: [0xe6eef2, 0.55],
      from: [5, 27, 12],
      crows: false,
      sky(g, w, h) {
        const k = g.createLinearGradient(0, 0, 0, h),
          r = rngOf(4);
        k.addColorStop(0, '#54646f');
        k.addColorStop(0.36, '#7f919b');
        k.addColorStop(0.5, '#a9b8bd');
        k.addColorStop(1, '#a9b8bd');
        g.fillStyle = k;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 46; i++) {
          const x = r() * w,
            y = h * (0.05 + r() * 0.36),
            s = 26 + r() * 44;
          g.fillStyle = ['#5f707b70', '#6d7e8870', '#8798a160'][i % 3];
          for (let j = 0; j < 5; j++) {
            g.beginPath();
            g.ellipse(x + (j - 2) * s * 0.8, y - Math.sin((j / 4) * 3.14) * s * 0.4, s, s * 0.5, 0, 0, 7);
            g.fill();
          }
        }
      },
      road(g, w, h, X, Z, px, sx, sz) {
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = '#7f858e';
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'source-over';
        // damp around the puddles, water running down the drains
        for (const q of PATCH)
          if (q.t === 'puddle' || q.t === 'slick') {
            g.fillStyle = '#2f343c30';
            for (const k of [1.4, 1.2]) {
              g.beginPath();
              g.ellipse(X(q.x), Z(q.z), q.r * k * sx, q.r * k * sz, 0, 0, 7);
              g.fill();
            }
          }
        g.fillStyle = '#7f95a080';
        g.fillRect(0, 0, 0.3 * sx, h);
        g.fillRect(w - 0.3 * sx, 0, 0.3 * sx, h);
      },
      shade(H) {
        // corrugated tin over the doors and windows; the ball drums on it
        for (const [s, z, d, c] of TIN) {
          const n = Math.round(d / 0.2);
          for (let i = 0; i < n; i++)
            H.box(
              0.66,
              0.035,
              0.2,
              i % 2 ? c : '#d3dade',
              s * (HALF - 0.27),
              3.15 + (i % 2) * 0.02,
              z - d / 2 + (i + 0.5) * 0.2,
              0,
              0,
              s * 0.42,
            );
          for (const k of [-1, 1])
            H.box(0.5, 0.04, 0.04, '#6d5a4a', s * (HALF - 0.22), 2.98, z + (k * d) / 2 - k * 0.2, 0, 0, s * 0.42);
        }
      },
      add: rainOn,
    },
    night: {
      bg: 0x10142e,
      fog: [0x10142e, 34, 120],
      hemi: [0xa3aeea, 0x64506e, 1.42],
      sun: [0xdfe6ff, 0.86],
      from: [5, 27, 12], // high moon: the houses' shadow stays along the wall instead of cutting the road in half
      signs: 0x8a86a0,
      crows: false,
      glow: true,
      sky(g, w, h) {
        const k = g.createLinearGradient(0, 0, 0, h),
          r = rngOf(9);
        k.addColorStop(0, '#0b0f2a');
        k.addColorStop(0.35, '#171d45');
        k.addColorStop(0.5, '#3a2f5c');
        k.addColorStop(1, '#3a2f5c');
        g.fillStyle = k;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
          g.fillStyle = `rgba(255,250,230,${0.15 + r() * 0.4})`;
          const s = 1;
          g.fillRect(r() * w, r() * h * 0.46, s, s);
        }
        // the glow runs over the edge of the picture and comes back in on the other side
        for (const x of [w * 0.79, w * -0.21]) {
          const y = h * 0.365,
            q = g.createRadialGradient(x, y, 6, x, y, 60);
          q.addColorStop(0, '#fff3cf50');
          q.addColorStop(0.4, '#fff3cf1c');
          q.addColorStop(1, '#fff3cf00');
          g.fillStyle = q;
          g.fillRect(x - 60, y - 60, 120, 120);
        }
      },
      road(g, w, h, X, Z, px, sx, sz) {
        g.globalCompositeOperation = 'multiply';
        const k = g.createLinearGradient(0, Z(BACKZ), 0, Z(ENDZ));
        for (let i = 0; i <= 12; i++) {
          const v = Math.round(lit(lerp(BACKZ, ENDZ, i / 12)) * 235);
          k.addColorStop(i / 12, `rgb(${(v * 0.86) | 0},${(v * 0.88) | 0},${Math.min(255, v + 22)})`);
        }
        g.fillStyle = k;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'lighter';
        // pools under the tube lights
        for (const [s, z] of TUBES) {
          g.save();
          g.translate(X(s * (HALF - 1.4)), Z(z));
          g.scale(sx * 4.4, sz * 4.6);
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          q.addColorStop(0, '#54586a');
          q.addColorStop(1, '#00000000');
          g.fillStyle = q;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        }
        // orange pools under the street lamps, and one in front of the shop
        for (const [x, z, a, b, c] of [...LAMPS.map(([s, a, , z]) => [s * (a - 0.5), z, 5.4, 6.6, '#b87430']), [HALF - 1, SHOPZ, 2.6, 2.6, '#7a4c1e']]) {
          g.save();
          g.translate(X(x), Z(z));
          g.scale(sx * a, sz * b);
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          q.addColorStop(0, c);
          q.addColorStop(0.45, c + '88');
          q.addColorStop(1, c + '00');
          g.fillStyle = q;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        }
        // and warm patches under the lit ground floor windows
        WINDOWS.forEach((v, i) => {
          if (i % 3 !== 1 || v.y > 3) return;
          g.save();
          g.translate(X(v.s * (HALF - 1)), Z(v.z));
          g.scale(sx * 2.6, sz * 2.2);
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          q.addColorStop(0, '#8a5a22');
          q.addColorStop(1, '#00000000');
          g.fillStyle = q;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        });
        g.globalCompositeOperation = 'source-over';
      },
      shade(H, B, W, L) {
        for (const [K, m] of [
          [H, 1],
          [W, 1],
          [B, 0.3],
          [L, 0.3],
        ])
          for (let i = 0; i < K.c.length; i += 3) {
            const k = lit(K.p[i + 2]) * m * (1 - 0.45 * smooth(3, 8, K.p[i + 1])),
              o = m < 1 ? 0 : warm(K.p[i], K.p[i + 1], K.p[i + 2]);
            K.c[i] *= k * 0.86 + o * 0.75;
            K.c[i + 1] *= k * 0.88 + o * 0.42;
            K.c[i + 2] *= Math.min(1.1, k * 1.08 + 0.03);
          }
      },
      add: nightOn,
    },
  };
})();
// tin roofs in the monsoon: side, middle, length, colour. The strip of wall at that height sounds like tin
const TIN = [
    [-1, -9, 3.2, '#8fa3ad'],
    [1, -7.5, 3.2, '#b56a4a'],
    [-1, -18, 2.6, '#6f8f9c'],
    [1, -21, 2.8, '#8fa3ad'],
    [-1, -29, 3, '#b56a4a'],
    [1, -33, 3, '#6f8f9c'],
    [-1, -40, 2.8, '#8fa3ad'],
  ],
  onTin = (e) =>
    PLACE.id === 'monsoon' && Math.abs(e.y - 3.15) < 0.4 && TIN.some(([s, z, d]) => s * e.x > 0 && Math.abs(e.z - z) < d / 2);
