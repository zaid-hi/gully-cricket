// 2v2: who does what on each ball, calling runs together, players leaving and coming back, cameras and names.
// T2 is null outside a 2v2 room, and then every helper below gives the same answer 1v1 and solo always had.
// Seats 0 and 1 are the red team, 2 and 3 the teal team. `me` stays the side (0 or 1); T2.my is the seat.
let T2 = null;
const TEAMS = ['Red team', 'Teal team'];

// ---------- questions the rest of the game asks ----------
const bats = () => !!G1 && batSide() === me, // my side is batting
  iBowl = () => (T2 ? T2.is('bo') : !iBat()),
  catches = () => (T2 ? T2.mine(T2.catcher()) : !iBat()), // I play the fielding: catches and throws
  decides = () => (T2 ? T2.decides() : solo || iBat()), // this browser settles the ball
  cpuBats = () => (T2 ? T2.plays(T2.R.st) : solo && !iBat()), // this browser swings for a computer
  cpuBowls = () => (T2 ? T2.plays(T2.R.bo) : solo && iBat()),
  cpuCatch = () => (T2 ? !T2.human(T2.catcher()) : solo && iBat()),
  chooses = () => (T2 ? T2.mine(T2.trialBy()) : iBat()), // I may call the trial ball
  cpuTrial = () => (T2 ? T2.plays(T2.trialBy()) : solo && !iBat()),
  leads = (side) => (T2 ? T2.mine(T2.cap(side)) : side === me), // I call the toss for that side
  who = (side) => (T2 ? T2.name(T2.cap(side)) : names[side]),
  lv = () => (T2 ? T2.lv : level),
  easy = () => (T2 ? !T2.human(T2.R.bo) : solo) && lv() === 0,
  waits = () => (T2 ? T2.waits() : paused || away || foeHold),
  mySlot = () => (T2 ? T2.my : me),
  // round trip in ms that has to be hidden. 'rate': waiting for the striker, 'catch': the striker waiting for the fielder
  lagOf = (w) => (T2 ? T2.lag(w) : net.ping);

// ---------- messages ----------
// each kind is copied field by field; anything odd makes the whole message disappear
const fin = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : null),
  int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null),
  vec = (o, m) => {
    const x = fin(o && o.x, -m, m),
      y = fin(o && o.y, -m, m),
      z = fin(o && o.z, -m, m);
    return x === null || y === null || z === null ? null : { x, y, z };
  },
  STEPS = 20000,
  CLEAN = {
    run: (m) => Object.hasOwn(FIELDS, m.f) && { f: m.f, s: m.s ? 1 : 0 },
    fld: (m) => Object.hasOwn(FIELDS, m.f) && { f: m.f },
    del: (m) => num(m.d, 'tx', 'tz', 'pace', 'curl', 'spin', 'seed') && { d: cleanBall(m.d) },
    sw: (m) =>
      num(m.s, 'x', 'y', 't') && {
        s: { x: clamp(m.s.x, -1.3, 1.3), y: clamp(m.s.y, 0, 1.8), t: clamp(m.s.t, 0, 9), loft: !!m.s.loft, steer: fin(m.s.steer, -1.3, 1.3) || 0, h: fin(m.s.h, 0, 0.1) || 0 },
      },
    meet: (m) => {
      const n = int(m.n, 0, STEPS);
      if (n === null) return null;
      if (!m.h) return { n, h: null };
      const v = vec(m.h.v, 60),
        w = vec(m.h.w, 2000),
        p = vec(m.h.p, 9),
        h = m.h;
      return (
        v && w && p && {
          n,
          h: { v, w, p, block: !!h.block, edge: !!h.edge, q: fin(h.q, 0, 1) || 0, te: fin(h.te, -1, 1) || 0, u: fin(h.u, -1, 1) || 0, speed: fin(h.speed, 0, 60) || 0 },
        }
      );
    },
    go: (m) => int(m.n, 0, STEPS) !== null && { n: m.n, h: fin(m.h, 0, 1.6) || 0 },
    done: (m) =>
      m.r &&
      int(m.i, 0, 1e5) !== null && {
        i: m.i,
        r: { runs: int(m.r.runs, 0, 12) || 0, dbl: !!m.r.dbl, out: !!m.r.out, wide: !!m.r.wide, how: String(m.r.how).slice(0, 20), sw: m.r.sw ? 1 : 0 },
      },
    grab: (m) => iv(m),
    end: (m) => iv(m),
    held: (m) => iv(m) && int(m.n, 0, STEPS) !== null && { ...iv(m), n: m.n },
    thrown: (m) => iv(m) && int(m.n, 0, STEPS) !== null && { ...iv(m), n: m.n },
    lead: (m) => fin(m.v, 0, 1) !== null && { v: clamp(m.v, 0, 1) },
    cend: (m) => ({ c: !!m.c }),
    trial: (m) => ({ y: !!m.y }),
    rc: (m) => ({ v: m.v ? 1 : 0 }),
    tap: () => ({}),
    call: (m) => (m.c === 'H' || m.c === 'T') && { c: m.c },
    pick: (m) => (m.c === 'bat' || m.c === 'bowl') && { c: m.c },
    hold: (m) => ({ v: !!m.v }),
    tn: (m) => int(m.i, 0, 7) !== null && { i: m.i },
    rdy: (m) => int(m.i, 0, 1e5) !== null && { i: m.i, r: int(m.r, 0, 9999) || 0, w: int(m.w, 0, 9) || 0 },
    again: () => ({}),
    sit: (m) => int(m.s, 0, 3) !== null && { s: m.s },
    sub: (m) => int(m.s, 0, 3) !== null && { s: m.s },
  },
  iv = (m) => int(m.i, 0, 1e5) !== null && int(m.v, 0, 2) !== null && { i: m.i, v: m.v },
  // who may send what: the job a player has on this ball. Everything here also carries the ball's number (b)
  JOB = {
    run: 'bo', del: 'bo', fld: 'ca', grab: 'ca', end: 'ca', sw: 'st', go: 'st', meet: 'st', done: 'st', held: 'st', thrown: 'st',
    lead: 'st', cend: 'st', trial: 'tr', tap: 'ru', rc: 'xx',
  };

class Team {
  constructor(host) {
    this.host = host;
    this.hostSeat = 0;
    this.my = 0;
    // st 0: computer, 1: a person playing, 2: a person who is away or waiting to come in, the computer plays for them
    this.seats = [0, 1, 2, 3].map(() => ({ n: '', st: 0 }));
    this.hold = [false, false, false, false];
    this.heldAt = [0, 0, 0, 0];
    this.rdy = [-1, -1, -1, -1];
    this.sum = [];
    this.ping = [0, 0, 0, 0];
    this.ag = [];
    this.was = {};
    this.g = 0; // 0 lobby, 1 match on, 2 between matches
    this.out = false; // my page is not in the match right now and waits to be let in
    this.R = { st: 0, ru: 1, bo: 2, fi: 3 };
    this.on = this.nx = 0;
    this.lv = level;
    this.o = overs;
    this.best = best;
    this.place = '';
    this.note = '';
    this.C = this.U = null;
    this.hush = 0;
    this.hq = [];
    this.role = '';
    this.capT = 0;
    const X = [
      { shirt: 0xe2503f, num: 11, pant: 0x2b3a67, skin: 0x7b4a2e, flat: 1, thick: 0.018, beard: 'stubble', fat: 0.3, bulk: 1.12, face: { w: 1.04, l: 1.06, j: 0.35, nose: [1.2, 1.1], brow: 1.3 } },
      { shirt: 0x1f8f95, num: 33, pant: 0x5a4030, skin: 0xb07a50, cap: 0xf2b134, glasses: 1, fat: -0.6, bulk: 0.92, face: { w: 0.92, l: 1.1, j: 1.1, nose: [0.9, 1.25] } },
    ];
    // made once, then kept for the next room
    Team.kit ||= { a: new Person(scene, X[0]), b: new Person(scene, X[1]), bat: makeBat(), c: [...batter], m: men[0] };
    const K = Team.kit;
    K.bat.scale.set(1.5, 1, 1.15);
    if (!K.bat.parent) scene.add(K.bat);
    this.bat = K.bat;
    this.bat.visible = false;
    this.body = [K.c[0], K.a, K.c[1], K.b];
    this.spare = K.m;
    this.tags = [0, 1, 2, 3].map(() => {
      const e = document.createElement('p');
      e.className = 'nm4';
      e.hidden = true;
      document.body.append(e);
      return e;
    });
    document.body.classList.add('two');
    this.stand();
  }
  quit() {
    T2 = null;
    batter[0] = this.body[0];
    batter[1] = this.body[2];
    men[0] = this.spare;
    this.body[1].g.visible = this.body[3].g.visible = this.bat.visible = false;
    this.spare.g.visible = this.body[0].g.visible = this.body[2].g.visible = true;
    for (const e of this.tags) e.remove();
    clearInterval(this.tick0);
    if (this.wk) this.wk.terminate();
    document.body.classList.remove('two', 'setf');
    for (const i of ['#ask2', '#sub2', '#tolob', '#on']) show(i, false);
    Lobby.draw(null);
  }

  // ---------- people and jobs ----------
  human(s) {
    return this.seats[s].st === 1;
  }
  mine(s) {
    return s === this.my && this.human(s) && !this.out;
  }
  is(r) {
    return !!G1 && this.mine(this.R[r]);
  }
  // the host's browser plays for every computer
  plays(s) {
    return !!G1 && this.host && !this.human(s);
  }
  decides() {
    return !!G1 && (this.human(this.R.st) ? this.mine(this.R.st) : this.host);
  }
  catcher() {
    return this.human(this.R.fi) || !this.human(this.R.bo) ? this.R.fi : this.R.bo;
  }
  trialBy() {
    return this.human(this.R.st) || !this.human(this.R.ru) ? this.R.st : this.R.ru;
  }
  cap(side) {
    return this.human(side * 2) || !this.human(side * 2 + 1) ? side * 2 : side * 2 + 1;
  }
  name(s) {
    const q = this.seats[s];
    return q.st === 1 ? q.n : 'Computer';
  }
  // the person, even while the computer plays for them
  full(s) {
    const q = this.seats[s];
    return q.st ? q.n : 'Computer';
  }
  mate() {
    return this.my ^ 1;
  }
  job(k) {
    const j = JOB[k];
    return j === 'ca' ? this.catcher() : j === 'tr' ? this.trialBy() : this.R[j];
  }
  lag(w) {
    const p = this.ping,
      R = this.R;
    if (w === 'rate') return p[R.st] + (this.is('bo') ? p[this.my] : 0);
    return p[R.st] + p[w === 'call' ? R.ru : this.catcher()];
  }
  lead() {
    return this.human(this.R.st) && this.human(this.R.ru) ? 0.05 : 0.075;
  }
  names() {
    names = [0, 1].map((t) => (this.seats[t * 2].st || this.seats[t * 2 + 1].st ? TEAMS[t] : 'Computer team'));
  }

  // ---------- sending ----------
  stamp(m) {
    if (JOB[m.k]) m.b = ballNo;
    if (m.k === 'rdy') {
      m.r = cur().r;
      m.w = cur().w;
    }
    if (m.z === undefined && this.host) m.z = JOB[m.k] ? this.job(m.k) : m.k === 'call' ? this.cap(toss.caller) : m.k === 'pick' ? this.cap(toss.win) : this.my;
    if (m.k === 'hold') this.setHold(this.my, m.v);
    else if (m.k === 'rdy') this.setRdy(this.my, m);
    return m;
  }
  // may seat z send this now?
  allowed(m, z) {
    if (JOB[m.k]) {
      if (!G1 || m.b !== ballNo) return false;
      return m.k === 'rc' ? z === this.R.st || z === this.R.ru : z === this.job(m.k);
    }
    if (m.k === 'call') return !!toss && z === this.cap(toss.caller);
    if (m.k === 'pick') return !!toss && toss.win !== undefined && z === this.cap(toss.win);
    return true;
  }
  // host: a guest's message has arrived
  fromGuest(L, raw) {
    const f = Object.hasOwn(CLEAN, raw.k) && CLEAN[raw.k](raw);
    if (!f) return;
    const m = { ...f, k: raw.k, z: L.seat };
    if (JOB[m.k]) m.b = int(raw.b, 0, 1e5);
    if (m.k === 'sit') {
      if (this.g === 0) this.swap(L.seat, m.s);
      return;
    }
    if (m.k === 'sub') {
      this.sub(m.s);
      return;
    }
    if (m.k !== 'hold' && !this.human(L.seat)) return;
    if (!this.allowed(m, L.seat)) return;
    net.hub.tx(m, L);
    this.pass = true;
    onMsg(m);
    this.pass = false;
  }
  // where the striker's bat is, many times a second
  moved(L, d) {
    if (!G1 || L.seat !== this.R.st || !this.human(L.seat) || !Array.isArray(d) || d.length !== 2 || !d.every(Number.isFinite)) return;
    net.on.state(d);
    net.hub.state(d, L);
  }
  // every message goes through here before the 1v1 code sees it. Returns what is left for that code
  take(m) {
    if (!this.pass) {
      if (this.host) return null;
      if (m.k === 's2') return this.setSeats(m);
      if (m.k === 'snap') return this.load(m);
      if (m.k === 'pg') {
        if (Array.isArray(m.p)) this.ping = [0, 1, 2, 3].map((i) => fin(m.p[i], 0, 5000) || 0);
        return null;
      }
      if (this.out && m.k !== 'hold') return null;
      if (m.k === 'cfg') {
        this.lv = int(m.lv, 0, 2) ?? 0;
        return m;
      }
      if (m.k === 'res') return m;
      const f = Object.hasOwn(CLEAN, m.k) && CLEAN[m.k](m);
      if (!f || int(m.z, 0, 3) === null || m.z === this.my) return null;
      const q = { ...f, k: m.k, z: m.z, b: m.b };
      if (!this.allowed(q, q.z)) return null;
      m = q;
    }
    const z = m.z;
    if (m.k === 'hold') this.setHold(z, m.v);
    else if (m.k === 'rdy') this.setRdy(z, m);
    else if (m.k === 'rc') this.heard(z, m.v);
    else if (m.k === 'tap') {
      if (decides() && CH && !CH.end) CH.lead = Math.min(1, CH.lead + this.lead());
    } else if (m.k === 'again') {
      this.ag[z] = 1;
      this.agUI();
    } else if (m.k === 'sit' || m.k === 'sub') return null;
    else {
      if (m.k === 'go') this.hq.push(m.h);
      return m;
    }
    return null;
  }

  // ---------- host: who is in the room ----------
  openRoom(name) {
    this.seats[0] = { n: name, st: 1 };
    this.share();
  }
  free(name) {
    const S = this.seats;
    for (const i in this.was) if (this.was[i] === name && !S[i].st) return +i;
    return S.findIndex((s) => !s.st);
  }
  joined(L, name) {
    // the same friend coming back before their old connection has been given up on
    const old = net.hub.links.find((q) => q !== L && q.seat >= 0 && q.name === name && performance.now() - q.seen > 2500);
    if (old) net.hub.drop(old);
    const s = this.free(name);
    if (s < 0) {
      net.hub.full(L);
      return;
    }
    L.name = name;
    let n = name;
    for (let i = 2; this.seats.some((q) => q.st && q.n === n); i++) n = name + ' ' + i;
    L.seat = s;
    delete this.was[s];
    this.hold[s] = false;
    const now = this.g !== 1;
    this.seats[s] = { n, st: now ? 1 : 2 };
    L.pend = !now;
    if (this.g === 2) this.ag[s] = 1;
    this.share(now ? null : [s, 'in']);
    if (!now) this.say(n + ' is here|In at the next ball');
  }
  gone(L) {
    const s = L.seat,
      n = this.full(s);
    this.hold[s] = false;
    if (this.g !== 1) {
      this.seats[s] = { n: '', st: 0 };
      this.share();
      this.agUI();
      return;
    }
    this.was[s] = L.name;
    const playing = this.human(s);
    this.seats[s] = { n: '', st: 0 };
    this.replace(s, playing ? n + ' left|The computer plays for them' : '', 'left', n);
  }
  // somebody stepped away and a friend asked for the computer
  sub(s) {
    if (this.g !== 1 || !this.human(s) || !this.hold[s] || performance.now() - this.heldAt[s] < 15000) return;
    this.seats[s].st = 2;
    this.replace(s, this.full(s) + ' is away|The computer plays for them', 'away', this.full(s));
  }
  // the computer takes over seat s, in the middle of a ball if need be
  replace(s, text, why, n) {
    const R = this.R,
      again =
        !!G1 && ((ph === 'run' && !run.load && R.bo === s) || (ph === 'live' && ball.phase === 'bowl' && R.st === s));
    this.share([s, why, n]);
    if (text) this.say(text);
    if (again) this.restart();
    else if (G1 && ph === 'live' && R.st === s && !late) {
      // carry on settling the ball from here; the others go on following
      ball.remote = false;
      if (ball.res) {
        send({ k: 'done', i: ballNo, r: ball.res });
        finish(ball.res);
      }
    }
    this.count();
  }
  // bowl this ball again, everywhere
  restart() {
    if (ph === 'live') HIST.pop();
    this.nx = 0;
    const m = this.save();
    for (const L of net.hub.links) if (L.seat >= 0 && this.human(L.seat)) net.hub.out(L, m);
    newBall(0.6);
  }
  // between two balls: let in whoever has come back
  letIn() {
    const L = net.hub.links.filter((l) => l.seat >= 0 && l.pend && !this.hold[l.seat]),
      own = this.seats[this.my].st === 2 && !away && !paused;
    if (!L.length && !own) return;
    if (own) this.seats[this.my].st = 1;
    for (const l of L) {
      this.seats[l.seat].st = 1;
      l.pend = false;
      this.rdy[l.seat] = -1;
    }
    this.share();
    const m = this.save();
    for (const l of L) net.hub.out(l, m);
  }
  swap(a, b) {
    if (a === b) return;
    const S = this.seats,
      t = S[a];
    S[a] = S[b];
    S[b] = t;
    [this.hold[a], this.hold[b]] = [this.hold[b], this.hold[a]];
    for (const L of net.hub.links) L.seat = L.seat === a ? b : L.seat === b ? a : L.seat;
    if (this.my === a) this.my = b;
    else if (this.my === b) this.my = a;
    this.share();
  }
  sit(i) {
    if (this.g) return;
    if (this.host) this.swap(this.my, i);
    else net.tx({ k: 'sit', s: i });
  }
  // host: tell everyone who sits where. note: [seat, what happened, name]
  share(note) {
    this.hostSeat = this.my;
    me = this.my >> 1;
    this.o = overs;
    this.best = best;
    this.place = placeWish === 'any' ? 'Surprise me' : PLACES[placeWish].name;
    const m = {
      k: 's2',
      a: this.seats.map((s, i) => [s.n, s.st, this.hold[i] ? 1 : 0]),
      h: this.my,
      g: this.g,
      o: overs,
      b: best,
      p: placeWish,
      w: note || 0,
    };
    for (const L of net.hub.links) if (L.seat >= 0) net.hub.out(L, { ...m, y: L.seat });
    this.names();
    this.count();
    if (!$('#lobby').hidden) Lobby.draw(this);
    if (toss) this.tossAgain();
    this.ghost();
  }
  pingAll() {
    this.ping = [0, 0, 0, 0];
    for (const L of net.hub.links) if (L.seat >= 0 && this.human(L.seat)) this.ping[L.seat] = Math.round(L.ping);
    net.hub.tx({ k: 'pg', p: this.ping });
  }
  start() {
    if (!this.host || this.seats.filter((s) => s.st).length < 2) return;
    tossN = 0;
    series.begin(best);
    hostToss();
  }
  // host, just before each toss
  beforeToss() {
    this.g = 1;
    this.lv = level;
    for (const L of net.hub.links) if (L.seat >= 0 && !this.hold[L.seat]) {
      this.seats[L.seat].st = 1;
      L.pend = false;
    }
    if (!away && !paused) this.seats[this.my].st = 1;
    this.share();
  }
  toLobby() {
    this.g = 0;
    this.ag = [];
    for (const L of net.hub.links) if (L.seat >= 0) {
      this.seats[L.seat].st = 1;
      L.pend = false;
    }
    this.seats[this.my].st = 1;
    this.lounge();
    this.share();
  }

  // ---------- guests: the host's word on who sits where ----------
  setSeats(m) {
    if (!Array.isArray(m.a) || m.a.length !== 4 || !m.a.every(Array.isArray) || int(m.y, 0, 3) === null) return null;
    const first = this.my !== m.y || !this.seats[this.my].st,
      wasOut = this.out;
    this.seats = m.a.map((s) => ({ n: cleanName(s[0], ''), st: int(s[1], 0, 2) ?? 0 }));
    this.my = m.y;
    this.hostSeat = int(m.h, 0, 3) ?? 0;
    me = this.my >> 1;
    m.a.forEach((s, i) => {
      if (i !== this.my && !!s[2] !== this.hold[i]) this.setHold(i, !!s[2], 1);
    });
    this.g = int(m.g, 0, 2) ?? 0;
    this.o = [1, 2, 5].includes(m.o) ? m.o : 1;
    this.best = m.b === 3 ? 3 : 1;
    this.place = m.p === 'any' ? 'Surprise me' : PLACES[placeOk(m.p)].name;
    this.names();
    if (this.seats[this.my].st === 2) {
      this.out = true;
      if (!G1 && !toss) Lobby.open(this);
    } else if (this.g === 0 ? first || G1 || toss || wasOut || $('#lobby').hidden : this.g === 2 && (wasOut || !G1)) this.lounge();
    else if (!$('#lobby').hidden) Lobby.draw(this);
    if (Array.isArray(m.w) && m.w[0] !== this.my && inMatch() && !this.out) {
      const n = cleanName(m.w[2] || this.full(int(m.w[0], 0, 3) ?? 0), 'A player');
      if (m.w[1] === 'in') this.say(n + ' is here|In at the next ball');
      else this.say(n + (m.w[1] === 'left' ? ' left' : ' is away') + '|The computer plays for them');
    }
    this.count();
    if (toss) this.tossAgain();
    this.agUI();
    return null;
  }
  // back to the card with the places
  lounge() {
    toMenu(true);
    this.out = false;
    this.stand();
    page('lobby');
    Lobby.open(this);
  }
  // a line everybody sees while the match holds for a moment
  say(t) {
    this.note = t;
    if (inMatch()) back = 2.2;
    holdUI();
  }

  // ---------- the whole match in one message, for a ball bowled again or a player let in ----------
  save() {
    return {
      k: 'snap',
      no: ballNo,
      m: { f: G1.first, s: G1.seed, o: G1.overs, n: G1.inn, i: G1.inns.map((q) => [q.r, q.w, q.b, q.log]) },
      t: trialUsed,
      ...series.wire(),
      c: series.call,
      on: this.on ^ this.nx,
      hi: HIST.slice(-12),
      fd: field,
      p: PLACE.id,
      lv: this.lv,
      aw: awards.n,
    };
  }
  load(m) {
    const q = m.m || {},
      n = int(q.n, 0, 60);
    if (n === null || !Array.isArray(q.i) || q.i.length !== n + 1 || int(m.no, 0, 1e5) === null) return null;
    if (this.seats[this.my].st !== 1) return null;
    ph = 'wait';
    replay.frame(0); // a replay on this screen ends here
    if (WIN) endWin();
    this.out = false;
    toss = null;
    goPlace(placeOk(m.p));
    for (const i of ['#lobby', '#toss', '#over', '#set']) show(i, false);
    page('play');
    $('#hud').style.visibility = '';
    this.lv = int(m.lv, 0, 2) ?? 0;
    series.take(m);
    series.call = m.c === 0 || m.c === 1 ? m.c : null;
    const mark = (v) => (int(v, 0, 12) !== null || ['W', 'wd', 'TB'].includes(v) ? v : 0);
    G1 = {
      first: q.f ? 1 : 0,
      seed: q.s | 0,
      overs: [1, 2, 5].includes(q.o) ? q.o : 1,
      inn: n,
      inns: q.i.map((a) => ({ r: int(a[0], 0, 9999) || 0, w: int(a[1], 0, 9) || 0, b: int(a[2], 0, 60) || 0, log: Array.isArray(a[3]) ? a[3].slice(0, 200).map(mark) : [] })),
    };
    trialUsed = [0, 1].map((i) => (m.t && m.t[i] ? 1 : 0));
    awards.reset();
    if (Array.isArray(m.aw)) awards.n.forEach((a, i) => { for (const k in a) a[k] = whole(m.aw[i] && m.aw[i][k], 999); });
    HIST = Array.isArray(m.hi) ? m.hi.filter((k) => int(k, 0, 6) !== null).slice(-12) : [];
    if (Object.hasOwn(FIELDS, m.fd)) field = m.fd;
    this.on = m.on ? 1 : 0;
    this.nx = 0;
    this.role = '';
    ballNo = m.no;
    newBall(0.6);
    return null;
  }

  // ---------- stepping away ----------
  setHold(z, v, quiet) {
    if (v && !this.hold[z]) this.heldAt[z] = performance.now();
    this.hold[z] = v;
    if (z === this.hostSeat && !this.host) net.away = v;
    if (z !== this.my) {
      if (inMatch() && this.human(z) && !quiet) {
        back = 1.5;
        this.note = '';
      }
      this.count();
    }
    if (this.host && !v && this.seats[z].st === 2) {
      const L = net.hub.links.find((l) => l.seat === z);
      if (L) L.pend = true;
      if (this.g !== 1 && L) {
        this.seats[z].st = 1;
        L.pend = false;
        this.ag[z] = 1;
        this.share();
      }
    }
  }
  count() {
    foeHold = this.hold.some((v, i) => v && i !== this.my && this.human(i));
    holdUI();
  }
  waits() {
    return this.out || foeHold || ((paused || away) && this.human(this.my));
  }
  holdText() {
    if (away && this.seats[this.my].st === 2)
      return 'The computer is playing for you|' + (touch ? 'Tap' : 'Click') + ' here to come back in';
    if (away) return 'Paused|' + (touch ? 'Tap' : 'Click') + ' here to carry on';
    if (this.out) return 'Welcome back|You are in at the next ball';
    if (foeHold) {
      const L = this.gone4();
      return L.map((i) => this.full(i)).join(' and ') + ' stepped away|Paused until ' + (L.length > 1 ? 'they are all' : 'they are') + ' back';
    }
    return this.note || 'Get ready|';
  }
  gone4() {
    return [0, 1, 2, 3].filter((i) => i !== this.my && this.hold[i] && this.human(i));
  }
  // every frame, frozen or not
  tick(dt) {
    if (back <= 0) this.note = '';
    const n = performance.now(),
      L = inMatch() && !paused && !away && !this.out ? this.gone4().filter((i) => n - this.heldAt[i] > (this.patience ?? 20000)) : [],
      t = L.map((i) => this.full(i)).join(' and ');
    if (t !== this.subT) {
      this.subT = t;
      show('#sub2', !!t);
      $('#sub2').textContent = 'Let the computer play for ' + t;
      $('#sub2').onclick = () => {
        snd.click();
        for (const i of L) this.host ? this.sub(i) : net.tx({ k: 'sub', s: i });
      };
    }
    // the host plays the computer captain's part of the toss
    if (this.host && toss && !held()) {
      const st = toss.st;
      if (st === 'up' && !toss.call && !this.human(this.cap(toss.caller)) && toss.t > 1.5) call(Math.random() < 0.5 ? 'H' : 'T');
      else if (st === 'pick' && !this.human(this.cap(toss.win))) {
        if ((this.capT += dt) > 1.3) pick(Math.random() < 0.5 ? 'bat' : 'bowl');
      } else this.capT = 0;
    }
    if (this.host && this.g === 2) {
      if (this.seats[this.my].st === 2 && !away) {
        this.seats[this.my].st = 1;
        this.share();
      }
      if (this.ag[this.my] && n - this.agAt > 12000 && $('#again').disabled) {
        $('#again').disabled = false;
        $('#again').textContent = 'Start without waiting';
      }
    }
    this.ghost();
  }
  // a hidden tab is not given any frames. If the host is away and the computer plays for them, the match still needs their
  // browser, so a small worker keeps time for it
  ghost() {
    const need = this.host && document.hidden && this.g === 1 && !this.human(this.my);
    if (need === !!this.wk) return;
    if (!need) {
      this.wk.terminate();
      this.wk = null;
      return;
    }
    this.wk = new Worker((Team.beat ??= URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),25)'], { type: 'text/javascript' }))));
    let t = performance.now();
    this.wk.onmessage = () => {
      if (T2 !== this) return;
      const n = performance.now(),
        dt = Math.min(0.05, (n - t) / 1000);
      t = n;
      mute = 1;
      if (dt > 0) frame(dt, n / 1000);
      mute = 0;
    };
  }

  // ---------- the match ----------
  tossAgain() {
    if (toss.st === 'up' && !toss.call) tossAsk();
    else if (toss.st === 'pick') landed();
  }
  newToss() {
    this.out = false;
    this.ag = [];
    this.rdy = [-1, -1, -1, -1];
    this.role = '';
    this.C = this.U = null;
    this.note = '';
    this.g = 1;
    this.names();
    this.stand();
    for (const i of ['#lobby', '#tolob', '#on']) show(i, false);
  }
  // captains in front, partners beside them
  stand() {
    batter[0] = this.body[0];
    batter[1] = this.body[2];
    men[0] = this.spare;
  }
  inns() {
    this.on = (G1.inn >> 1) & 1;
    this.nx = 0;
  }
  newBall() {
    if (this.host) this.letIn();
    this.on ^= this.nx;
    this.nx = 0;
    this.C = this.U = null;
    this.hush = 0;
    this.hq = [];
    const b = batSide() * 2,
      f = 2 - b,
      S = cur(),
      p = G1.inn > 1 ? (G1.inn >> 1) & 1 : G1.overs === 1 ? +(S.b >= 3) : Math.floor(S.b / 6) & 1;
    this.R = { st: b + this.on, ru: b + 1 - this.on, bo: f + p, fi: f + 1 - p };
    const R = this.R,
      B = this.body,
      F = B[R.fi];
    batter[batSide()] = B[R.st];
    batter[other(batSide())] = B[R.bo];
    if (men[0] !== F) {
      // walk in from nearby, not from where they were bowling
      const [x, z] = FIELDS[field][0];
      F.cx = x + 0.8;
      F.cz = z - 3;
      men[0] = F;
    }
    for (const q of B) q.g.position.y = 0;
    show('#on', true);
    $('#on').textContent = this.name(R.st) + ' on strike';
    const r = ['st', 'ru', 'bo', 'fi'].find((k) => R[k] === this.my) + batSide(),
      first = !S.log.length;
    if (r !== this.role || first) {
      const t = { st: 'You bat', ru: 'You run', bo: 'You bowl', fi: 'You field' }[r.slice(0, 2)],
        w = { st: this.name(R.ru) + ' runs with you', ru: this.name(R.st) + ' is on strike', bo: this.name(R.fi) + ' fields', fi: this.name(R.bo) + ' bowls' }[r.slice(0, 2)];
      if (first) banner(t, innsText(), 0);
      else banner('', t + ' now. ' + w, 0);
    }
    this.role = r;
  }
  setRdy(z, m) {
    this.rdy[z] = Math.max(m.i, this.rdy[z]);
    this.sum[z] = m;
  }
  // everyone has finished with the last ball. The host also checks that all the scores agree, and puts right any that do not
  ready() {
    if (myRdy !== ballNo) return false;
    for (let i = 0; i < 4; i++) if (this.human(i) && this.rdy[i] < ballNo) return false;
    if (this.host && this.okd !== ballNo) {
      this.okd = ballNo;
      const S = cur();
      for (const L of net.hub.links) {
        const m = this.sum[L.seat];
        if (L.seat >= 0 && this.human(L.seat) && m && m.i === ballNo && (m.r !== S.r || m.w !== S.w)) {
          this.fixes = (this.fixes || 0) + 1;
          net.hub.out(L, { ...this.save(), no: ballNo - 1 });
        }
      }
    }
    return true;
  }
  slow() {
    const L = [0, 1, 2, 3].filter((i) => i !== this.my && this.human(i) && this.rdy[i] < ballNo);
    return L.length ? 'Waiting for ' + L.map((i) => this.name(i)).join(' and ') : '';
  }
  // the striker's browser says whether the batters crossed
  crossed(r, b) {
    return r.how === 'over the wall' || r.how === 'boundary' || r.wide ? 0 : b.runs & 1;
  }
  // odd runs, a wicket and the end of an over each bring the other batter on strike
  scored(r) {
    this.nx = r.wide ? 0 : (r.out ? 1 : r.sw ? 1 : 0) ^ (cur().b % 6 ? 0 : 1);
    this.U = null;
    if (r.out && !$('#sub').textContent) $('#sub').textContent = r.how === 'run out' ? 'Caught short, running between' : this.name(this.R.st) + ' is out';
  }
  over(w) {
    this.g = 2;
    this.names();
    this.stand();
    for (const L of net.hub ? net.hub.links : []) if (L.seat >= 0 && L.pend && !this.hold[L.seat]) {
      L.pend = false;
      this.seats[L.seat].st = 1;
      this.ag[L.seat] = 1;
    }
    show('#tolob', this.host);
    show('#on', false);
    for (const q of this.body) q.cx = undefined;
    if (this.host) this.share();
    this.agUI();
  }
  again() {
    if (this.host && this.ag[this.my]) {
      hostToss();
      return;
    }
    this.ag[this.my] = 1;
    this.agAt = performance.now();
    send({ k: 'again' });
    this.agUI();
  }
  agUI() {
    if (ph !== 'over') return;
    const P = [0, 1, 2, 3].filter((i) => this.human(i)),
      W = P.filter((i) => !this.ag[i]),
      b = $('#again');
    if (this.ag[this.my]) {
      b.disabled = true;
      b.textContent = 'Waiting for ' + W.map((i) => this.name(i)).join(', ');
      if (!W.length && this.host) hostToss();
    } else {
      b.disabled = false;
      b.textContent = series.next + (W.length < P.length ? ` (${P.length - W.length} of ${P.length} ready)` : '');
    }
  }

  // ---------- running: either batter calls, the other says yes or no, and silence means yes ----------
  // my click or button
  press() {
    if (ph !== 'live' || !ball || ball.phase !== 'hit' || ball.res || ball.thrown || !(this.is('st') || this.is('ru'))) return;
    const u = this.U;
    if (u && u.by !== this.my) {
      if (u.yes) return;
      this.tell(1);
    } else if (!u && !(ball.leg && (ball.prog < 0.3 || ball.want))) this.tell(1);
  }
  refuse() {
    const u = this.U;
    if (!u || u.by === this.my || u.yes) return false;
    this.tell(0);
    return true;
  }
  tell(v) {
    snd.click();
    send({ k: 'rc', v, z: this.my });
    this.heard(this.my, v);
  }
  heard(z, v) {
    if (ph !== 'live' || !ball || ball.phase !== 'hit' || ball.res) return;
    if (decides()) {
      const C = this.C;
      if (v) {
        if (!C) this.C = { by: z, at: gc, ok: !this.human(z ^ 1), wait: 0.85 + clamp(this.lag('call') / 1000, 0, 0.4) };
        else if (C.by !== z) C.ok = true;
      } else if (C && C.by !== z) {
        this.C = null;
        this.hush = gc + 0.8;
      }
    }
    if (!bats()) return;
    const u = this.U;
    if (!v) {
      this.U = null;
      tag(z === this.my ? 'You sent them back' : this.name(z) + ': No! Stay');
    } else if (u && u.by !== z) u.yes = true;
    else this.U = { by: z, at: gc, yes: !this.human(z ^ 1) };
  }
  // before every physics step after the bat, on the browser that settles the ball
  step() {
    const b = ball,
      R = this.R;
    if (b.res || !decides()) return;
    const cs = !this.human(R.st),
      cr = !this.human(R.ru);
    if (cs && !this.C && b.n % 12 === 0 && gc > this.hush && botRun(b, [0.4, 0.22, 0.1][this.lv])) {
      if (cr) {
        this.set(0);
        return;
      }
      send({ k: 'rc', v: 1, z: R.st });
      this.heard(R.st, 1);
    }
    const C = this.C;
    if (!C) return;
    const t = gc - C.at;
    if (b.thrown) this.C = null;
    else if (C.ok || t > C.wait) this.set(t);
  }
  // off they go. They run a little faster to make up for the time spent agreeing
  set(t) {
    const h = ball.leg ? 0 : 1 / (1 - Math.min(t, 0.7) / RUNT);
    if (!ball.go()) return;
    if (h) ball.hurry = h;
    send({ k: 'go', n: ball.n, h });
    this.C = this.U = null;
  }
  // the other browsers, when they reach the same step
  ran() {
    const h = this.hq.shift();
    if (h) ball.hurry = h;
    this.U = null;
  }
  tap() {
    if (!CH || CH.end || !(this.is('st') || this.is('ru'))) return;
    if (decides()) CH.lead = Math.min(1, CH.lead + this.lead());
    else {
      if (gc - (this.tapAt || 0) < 0.06) return;
      this.tapAt = gc;
      send({ k: 'tap' });
      inbox.lead = Math.min(1, (inbox.lead ?? 0.55) + this.lead());
    }
    snd.step(0.8, 0);
  }
  runsTo(v) {
    // v 1: the near stumps. The striker starts at the near end, the runner at the far one
    const striker = (v === 1) === !!ball.side;
    return this.name(striker ? this.R.st : this.R.ru) + ' running here';
  }

  // ---------- on screen ----------
  spot(pre) {
    const b = ball && ball.phase === 'bowl' && !ball.pitched && ph === 'live';
    return this.is('st') ? b && (DU.again || easy()) : this.is('bo') ? pre && !(ball && ball.pitched) : this.is('fi') ? b : false;
  }
  hint() {
    if (!G1 || this.out) return '';
    const n = cur().b;
    if (ph === 'live' && ball && ball.phase === 'hit') {
      if (!(this.is('st') || this.is('ru')) || ball.res || ball.thrown || ball.held > 0 || ball.after < 0.15) return '';
      if (this.U) return this.U.by === this.my && !this.U.yes ? 'Calling ' + this.name(this.mate()) : '';
      if (ball.leg) return ball.prog > 0.45 && !ball.want ? (touch ? 'Tap RUN to call another' : 'Click again to call another') : '';
      return touch ? 'Tap RUN to call a run' : 'Click or press W to call a run';
    }
    if (!((ph === 'wait' && pt > -0.4) || ph === 'aim' || ph === 'run' || (ph === 'live' && ball && ball.phase === 'bowl'))) return '';
    const s = ph === 'wait' && this.slow();
    if (s) return s;
    if (this.is('st'))
      return batHint(n);
    if (this.is('ru')) return 'You are the runner. After the hit, ' + (touch ? 'tap RUN' : 'click or press W') + ' to call a run';
    if (this.is('bo')) return ph === 'run' ? (run.load || run.u !== null ? '' : (touch ? 'Tap' : 'Click') + ' to stop it on blue') : ph === 'live' ? '' : duelHint();
    if (this.is('fi')) return 'You are fielding. You take the catches and pick the stumps to throw at';
    return '';
  }
  ui() {
    const live = ph === 'live' && ball && ball.phase === 'hit' && !ball.res && !ball.thrown;
    if (this.U && (!live || gc - this.U.at > 1.7)) this.U = null;
    const u = this.U,
      on = !!u && u.by !== this.my && !u.yes && !held() && (this.is('st') || this.is('ru')),
      t = on ? this.name(u.by) : '';
    if (t !== this.askT) {
      this.askT = t;
      show('#ask2', on);
      if (on) $('#ask2 p').textContent = t + (ball.leg ? ' wants another!' : ' calls a run!');
    }
    if (on) $('#ask2 i').style.transform = `scaleX(${clamp(1 - (gc - u.at) / 0.85, 0, 1)})`;
    const pre = ph === 'wait' || ph === 'aim';
    document.body.classList.toggle('setf', pre && !paused && !!G1 && this.catcher() !== this.R.bo && this.is('fi'));
    document.body.classList.toggle('matef', this.catcher() !== this.R.bo);
    this.labels();
  }
  labels() {
    const on = (ph === 'toss' || ((ph === 'wait' || ph === 'aim') && !!G1)) && !this.out;
    for (let i = 0; i < 4; i++) {
      const e = this.tags[i];
      let v = on && i !== this.my;
      if (v) {
        const P = this.body[i],
          h = P.head.position;
        gv ||= V();
        gv.set(h.x, h.y + 0.34, h.z).project(cam);
        v = gv.z < 1 && Math.abs(gv.x) < 0.96 && gv.y < 0.9 && gv.y > -0.9;
        if (v) {
          const n = this.name(i);
          if (e.textContent !== n) {
            e.textContent = n;
            e.wide = 0;
          }
          e.className = 'nm4 s' + (i >> 1);
          e.x = (gv.x * 0.5 + 0.5) * innerWidth;
          e.y = (0.5 - gv.y * 0.5) * innerHeight;
        }
      }
      if (e.hidden === v) e.hidden = !v;
      if (v && !e.wide) e.wide = e.offsetWidth;
    }
    // two names in the same place: the upper one moves up
    for (let k = 0; k < 3; k++)
      for (const a of this.tags)
        for (const b of this.tags)
          if (a !== b && !a.hidden && !b.hidden && (a.y < b.y || (a.y === b.y && this.tags.indexOf(a) < this.tags.indexOf(b))) && b.y - a.y < 27 && Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 + 3) a.y = b.y - 28;
    for (const e of this.tags) if (!e.hidden) e.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  // the runner, the partners at the toss
  people(dt) {
    this.spare.g.visible = false;
    const B = this.body;
    for (const i of [0, 1, 2, 3]) if (B[i] !== men[0]) B[i].g.visible = true;
    this.bat.visible = false;
    if (!G1) {
      const c = ph === 'toss' ? coin.position : null;
      B[1].move(-2, -6.1, 0.9, 0, dt, { stand: 1, look: c ? V(c.x, c.y, c.z) : undefined });
      B[3].move(2, -6.1, -0.9, 0, dt, { stand: 1, look: c ? V(c.x, c.y, c.z) : undefined });
      return;
    }
    const P = B[this.R.ru];
    if (ph === 'chase' || CH) {
      const S = B[this.R.st].chest.position,
        run = ph === 'chase' && CH && !CH.end;
      P.g.visible = run;
      if (run) P.move(S.x - 0.85, S.z + 0.35, 0, 6.2, dt, { lean: 0.12, look: V(S.x + 0.4, 1.3, S.z + 5) });
      return;
    }
    const b = ball && ball.b.p,
      hit = ball && ball.phase === 'hit' && (ball.leg || ball.runs || ball.side),
      z = hit ? FARZ + NEARZ - ball.runZ : -16.1,
      leg = hit && ball.leg,
      to = leg ? (ball.side ? Math.PI : 0) : (hit ? ball.side : 0) ? Math.PI : 0;
    P.move(RUNX, z, to, leg ? 6.5 * (ball.hurry || 1) * scale : 0, dt, {
      stand: this.C || this.U || ph === 'live' ? 0 : 1,
      look: b && (ph === 'live' || ph === 'dead') ? V(b.x, b.y, b.z) : V(0, 1, 0),
    });
    this.hands(leg ? 1 : 0);
  }
  // the runner's bat, in whatever hand the bones say
  hands(up) {
    const P = this.body[this.R.ru],
      H = P.arm[1][2].position,
      c = P.chest.position,
      f = c.z > H.z ? -1 : 1;
    this.bat.visible = P.g.visible;
    const d = V(0, up ? 0.35 : -0.8, f * (up ? 1 : 0.5)).normalize();
    setBat(this.bat, { h: V(H.x, H.y, H.z).addScaledVector(d, -0.08), d, n: V(1, 0, 0) });
    P.clutch(1, d);
  }
  // everybody a replay has to remember, always six
  cast() {
    const B = this.body,
      R = this.R;
    return [B[R.st], B[R.ru], B[R.bo], ...men];
  }
  // a replay is being drawn
  stage(P) {
    this.spare.g.visible = false;
    for (const q of this.body) if (!P.includes(q)) q.g.visible = false;
    const H = P[1].arm[1][2].position;
    this.bat.visible = true;
    const d = V(0, -0.8, 0.5).normalize();
    setBat(this.bat, { h: V(H.x, H.y, H.z).addScaledVector(d, -0.08), d, n: V(1, 0, 0) });
    for (const e of this.tags) e.hidden = true;
  }
  // both winners jump, both losers sulk
  cheer(dt, now, hop) {
    const B = this.body,
      w = WIN.w * 2 + 1,
      l = other(WIN.w) * 2 + 1,
      s = Math.sin(now * 5 + 1.4),
      x = WX - 1.02,
      z = WZ - 0.05;
    this.spare.g.visible = this.bat.visible = false;
    B[w].g.visible = B[l].g.visible = true;
    B[w].move(x, z, 0.3, 0, dt, {
      stand: 1,
      hands: [V(x + 0.42, 1.64 - 0.1 * s, z + 0.06), V(x - 0.46, 1.64 + 0.1 * s, z + 0.06)],
      elbow: [V(1, -0.3, 0), V(-1, -0.3, 0)],
      look: V(WX, 1.9, WZ + 3),
    });
    B[w].g.position.y = hop(5.3, 0.32, 1.1);
    B[l].move(-2.7, WZ + 0.2, 0.55, 0, dt, { stand: 1, lean: 0.3, crouch: 0.05, look: V(-2.2, 0, WZ + 1.5) });
    B[l].g.position.y = 0;
  }
  // before the ball is hit: the runner looks down the pitch from the far end, the fielder from behind their own spot.
  // Returns null when the usual camera is right
  view(P, L) {
    const r = this.is('ru') || (this.my === this.R.ru && bats()) ? 'ru' : this.my === this.R.fi ? 'fi' : '';
    if (!G1 || !r || !(ph === 'wait' || ph === 'aim' || ph === 'run' || ph === 'live' || ph === 'dead' || ph === 'trial')) return null;
    const tall = clamp((1.3 - cam.aspect) / 0.85, 0, 1);
    if (r === 'ru') {
      P.set(-2.35, 2.15, -20.6);
      L.set(-0.45, 0.75, -3);
      return { r, f: lerp(34, 24, tall) };
    }
    const at = men[0].at || { x: 0, z: -12 };
    P.set(clamp(at.x * 1.15 + (at.x < 0 ? -0.75 : 0.75), -3.6, 3.6), 2.25, at.z - 3.4);
    L.set(0, 0.8, -1.4);
    return { r, f: lerp(42, 30, tall) };
  }
}
const RUNX = -1.95; // the runner's side of the pitch
document.addEventListener('visibilitychange', () => T2 && T2.ghost());
addEventListener('pagehide', (e) => {
  if (T2 && !e.persisted) net.leave();
});
document.querySelector('#ask2').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  e.preventDefault();
  if (b && T2) b.dataset.v === '1' ? T2.press() : T2.refuse();
});
