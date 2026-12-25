// Best of 3, the running score between the same two friends, and the cup.
const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);

// One series. The host's copy is sent with every toss ('cfg'), so the two screens cannot drift apart.
class Series {
  constructor() {
    this.begin(1);
  }
  begin(n) {
    this.n = n === 3 ? 3 : 1;
    this.w = [0, 0];
    this.call = null; // who calls the next toss: whoever lost the last match
  }
  get played() {
    return this.w[0] + this.w[1];
  }
  get done() {
    return this.n === 1 ? this.played > 0 : Math.max(...this.w) > 1;
  }
  // before each toss: carry on, or start again if the last series is finished
  roll(n) {
    if (!this.done) return;
    const c = this.call;
    this.begin(n);
    if (this.n > 1) this.call = c;
  }
  end(w) {
    this.w[w]++;
    this.call = this.n > 1 ? 1 - w : null;
  }
  wire() {
    return { b: this.n, w: this.w };
  }
  take(m) {
    this.begin(m.b);
    if (this.n > 1 && Array.isArray(m.w)) this.w = [whole(m.w[0], 1), whole(m.w[1], 1)];
  }
  // for the scoreboard, from my side
  short(me) {
    if (this.n === 1) return '';
    const a = this.w[me],
      b = this.w[1 - me];
    return !this.played ? 'Best of 3' : a === b ? `Series: ${a}-${b}` : `Series: ${a}-${b} ${a > b ? 'up' : 'down'}`;
  }
  long(names) {
    return `${names[0]} ${this.w[0]}, ${names[1]} ${this.w[1]}`;
  }
  get next() {
    return this.n === 1 ? 'Play again' : this.done ? 'New series' : 'Match ' + (this.played + 1);
  }
}

// Wins are kept in each browser, under the other browser's random id, always as [mine, theirs].
// When two friends meet, each number becomes the higher of the two copies. The copies can only differ by matches one side
// missed, so nothing is lost and nothing is added twice. A match is counted once, by its seed, the moment it is won.
class Rivals {
  constructor() {
    const ok = (s) => typeof s === 'string' && /^[a-z0-9]{16}$/.test(s);
    this.ok = ok;
    let id = null;
    try {
      id = localStorage.gullyId;
    } catch (e) {}
    if (!ok(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => (v % 36).toString(36)).join('');
      this.put('gullyId', id);
    }
    this.id = id;
    this.meet();
  }
  put(k, v) {
    try {
      localStorage[k] = v;
    } catch (e) {}
  }
  read(k) {
    try {
      const o = JSON.parse(localStorage[k] || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) {
      return {};
    }
  }
  // a new connection: nobody known yet
  meet(cpu) {
    this.foe = null;
    this.synced = false;
    this.rec = cpu ? this.clean(this.read('gullyCpu')) : null;
    this.cpu = !!cpu;
    this.fresh = [false, false];
  }
  clean(o) {
    o = o && typeof o === 'object' ? o : {};
    const two = (v, m) => (Array.isArray(v) ? [whole(v[0], m), whole(v[1], m)] : [0, 0]),
      c = Number.isFinite(o.c) ? clamp(Math.trunc(o.c), -9999, 9999) : 0;
    const w = two(o.w, 9999),
      r = two(o.r, 9999);
    return {
      n: typeof o.n === 'string' ? cleanName(o.n, '') : '',
      w, // wins
      h: two(o.h, 999), // highest score
      r: [Math.min(r[0], w[0]), Math.min(r[1], w[1])], // most wins in a row
      c: clamp(c, -w[1], w[0]), // wins in a row right now: above 0 mine, below 0 theirs
      l: Array.isArray(o.l) ? o.l.filter(Number.isInteger).slice(-6) : [], // last matches counted
      t: whole(o.t, 1e14),
    };
  }
  hello() {
    return { k: 'id', id: this.id, f: !Object.keys(this.read('gullyVs')).length };
  }
  // their id has arrived. Returns our copy of the score, to send back
  know(m, name) {
    if (this.foe || this.cpu || !this.ok(m.id) || m.id === this.id) return null;
    const all = this.read('gullyVs'),
      nm = (s) => String(s || '').toLowerCase();
    let key = m.id;
    if (all[key] && this.ok(all[key].to)) key = all[key].to;
    // a friend on a new phone, or who cleared their browser, has no history at all: match them by name if only one friend fits
    if (!all[key] && m.f === true && !/^(player|guest|host)$/i.test(name)) {
      const L = Object.keys(all).filter((k) => this.ok(k) && !all[k].to && nm(all[k].n) === nm(name));
      if (L.length === 1) {
        all[key] = { to: L[0] };
        key = L[0];
        this.put('gullyVs', JSON.stringify(all));
      }
    }
    this.foe = key;
    this.rec = this.clean(all[key]);
    this.rec.n = name;
    return { k: 'vs', ...this.rec, n: undefined };
  }
  // their copy of the score. Only once per connection, before anything new is counted
  merge(m, host) {
    if (!this.foe || this.synced) return;
    this.synced = true;
    const a = this.rec,
      b = this.clean(m),
      sw = (v) => [v[1], v[0]],
      top = (x, y) => [Math.max(x[0], y[0]), Math.max(x[1], y[1])],
      na = a.w[0] + a.w[1],
      nb = b.w[0] + b.w[1];
    if (nb > na || (nb === na && !host)) a.c = -b.c || 0;
    a.w = top(a.w, sw(b.w));
    a.h = top(a.h, sw(b.h));
    a.r = top(a.r, sw(b.r));
    a.l = [...new Set([...a.l, ...b.l])].slice(-6);
    if (a.w[0] + a.w[1]) this.save();
  }
  save() {
    this.rec.t = Date.now();
    if (this.cpu) {
      this.put('gullyCpu', JSON.stringify(this.rec));
      return;
    }
    const all = this.read('gullyVs');
    all[this.foe] = this.rec;
    this.put('gullyVs', JSON.stringify(all));
  }
  // w: 0 I won, 1 they won. best: [my score, theirs]. mid: this match's seed
  count(w, best, mid) {
    const R = this.rec;
    if (!R || (!this.cpu && !this.foe) || R.l.includes(mid)) return;
    this.synced = true;
    const old = R.w[0] + R.w[1];
    this.fresh = [0, 1].map((i) => old > 0 && best[i] > R.h[i]);
    R.w[w]++;
    R.c = w ? Math.min(R.c, 0) - 1 : Math.max(R.c, 0) + 1;
    R.r[w] = Math.max(R.r[w], Math.abs(R.c));
    R.h = [0, 1].map((i) => Math.max(R.h[i], whole(best[i], 999)));
    R.l = [...R.l, mid].slice(-6);
    this.save();
  }
  // names: [mine, theirs]
  line(names) {
    const R = this.rec;
    if (!R) return '';
    const [a, b] = R.w;
    if (!a && !b) return '';
    if (a === b) return `Level at ${a}-${b}`;
    const n = names[a > b ? 0 : 1];
    return `${n} ${n === 'You' ? 'lead' : 'leads'} ${Math.max(a, b)}-${Math.min(a, b)}`;
  }
  bests(names) {
    const R = this.rec;
    if (!R || !(R.w[0] + R.w[1])) return '';
    const i = R.r[1] > R.r[0] ? 1 : 0,
      n = R.r[i],
      f = this.fresh;
    return (
      `Top scores: ${names[0]} ${R.h[0]}${f[0] ? ' (new)' : ''}, ${names[1]} ${R.h[1]}${f[1] ? ' (new)' : ''}` +
      (n > 1 ? `\nBest run: ${R.r[0] === R.r[1] ? 'both' : names[i]}, ${n} wins` : '')
    );
  }
}

// Funny awards for the result card, from what happened in the match. Worked out from the ball results both screens share, so
// both show the same ones.
class Awards {
  constructor() {
    this.reset();
  }
  reset() {
    this.was = null;
    this.n = [0, 1].map(() => ({ glass: 0, roof: 0, caught: 0, away: 0, six: 0, four: 0, x2: 0, ranOut: 0, ran: 0, dot: 0, wide: 0, bowled: 0 }));
  }
  // b: who batted, r: the ball's result
  ball(b, r) {
    const B = this.n[b],
      O = this.n[1 - b],
      wall = r.how === 'over the wall' || r.how === 'boundary';
    this.was = this.n.map((o) => ({ ...o }));
    if (r.wide) O.wide++;
    else if (r.how === 'broke a window') B.glass++;
    else if (r.how === 'on the roof') B.roof++;
    else if (r.how === 'run out') B.ranOut++;
    else if (r.how === 'bowled' || r.how === 'played on') O.bowled++;
    else if (!r.out) {
      if (r.dbl) B.x2++;
      if (wall) r.runs === 6 || r.runs === 12 ? B.six++ : B.four++;
      else if (r.runs) B.ran += r.runs;
      else B.dot++;
    }
  }
  // a trial ball never happened
  undo() {
    if (this.was) this.n = this.was;
    this.was = null;
  }
  chase(b, caught) {
    this.n[b][caught ? 'caught' : 'away']++;
  }
  // at most two, for different players when there is a choice
  line(names) {
    const L = [];
    for (const [k, min, t] of [
      ['caught', 1, "Aunty's favourite"],
      ['glass', 1, 'Window breaker'],
      ['away', 1, 'Escape artist'],
      ['roof', 1, 'Roof ball collector'],
      ['x2', 1, 'Sharp shooter'],
      ['six', 2, 'Six machine'],
      ['bowled', 2, 'Stump hunter'],
      ['ranOut', 1, 'One run too many'],
      ['ran', 4, 'Quickest slippers'],
      ['wide', 2, 'Most generous bowler'],
      ['four', 2, 'Wall painter'],
      ['dot', 3, 'Very patient'],
    ]) {
      const a = this.n[0][k],
        b = this.n[1][k];
      if (a !== b && Math.max(a, b) >= min) L.push([a > b ? 0 : 1, t]);
    }
    const f = L[0],
      s = f && (L.find((q) => q[0] !== f[0]) || L[1]);
    return [f, s]
      .filter(Boolean)
      .map(([i, t]) => `${t}: ${names[i]}`)
      .join('. ');
  }
}

// the cup the series winner lifts: one shape plus its outline, only drawn in that scene
function makeCup() {
  const H = new Heap(),
    Y = 0xffc933,
    D = 0xe09a1f;
  H.cyl(0.13, 0.15, 0.08, 0x3a2350, 0, 0.04, 0, 0, 0, 0, 14);
  H.cyl(0.05, 0.1, 0.06, D, 0, 0.11, 0, 0, 0, 0, 12);
  H.cyl(0.03, 0.035, 0.1, Y, 0, 0.18, 0, 0, 0, 0, 10);
  H.add(
    new THREE.LatheGeometry(
      [
        [0.02, 0.21],
        [0.1, 0.24],
        [0.155, 0.33],
        [0.175, 0.47],
        [0.19, 0.5],
        [0.165, 0.5],
        [0.14, 0.36],
        [0, 0.27],
      ].map((p) => new THREE.Vector2(...p)),
      18,
    ),
    Y,
  );
  for (const s of [-1, 1]) H.add(new THREE.TorusGeometry(0.085, 0.017, 6, 14), D, s * 0.2, 0.38, 0, 0, 0, 0, 0.85, 1.1, 1);
  H.add(new THREE.OctahedronGeometry(0.06), 0xc7432e, 0, 0.39, 0.165, 0, 0, 0, 1, 1.2, 0.4);
  const m = ink(H.mesh());
  m.visible = false;
  return m;
}
