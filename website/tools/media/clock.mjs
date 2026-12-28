/** The page's clocks run by hand once `__film.on` is set: every step is exactly one frame. */
export function clock() {
  const real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame };
  const film = { on: false, t: 0, queue: [], id: 1 };
  window.__film = film;
  const now = () => (film.on ? film.t : real.now());
  performance.now = now;
  const start = Date.now() - real.now();
  Date.now = () => Math.round(start + now());
  window.requestAnimationFrame = (cb) => {
    if (!film.on) {
      return real.raf.call(window, (t) => {
        if (film.on) film.queue.push(cb);
        else cb(t);
      });
    }
    film.queue.push(cb);
    return ++film.id + 1e6;
  };
  const time = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime');
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
    get() {
      const t = time.get.call(this);
      if (!film.on) return t;
      this.__from ??= t - film.t / 1000;
      return this.__from + film.t / 1000;
    },
  });
  film.start = () => {
    film.t = real.now();
    film.on = true;
  };
  film.step = (ms) => {
    film.t += ms;
    const run = film.queue;
    film.queue = [];
    for (const cb of run) cb(film.t);
  };
  film.shot = () =>
    document.querySelector('[data-testid="stage-canvas"]').toDataURL('image/jpeg', 0.97);
}
