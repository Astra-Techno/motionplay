/**
 * Runs in the page before anything else: an Android app on a TV that is not there. It tells of people
 * in front of the camera as the real one does, 20 times a second, and its camera and its phone can be
 * taken away. `window.__crowd` moves them.
 */
export function madeUpApp() {
  const listeners = [];
  const tell = (m) => listeners.forEach((l) => l({ data: JSON.stringify(m) }));
  const crowd = {
    /** x: 0..1 from the left; size: torso length as a share of the picture's height. */
    player: { x: 0.5, size: 0.2, does: 'stand' },
    others: [],
    camera: true,
    started: false,
    poses: 0,
    /** False while the page is in the background: no browser draws then. */
    drawing: true,
  };
  const frame = window.requestAnimationFrame.bind(window);
  const whenSeen = (cb) => (t) => {
    if (crowd.drawing) cb(t);
    else setTimeout(() => frame(whenSeen(cb)), 200);
  };
  window.requestAnimationFrame = (cb) => frame(whenSeen(cb));
  window.__crowd = crowd;
  const body = ({ x, size, does = 'stand' }, t, n) => {
    const p = Array.from({ length: 33 }, () => [0.5, 0.3, 0, 0]);
    const sway = Math.sin(t / 700 + n) * 0.02;
    const jump = does === 'jump' ? -Math.max(0, Math.sin(t / 260)) * 0.55 : 0;
    const squat = does === 'squat' ? Math.max(0, Math.sin(t / 420)) * 0.55 : 0;
    const put = (i, dx, dy, v = 0.95) =>
      (p[i] = [x - ((dx + sway) * size * 3) / 4, 0.45 + (dy + jump + squat) * size, 0, v]);
    put(0, 0, -1.5);
    for (const [k, s] of [
      [0, -1],
      [1, 1],
    ]) {
      const up = does === 'hand' && k === 1;
      const punch = does === 'punch' ? Math.max(0, Math.sin(t / 180 + k * 3)) * 0.9 : 0;
      put(7 + k, s * 0.12, -1.5);
      put(11 + k, s * 0.35, -1);
      put(13 + k, s * (up ? 0.5 : 0.45 + punch * 0.4), up ? -1.45 : -0.4 - punch * 0.5);
      put(15 + k, s * (up ? 0.45 : 0.5 + punch), up ? -2.05 : 0.15 - punch);
      put(23 + k, s * 0.25, 0);
      put(25 + k, s * 0.25, 0.9 - squat * 0.6);
      put(27 + k, s * 0.25, 1.8);
      // The feet stay where they are in a squat.
      if (squat) p[27 + k][1] = 0.45 + 1.8 * size;
    }
    return p.flat();
  };
  let seq = 0;
  setInterval(() => {
    if (!crowd.started || !crowd.camera) return;
    const t = performance.now();
    crowd.others = crowd.others.filter((o) => {
      o.x += o.step;
      return o.x > -0.1 && o.x < 1.1;
    });
    const people = [crowd.player, ...crowd.others].filter((b) => b && b.x > 0.02 && b.x < 0.98);
    crowd.poses++;
    const cap = performance.timeOrigin + t - 60;
    const p = people.slice(0, 4).map((b, n) => body(b, t, n));
    tell({ t: 'pose', seq: ++seq, cap, ms: 30, w: 640, h: 480, p });
  }, 50);
  /** The camera goes ('tracking_failed', or silence) or comes back when the page asks for it. */
  crowd.cameraGoes = (loud) => {
    crowd.camera = false;
    if (loud) tell({ t: 'status', state: 'error', code: 'tracking_failed' });
  };
  crowd.cameraComes = () => {
    crowd.camera = true;
    if (crowd.started) tell({ t: 'status', state: 'running' });
  };
  crowd.link = (state) => tell({ t: 'link', state, phone: 'Galaxy' });
  window.MotionPlayNative = {
    addEventListener: (_, l) => listeners.push(l),
    postMessage(raw) {
      const { t } = JSON.parse(raw);
      if (t === 'linkState') crowd.link('connected');
      if (t === 'stop') crowd.started = false;
      if (t !== 'start') return;
      crowd.started = true;
      tell({ t: 'status', ...(crowd.camera ? { state: 'running' } : { state: 'starting' }) });
    },
  };
}
