// 2v2 rooms. Four browsers, no server: the host is the hub. Everyone else is connected only to the host, which checks every
// message, stamps who it came from (z) and passes it on. js/team.js has the match side of 2v2.
class Hub {
  constructor(net) {
    this.net = net;
    this.links = [];
    let beat = performance.now();
    this.hb = setInterval(() => {
      const n = performance.now(),
        slept = n - beat > 4000;
      beat = n;
      for (const L of [...this.links]) {
        if (slept) L.seen = n;
        this.out(L, { k: 'pi', t: n });
        // a player who has switched apps gets two minutes, as in 1v1
        if (n - L.seen > (L.seat >= 0 && T2 && T2.hold[L.seat] ? 120000 : 12000)) this.drop(L);
      }
      if (T2 && this.links.length) T2.pingAll();
    }, 1000);
  }
  accept(c) {
    if (this.links.length > 7) {
      c.close();
      return;
    }
    const L = { c, seat: -1, name: '', seen: performance.now(), ping: 0, pend: false, n: 0, sec: 0 };
    this.links.push(L);
    try {
      const f = (L.fast = c.peerConnection.createDataChannel('move', { negotiated: true, id: 900, ordered: false, maxRetransmits: 0 }));
      f.onmessage = (e) => {
        L.seen = performance.now();
        try {
          if (T2 && this.calm(L)) T2.moved(L, JSON.parse(e.data));
        } catch (x) {}
      };
    } catch (e) {
      L.fast = null;
    }
    c.on('data', (m) => {
      L.seen = performance.now();
      if (!m || typeof m !== 'object' || !T2 || !this.calm(L)) return;
      if (m.k === 'pi') this.out(L, { k: 'po', t: m.t });
      else if (m.k === 'po') {
        const r = clamp(performance.now() - m.t, 0, 5000);
        if (Number.isFinite(r)) L.ping = L.ping ? L.ping * 0.7 + r * 0.3 : r;
      } else if (m.k === 'hi') {
        if (L.seat < 0) T2.joined(L, cleanName(m.n, 'Guest'));
      } else if (L.seat < 0) return;
      else if (m.k === 's') T2.moved(L, m.d);
      else T2.fromGuest(L, m);
    });
    const lost = () => this.drop(L);
    c.on('close', lost);
    c.on('error', lost);
  }
  // nobody needs more than this many messages a second
  calm(L) {
    const s = (performance.now() / 1000) | 0;
    if (s !== L.sec) {
      L.sec = s;
      L.n = 0;
    }
    return ++L.n < 150;
  }
  out(L, m) {
    try {
      if (L.c.open) L.c.send(m);
    } catch (e) {}
  }
  tx(m, not) {
    for (const L of this.links) if (L !== not && L.seat >= 0) this.out(L, m);
  }
  state(d, not) {
    for (const L of this.links) {
      const f = L.fast;
      if (L === not || L.seat < 0) continue;
      if (f && f.readyState === 'open') {
        if (f.bufferedAmount < 4000) f.send(JSON.stringify(d));
      } else this.out(L, { k: 's', d });
    }
  }
  drop(L) {
    const i = this.links.indexOf(L);
    if (i < 0) return;
    this.links.splice(i, 1);
    try {
      L.c.close();
    } catch (e) {}
    if (T2 && L.seat >= 0) T2.gone(L);
  }
  full(L) {
    this.out(L, { k: 'full', n: 4 });
    this.links.splice(this.links.indexOf(L), 1);
    setTimeout(() => L.c.close(), 500);
  }
  close() {
    clearInterval(this.hb);
    const l = this.links;
    this.links = [];
    for (const L of l)
      try {
        L.c.close();
      } catch (e) {}
  }
}

// ---------- the lobby card ----------
const Lobby = {
  // t: the team object, or nothing for a 1v1 room
  draw(t) {
    const box = $('#sides');
    document.querySelector('#lobby').classList.toggle('two', !!t);
    box.hidden = !t;
    show('#go2', !!t && t.host);
    show('#lvb', !!t && t.host && t.seats.some((s) => !s.st));
    $('#lback').textContent = t && !t.host ? 'Leave' : 'Cancel';
    if (!t) {
      $('#lt').textContent = 'Send either one to your friend. The match starts when they join.';
      return;
    }
    const people = t.seats.filter((s) => s.st).length,
      wait = !t.host && t.g > 0;
    $('#code').textContent = net.code;
    box.replaceChildren(
      ...[0, 1].map((side) => {
        const d = document.createElement('div'),
          h = document.createElement('h3');
        d.className = 'side s' + side;
        h.textContent = TEAMS[side];
        d.append(
          h,
          ...[0, 1].map((p) => {
            const i = side * 2 + p,
              s = t.seats[i],
              b = document.createElement('button'),
              n = document.createElement('b'),
              e = document.createElement('small');
            n.textContent = s.st ? s.n : 'Computer';
            e.textContent = i === t.my ? 'You' : s.st ? 'Swap with ' + s.n : 'Move here';
            b.className = i === t.my ? 'mine' : s.st ? '' : 'free';
            b.disabled = i === t.my || t.g > 0;
            if (t.g > 0) e.textContent = i === t.my ? 'You' : '';
            b.append(n, e);
            b.onclick = () => {
              snd.click();
              t.sit(i);
            };
            return b;
          }),
        );
        return d;
      }),
    );
    $('#lt').textContent = wait
      ? t.g === 1
        ? 'A match is on. You are in at the next ball.'
        : 'You are in the next match. It starts when everyone is ready.'
      : t.host
        ? people < 2
          ? 'Send the code or link to up to three friends. The computer fills empty places.'
          : 'Tap a place to move. The computer fills empty places.'
        : 'Tap a place to move. ' + t.seats[t.hostSeat].n + ' starts the match.';
    const g = $('#go2');
    g.disabled = people < 2;
    g.textContent = people < 2 ? 'Waiting for a friend' : 'Start the match';
    $('#lset').textContent =
      `${t.o} ${t.o === 1 ? 'over' : 'overs'} each` + (t.best > 1 ? ', best of 3' : '') + (t.place ? ', ' + t.place : '');
  },
  open(t) {
    this.draw(t);
    show('#lobby', true);
    $('#menu').style.display = 'none';
  },
};
