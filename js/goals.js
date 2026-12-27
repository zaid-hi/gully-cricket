// Small goals to try, one after another, kept in this browser (gullyGoals). They only read results: nothing here changes a ball.
// A goal from a ball waits until that ball is settled, because a trial ball can cancel it. Not counted in 2v2.
const GOALS = [
  ['run', 'Take a run'],
  ['four', 'Hit the end wall for 4'],
  ['bowled', 'Bowl someone out'],
  ['win', 'Win a match'],
  ['six', 'Hit a six'],
  ['two', 'Run 2 off one ball'],
  ['target', 'Hit the +4 target'],
  ['caught', 'Get someone out caught'],
  ['fifteen', 'Score 15 in one innings'],
  ['aunty', 'Break a window and escape from aunty'],
  ['safe', 'Win without losing a wicket'],
  ['medium', 'Beat the computer on Medium'],
  ['runout', 'Run someone out'],
  ['places', 'Win in all 4 places'],
  ['friend', 'Beat a friend'],
  ['hard', 'Beat the computer on Hard'],
];
class Goals {
  constructor() {
    this.wait = [];
    let o = null;
    try {
      o = JSON.parse(store('gullyGoals', 'null'));
    } catch (e) {}
    const list = (v, ok) => (Array.isArray(v) ? [...new Set(v.filter((k) => ok.includes(k)))] : []);
    this.done = list(o && o.d, GOALS.map((g) => g[0]));
    this.where = list(o && o.p, Object.keys(PLACES)); // places won in
  }
  get next() {
    return GOALS.find((g) => !this.done.includes(g[0]));
  }
  // what is left to do, in words. Four places take a while, so say how far it has got
  text(g) {
    return g[1] + (g[0] === 'places' && !this.done.includes('places') ? ` (${this.where.length} so far)` : '');
  }
  save() {
    save('gullyGoals', JSON.stringify({ d: this.done, p: this.where }));
  }
  drop() {
    this.wait = [];
  }
  // the ball was taken back. Getting away from aunty still happened
  undo() {
    this.wait = this.wait.filter((k) => k === 'aunty');
  }
  // mine: I was batting. r: the ball's result
  ball(mine, r) {
    const W = this.wait;
    if (r.wide) return;
    if (!mine) {
      if (r.how === 'bowled' || r.how === 'played on') W.push('bowled');
      if (r.how === 'caught') W.push('caught');
      if (r.how === 'run out') W.push('runout');
      return;
    }
    if (r.how === 'runs' && r.runs > (r.dbl ? 4 : 0)) {
      // the target alone gives 4 without a run being taken
      W.push('run');
      if (!r.dbl && r.runs > 1) W.push('two');
    }
    if (r.how === 'over the wall' || r.how === 'boundary') W.push(r.runs === 6 || r.runs === 12 ? 'six' : 'four');
    if (r.dbl) W.push('target');
  }
  // m: { mine: my innings, vs: 'cpu' or 'friend', lv, place }
  won(m) {
    this.wait.push('win', m.vs === 'cpu' ? ['', 'medium', 'hard'][m.lv] : 'friend');
    if (!m.mine.w) this.wait.push('safe');
    if (!this.where.includes(m.place)) this.where.push(m.place);
    if (this.where.length === Object.keys(PLACES).length) this.wait.push('places');
    this.save();
  }
  // the ball stands: returns the goals it finished, in words
  settle(mine) {
    if (mine && mine.r >= 15) this.wait.push('fifteen');
    const L = GOALS.filter((g) => this.wait.includes(g[0]) && !this.done.includes(g[0]));
    this.wait = [];
    if (!L.length) return [];
    this.done.push(...L.map((g) => g[0]));
    this.save();
    return L.map((g) => g[1]);
  }
  // the list on the menu
  draw() {
    const n = this.next;
    $('#gsum').textContent = `Goals: ${this.done.length} of ${GOALS.length}`;
    $('#gnext').textContent = n ? 'Next: ' + this.text(n) : 'All done!';
    $('#glist').replaceChildren(
      ...GOALS.map((g) => {
        const e = document.createElement('li'),
          ok = this.done.includes(g[0]);
        e.textContent = this.text(g);
        if (ok) {
          e.className = 'ok';
          e.setAttribute('aria-label', 'Done: ' + g[1]);
        }
        return e;
      }),
    );
  }
}
