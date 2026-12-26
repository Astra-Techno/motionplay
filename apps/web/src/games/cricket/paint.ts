/**
 * The pictures of the ground, painted once on a canvas when the game opens: rows of people, grass
 * and the worn clay of the pitch. Pictures instead of thousands of little shapes look fuller and
 * cost the TV far less. Only canvas calls here: no Babylon, nothing to download.
 */
export type Pen = CanvasRenderingContext2D;

/** The same picture every time. */
export function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rows of seats in one picture, and seats side by side before it repeats. */
export const crowdRows = 10;
export const crowdSeats = 72;

const shirts = [
  '#ffd21f',
  '#ffc400',
  '#12c76b',
  '#f2f5ff',
  '#f2f5ff',
  '#3b7bea',
  '#ef4b45',
  '#ff8b2e',
  '#8b5cf6',
  '#1f9fd6',
  '#e5488a',
  '#27407e',
];
const skins = ['#8d5524', '#a86b3c', '#c08552', '#6b3e1e', '#d19a6a'];
const hairs = ['#17100c', '#241712', '#3a2a20', '#0f0f14'];

const darker = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k)).join(',')})`;
};

/**
 * People in their seats, `w` by `h` picture points; left and right edges fit together. The same
 * seed gives the same people, so with `cheering` they are the same crowd with their arms up.
 */
export function paintCrowd(c: Pen, w: number, h: number, cheering: boolean, seed = 5): void {
  const random = dice(seed);
  const rowHigh = h / crowdRows;
  const seat = w / crowdSeats;
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#0b1730';
  c.fillRect(0, 0, w, h);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let r = 0; r < crowdRows; r++) {
    // From the back (top) to the front: each row covers the legs of the row behind it.
    const floor = (r + 1) * rowHigh;
    c.fillStyle = r % 2 ? '#13244a' : '#0f1e3f';
    c.fillRect(0, floor - rowHigh * 0.3, w, rowHigh * 0.34);
    for (let i = 0; i < crowdSeats; i++) {
      const dressed = shirts[Math.floor(random() * shirts.length)]!;
      const skin = skins[Math.floor(random() * skins.length)]!;
      const hair = hairs[Math.floor(random() * hairs.length)]!;
      const [away, mood, big, lean, lit] = [random(), random(), random(), random(), random()];
      if (away < 0.06) continue;
      const x0 = (i + 0.5 + (r % 2) * 0.5 + (lean - 0.5) * 0.28) * seat;
      const k = 0.92 + big * 0.2;
      const up = cheering && mood > 0.18 ? 0.16 + 0.12 * big : 0;
      // Somebody at the edge is painted twice, so that the picture can be laid side by side.
      for (const x of x0 > w - seat ? [x0, x0 - w] : [x0]) {
        const y = floor - up * rowHigh;
        const wide = seat * 0.44 * k;
        const tall = rowHigh * 0.62 * k;
        const head = rowHigh * 0.205 * k;
        const neck = y - tall;
        c.fillStyle = darker(dressed, 0.55);
        c.beginPath();
        c.ellipse(x, y, wide * 1.04, tall * 1.02, 0, Math.PI, 0);
        c.fill();
        c.fillStyle = darker(dressed, 0.86);
        c.beginPath();
        c.ellipse(x, y, wide * 0.94, tall * 0.96, 0, Math.PI, 0);
        c.fill();
        // Light from above on the shoulders.
        c.fillStyle = dressed;
        c.beginPath();
        c.ellipse(x, neck + tall * 0.3, wide * 0.74, tall * 0.26, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = skin;
        c.lineWidth = Math.max(1, seat * 0.17);
        if (cheering ? mood > 0.18 : mood > 0.93) {
          const reach = rowHigh * (0.5 + 0.2 * lean);
          for (const s of [-1, 1]) {
            c.beginPath();
            c.moveTo(x + s * wide * 0.78, neck + tall * 0.34);
            c.lineTo(x + s * wide * (0.95 + 0.35 * lit), neck - reach);
            c.stroke();
          }
        }
        c.fillStyle = darker(skin, 0.72);
        c.fillRect(x - head * 0.3, neck - head * 0.2, head * 0.6, head * 0.7);
        const cy = neck - head * 0.72;
        c.fillStyle = hair;
        c.beginPath();
        c.ellipse(x, cy - head * 0.12, head * 0.96, head * 1.05, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = skin;
        c.beginPath();
        c.ellipse(x, cy + head * 0.16, head * 0.76, head * 0.8, 0, 0, Math.PI * 2);
        c.fill();
        if (mood < 0.22) {
          // A cap in the colour of the shirt.
          c.fillStyle = dressed;
          c.beginPath();
          c.ellipse(x, cy - head * 0.22, head * 0.98, head * 0.82, 0, Math.PI, 0);
          c.fill();
          c.fillRect(x - head * 1.05, cy - head * 0.3, head * 2.1, head * 0.24);
        } else if (cheering && mood > 0.5) {
          c.fillStyle = '#4a1512';
          c.beginPath();
          c.ellipse(x, cy + head * 0.5, head * 0.28, head * 0.24, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
  }
  // The back rows lie deeper in the shade of the roof.
  const shade = c.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(6,14,34,0.62)');
  shade.addColorStop(0.45, 'rgba(6,14,34,0.16)');
  shade.addColorStop(1, 'rgba(6,14,34,0)');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}

/** Short grass, nearly white, to be multiplied with the green of the field. Fits on all sides. */
export function paintGrass(c: Pen, size: number, seed = 3): void {
  const random = dice(seed);
  c.fillStyle = '#e9e9e4';
  c.fillRect(0, 0, size, size);
  const wrapped = (x: number, y: number, draw: (x: number, y: number) => void) => {
    for (const dx of x > size * 0.9 ? [0, -size] : [0])
      for (const dy of y > size * 0.9 ? [0, -size] : [0]) draw(x + dx, y + dy);
  };
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [random() * size, random() * size, size * (0.04 + 0.07 * random())];
    const light = random() < 0.5;
    c.fillStyle = light ? 'rgba(255,255,240,0.10)' : 'rgba(120,140,110,0.10)';
    wrapped(x, y, (px, py) => {
      c.beginPath();
      c.ellipse(px, py, r * 1.5, r, 0, 0, Math.PI * 2);
      c.fill();
    });
  }
  c.lineWidth = Math.max(1, size / 340);
  for (let i = 0; i < 5200; i++) {
    const [x, y, tall] = [random() * size, random() * size, size * (0.008 + 0.014 * random())];
    c.strokeStyle =
      random() < 0.55
        ? `rgba(86,108,70,${0.16 + 0.2 * random()})`
        : `rgba(255,255,226,${0.3 + 0.4 * random()})`;
    const bend = (random() - 0.5) * tall;
    wrapped(x, y, (px, py) => {
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + bend, py - tall);
      c.stroke();
    });
  }
}

/** The clay strip: rolled along its length, worn where feet land, with fine cracks. */
export function paintPitch(c: Pen, w: number, h: number, seed = 9): void {
  const random = dice(seed);
  const across = c.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, '#b08a58');
  across.addColorStop(0.14, '#cda873');
  across.addColorStop(0.5, '#d9b884');
  across.addColorStop(0.86, '#cda873');
  across.addColorStop(1, '#b08a58');
  c.fillStyle = across;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const [x, y] = [random() * w, random() * h];
    const [rx, ry] = [w * (0.05 + 0.16 * random()), h * (0.012 + 0.05 * random())];
    c.fillStyle = random() < 0.5 ? 'rgba(146,106,60,0.05)' : 'rgba(255,232,188,0.06)';
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Rolled and swept: thin lines along the pitch.
  for (let i = 0; i < 900; i++) {
    const [x, y] = [random() * w, random() * h];
    c.strokeStyle =
      random() < 0.5
        ? `rgba(120,84,44,${0.05 + 0.1 * random()})`
        : `rgba(255,238,204,${0.06 + 0.12 * random()})`;
    c.lineWidth = 1 + random();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (random() - 0.5) * 3, y + h * (0.02 + 0.06 * random()));
    c.stroke();
  }
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = random() < 0.5 ? 'rgba(94,62,30,0.16)' : 'rgba(255,240,210,0.2)';
    c.fillRect(random() * w, random() * h, 1.6, 1.6);
  }
  // Where the bowlers' and the batters' feet land.
  for (const [cx, cy, n] of [
    [0.38, 0.8, 60],
    [0.62, 0.17, 80],
    [0.4, 0.17, 50],
  ] as const)
    for (let i = 0; i < n; i++) {
      const [x, y] = [
        (cx + (random() + random() - 1) * 0.2) * w,
        (cy + (random() + random() - 1) * 0.055) * h,
      ];
      c.fillStyle = random() < 0.65 ? 'rgba(104,70,36,0.13)' : 'rgba(244,214,166,0.14)';
      c.beginPath();
      c.ellipse(x, y, w * 0.03, h * 0.008, random() * 3, 0, Math.PI * 2);
      c.fill();
    }
  // Fine cracks.
  c.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    let [x, y] = [random() * w, random() * h];
    c.strokeStyle = `rgba(86,56,28,${0.14 + 0.16 * random()})`;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (random() - 0.5) * w * 0.07;
      y += (random() - 0.3) * h * 0.014;
      c.lineTo(x, y);
    }
    c.stroke();
  }
}
