/** Small settings of this device: nothing throws, and one damaged field costs only itself. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createStore, repaired } from '../../packages/game-kit/src/store/local';

const schema = z.object({
  name: z.string().max(5),
  size: z.number().min(0),
  tags: z.array(z.string()),
});
const fallback = { name: 'none', size: 1, tags: ['a'] };
const memory = (seed: Record<string, string> = {}) => {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};

describe('createStore', () => {
  it('keeps the good fields of a damaged record', () => {
    const m = memory({ k: '{"name":"far too long","size":7,"tags":["x"],"old":1}' });
    expect(createStore('k', schema, fallback, m).state).toEqual({
      name: 'none',
      size: 7,
      tags: ['x'],
    });
    for (const broken of ['{{', '[]', '3', 'null'])
      expect(createStore('k', schema, fallback, memory({ k: broken })).state).toEqual(fallback);
  });

  it('remembers a change, and says when it can not', () => {
    const m = memory();
    const s = createStore('k', schema, fallback, m);
    expect(s.set({ size: 3 })).toBe(true);
    expect(JSON.parse(m.data.get('k')!)).toEqual({ ...fallback, size: 3 });
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    const f = createStore('k', schema, fallback, full);
    expect(f.set({ size: 9 })).toBe(false);
    expect(f.state.size).toBe(9); // it still works now
    expect(createStore('k', schema, fallback, null).set({ size: 2 })).toBe(false);
  });

  it('never changes its own default', () => {
    const s = createStore('k', schema, fallback, memory());
    s.state.tags.push('b');
    expect(createStore('k', schema, fallback, memory()).state.tags).toEqual(['a']);
  });

  it('reads the storage again when asked', () => {
    const m = memory();
    const s = createStore('k', schema, fallback, m);
    m.setItem('k', '{"name":"new","size":4,"tags":[]}');
    s.reload();
    expect(s.state).toEqual({ name: 'new', size: 4, tags: [] });
  });

  it('repairs lists and single values as a whole', () => {
    expect(repaired(z.array(z.string()), [1], [])).toEqual([]);
    expect(repaired(z.literal(1), 2, 1)).toBe(1);
  });
});
