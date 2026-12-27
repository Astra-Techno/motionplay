/** Small helpers the question files share. */
import type { Age, Answer, Colour, Find, Question, Shape, Thing, Topic } from '../content';
import type { Words } from '../words';

type Three<T> = readonly [T, T, T];
export type Place = Question['right'];

export const numbers = (...a: Three<number>) =>
  a.map((v) => ({ text: String(v) })) as unknown as Three<Answer>;
export const texts = (...a: Three<string>) =>
  a.map((text) => ({ text })) as unknown as Three<Answer>;
export const shapes = (...a: Three<Shape>) =>
  a.map((shape) => ({ shape })) as unknown as Three<Answer>;
export const things = (...a: Three<Thing>) =>
  a.map((thing) => ({ thing })) as unknown as Three<Answer>;
export const colours = (...a: Three<Colour>) =>
  a.map((colour) => ({ colour })) as unknown as Three<Answer>;

/** Moti shows something and names it; then the child finds it among two others. */
export const shows = (
  id: string,
  topic: Topic,
  ages: readonly Age[],
  answers: Three<Answer>,
  picture: Question['picture'],
  tell: Words,
  find: Find,
): Question => ({ id, topic, ages, answers, right: 0, picture, say: { tell, find } });

/** A question and what Moti says to the right answer. */
export const asks = (
  id: string,
  topic: Topic,
  ages: readonly Age[],
  answers: Three<Answer>,
  right: Place,
  picture: Question['picture'],
  ask: Words,
  yes: Words,
): Question => ({ id, topic, ages, answers, right, picture, say: { ask, yes } });
