/**
 * Runs in the page, after `madeUpApp` of the endurance test: the picture of the made-up camera, with
 * the made-up player drawn in it. No real person is ever in a picture that this script takes.
 */
export function drawnCamera() {
  const app = window.MotionPlayNative;
  if (!app) return;
  const listeners = [];
  const add = app.addEventListener;
  const post = app.postMessage;
  const tell = (m) => listeners.forEach((l) => l({ data: JSON.stringify(m) }));
  window.__tell = tell;
  app.addEventListener = (type, l) => {
    listeners.push(l);
    add(type, l);
  };
  const picture = document.createElement('canvas');
  picture.width = 640;
  picture.height = 480;
  const g = picture.getContext('2d');
  let on = false;
  app.postMessage = (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'view') on = m.on !== false;
    post(raw);
  };
  const line = (points, width, colour) => {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const person = ({ x, size, does }) => {
    const s = size * 480;
    const at = (dx, dy) => [x * 640 - dx * s, 0.45 * 480 + dy * s];
    const up = does === 'hand';
    line([at(-0.25, 0), at(-0.25, 1.8)], s * 0.24, '#3d4f73');
    line([at(0.25, 0), at(0.25, 1.8)], s * 0.24, '#3d4f73');
    line([at(-0.35, -1), at(-0.45, -0.4), at(-0.5, 0.15)], s * 0.17, '#e2a172');
    line(
      up
        ? [at(0.35, -1), at(0.5, -1.45), at(0.45, -2.05)]
        : [at(0.35, -1), at(0.45, -0.4), at(0.5, 0.15)],
      s * 0.17,
      '#e2a172',
    );
    line(
      [at(-0.2, -0.9), at(0.2, -0.9), at(0.2, 0), at(-0.2, 0), at(-0.2, -0.9)],
      s * 0.3,
      '#3aa6a0',
    );
    g.fillStyle = '#e2a172';
    g.beginPath();
    g.arc(...at(0, -1.5), s * 0.28, 0, 7);
    g.fill();
  };
  setInterval(() => {
    const crowd = window.__crowd;
    if (!on || !crowd.started || !crowd.camera) return;
    g.fillStyle = '#b9ac9a';
    g.fillRect(0, 0, 640, 480);
    g.fillStyle = '#8d8072';
    g.fillRect(0, 370, 640, 110);
    for (const one of [...crowd.others, crowd.player].filter(Boolean)) person(one);
    tell({ t: 'view', data: picture.toDataURL('image/jpeg', 0.7), mirror: true });
  }, 200);
}
