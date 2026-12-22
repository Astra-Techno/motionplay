import type { BodyEvent, BodyState } from '@mp/game-kit';

export const animals = ['Panda', 'Moon Bunny', 'Jade Dragon'] as const;
const patterns = [
  ['left', 'right', 'paws', 'duck', 'jump', 'paws'],
  ['jump', 'left', 'duck', 'jump', 'right', 'paws'],
  ['paws', 'right', 'jump', 'left', 'duck', 'paws'],
] as const;
const promptMs = 5000;
const slotsPerAnimal = patterns[0].length;
const slotCount = patterns.length * slotsPerAnimal;
export const roundMs = promptMs * slotCount;
const holdMs = 140;
// Allow slower phone feeds, but don't join two raises across a stalled camera.
const maxSampleGapMs = 250;
export type Action = (typeof patterns)[number][number];
export const prompts: Record<Action, string> = {
  left: 'Lean left',
  right: 'Lean right',
  jump: 'Jump!',
  duck: 'Squat down',
  paws: 'Both paws up!',
};

export function pawsUp(p: BodyState) {
  const j = p.joints;
  if (!j || p.hint !== 'ok') return false;
  return (['left', 'right'] as const).every((side) => {
    const w = j[`${side}Wrist`],
      s = j[`${side}Shoulder`];
    return w.visible && s.visible && w.y < s.y;
  });
}

export class MirrorRound {
  private elapsed = 0;
  slot = 0;
  won = false;
  streak = 0;
  private raisedAt: number | null = null;
  private lastSample = -Infinity;
  private armed = false;
  constructor(readonly cameraControls: boolean) {}
  get animal() {
    return Math.floor(this.slot / slotsPerAnimal);
  }
  get target() {
    return patterns[this.animal]![this.slot % slotsPerAnimal]!;
  }
  get progress() {
    return this.elapsed / promptMs - this.slot;
  }
  get prompt() {
    if (this.won) return this.streak % 3 === 0 ? 'Superstar! +3' : 'Great! +1';
    return this.target === 'paws' && !this.cameraControls ? 'Press F' : prompts[this.target];
  }
  move(e: BodyEvent) {
    if (e.type === 'kick' || (e.type === 'punch' && this.cameraControls)) return 0;
    return this.hit(e.type === 'dodge' ? e.side : e.type === 'punch' ? 'paws' : e.type);
  }
  private hit(action: Action) {
    if (this.won || this.target !== action) return 0;
    this.won = true;
    this.streak++;
    return this.streak % 3 === 0 ? 3 : 1;
  }
  tick(remainingMs: number, player: BodyState) {
    // The kit caps animation steps more tightly than its round timer.
    this.elapsed = roundMs - remainingMs;
    const next = Math.min(slotCount - 1, Math.floor(this.elapsed / promptMs));
    if (next !== this.slot) {
      if (!this.won || next > this.slot + 1) this.streak = 0;
      this.slot = next;
      this.won = false;
      this.raisedAt = null;
      this.armed = false;
    }
    if (!this.cameraControls || this.target !== 'paws' || this.won) return 0;
    // A pose can be displayed for several renders after a missed detection.
    // Count only distinct tracking samples spanning the hold.
    const t = player.timestampMs;
    if (t <= this.lastSample) return 0;
    if (t - this.lastSample > maxSampleGapMs) this.raisedAt = null;
    this.lastSample = t;
    if (!pawsUp(player)) {
      if (player.hint === 'ok' && player.joints) this.armed = true;
      this.raisedAt = null;
      return 0;
    }
    if (!this.armed) return 0;
    this.raisedAt ??= t;
    return t - this.raisedAt >= holdMs ? this.hit('paws') : 0;
  }
}
