// Events the code itself needs to know about, by id. If you rename one of these in
// /data, rename it here too. "npm run check" tells you when they don't match.
export const KEY = {
  newYork: 'battle-of-new-york',
  snap: 'the-snap-in-wakanda',
  blipReturn: 'battle-of-earth-tonys-sacrifice',
  heist: 'the-time-heist',
  stonesDestroyed: 'the-garden',
  daysOfFuturePast: 'days-of-future-past',
  sentinelsWin: 'the-sentinels-win',
  battleworld: 'battleworld',
  // The snap is seen from three places at once. They're kept apart so they don't overlap.
  snapScenes: ['fury-sends-a-page', 'the-snap-in-wakanda', 'nobody-pulls-him-out'],
  // TVA stops
  lokiArrested: 'tva-arrested',
  tooLateForLoki: 'tva-too-late-to-save-loki',
  wadeTaken: 'tva-pulled-off-his-earth',
};
