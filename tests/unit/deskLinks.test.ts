// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createAccess } from '../../packages/game-kit/src/venue/access';
import { memoryBackend } from '../../packages/game-kit/src/venue/backend';
import { createDesk } from '../../packages/game-kit/src/venue/controller';
import { checkPinOf, startDeskLinks } from '../../packages/game-kit/src/venue/deskLinks';

function makeStore() {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
}
const makeDesk = () =>
  createDesk({
    backend: () => Promise.resolve(memoryBackend()),
    store: makeStore(),
    channel: null,
  });

describe('the desk and what is joined to it', () => {
  it('tells the desk the licence, and needs no app', async () => {
    const desk = makeDesk();
    await desk.ready;
    desk.setLicence({ state: 'ended', until: 5 });
    const links = startDeskLinks({ desk, link: null });
    expect(desk.view().licence).toEqual({ state: 'off', until: null }); // this build has no keys
    expect(links.console).toBeNull();
    links.stop();
  });

  it('a PIN typed on a phone signs nobody in at the TV, and wrong ones add up', async () => {
    const desk = makeDesk();
    await desk.ready;
    const store = makeStore();
    const atTheTv = createAccess({ store });
    expect(await atTheTv.firstOwner('Anu', '4719')).toBeNull();
    atTheTv.signOut();
    const check = checkPinOf(desk, store);
    expect(await check('4719')).toEqual({ ok: true, who: { role: 'owner', name: 'Anu' } });
    expect(atTheTv.who.value).toBeNull();
    for (let i = 0; i < 4; i++) expect(await check('9999')).toEqual({ ok: false, waitMs: 0 });
    const fifth = await check('9999');
    expect(!fifth.ok && fifth.waitMs).toBeGreaterThan(20_000);
    expect(await check('4719'), 'also the right one has to wait').toMatchObject({ ok: false });
  }, 20_000);
});
