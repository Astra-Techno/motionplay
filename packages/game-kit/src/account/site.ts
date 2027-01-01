/** The brand and its pages for people, next to the account server's address. Pure. */
export const BRAND = 'MoveNWow';

/** https://movenwow.com for both https://movenwow.com/api/v1 and https://api.movenwow.com/v1. */
export function siteOf(api: string): string {
  try {
    const url = new URL(api);
    return `${url.protocol}//${url.host.replace(/^api\./, '')}`;
  } catch {
    return '';
  }
}
export const pageOf = (api: string, page: 'terms' | 'privacy' | 'account'): string =>
  `${siteOf(api)}/${page}/`;
/** For reading from a TV and typing into a phone. */
export const spoken = (address: string): string =>
  address.replace(/^https?:\/\//, '').replace(/\/$/, '');
