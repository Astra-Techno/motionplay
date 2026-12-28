/** What the Update button and its page say, from the app's own words (Updater.java). Pure. */
import type { UpdateMessage, UpdateProblem } from '../input/nativeApp';

/** What the page may ask the app for. It never says from where: the app knows only one place. */
export type UpdateAsk = 'look' | 'lookNow' | 'get' | 'install' | 'allow' | 'stop';

export interface UpdateWords {
  readonly title: string;
  readonly text: string;
  /** What went wrong, when something did. */
  readonly trouble?: string;
  /** The main button; without `ask` it only waits. */
  readonly button: { readonly label: string; readonly ask?: UpdateAsk };
  /** 0 to 1 while downloading. */
  readonly progress?: number;
}

const MB = 1024 * 1024;
export const megabytes = (bytes: number): number => Math.max(1, Math.round(bytes / MB));

/** "28 Dec, 1:05 am", in the device's own time. */
export function builtOn(seconds: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(seconds * 1000));
}

const share = (m: UpdateMessage): number => (m.size ? Math.min(1, (m.done ?? 0) / m.size) : 0);

function troubleOf(problem: UpdateProblem, m: UpdateMessage): string {
  switch (problem) {
    case 'offline':
      return "No answer from the internet. Check this device's Wi-Fi. Every game works without it.";
    case 'page':
      return 'The download page has no version to show right now. Try again later.';
    case 'broke':
      return 'The download broke off. What is already here is kept, so it goes on from there.';
    case 'changed':
      return 'The app on the download page is being changed right now. Try again in a few minutes.';
    case 'wrong':
      return 'The download was damaged, so it was thrown away. Please try again.';
    case 'space':
      return `Not enough free space: this needs about ${megabytes((m.size ?? 0) * 4)} MB. Remove an app or some videos first.`;
    case 'notInstalled':
      return "It is not installed yet. Press Install, then say yes in Android's own window.";
    case 'noInstaller':
      return 'This device did not open its installer.';
    case 'noSettings':
      return "Open Android's settings yourself, look for “Install unknown apps” and allow MotionPlay.";
  }
}

export function describeUpdate(m: UpdateMessage | null, timeZone?: string): UpdateWords {
  if (!m || m.state === 'looking')
    return {
      title: 'Looking for a new version',
      text: 'This needs the internet for a moment.',
      button: { label: 'Please wait' },
    };
  if (m.state === 'off')
    return {
      title: 'No updates here',
      text: 'This test app sits beside MotionPlay and does not update itself.',
      button: { label: 'Please wait' },
    };
  const trouble = m.problem ? { trouble: troubleOf(m.problem, m) } : {};
  const size = megabytes(m.size ?? 0);
  switch (m.state) {
    case 'getting':
      return {
        title: 'Downloading MotionPlay',
        text: `${m.done ? megabytes(m.done) : 0} of ${size} MB`,
        button: { label: 'Please wait' },
        progress: share(m),
      };
    case 'checking':
      return {
        title: 'Checking the download',
        text: 'Only the real MotionPlay is installed.',
        button: { label: 'Please wait' },
      };
    case 'ready':
      return {
        title: 'Ready to install',
        text: 'Android asks you once more: press Update there. MotionPlay closes while it is replaced; then press Open. Scores and settings stay.',
        ...trouble,
        button: { label: 'Install', ask: 'install' },
      };
    case 'allow':
      return {
        title: 'Android needs your OK',
        text: 'Press the button and switch on “Allow from this source” for MotionPlay. Then press Back, and the update goes on. You do this only once.',
        ...trouble,
        button: { label: "Open Android's settings", ask: 'allow' },
      };
    case 'installer':
      return {
        title: 'Android is installing it',
        text: "Say yes in Android's own window.",
        button: { label: 'Install', ask: 'install' },
      };
    case 'none':
      break;
  }
  if (!m.build) {
    if (m.problem)
      return {
        title: 'Could not look',
        text: m.here ? `This version was made on ${builtOn(m.here, timeZone)}.` : '',
        ...trouble,
        button: { label: 'Try again', ask: 'lookNow' },
      };
    return {
      title: 'You have the newest version',
      text: m.here ? `It was made on ${builtOn(m.here, timeZone)}.` : '',
      button: { label: 'Look again', ask: 'lookNow' },
    };
  }
  const goesOn = (m.done ?? 0) > 0 && (m.problem === 'broke' || m.problem === undefined);
  const there = `${builtOn(m.build, timeZone)}, ${size} MB`;
  const here = m.here ? builtOn(m.here, timeZone) : null;
  if (m.test)
    return {
      title: m.newer ? 'A newer main app is ready' : 'You are on a test app',
      text: `The main app was made on ${there}.${here ? ` This test app was made on ${here}.` : ''} The main app replaces it. Scores and settings stay.`,
      ...trouble,
      button: { label: goesOn ? 'Continue' : 'Get the main app', ask: 'get' },
    };
  return {
    title: 'A new MotionPlay is ready',
    text: `Made on ${there}.${here ? ` Yours was made on ${here}.` : ''} Scores and settings stay.`,
    ...trouble,
    button: { label: goesOn ? 'Continue' : 'Update now', ask: 'get' },
  };
}

/** The menu's small button, only when the main app is newer than this one; else null. */
export function updateNotice(m: UpdateMessage | null): string | null {
  if (!m?.newer) return null;
  return m.state === 'getting' ? `Updating ${Math.floor(share(m) * 100)}%` : 'Update ready';
}
