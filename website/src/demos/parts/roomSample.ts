/** An empty hall, drawn, so that the room visualiser never shows an empty page. */
export function drawHall(width = 1600, height = 1000): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d')!;
  // The far wall; every edge of the room runs from its corners to those of the picture.
  const [l, r, top, floor] = [width * 0.16, width * 0.84, height * 0.16, height * 0.69];
  const fill = (colour: string, ...points: [number, number][]) => {
    g.fillStyle = colour;
    g.beginPath();
    points.forEach((p) => g.lineTo(...p));
    g.fill();
  };
  fill('#c9d0d8', [0, 0], [width, 0], [r, top], [l, top]);
  fill('#aab4bf', [0, 0], [l, top], [l, floor], [0, height]);
  fill('#b3bcc7', [width, 0], [r, top], [r, floor], [width, height]);
  fill('#d8dde3', [l, top], [r, top], [r, floor], [l, floor]);
  fill('#7d8894', [l, floor], [r, floor], [width, height], [0, height]);
  // Boards of the floor and two rows of light in the ceiling, all towards the same point.
  const [mx, my] = [width / 2, height * 0.42];
  const towards = (x: number, y: number, to: number): [number, number] => {
    const k = (to - my) / (y - my);
    return [mx + (x - mx) * k, to];
  };
  g.strokeStyle = 'rgb(30 41 59 / 20%)';
  g.lineWidth = 2;
  for (let i = -9; i <= 9; i++) {
    const x = mx + i * width * 0.11;
    g.beginPath();
    g.moveTo(x, height);
    g.lineTo(...towards(x, height, floor));
    g.stroke();
  }
  for (const side of [-1, 1])
    for (const [near, far] of [
      [0, 52],
      [74, 104],
      [118, 138],
    ] as const) {
      const [a, b] = [mx + side * width * 0.3, mx + side * width * 0.37];
      const p = (x: number, y: number) => towards(x, 0, y);
      fill('#f8fafc', p(a, near), p(b, near), p(b, far), p(a, far));
    }
  // The door and the skirting give the size of the room.
  fill('#c3cad3', [l + 60, floor], [l + 60, floor - 290], [l + 200, floor - 290], [l + 200, floor]);
  g.strokeStyle = '#a3adb9';
  g.lineWidth = 4;
  g.strokeRect(l + 60, floor - 290, 140, 290);
  fill('#aeb7c2', [l, floor - 9], [r, floor - 9], [r, floor], [l, floor]);
  return c;
}
