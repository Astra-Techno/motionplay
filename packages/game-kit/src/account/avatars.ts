/** The twelve pictures of the players: our own small drawings, 64 x 64, without any text. */
import type { Avatar } from './players';

type Shape = readonly [d: string, fill: string];
export interface Drawing {
  readonly ground: string;
  readonly shapes: readonly Shape[];
}
const dot = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const INK = '#1c1440';
const eyes = (y: number, apart: number, r = 2.6): Shape => [
  dot(32 - apart, y, r) + dot(32 + apart, y, r),
  INK,
];

export const DRAWINGS: Readonly<Record<Avatar, Drawing>> = {
  fox: {
    ground: '#2c5c8f',
    shapes: [
      ['M12 12L26 22H38L52 12V34C52 46 42 54 32 56C22 54 12 46 12 34z', '#ff8a3c'],
      [
        'M12 34C18 36 26 40 32 56C38 40 46 36 52 34C52 46 42 54 32 56C22 54 12 46 12 34z',
        '#fff4e6',
      ],
      [dot(32, 51, 3.4), INK],
      eyes(35, 9),
    ],
  },
  tiger: {
    ground: '#1f7a5c',
    shapes: [
      [dot(17, 18, 7) + dot(47, 18, 7), '#f29a1f'],
      [dot(32, 34, 21), '#ffb52e'],
      [
        'M29 13H35L32 24zM20 17L26 19L27 27zM44 17L38 19L37 27zM11 32L20 35L11 38zM53 32L44 35L53 38z',
        INK,
      ],
      [dot(27, 44, 6.5) + dot(37, 44, 6.5), '#fff4e6'],
      ['M28 39H36L32 44z', '#d8485f'],
      eyes(33, 8),
    ],
  },
  elephant: {
    ground: '#c2456e',
    shapes: [
      [dot(13, 30, 11) + dot(51, 30, 11), '#8fa3c8'],
      [dot(13, 30, 6.5) + dot(51, 30, 6.5), '#e8b3c4'],
      [dot(32, 28, 16), '#b4c4e2'],
      ['M26 32H38V49C38 54 44 53 45 49L50 50C48 60 32 60 31 50C30 44 26 42 26 32z', '#b4c4e2'],
      ['M27 42H37V44H28zM29 48H38V50H30z', '#8fa3c8'],
      eyes(28, 8),
    ],
  },
  peacock: {
    ground: '#4b2a7b',
    shapes: [
      [
        dot(12, 34, 8) + dot(18, 18, 8) + dot(32, 12, 8) + dot(46, 18, 8) + dot(52, 34, 8),
        '#1fb58f',
      ],
      [
        dot(12, 34, 4) + dot(18, 18, 4) + dot(32, 12, 4) + dot(46, 18, 4) + dot(52, 34, 4),
        '#ffd23f',
      ],
      ['M24 56C22 42 26 40 27 32A7 7 0 1 1 37 32C38 40 42 42 40 56z', '#2e8be6'],
      ['M30 31H34L32 37z', '#ffb52e'],
      eyes(28, 3.2, 1.7),
    ],
  },
  robot: {
    ground: '#d9762b',
    shapes: [
      ['M30 8H34V18H30z', '#dfe7f5'],
      [dot(32, 9, 4), '#ff5c7a'],
      ['M8 30H14V42H8zM50 30H56V42H50z', '#93a3c4'],
      ['M19 17H45Q51 17 51 23V47Q51 53 45 53H19Q13 53 13 47V23Q13 17 19 17z', '#dfe7f5'],
      ['M19 26H45V38H19z', INK],
      [dot(25, 32, 3.4) + dot(39, 32, 3.4), '#3de0d0'],
      ['M22 44H42V47H22z', '#93a3c4'],
    ],
  },
  rocket: {
    ground: '#23306e',
    shapes: [
      ['M26 46H38L32 61z', '#ffb52e'],
      ['M20 34L11 48L22 46zM44 34L53 48L42 46z', '#ff5c7a'],
      ['M32 5C42 14 45 26 42 47H22C19 26 22 14 32 5z', '#f4f6ff'],
      ['M32 5C36 9 39 13 40.6 18H23.4C25 13 28 9 32 5z', '#ff5c7a'],
      [dot(32, 28, 6), '#2e8be6'],
    ],
  },
  star: {
    ground: '#8a3ab9',
    shapes: [
      [
        'M32 7L39.6 23.6L57.7 25.7L44.3 38L47.9 55.8L32 46.9L16.1 55.8L19.7 38L6.3 25.7L24.4 23.6z',
        '#ffd23f',
      ],
      eyes(33, 6),
      ['M25.5 39Q32 45 38.5 39L37 37.5Q32 41.5 27 37.5z', INK],
    ],
  },
  kite: {
    ground: '#2f8fd0',
    shapes: [
      ['M34 6L54 25L31 47L14 23z', '#ffd23f'],
      ['M34 6L54 25L31.8 24.3zM31 47L14 23L31.8 24.3z', '#ff5c7a'],
      ['M31 46C24 50 32 54 22 59L20.5 57C28 53 21 50 29.5 45z', '#fff4e6'],
      ['M24 50L30 54L25 55zM30 49L24 47L31 46z', '#3de0a0'],
    ],
  },
  lotus: {
    ground: '#14706f',
    shapes: [
      ['M4 46Q32 60 60 46Q50 58 32 58Q14 58 4 46z', '#4fc27a'],
      [
        'M7 27C20 26 28 36 32 51C18 51 8 42 7 27zM57 27C44 26 36 36 32 51C46 51 56 42 57 27z',
        '#f27aa8',
      ],
      [
        'M17 16C28 20 32 34 32 51C20 46 14 32 17 16zM47 16C36 20 32 34 32 51C44 46 50 32 47 16z',
        '#ff9cc0',
      ],
      ['M32 9C41 22 41 38 32 51C23 38 23 22 32 9z', '#ffc9dc'],
    ],
  },
  owl: {
    ground: '#3c4a86',
    shapes: [
      ['M13 10L26 17H38L51 10V38C51 50 42 57 32 57C22 57 13 50 13 38z', '#a9714b'],
      [
        'M32 36C39 36 43 42 43 48C40 54 36 57 32 57C28 57 24 54 21 48C21 42 25 36 32 36z',
        '#e8c9a0',
      ],
      [dot(23, 28, 9.5) + dot(41, 28, 9.5), '#fff4e6'],
      [dot(23, 28, 4.4) + dot(41, 28, 4.4), INK],
      ['M28 34H36L32 41z', '#ffb52e'],
    ],
  },
  turtle: {
    ground: '#d09a2c',
    shapes: [
      [dot(14, 46, 5.5) + dot(41, 46, 5.5), '#7fd08a'],
      ['M44 30A8.5 8.5 0 1 1 53 43L42 45z', '#7fd08a'],
      ['M6 44C6 26 16 17 27 17C38 17 48 26 48 44z', '#2f8a5b'],
      ['M27 21L35 27L32 36H22L19 27zM10 41L13 31L18 38L17 41zM44 41L41 31L36 38L37 41z', '#57b97c'],
      [dot(54, 33, 2), INK],
    ],
  },
  dragon: {
    ground: '#7a2436',
    shapes: [
      ['M16 6L25 20L15 24zM48 6L39 20L49 24z', '#ffd23f'],
      [
        'M12 30C12 18 21 14 32 14C43 14 52 18 52 30C52 36 48 38 46 42V49C46 55 39 58 32 58C25 58 18 55 18 49V42C16 38 12 36 12 30z',
        '#3fbf74',
      ],
      [
        'M20 44C20 40 26 39 32 39C38 39 44 40 44 44V49C44 53 38 55 32 55C26 55 20 53 20 49z',
        '#a7e8a0',
      ],
      [dot(27, 46, 2) + dot(37, 46, 2), INK],
      ['M27 14L32 5L37 14z', '#ff8a3c'],
      eyes(29, 9, 3.2),
    ],
  },
};
