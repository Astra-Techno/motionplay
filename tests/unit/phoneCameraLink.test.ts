// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { createApp, h, nextTick, reactive } from 'vue';
import {
  isHomeNetworkUrl,
  parseNativeMessage,
  type PhoneLinkMessage,
} from '../../packages/game-kit/src/input/nativeApp';
import PhoneCameraPanel from '../../packages/game-kit/src/pages/PhoneCameraPanel.vue';
import { chooseLanguage } from '../../packages/game-kit/src/i18n';
import { TAMIL } from '../../packages/game-kit/src/pages/setupWords';
import { phoneLinkStatus } from '../../packages/game-kit/src/pages/phoneLinkStatus';

describe('phone camera link messages from the TV app', () => {
  it('reads a waiting TV with its QR address', () => {
    expect(
      parseNativeMessage(
        JSON.stringify({
          t: 'link',
          state: 'waiting',
          url: 'http://192.168.1.23:47821/',
          address: '192.168.1.23',
          tv: 'Living room TV',
        }),
      ),
    ).toEqual({
      t: 'link',
      state: 'waiting',
      url: 'http://192.168.1.23:47821/',
      address: '192.168.1.23',
      tv: 'Living room TV',
    });
  });

  it('keeps only home network addresses in the QR code', () => {
    expect(isHomeNetworkUrl('http://10.0.0.5:47821/')).toBe(true);
    // The pairing secret stands after the '#', which a browser never sends.
    expect(isHomeNetworkUrl('http://10.0.0.5:47821/#k=ABCDEFGHIJKLMNOPQRSTUV')).toBe(true);
    expect(isHomeNetworkUrl('http://172.20.1.2:5000/')).toBe(true);
    expect(isHomeNetworkUrl('https://192.168.1.23:47821/')).toBe(false);
    expect(isHomeNetworkUrl('http://example.com/')).toBe(false);
    expect(isHomeNetworkUrl('http://8.8.8.8:47821/')).toBe(false);
    expect(isHomeNetworkUrl('http://192.168.1.23:47821/x')).toBe(false);
    const m = parseNativeMessage({ t: 'link', state: 'waiting', url: 'http://evil.example/' });
    expect(m).toEqual({ t: 'link', state: 'waiting' });
  });

  it('reads the other states and rejects unknown ones', () => {
    expect(parseNativeMessage({ t: 'link', state: 'connected', phone: 'Galaxy' })).toEqual({
      t: 'link',
      state: 'connected',
      phone: 'Galaxy',
    });
    expect(parseNativeMessage({ t: 'link', state: 'off', note: 'No Wi-Fi' })).toMatchObject({
      state: 'off',
      note: 'No Wi-Fi',
    });
    expect(parseNativeMessage({ t: 'link', state: 'paired' })).toBeNull();
  });

  it('says where the link stands in one line', () => {
    expect(phoneLinkStatus(null)).toContain('Getting ready');
    expect(phoneLinkStatus({ t: 'link', state: 'waiting' })).toBe('Waiting for your phone…');
    expect(phoneLinkStatus({ t: 'link', state: 'connected', phone: 'Galaxy' })).toContain(
      'Galaxy is connected',
    );
    expect(phoneLinkStatus({ t: 'link', state: 'lost' })).toContain('same Wi-Fi');
    expect(phoneLinkStatus({ t: 'link', state: 'waiting', note: 'Phone: camera blocked' })).toBe(
      'Phone: camera blocked',
    );
  });
});

it('speaks the language chosen on this device, with the same blanks to fill', () => {
  try {
    chooseLanguage('ta');
    expect(phoneLinkStatus({ t: 'link', state: 'waiting' })).toMatch(/[\u0B80-\u0BFF]/);
    expect(phoneLinkStatus({ t: 'link', state: 'connected', phone: 'Galaxy' })).toContain('Galaxy');
    // What a phone wrote itself stays as it came.
    expect(phoneLinkStatus({ t: 'link', state: 'waiting', note: 'Phone: dark' })).toBe(
      'Phone: dark',
    );
  } finally {
    chooseLanguage('en');
  }
  const marks = (text: string) => text.match(/\{\w+\}|\*/g)?.sort() ?? [];
  for (const [en, ta] of Object.entries(TAMIL)) expect(marks(ta), en).toEqual(marks(en));
});

describe('phone camera panel on the TV', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('shows the steps and the address, and Try again works with the remote', async () => {
    const props = reactive<{ link: PhoneLinkMessage | null }>({
      link: { t: 'link', state: 'waiting', address: '192.168.1.23', tv: 'Living room TV' },
    });
    let retries = 0;
    const el = document.createElement('div');
    document.body.append(el);
    const app = createApp({
      render: () => h(PhoneCameraPanel, { ...props, onRetry: () => retries++ }),
    });
    app.mount(el);
    await nextTick();
    await nextTick();
    expect(el.textContent).toContain('Use your phone as the camera');
    expect(el.querySelector('[data-testid="phone-camera-address"]')!.textContent).toContain(
      'Living room TV (address 192.168.1.23)',
    );
    const retry = el.querySelector<HTMLButtonElement>('[data-testid="retry-button"]')!;
    expect(document.activeElement).toBe(retry);
    retry.click();
    expect(retries).toBe(1);
    props.link = { t: 'link', state: 'connected', phone: 'Galaxy' };
    await nextTick();
    expect(el.querySelector('[data-testid="phone-camera-status"]')!.textContent).toContain(
      'Galaxy is connected',
    );
    app.unmount();
  });

  it('lets the phone go from the settings, and only there', async () => {
    const sent: unknown[] = [];
    (window as unknown as Record<string, unknown>)['MotionPlayNative'] = {
      postMessage: (m: string) => sent.push(JSON.parse(m)),
      addEventListener: () => {},
    };
    const props = reactive<{ link: PhoneLinkMessage; closable: boolean }>({
      link: { t: 'link', state: 'connected', phone: 'Galaxy' },
      closable: false,
    });
    const el = document.createElement('div');
    document.body.append(el);
    const app = createApp({ render: () => h(PhoneCameraPanel, { ...props }) });
    app.mount(el);
    await nextTick();
    const button = () => el.querySelector<HTMLButtonElement>('[data-testid="release-phone"]');
    expect(button()).toBeNull();
    props.closable = true;
    await nextTick();
    expect(button()!.textContent).toContain('Let Galaxy go');
    button()!.click();
    expect(sent).toContainEqual({ t: 'linkRelease' });
    props.link = { t: 'link', state: 'waiting' };
    await nextTick();
    expect(button()).toBeNull();
    app.unmount();
    delete (window as unknown as Record<string, unknown>)['MotionPlayNative'];
  });
});
