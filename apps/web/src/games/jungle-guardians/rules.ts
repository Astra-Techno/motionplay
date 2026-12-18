export type Action = 'left' | 'right' | 'punch' | 'duck' | 'kick' | 'jump';
export function adventure(random: () => number) {
  const side = (): Action => (random() < 0.5 ? 'left' : 'right');
  const bonus = 10 + Math.floor(random() * 10);
  const actions: Action[] = ['left', 'right', 'punch', 'duck', 'kick', 'jump'];
  for (let i = 6; i < 28; i++)
    actions.push(
      i % 2
        ? side()
        : ((['punch', 'duck', 'kick', 'jump'] as const)[Math.floor(random() * 4)] ?? 'punch'),
    );
  return actions.map((action, i) => ({
    action,
    bonus: i === bonus,
    duration: i < 6 ? 4000 : 2800,
  }));
}
export class Round {
  index = 0;
  elapsed = 0;
  streak = 0;
  caught = false;
  constructor(readonly steps: ReturnType<typeof adventure>) {}
  get current() {
    return this.steps[this.index];
  }
  act(move: string) {
    const step = this.current;
    if (!step || this.caught || step.action !== move) return 0;
    this.caught = true;
    this.streak++;
    return (step.bonus ? 50 : 10) + Math.min(5, this.streak - 1) * 2;
  }
  tick(ms: number) {
    const step = this.current;
    if (!step) return false;
    this.elapsed += ms;
    if (this.elapsed < step.duration) return false;
    if (!this.caught) this.streak = 0;
    this.elapsed -= step.duration;
    this.index++;
    this.caught = false;
    return true;
  }
}
