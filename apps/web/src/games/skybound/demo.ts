/** The attract loop: a party run that plays itself by following its own coaching cues. */
import { Run, type Effect, type Entity } from './run';

export class Demo {
  run: Run;
  constructor(
    private readonly random: () => number,
    private readonly signal: (effect: Effect, object?: Entity) => void = () => {},
  ) {
    this.run = this.fresh();
  }
  private fresh(): Run {
    return new Run(this.random, (e, o) => this.signal(e, o), false, false, true, true);
  }
  /** Plays `seconds` more; a finished round starts over. */
  advance(seconds: number): Run {
    if (this.run.done) this.run = this.fresh();
    const cue = this.run.cue;
    if (cue?.timing === 'now') this.run.input(cue.action);
    this.run.advance(seconds);
    return this.run;
  }
}
