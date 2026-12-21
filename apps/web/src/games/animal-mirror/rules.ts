import type { BodyEvent, BodyState } from '@mp/game-kit';

export const animals = ['Panda', 'Moon Bunny', 'Jade Dragon'] as const;
const patterns = [
  ['left', 'right', 'paws', 'duck', 'jump', 'paws'],
  ['jump', 'left', 'duck', 'jump', 'right', 'paws'],
  ['paws', 'right', 'jump', 'left', 'duck', 'paws'],
] as const;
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
  elapsed = 0;
  slot = 0;
  won = false;
  streak = 0;
  private hold = 0;
  private armed = false;
  get animal() {
    return Math.floor(this.slot / 6);
  }
  get target() {
    return patterns[this.animal]![this.slot % 6]!;
  }
  move(e: BodyEvent) {
    if (e.type === 'kick') return 0;
    return this.hit(e.type === 'dodge' ? e.side : e.type === 'punch' ? 'paws' : e.type);
  }
  private hit(action: Action) {
    if (this.won || this.target !== action) return 0;
    this.won = true;
    this.streak++;
    return this.streak % 3 === 0 ? 3 : 1;
  }
  tick(dt: number, up: boolean) {
    this.elapsed += dt;
    const next = Math.min(17, Math.floor(this.elapsed / 5000));
    if (next !== this.slot) {
      if (!this.won) this.streak = 0;
      this.slot = next;
      this.won = false;
      this.hold = 0;
      this.armed = false;
    }
    if (!up) {
      this.armed = true;
      this.hold = 0;
    } else if (this.armed) this.hold += dt;
    return this.hold >= 140 ? this.hit('paws') : 0;
  }
}
