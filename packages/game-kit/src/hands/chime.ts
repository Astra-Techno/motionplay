/** Two quiet sounds of the cursor: a tick when a ring begins, a chime when a button is pressed. */
import { readMuted } from '../game/sounds';

let context: AudioContext | null = null;

function tone(from: number, hz: number, seconds: number, loud: number): void {
  const ctx = context!;
  const at = ctx.currentTime + from;
  const wave = ctx.createOscillator();
  const level = ctx.createGain();
  wave.type = 'sine';
  wave.frequency.value = hz;
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(loud, at + 0.008);
  level.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  wave.connect(level).connect(ctx.destination);
  wave.start(at);
  wave.stop(at + seconds + 0.02);
}

/** Never a reason to fail: without a device, or before the browser allows sound, it is only quiet. */
export function handSound(what: 'tick' | 'chime' | 'ask'): void {
  if (readMuted()) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    if (context.state !== 'running') return;
    if (what === 'tick') tone(0, 660, 0.05, 0.05);
    else if (what === 'ask') tone(0, 440, 0.16, 0.1);
    else {
      tone(0, 784, 0.14, 0.12);
      tone(0.08, 1175, 0.26, 0.12);
    }
  } catch {
    context = null;
  }
}
