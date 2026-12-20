export const gates = [
  { name: 'Sun Court', color: '#ff7b21', pattern: 'PPPH', reward: 'Flame gauntlets' },
  { name: 'Frost Keep', color: '#4bdeff', pattern: 'PPHPPH', reward: 'Thunder boots' },
  { name: 'Star Tower', color: '#c17bff', pattern: 'HPPHPHH', reward: 'Starlight crown' },
  { name: 'Royal Vault', color: '#ffca38', pattern: 'PHPHPHPH', reward: 'Dragon rescued' },
] as const;
export type Strike = 'punch' | 'heavy';
export type Result = 'miss' | 'hit' | 'break' | 'charge';
export class Quest {
  facing = 0;
  unlocked = 0;
  count = 0;
  cooldown = 0;
  charge = 0;
  chain = 0;
  beat = 0;
  hold = 0;
  victory = false;
  get side() {
    return ((this.facing % 4) + 4) % 4;
  }
  get active() {
    return gates[this.side]!;
  }
  get ready() {
    return this.unlocked === this.side;
  }
  get heavy() {
    return this.active.pattern[this.count] === 'H';
  }
  get points() {
    return this.chain > 0 ? 10 + Math.min(5, this.chain - 1) * 5 : 0;
  }
  tick(dt: number) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hold = Math.max(0, this.hold - dt);
    this.beat += dt;
    if (this.beat > 1550) this.chain = 0;
  }
  turn(dir: number) {
    if (this.hold || this.victory || this.cooldown > 150) return false;
    this.facing += dir;
    this.cooldown = 430;
    return true;
  }
  strike(action: Strike): Result | null {
    if (this.hold || this.cooldown || !this.ready || this.victory) return null;
    this.cooldown = action === 'heavy' ? 460 : 290;
    // Two punches may substitute for a heavy attack when legs are not visible.
    if (this.heavy && action === 'punch' && !this.charge) {
      this.charge = 1;
      return 'charge';
    }
    if (!this.heavy && action === 'heavy') {
      this.chain = 0;
      return 'miss';
    }
    this.beat = 0;
    this.chain++;
    this.charge = 0;
    if (++this.count < this.active.pattern.length) return 'hit';
    this.count = 0;
    this.unlocked++;
    this.hold = this.unlocked === 4 ? 4100 : 2050;
    this.victory = this.unlocked === 4;
    return 'break';
  }
  get prompt() {
    if (this.hold || this.victory) return this.active.reward;
    if (!this.ready) {
      const delta = (this.unlocked - this.side + 4) % 4;
      return delta === 3 ? '← Turn left' : delta === 2 ? 'Turn twice →' : 'Turn right →';
    }
    if (this.charge) return 'Punch again!';
    return this.heavy ? 'Kick or duck' : 'Punch';
  }
}
