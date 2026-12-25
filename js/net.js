// Two browsers talk to each other directly. PeerJS's free public service only introduces them.
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  PRE = 'gully-cricket-16-';
const cleanName = (n, d) =>
  String(n || '')
    .replace(/[^\p{L}\p{N} ._'-]/gu, '')
    .trim()
    .slice(0, 14) || d;
const NOPE = 'Could not reach the matching service. Check your internet and try again.';
// PeerJS tries out the browser's call features as it loads, which freezes the page for half a second or more.
// Only rooms need it, so it is loaded when someone hosts or joins
let peerLib = null;
const peerJs = () =>
  (peerLib ??= new Promise((y, x) => {
    const s = document.createElement('script'),
      bad = () => {
        s.remove();
        peerLib = null;
        x(new Error(NOPE));
      },
      t = setTimeout(bad, 12000);
    s.onload = () => {
      clearTimeout(t);
      y();
    };
    s.onerror = () => {
      clearTimeout(t);
      bad();
    };
    s.src = 'vendor/peerjs.js';
    document.head.append(s);
  }));
class Net {
  constructor(on) {
    this.on = on;
    this.reset();
  }
  reset() {
    if (this.hub) this.hub.close(); // 2v2 host: see lobby.js
    this.hub = null;
    this.peer = this.c = this.fast = null;
    this.isHost = false;
    this.code = '';
    this.ok = false;
    this.ping = 0;
    clearInterval(this.hb);
  }
  get live() {
    return this.ok;
  }
  async open(id) {
    await peerJs();
    return new Promise((y, x) => {
      const p = new Peer(id, { debug: 0 }),
        t = setTimeout(() => {
          p.destroy();
          x(new Error(NOPE));
        }, 12000);
      p.once('open', () => {
        clearTimeout(t);
        y(p);
      });
      p.once('error', (e) => {
        clearTimeout(t);
        p.destroy();
        x(e);
      });
    });
  }
  say(e) {
    const t = e && e.type;
    return t === 'peer-unavailable'
      ? new Error('No match with that code. Check it, and both refresh the page.')
      : t
        ? new Error(NOPE)
        : e;
  }
  async host(name, four) {
    this.leave();
    const me = (this.tok = {});
    this.name = name;
    let p, code;
    for (let i = 0; !p; i++) {
      code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => ABC[v % 24]).join('');
      try {
        p = await this.open(PRE + code);
      } catch (e) {
        if (e.type !== 'unavailable-id' || i > 4) throw this.say(e);
      }
    }
    if (this.tok !== me) {
      p.destroy();
      return null;
    }
    this.peer = p;
    this.code = code;
    this.isHost = true;
    if (four) {
      this.hub = new Hub(this);
      this.ok = true;
    }
    p.on('error', () => {});
    p.on('disconnected', () =>
      setTimeout(() => {
        if (this.peer === p && !p.destroyed) p.reconnect();
      }, 1500),
    );
    p.on('connection', (c) => {
      c.on('open', () => {
        if (this.hub) {
          this.hub.accept(c);
          return;
        }
        if (this.c && this.c !== c) {
          c.send({ k: 'full' });
          setTimeout(() => c.close(), 500);
          return;
        }
        this.c = c;
        this.wire(c);
      });
    });
    return code;
  }
  async join(code, name) {
    this.leave();
    const me = (this.tok = {});
    this.name = name;
    let p;
    try {
      p = await this.open(undefined);
    } catch (e) {
      throw this.say(e);
    }
    if (this.tok !== me) {
      p.destroy();
      return;
    }
    this.peer = p;
    this.code = code;
    try {
      await new Promise((y, x) => {
        const t = setTimeout(
            () =>
              x(
                new Error(
                  'Found the match but could not connect. A strict office or mobile network can block this. Try another Wi-Fi.',
                ),
              ),
            20000,
          ),
          fin = (f, v) => {
            clearTimeout(t);
            f(v);
          };
        p.on('error', (e) => fin(x, this.say(e)));
        const c = p.connect(PRE + code, { serialization: 'json', reliable: true });
        c.on('open', () => {
          this.c = c;
          this.wire(c);
          this.tx({ k: 'hi', n: name });
        });
        this.yes = () => fin(y);
        this.no = (m) => fin(x, new Error(m));
        c.on('close', () => fin(x, new Error('The match closed.')));
      });
    } catch (e) {
      this.leave();
      throw e;
    }
  }
  wire(c) {
    c.seen = performance.now();
    this.away = false;
    let beat = c.seen;
    // movement goes on its own channel that never waits for a lost packet
    try {
      const f = (this.fast = c.peerConnection.createDataChannel('move', {
        negotiated: true,
        id: 900,
        ordered: false,
        maxRetransmits: 0,
      }));
      f.onmessage = (e) => {
        c.seen = performance.now();
        try {
          this.on.state(JSON.parse(e.data));
        } catch (x) {}
      };
    } catch (e) {
      this.fast = null;
    }
    c.on('data', (m) => {
      c.seen = performance.now();
      if (!m || typeof m !== 'object') return;
      if (m.k === 'hi' && this.isHost) {
        if (this.ok) return; // only the first hello starts a match
        this.foe = cleanName(m.n, 'Guest');
        this.ok = true;
        this.tx({ k: 'ok', n: this.name });
        this.on.ready();
      } else if (m.k === 'ok' && !this.isHost) {
        this.foe = cleanName(m.n, 'Host');
        this.ok = true;
        this.yes();
        this.on.ready();
      } else if (m.k === 'full') {
        this.no && this.no(m.n === 4 ? 'That room is full. Four people are already in it.' : 'That match already has two players.');
      } else if (m.k === 's2' && !this.ok && !this.isHost) {
        this.ok = true;
        this.yes();
        this.on.four(m);
      } else if (m.k === 'pi') this.tx({ k: 'po', t: m.t });
      else if (m.k === 'po') {
        const r = performance.now() - m.t;
        this.ping = this.ping ? this.ping * 0.7 + r * 0.3 : r;
      } else if (m.k === 's') this.on.state(m.d);
      else if (this.ok) this.on.msg(m);
    });
    const lost = () => {
      if (this.c !== c) return;
      const was = this.ok,
        host = this.isHost;
      this.leave();
      if (was) this.on.end('Your friend left the match.');
      else if (host) this.on.end('Your friend dropped out before the match began. Host the room again.');
    };
    c.on('close', lost);
    c.on('error', lost);
    // a friend who has switched apps gets two minutes; if it was this device that slept, start counting again
    this.hb = setInterval(() => {
      const n = performance.now();
      if (n - beat > 4000) c.seen = n;
      beat = n;
      this.tx({ k: 'pi', t: n });
      if (n - c.seen > (this.away ? 120000 : 12000)) lost();
    }, 1000);
  }
  tx(m) {
    if (this.hub) {
      this.hub.tx(m);
      return;
    }
    try {
      if (this.c && this.c.open) this.c.send(m);
    } catch (e) {}
  }
  state(d) {
    if (this.hub) {
      this.hub.state(d);
      return;
    }
    const f = this.fast;
    if (f && f.readyState === 'open') {
      if (f.bufferedAmount < 4000) f.send(JSON.stringify(d));
    } else this.tx({ k: 's', d });
  }
  leave() {
    this.tok = null;
    const p = this.peer;
    this.reset();
    if (p) p.destroy();
  }
}
