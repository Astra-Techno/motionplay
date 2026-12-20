export function stick(x: number, y: number) {
  const length = Math.hypot(x, y);
  const scale = length <= 0.16 ? 0 : Math.min(1, (length - 0.16) / 0.84) / length;
  return { x: x * scale, y: y * scale };
}
export function controls(canvas: HTMLCanvasElement) {
  const events = new AbortController(),
    opts = { signal: events.signal };
  const keys = new Set<string>();
  let dx = 0,
    dy = 0,
    zoom = 5.2,
    jump = false,
    reset = false,
    previousJump = false,
    previousReset = false;
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLButtonElement) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
        e.preventDefault();
      keys.add(e.code);
      if (!e.repeat && e.code === 'Space') jump = true;
      if (!e.repeat && e.code === 'KeyR') reset = true;
    },
    opts,
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts);
  window.addEventListener(
    'blur',
    () => {
      keys.clear();
      jump = reset = false;
      dx = dy = 0;
    },
    opts,
  );
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      canvas.focus();
      if (e.pointerType === 'mouse' && canvas.requestPointerLock)
        void canvas.requestPointerLock()?.catch(() => {});
      else canvas.setPointerCapture(e.pointerId);
    },
    opts,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (document.pointerLockElement === canvas || e.buttons) {
        dx += e.movementX;
        dy += e.movementY;
      }
    },
    opts,
  );
  canvas.addEventListener(
    'wheel',
    (e) => {
      zoom = Math.max(2.2, Math.min(8, zoom + e.deltaY * 0.005));
    },
    opts,
  );
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  function read(dt: number) {
    const pad = Array.from(navigator.getGamepads?.() ?? []).find(
      (p) => p?.connected && p.mapping === 'standard',
    );
    const axis = (n: number) => pad?.axes[n] ?? 0;
    const button = (n: number) => pad?.buttons[n]?.pressed ?? false;
    const walk = stick(axis(0), -axis(1)),
      look = stick(axis(2), axis(3));
    const x =
      walk.x +
      down('KeyD', 'ArrowRight') -
      down('KeyA', 'ArrowLeft') +
      Number(button(15)) -
      Number(button(14));
    const z =
      walk.y +
      down('KeyW', 'ArrowUp') -
      down('KeyS', 'ArrowDown') +
      Number(button(12)) -
      Number(button(13));
    const scale = Math.max(1, Math.hypot(x, z));
    zoom = Math.max(2.2, Math.min(8, zoom + dt * 4 * (Number(button(5)) - Number(button(4)))));
    const result = {
      x: x / scale,
      z: z / scale,
      yaw: dx * 0.003 + look.x * dt * 2.8,
      pitch: dy * 0.003 + look.y * dt * 2,
      zoom,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || button(10) || button(7),
      jump: jump || (button(0) && !previousJump),
      reset: reset || (button(3) && !previousReset),
      pad: !!pad,
    };
    previousJump = button(0);
    previousReset = button(3);
    jump = reset = false;
    dx = dy = 0;
    return result;
  }
  return {
    read,
    dispose() {
      events.abort();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
}
