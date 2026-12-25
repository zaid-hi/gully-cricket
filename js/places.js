// The places you can play in: sizes, surfaces and rules only, no drawing, so it also runs in Node.
// Each entry lists just what differs from the street. How they look is in js/placeart.js.
const PLACES = (() => {
  // ---- terrace: a rooftop with a knee-high wall. Taller bits (stair room, water tanks, washing) keep the ball in
  const TH = 6.4,
    TE = -54,
    TALL = [
      { s: -1, z0: -30, z1: -23.4, h: 2.7, t: 'wall', e: 0.62, top: 1 }, // stair room
      { s: 1, z0: -38.5, z1: -31.5, h: 2.5, t: 'drum', e: 0.6, top: 1 }, // water tanks
      { s: 1, z0: -20.4, z1: -12.6, h: 2.15, t: 'cloth', e: 0.12 }, // washing on a line
      { s: -1, z0: -44.6, z1: -37.4, h: 2.15, t: 'cloth', e: 0.12 },
      { s: -1, z0: -3, z1: 9, h: 2.6, t: 'wall', e: 0.6, top: 1 }, // either side of the batter
      { s: 1, z0: -3, z1: 9, h: 2.6, t: 'wall', e: 0.6, top: 1 },
    ],
    LOW = { h: 1.05, t: 'wall', e: 0.6 };
  const terrace = {
    id: 'terrace',
    name: 'Terrace',
    rule: 'Over the front wall is six. Over the side, the ball is gone and you are out.',
    half: TH,
    roof: 40, // nothing overhead to land on
    hi: 4.6, // tallest thing that throws a shadow
    end: TE,
    endh: 1.1,
    drop: -9.4, // the street below
    cow: false,
    tall: TALL,
    // the two kids sit on the stair room
    perch: [
      [-TH - 0.02, 2.81, -25.4, 1.25],
      [-TH - 0.02, 2.81, -26.5, 1.1],
    ],
    side(s, z) {
      for (const q of TALL) if (q.s === s && z > q.z0 && z < q.z1) return q;
      return LOW;
    },
    windows: [],
    patch: [
      { t: 'crack', x: -0.38, z: -4.4, r: 0.42 },
      { t: 'crack', x: 0.5, z: -3, r: 0.36 },
      { t: 'lid', x: 0.25, z: -6.7, r: 0.36 },
      { t: 'crack', x: -0.7, z: -7.7, r: 0.4 },
    ],
    boxes: [
      { t: 'step', x: TH - 0.25, z: -23.6, w: 0.5, h: 0.42, d: 1.3 },
      { t: 'pots', x: -TH + 0.28, z: -14, w: 0.56, h: 0.42, d: 2.6 },
      { t: 'pots', x: TH - 0.28, z: -43, w: 0.56, h: 0.42, d: 2.6 },
    ],
    posts: [
      { t: 'drum', x: -5.95, z: -18.6, r: 0.36, h: 0.95 },
      { t: 'drum', x: 5.95, z: -29.6, r: 0.36, h: 0.95 },
    ],
    spots: [
      [-1, -26.7, 1.35, 0.8],
      [1, -35, 1.3, 0.8],
      [-1, -20.8, 0.53, 0.46],
      [1, -26.4, 0.53, 0.46],
      [-1, -33.6, 0.53, 0.46],
    ].map(([s, z, y, r]) => ({ s, z, y, r })),
    fields: {
      Balanced: [
        [-2.9, -12.5],
        [2.7, -23],
        [-0.4, -37],
      ],
      Straight: [
        [1.3, -18.5],
        [-2.4, -30],
        [2.1, -43],
      ],
      Attacking: [
        [3, -7],
        [-3.1, -8],
        [0.2, -26],
      ],
    },
  };
  // ---- monsoon: the street in the rain
  const W = (x, z, r) => ({ t: 'puddle', x, z, r });
  const monsoon = {
    id: 'monsoon',
    name: 'Monsoon',
    rule: 'Wet road. The ball skids low off shiny patches and dies in puddles.',
    patch: [
      { t: 'slick', x: 0.4, z: -4.3, r: 0.52 },
      { t: 'slick', x: -0.42, z: -3, r: 0.46 },
      { t: 'slick', x: -0.3, z: -6.6, r: 0.55 },
      { t: 'lid', x: 0.62, z: -7.4, r: 0.36 },
      W(-2.6, -10.8, 1.1),
      W(2.5, -14.2, 1.25),
      W(-1.5, -20.4, 1.4),
      W(3, -23.6, 1.1),
      W(0.9, -28.6, 1.5),
      W(-3.1, -31.4, 1.2),
      W(2.6, -35.6, 1.35),
      W(-1.4, -39.8, 1.5),
      W(1.8, -46, 1.6),
      W(-2.6, -51, 1.5),
    ],
  };
  // ---- night: a tube light at the batter's end, dark at the other
  const night = {
    id: 'night',
    name: 'Night',
    rule: 'The far end is dark. Fielders there are slow and drop more.',
    dark: -27,
    boxes: [
      ...STREET.boxes,
      // neighbours sitting out on two of the steps
      { t: 'folk', x: -4.93, z: -23.4, w: 0.54, h: 1.15, d: 1.3 },
      { t: 'folk', x: -4.93, z: -35.5, w: 0.54, h: 1.15, d: 1.3 },
    ],
  };
  const street = { id: 'street', name: 'Street', rule: 'Break a window or land on a roof and you are out.' };
  return { street, terrace, monsoon, night };
})();
const placeOk = (id) => (typeof id === 'string' && Object.hasOwn(PLACES, id) ? id : 'street');
if (typeof module !== 'undefined') module.exports = { PLACES, placeOk };
