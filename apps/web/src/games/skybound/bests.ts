/** Where the longest run ever is kept on this device, in metres; one for each kind of course. */
export const bestKey = 'skybound.distance.v1';
/** Easy runs keep their own best, so they never replace the full game's record. */
export const easyBestKey = 'skybound.easy.v1';
export const bestKeys = [bestKey, easyBestKey] as const;
