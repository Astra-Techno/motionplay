/**
 * Bodies as the tracker sees them: joints in a box of 240 x 320, the floor at 300. For the drawn
 * figures of the experience and technology pages (PoseFigure.vue, MovePlate.vue).
 */
export type Dot = readonly [x: number, y: number];
export interface Pose {
  readonly head: Dot;
  /** Shoulder, elbow, wrist; hip, knee, ankle. The first of two is the left one in the picture. */
  readonly arms: readonly [readonly [Dot, Dot, Dot], readonly [Dot, Dot, Dot]];
  readonly legs: readonly [readonly [Dot, Dot, Dot], readonly [Dot, Dot, Dot]];
  /** The way a hand, a foot or the body went: start, bend, end. */
  readonly went?: readonly (readonly [Dot, Dot, Dot])[];
  /** Something both hands hold. */
  readonly bat?: Dot;
  readonly seat?: boolean;
}
const legs: Pose['legs'] = [
  [
    [104, 184],
    [101, 240],
    [99, 291],
  ],
  [
    [136, 184],
    [139, 240],
    [141, 291],
  ],
];
const down: Pose['arms'] = [
  [
    [94, 98],
    [83, 141],
    [80, 182],
  ],
  [
    [146, 98],
    [157, 141],
    [160, 182],
  ],
];
const up: Pose['arms'][1] = [
  [146, 96],
  [170, 62],
  [166, 18],
];
const upLeft: Pose['arms'][0] = [
  [94, 96],
  [70, 62],
  [74, 18],
];

export const poses = {
  stand: { head: [120, 54], arms: down, legs },
  raise: {
    head: [120, 54],
    arms: [down[0], up],
    legs,
    went: [
      [
        [190, 168],
        [218, 96],
        [192, 28],
      ],
    ],
  },
  both: { head: [120, 54], arms: [upLeft, up], legs },
  step: {
    head: [140, 56],
    arms: [
      [
        [115, 100],
        [92, 132],
        [84, 168],
      ],
      [
        [165, 98],
        [189, 128],
        [204, 158],
      ],
    ],
    legs: [
      [
        [114, 184],
        [92, 236],
        [62, 288],
      ],
      [
        [145, 185],
        [168, 236],
        [180, 291],
      ],
    ],
    went: [
      [
        [84, 20],
        [128, 4],
        [172, 20],
      ],
    ],
  },
  jump: {
    head: [120, 34],
    arms: [
      [
        [95, 78],
        [66, 58],
        [48, 22],
      ],
      [
        [145, 78],
        [174, 58],
        [192, 22],
      ],
    ],
    legs: [
      [
        [105, 160],
        [84, 200],
        [94, 246],
      ],
      [
        [135, 160],
        [156, 200],
        [146, 246],
      ],
    ],
    went: [
      [
        [120, 298],
        [120, 286],
        [120, 264],
      ],
    ],
  },
  squat: {
    head: [120, 116],
    arms: [
      [
        [95, 158],
        [70, 184],
        [88, 208],
      ],
      [
        [145, 158],
        [170, 184],
        [152, 208],
      ],
    ],
    legs: [
      [
        [104, 236],
        [66, 238],
        [82, 291],
      ],
      [
        [136, 236],
        [174, 238],
        [158, 291],
      ],
    ],
    went: [
      [
        [206, 70],
        [206, 120],
        [206, 164],
      ],
    ],
  },
  set: {
    head: [120, 60],
    arms: [
      [
        [95, 98],
        [72, 60],
        [103, 22],
      ],
      [
        [145, 98],
        [168, 60],
        [137, 22],
      ],
    ],
    legs: [
      [
        [104, 184],
        [96, 238],
        [84, 291],
      ],
      [
        [136, 184],
        [144, 238],
        [156, 291],
      ],
    ],
  },
  bump: {
    head: [120, 76],
    arms: [
      [
        [96, 116],
        [100, 158],
        [115, 194],
      ],
      [
        [144, 116],
        [140, 158],
        [125, 194],
      ],
    ],
    legs: [
      [
        [104, 198],
        [84, 242],
        [78, 291],
      ],
      [
        [136, 198],
        [156, 242],
        [162, 291],
      ],
    ],
  },
  smash: {
    head: [116, 54],
    arms: [
      [
        [92, 104],
        [58, 88],
        [34, 58],
      ],
      [
        [142, 92],
        [172, 62],
        [186, 20],
      ],
    ],
    legs: [
      [
        [104, 184],
        [84, 234],
        [70, 291],
      ],
      [
        [134, 182],
        [150, 236],
        [168, 288],
      ],
    ],
    went: [
      [
        [204, 34],
        [226, 96],
        [184, 158],
      ],
    ],
  },
  /** A fist far out, the other one at the chin. */
  punch: {
    head: [112, 56],
    arms: [
      [
        [88, 100],
        [70, 130],
        [98, 86],
      ],
      [
        [136, 96],
        [176, 92],
        [216, 84],
      ],
    ],
    legs: [
      [
        [100, 184],
        [84, 238],
        [70, 291],
      ],
      [
        [132, 184],
        [152, 236],
        [162, 291],
      ],
    ],
    went: [
      [
        [150, 128],
        [180, 130],
        [212, 110],
      ],
    ],
  },
  /** Both fists in front of the face. */
  guard: {
    head: [120, 60],
    arms: [
      [
        [95, 102],
        [84, 138],
        [107, 84],
      ],
      [
        [145, 102],
        [156, 138],
        [133, 84],
      ],
    ],
    legs: [
      [
        [104, 186],
        [92, 238],
        [82, 291],
      ],
      [
        [136, 186],
        [148, 238],
        [158, 291],
      ],
    ],
  },
  /** Both hands pushed away from the body. */
  push: {
    head: [104, 62],
    arms: [
      [
        [84, 106],
        [132, 122],
        [186, 112],
      ],
      [
        [130, 100],
        [160, 100],
        [200, 92],
      ],
    ],
    legs: [
      [
        [96, 188],
        [74, 238],
        [56, 291],
      ],
      [
        [128, 188],
        [150, 234],
        [152, 291],
      ],
    ],
    went: [
      [
        [150, 150],
        [186, 152],
        [214, 134],
      ],
    ],
  },
  batReady: {
    head: [108, 60],
    arms: [
      [
        [86, 104],
        [104, 146],
        [142, 152],
      ],
      [
        [134, 102],
        [160, 136],
        [146, 158],
      ],
    ],
    legs: [
      [
        [98, 186],
        [84, 238],
        [76, 291],
      ],
      [
        [130, 186],
        [144, 238],
        [156, 291],
      ],
    ],
    bat: [184, 250],
  },
  batUp: {
    head: [104, 60],
    arms: [
      [
        [82, 102],
        [110, 118],
        [152, 104],
      ],
      [
        [130, 98],
        [166, 120],
        [160, 96],
      ],
    ],
    legs: [
      [
        [96, 186],
        [80, 238],
        [68, 291],
      ],
      [
        [128, 186],
        [144, 238],
        [156, 291],
      ],
    ],
    bat: [206, 26],
  },
  batSwing: {
    head: [112, 64],
    arms: [
      [
        [92, 104],
        [58, 92],
        [44, 54],
      ],
      [
        [136, 108],
        [92, 82],
        [54, 50],
      ],
    ],
    legs: [
      [
        [100, 188],
        [74, 234],
        [58, 291],
      ],
      [
        [130, 190],
        [148, 240],
        [172, 288],
      ],
    ],
    bat: [92, 4],
    went: [
      [
        [214, 128],
        [140, 306],
        [30, 128],
      ],
    ],
  },
  danceA: {
    head: [126, 54],
    arms: [
      [
        [101, 98],
        [62, 100],
        [42, 64],
      ],
      [
        [151, 96],
        [186, 74],
        [204, 34],
      ],
    ],
    legs: [
      [
        [106, 184],
        [84, 232],
        [72, 291],
      ],
      [
        [138, 184],
        [160, 236],
        [150, 291],
      ],
    ],
  },
  danceB: {
    head: [112, 58],
    arms: [
      [
        [88, 100],
        [56, 74],
        [80, 36],
      ],
      [
        [138, 104],
        [172, 128],
        [196, 98],
      ],
    ],
    legs: [
      [
        [100, 186],
        [92, 240],
        [98, 291],
      ],
      [
        [132, 186],
        [174, 210],
        [156, 256],
      ],
    ],
    went: [
      [
        [208, 262],
        [218, 232],
        [204, 200],
      ],
    ],
  },
  danceC: {
    head: [120, 56],
    arms: [
      [
        [94, 98],
        [64, 126],
        [92, 156],
      ],
      [
        [146, 98],
        [176, 126],
        [148, 156],
      ],
    ],
    legs: [
      [
        [106, 186],
        [78, 236],
        [92, 291],
      ],
      [
        [138, 184],
        [146, 240],
        [168, 288],
      ],
    ],
  },
  sit: {
    head: [120, 100],
    arms: [
      [
        [94, 142],
        [80, 182],
        [92, 214],
      ],
      [
        [146, 140],
        [170, 106],
        [166, 62],
      ],
    ],
    legs: [
      [
        [104, 226],
        [92, 238],
        [92, 291],
      ],
      [
        [136, 226],
        [148, 238],
        [148, 291],
      ],
    ],
    seat: true,
  },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof poses;

const mid = (a: Dot, b: Dot): Dot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The 33 points in the order of the model: 11 of the head, 12 of the arms, 10 of the legs. */
export function allDots({ head: [x, y], arms, legs: two }: Pose): {
  head: Dot[];
  arms: Dot[];
  legs: Dot[];
} {
  const hand = ([, e, w]: readonly [Dot, Dot, Dot]): Dot[] => {
    const l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1;
    const [u, v] = [(w[0] - e[0]) / l, (w[1] - e[1]) / l];
    return [-1, 0, 1].map((s) => [
      w[0] + u * (s ? 11 : 17) - v * s * 7,
      w[1] + v * (s ? 11 : 17) + u * s * 7,
    ]);
  };
  const foot = ([, , a]: readonly [Dot, Dot, Dot], side: number): Dot[] => [
    [a[0] - side * 4, a[1] + 9],
    [a[0] + side * 15, a[1] + 9],
  ];
  return {
    head: [
      [x, y + 2],
      ...[-1, 1].flatMap((s) => [5, 9, 13].map((d): Dot => [x + s * d, y - 6])),
      [x - 20, y - 1],
      [x + 20, y - 1],
      [x - 6, y + 11],
      [x + 6, y + 11],
    ],
    arms: arms.flatMap((a) => [...a, ...hand(a)]),
    legs: two.flatMap((l, i) => [...l, ...foot(l, i ? 1 : -1)]),
  };
}
export const neckOf = (p: Pose): Dot => mid(p.arms[0][0], p.arms[1][0]);
