// Quick reactions to the friend. Each one waits until the ball is dead, on both screens.
const TAUNTS = [
  // words, then the tune: [vowel, seconds, pitch, loudness, starts with a hiss]
  ['Nice shot!', [['a', 0.13, 1.05, 0.9], ['i', 0.08, 1.2, 0.6], ['o', 0.3, 1.4, 1, 1]]],
  ['Semma da!', [['e', 0.13, 1.25, 1, 1], ['m', 0.09, 1.1, 0.4], ['a', 0.13, 1, 0.8], ['a', 0.26, 0.82, 0.8]]],
  ['Easy da', [['i', 0.3, 0.95, 0.9], ['i', 0.14, 1.12, 0.7, 1], ['a', 0.28, 0.78, 0.8]]],
  ['Chal chal!', [['a', 0.15, 1.2, 1, 1], ['u', 0.05, 1, 0.2], ['a', 0.24, 1.42, 1, 1]]],
  ['Enna da idhu?', [['e', 0.12, 1, 0.9], ['a', 0.12, 1.08, 0.8], ['a', 0.16, 0.95, 0.8], ['i', 0.12, 1.2, 0.8], ['u', 0.32, 1.6, 0.9]]],
  ['Arre yaar!', [['a', 0.1, 1, 0.8], ['e', 0.2, 1.35, 1], ['i', 0.06, 1.1, 0.5], ['a', 0.42, 0.74, 0.9]]],
  ['Lucky, lucky!', [['a', 0.1, 1.1, 0.9], ['i', 0.11, 1.35, 0.8, 1], ['a', 0.1, 1.25, 0.9], ['i', 0.24, 1.55, 0.9, 1]]],
  ['Vaa, paakalaam!', [['a', 0.24, 1.2, 1], ['a', 0.16, 0.95, 0.8, 1], ['a', 0.09, 1.05, 0.7], ['a', 0.3, 0.85, 0.9], ['m', 0.12, 0.8, 0.4]]],
];

class Taunts {
  constructor() {
    this.q = [null, null, null, null]; // waiting, one per player
    this.at = [0, 1, 2, 3].map(() => new THREE.Vector3());
    this.up = [0, 0, 0, 0]; // seconds each bubble has left
    this.i = [0, 0, 0, 0];
    this.last = [];
    this.open = false;
    this.mine = this.heard = this.bot = -1e9;
    this.botT = 0;
    this.busy = false;
    let off = null;
    try {
      off = localStorage.gullyHush;
    } catch (e) {}
    this.mute = off === '1';
    const bar = (this.bar = document.querySelector('#tks'));
    bar.replaceChildren(
      ...TAUNTS.map(([t], i) => {
        const b = document.createElement('button'),
          k = document.createElement('kbd');
        k.textContent = i + 1;
        b.append(k, ' ' + t);
        b.onclick = () => this.send(i);
        return b;
      }),
    );
    // first in line for keys, so while the strip is open the numbers mean reactions and nothing else hears them
    addEventListener('keydown', (e) => this.key(e), true);
    addEventListener('keyup', (e) => {
      if (e.key.toLowerCase() === 'c' && this.open && this.down && performance.now() - this.down > 350) this.show(false);
      if (e.key.toLowerCase() === 'c') this.down = 0;
    });
    addEventListener('blur', () => this.show(false));
    const b = (this.btn = document.querySelector('#tk'));
    b.onclick = () => {
      this.show(!this.open);
      b.blur();
    };
    const m = (this.sw = document.querySelector('#mr'));
    m.onclick = () => {
      this.mute = !this.mute;
      try {
        localStorage.gullyHush = this.mute ? '1' : '0';
      } catch (e) {}
      if (this.mute) for (let i = 0; i < 4; i++) if (i !== mySlot()) this.drop(i);
      this.label();
    };
    this.label();
  }
  label() {
    this.sw.textContent = 'Their reactions: ' + (this.mute ? 'off' : 'on');
    this.sw.setAttribute('aria-pressed', this.mute);
  }
  key(e) {
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'c' && !e.repeat) {
      if (this.open) this.show(false);
      else {
        this.show(true);
        this.down = this.open ? performance.now() : 0;
      }
      return;
    }
    if (!this.open) return;
    const n = '12345678'.indexOf(k);
    if (k.length === 1 && n >= 0) {
      if (!e.repeat) this.send(n);
    } else if (k === 'escape') this.show(false);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  show(v) {
    // on a phone the strip would sit over the ball, so not while one is being bowled
    v = !!v && inMatch() && !held() && !(touch && this.live());
    if (v === this.open) return;
    this.open = v;
    this.t = 0;
    this.bar.hidden = !v;
    this.btn.setAttribute('aria-expanded', v);
    if (v) this.cool();
  }
  cool() {
    const w = performance.now() - this.mine < 4000;
    if (w !== this.wait) {
      this.wait = w;
      this.bar.classList.toggle('wait', w);
    }
  }
  live() {
    return ph === 'run' || ph === 'live' || ph === 'chase';
  }
  send(i) {
    const n = performance.now();
    if (!inMatch() || held() || n - this.mine < 4000) return;
    this.mine = n;
    this.show(false);
    snd.start();
    this.q[mySlot()] = i;
    send({ k: 'tn', i });
    if (solo && Math.random() < 0.45) this.reply(TAUNT_BACK[i], 1.4 + Math.random());
  }
  recv(m) {
    const n = performance.now();
    if (this.mute || !inMatch() || !Number.isInteger(m.i) || !TAUNTS[m.i]) return;
    const f = T2 ? m.z : other(me);
    if (n - (this.last[f] ?? this.heard) < 2500) return;
    this.last[f] = n;
    this.q[f] = m.i;
  }
  reply(L, wait) {
    const n = performance.now();
    if (this.mute || n - this.bot < 9000) return;
    this.bot = n;
    this.next = L[Math.floor(Math.random() * L.length)];
    this.botT = wait;
  }
  // the computer has a view on some balls
  react(r) {
    if (!solo || r.wide) return;
    const mine = iBat(),
      big = r.runs >= 4;
    if (!(r.out || big) || Math.random() > 0.5) return;
    this.reply(r.out ? (mine ? [2, 3, 4] : [5, 4]) : mine ? [0, 6, 1] : [2, 7, 3], 0.5);
  }
  drop(i) {
    this.q[i] = null;
    if (this.up[i] > 0) life.hush(this.tone(i));
    this.up[i] = 0;
  }
  clear() {
    this.show(false);
    this.botT = 0;
    for (let i = 0; i < 4; i++) this.drop(i);
  }
  // the bubble's colour, by side
  tone(i) {
    return T2 ? 'q' + i : 'p' + i;
  }
  head(i) {
    const P = T2 ? T2.body[i] : batter[i];
    return this.at[i].copy(P.head.position).add(P.g.position).setY(P.head.position.y + P.g.position.y + 0.26);
  }
  tick(dt) {
    const L = this.live();
    if (this.open) {
      this.cool();
      if ((this.t += dt) > 8 || (L && !this.busy)) this.show(false);
    }
    this.busy = L;
    if (this.botT > 0 && (this.botT -= dt) <= 0) this.q[other(me)] = this.next;
    for (let i = 0; i < (T2 ? 4 : 2); i++) {
      if (this.up[i] > 0) {
        this.head(i);
        this.up[i] -= dt;
        // the bowler has started in: clear the view, and say it again later if nobody could have read it
        if (L) {
          const early = this.up[i] > 1.3;
          this.drop(i);
          if (early) this.q[i] = this.i[i];
        }
      }
      if (this.q[i] === null || L || this.up[i] > 0 || !life.seen(this.head(i))) continue;
      const n = (this.i[i] = this.q[i]);
      this.q[i] = null;
      this.up[i] = 2.1;
      life.say(TAUNTS[n][0], this.at[i], 2.1, this.tone(i));
      this.sound(n, i);
    }
  }
  sound(n, i) {
    if (!snd.ok) return;
    snd.voice(snd.out(i === mySlot() ? 0.12 : -0.12, 0.5), snd.x.currentTime + 0.01, {
      f: (i ? 172 : 205) * (0.96 + Math.random() * 0.08),
      k: i ? 0.98 : 1.06,
      g: 0.2,
      breath: 0.16,
      vib: 0.03,
      syl: TAUNTS[n][1],
    });
  }
}
// what the computer may answer to each one
const TAUNT_BACK = [[2, 7], [2, 1], [6, 7], [4, 3], [5, 2], [2, 3], [2, 7], [7, 3]];
