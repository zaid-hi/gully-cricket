// The bowler's side of the duel: the seven balls, what gives them away, the timed catch and which end to throw at.
// No drawing in here, so tools can run it in Node. The on-screen half is bowlui.js.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./sim.js'));
// The only limit: bowl the same ball twice running and the batter gets to see where it will land.
const BALLS = [
  { n: 'Normal' },
  { n: 'Yorker', trick: 1 },
  { n: 'Bouncer', trick: 1 },
  { n: 'Slower', trick: 1 },
  { n: 'Leg spin', spin: 1 },
  { n: 'Off spin', spin: 1 },
  { n: "Wrong'un", spin: 1, trick: 1 },
];
const GOOD = 0.15; // for the computer: seconds either side of the line that count as right on it
const LOAD = 0.16; // the arm coming over: seconds between letting go of the button and the ball leaving the hand
// ---------- a person bowling ----------
// The seven buttons. k: which ball it is, c: which way a fast one swings (-1 in to the batter, 1 away)
const PICKS = [
  { k: 0, c: 0, n: 'Straight' },
  { k: 0, c: -1, n: 'In swing' },
  { k: 0, c: 1, n: 'Out swing' },
  { k: 2, c: 0, n: 'Bouncer' },
  { k: 4, c: 0, n: 'Leg spin' },
  { k: 5, c: 0, n: 'Off spin' },
  { k: 6, c: 0, n: "Wrong'un" },
];
// The bar: a marker runs up and down it, and where it is stopped is how hard the ball is bowled. The best band sits just
// under the red, so going for it is a gamble. The colours in style.css (#bar) follow these numbers
const SWEEP = 0.9, // seconds from one end to the other
  BAND = { slow: 0.2, good: 0.45, best: 0.65, hot: 0.73, over: 0.81 },
  NOSTOP = 0.32; // never stopped: a slow one, not a wide
const meterAt = (t) => {
  const p = (t / SWEEP) % 2;
  return p > 1 ? 2 - p : p;
};
const bandOf = (u) => (u < BAND.slow ? 'under' : u < BAND.good ? 'slow' : u < BAND.best ? 'good' : u < BAND.hot ? 'best' : u < BAND.over ? 'hot' : 'over');
const FULL = -2.4; // a fast ball aimed closer to the batter than this is a yorker
// where the ball will land for button b and the spot being pointed at
const spotFor = (b, m) => (PICKS[b].k === 2 ? { x: m.x, z: lerp(-9.6, -7.6, clamp((m.z + 9) / 7.5, 0, 1)) } : { x: m.x, z: b > 3 ? Math.min(m.z, -2.2) : m.z });
// how far to the side a ball nobody touches is when it passes the stumps
function passX(d) {
  const k = new Ball(d, []);
  while (k.b.p.z < 0 && k.t < 4) k.step();
  return k.b.p.x;
}
function bowlBall(b, m, u) {
  const P = PICKS[b],
    at = bandOf(u),
    p = spotFor(b, m),
    d = { tx: p.x, tz: p.z, pace: 0, curl: 0, spin: 0, top: 0, kick: 0, k: P.k, seed: (Math.random() * 2 ** 31) | 0 };
  if (at === 'under' || at === 'over') {
    // too little or too much: it gets away down the side the bowler was aiming at
    Object.assign(d, { k: 0, tx: (m.x < 0 ? -1 : 1) * 1.35, tz: -3, pace: 19 });
    return { d, at, say: at === 'over' ? 'Too much! Wide' : 'Too little! Wide' };
  }
  const er = { slow: 0.05, good: 0.05, best: 0.03, hot: 0.09 }[at],
    // 0 at the bottom of the yellow, 1 in the blue
    w = at === 'hot' ? 0.85 : clamp((u - BAND.slow) / (BAND.best - BAND.slow), 0, 1);
  d.tx += gauss() * er;
  if (b > 3) {
    d.spin = 0.9;
    d.pace = 14.5 + 2 * w;
    d.curl = P.k === 4 ? 0.3 + 0.6 * w : P.k === 5 ? -0.15 - 0.45 * w : -0.1 - 0.32 * w;
    if (P.k === 6) d.top = 110 * w;
    d.tz += gauss() * er * 3;
  } else if (P.k === 2) {
    d.kick = at === 'slow' ? 1.1 : 1.42;
    d.pace = at === 'slow' ? 17 : at === 'best' ? 24.2 : 21 + 2 * w;
    d.tz += gauss() * er * 3;
  } else if (at === 'slow') {
    d.k = 3;
    d.pace = 15 + (2.5 * (u - BAND.slow)) / (BAND.good - BAND.slow);
    d.top = 60;
    d.curl = P.c * 0.3;
    d.tz += gauss() * er * 3;
  } else {
    d.pace = at === 'best' ? 24.5 : at === 'hot' ? 24 : 20 + (3 * (u - BAND.good)) / (BAND.best - BAND.good);
    d.curl = P.c * (at === 'best' ? 1 : 0.7);
    if (d.tz > FULL) {
      d.k = 1;
      d.tz = Math.max(d.tz, -1.9);
      d.curl *= 0.35;
      d.tz += gauss() * er * 1.4;
    } else d.tz += gauss() * er * 3;
  }
  // only a red one is a wide: however much this turns, it still passes within reach
  for (let i = 0; i < 3; i++) {
    const x = passX(d),
      o = Math.abs(x) - 0.82;
    if (o <= 0) break;
    d.tx -= Math.sign(x) * o * 1.05;
  }
  const slow = b > 3 ? 'Little turn' : 'Slower ball';
  return { d, at, say: at === 'best' ? 'Perfect!' : at === 'slow' ? slow : 'Good' };
}
// bowled the same again: same sort of ball, near enough the same spot. The batter is ready for it
const sameBall = (a, b) => !!a && !!b && a.k === b.k && (a.k > 0 || (Math.abs(a.tx - b.tx) < 0.22 && Math.abs(a.tz - b.tz) < 1 && Math.abs(a.curl - b.curl) < 0.5));
// where on the road a pick lands for the spot being pointed at. Each trick has its own stretch of road
function landing(k, m) {
  const u = clamp((m.z + 9) / 7.5, 0, 1);
  return { x: m.x, z: k === 1 ? lerp(-2.4, -1.25, u) : k === 2 ? lerp(-9.6, -7.6, u) : k === 3 || k > 3 ? lerp(-7.2, -2.2, u) : m.z };
}
// f: off = seconds early (-) or late (+) at the line, s = flick speed, sx = how sideways the flick was
function makeBall(k, m, f) {
  const p = landing(k, m),
    off = f.off,
    on = Math.abs(off) <= GOOD,
    weak = f.s < 0.25, // let go without a flick: a straight one at a middling pace, not a mistake
    pow = weak ? 0.4 : clamp((f.s - 0.25) / 3.2, 0, 1),
    wild = Math.max(0, (f.s - 8) / 6),
    er = (on ? 0.035 : 0.07 + Math.min(0.12, Math.abs(off) * 0.16)) + Math.min(0.25, wild * 0.3),
    side = weak ? 0 : clamp(Math.abs(f.sx) * 1.7, 0, 1),
    // 0 a clean one, 1 a mess
    poor = clamp(Math.max((Math.abs(off) - GOOD) / 0.15, wild * 1.6), 0, 1),
    early = off < 0,
    d = {
      tx: p.x + gauss() * er,
      tz: p.z + gauss() * er * (k === 1 ? 1.4 : 3.2),
      pace: 16.8 + pow * 6.8 + (on ? 0.9 : -0.4),
      curl: weak ? 0 : clamp(-f.sx * 1.7, -1, 1),
      spin: 0,
      top: 0,
      kick: 0,
      k,
      seed: (Math.random() * 2 ** 31) | 0,
    };
  let bad = '';
  if (k === 1) {
    d.curl *= 0.35;
    d.tz = early ? lerp(d.tz, 1.4, poor) : lerp(d.tz, -3.7, poor);
    if (poor > 0.25) bad = early ? 'Came out a full toss' : 'Came out a half volley';
  } else if (k === 2) {
    d.curl *= 0.2;
    d.pace = 20 + pow * 4.2 - (early ? 5 * poor : 0);
    d.kick = early ? lerp(1.42, 1.05, poor) : lerp(1.42, 1.9, poor);
    if (poor > 0.25) bad = early ? 'It sat up' : 'Too high';
  } else if (k === 3) {
    d.curl *= 0.3;
    d.pace = 15 + pow * 1.4 + 2.4 * poor;
    d.top = 60 * (1 - poor);
    d.tz = lerp(d.tz, -6.6, poor * 0.8);
    if (poor > 0.25) bad = 'Not slow enough';
  } else if (k > 3) {
    d.spin = 0.9;
    d.pace = 13.2 + pow * 4.3 + (on ? 0.3 : 0);
    d.curl = k === 4 ? 0.45 + 0.45 * side : k === 5 ? -0.2 - 0.4 * side : -0.12 - 0.3 * side;
    d.curl *= 1 - 0.65 * poor;
    if (k === 6) {
      d.top = 110 * (1 - poor);
      d.tz = lerp(d.tz, -7, poor * 0.8);
    }
    if (poor > 0.25) bad = k === 6 ? 'Dropped short' : 'Hardly turned';
  }
  d.tx = clamp(d.tx, -1.5, 1.5);
  d.tz = clamp(d.tz, -10.5, 2);
  return { d, bad };
}
// a ball that came over the internet: only known fields, only sane numbers
function cleanBall(d) {
  const n = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : 0);
  return {
    tx: clamp(d.tx, -1.6, 1.6),
    tz: clamp(d.tz, -11, 2.2),
    pace: clamp(d.pace, 11, 29),
    curl: clamp(d.curl, -1, 1),
    spin: clamp(d.spin, 0, 1),
    top: n(d.top, 0, 160),
    kick: n(d.kick, 0, 2),
    k: Math.round(n(d.k, 0, 6)),
    seed: d.seed | 0,
  };
}
// what a batter who has been fooled thinks is coming
function looksLike(d) {
  const o = { ...d, top: 0, kick: 0 };
  if (d.k === 1) o.tz = -3.9;
  else if (d.k === 2) o.tz = -6;
  else if (d.k === 3) o.pace = d.pace + 3.5;
  else if (d.k === 6) o.curl = 0.6;
  else o.curl = d.curl * 0.4;
  return o;
}
// The help a batter gets pulls the bat towards the ball they read. Aim nearer to where the decoy would go than to where the
// ball really goes, and it pulls towards the decoy, less so once the ball has shown its hand off the road.
// see: where it really goes, decoy: where it looks like going (null when there is nothing to be fooled by), since: seconds since it pitched
function helpTo(see, decoy, aim, since) {
  if (!decoy || Math.hypot(aim.x - see.x, aim.y - see.y) <= Math.hypot(aim.x - decoy.x, aim.y - decoy.y)) return see;
  const k = clamp((since - 0.05) / 0.14, 0, 1);
  return { x: lerp(decoy.x, see.x, k), y: lerp(decoy.y, see.y, k) };
}
const decoyOf = (d, again) => (BALLS[d.k] && BALLS[d.k].trick && !again ? foresee(looksLike(d)) : null);
// ---------- the computer ----------
// hist: the kinds bowled so far this innings, newest last
function duelBall(lv, hist = [], hurt = 0) {
  const last = hist[hist.length - 1],
    trick = Math.random() < [0.2, 0.36, 0.5][lv] + (hurt && lv ? 0.15 : 0);
  let k = trick ? [1, 2, 3, 6][Math.floor(Math.random() * 4)] : Math.random() < 0.6 ? 0 : 4 + Math.floor(Math.random() * 2);
  if (k === last && Math.random() < [0.4, 0.8, 1][lv]) k = k ? 0 : 4 + Math.floor(Math.random() * 2);
  const s = 0.3 + (0.05 + lv * 0.18 + Math.random() * 0.4) * 3.2,
    sx = clamp(gauss() * (0.24 + lv * 0.08), -0.6, 0.6),
    // spin and swing start wide of where they should finish
    drift = k === 4 ? -0.25 : k > 4 ? 0.4 : 0.12 + sx * 0.12;
  const m = {
    x: clamp(drift + gauss() * [0.3, 0.2, 0.12][lv], -0.95, 0.95),
    z: clamp((k === 0 && Math.random() < 0.25 ? -6.8 : -4.2) + gauss() * [1.2, 0.8, 0.5][lv], -9, -1.5),
  };
  return makeBall(k, m, { off: gauss() * [0.19, 0.125, 0.075][lv], s, sx }).d;
}
// rep: how many times running it has now seen this very ball
function duelSwing(d, lv, hist = [], rep = 0) {
  const s = botSwing(d, lv);
  if (!s) return s;
  // hist ends with this ball. The same one twice running is easy to read, as it is for a person
  const seen = hist.slice(-4, -1).filter((k) => k === d.k).length,
    read = hist[hist.length - 2] === d.k || Math.random() < [0.3, 0.62, 0.86][lv] + 0.1 * seen,
    m = read ? Math.random() * 0.1 : 0.3 + Math.random() * 0.45,
    a = foresee(d),
    b = foresee(looksLike(d));
  // steadier hands than before, as there is more to read
  s.x = lerp(a.x, s.x, 0.8);
  s.t = lerp(a.t - TC, s.t, 0.8);
  s.x += clamp((b.x - a.x) * m, -0.6, 0.6);
  s.y = clamp(s.y + (b.y - a.y) * m, 0.1, 1.6);
  s.t += (b.t - a.t) * m;
  if (rep) {
    // on Easy it only gets a little surer: a beginner who repeats a ball pays for it, but can still win
    const r = lv ? Math.min(0.9, 0.35 + 0.25 * rep) : Math.min(0.3, 0.08 + 0.08 * rep);
    s.x = lerp(s.x, a.x, r);
    s.y = lerp(s.y, a.y, r);
    s.t = lerp(s.t, a.t - TC, r);
    if (d.k === 2) s.loft = false; // no more hooks on to the roof
  }
  return s;
}
const compHands = (ch, lv) => Math.random() < clamp(ch + [-0.35, -0.12, 0.04][lv], 0.05, 0.97);
// which end the computer throws at: 0 where the batter is running to, 1 near stumps, 2 far stumps
function compEnd(b, lv) {
  if (!b.leg || !b.want || Math.random() > [0, 0.5, 0.9][lv]) return 0;
  const h = b.holder,
    to = b.side ? 0 : -17,
    T = throwT(b, Math.hypot(h.x, h.z - to));
  return (1 - b.prog) * RUNT < T ? (to ? 1 : 2) : 0;
}
// ---------- catches ----------
// will a fielder get to this one before it lands? Plays the same ball forward, so the answer is exact
function foreCatch(b) {
  const c = Object.assign(Object.create(Ball.prototype), b);
  c.b = { p: { ...b.b.p }, v: { ...b.b.v }, w: { ...b.b.w }, sw: 0 };
  c.f = b.f.map((f) => ({ ...f }));
  c.ev = [];
  c.rnd = () => 0.5;
  c.ask = true;
  c.leg = 0;
  for (let i = 0; i < 1100 && !c.cup; i++) {
    if (c.bounced || c.touch || c.res) return null;
    c.step();
  }
  return c.cup ? { n: c.n, from: b.n, i: c.f.indexOf(c.cup.f), ch: c.cup.ch } : null;
}
// seconds before and after the perfect moment that still hold it: easy ones are kinder. kind: 2 Easy, 1 Medium and friends, 0 Hard.
// Except on Hard there is time to see green and then press
const catchWin = (ch, kind) =>
  kind === 2 ? [0.42 + 0.12 * ch, 0.25] : kind ? [0.3 + 0.12 * ch, 0.16] : [0.045 + 0.065 * ch, 0.045 + 0.065 * ch];
if (typeof module !== 'undefined')
  module.exports = { PICKS, BAND, SWEEP, NOSTOP, meterAt, bandOf, spotFor, bowlBall, sameBall, BALLS, LOAD, landing, makeBall, cleanBall, looksLike, helpTo, decoyOf, duelBall, duelSwing, compHands, compEnd, foreCatch, catchWin };

