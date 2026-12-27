/** Where the stands are: rows of seats on both sides of the court. Shared by the hall and the crowd. */
export const stands = {
  rows: 3,
  /** How far from the middle the seats of a row are, metres. */
  x: (row: number) => 6.7 + row * 0.95,
  /** Height of the step a row sits on. */
  y: (row: number) => 0.5 * (row + 1),
  /** From here to here along the court. */
  from: 0,
  to: 8.4,
  /** Between two seats. */
  seat: 0.95,
} as const;
