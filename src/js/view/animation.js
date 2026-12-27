// When things happen: the snap, the return, and the hit where someone's line ends
import { KEY } from '../model/key-events.js';
import { mainEarth } from '../model/layout.js';
import { earths, eventById, mapCharacters } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, smooth } from '../util.js';
import { unitsAtX, xAt } from './camera.js';

// The snap and the return: every line that vanished takes part, not only the people in the scene
export let snapAt;
export let returnAt;
export const CLIMAX = {
  [KEY.snap]: 0.2,
  [KEY.blipReturn]: 0.36,
};

export const DURATION = {
  [KEY.snap]: 3800,
  [KEY.blipReturn]: 3400,
};

const VIDEO_FRAME = 1000 / 30; // the hits are timed in frames, like in the videos

// ----- the hit where a line ends: the X slams shut once the map has arrived
export const FLARE_DELAY = 600; // from opening an event until its flash, in milliseconds
export const END_DELAY = 300; // from that flash until the X
const LAST_HIT_FRAME = 20;

export const endsAt = (character, event) =>
  character.ending === 'died' && character.mapEvents.at(-1) === event;

// frames since the X hit, negative before it. Infinity when there is nothing to play
export function framesSinceEnd(character) {
  const { flare, selected } = state;
  if (options.calm || flare?.event !== selected || CLIMAX[selected.id]) return Infinity;
  if (!endsAt(character, selected)) return Infinity;
  return (performance.now() - flare.start - END_DELAY) / VIDEO_FRAME;
}

export const isEndPlaying = () =>
  mapCharacters.some((character) => framesSinceEnd(character) < LAST_HIT_FRAME);

// ----- the snap: the map dims before it, and shakes after it
const framesSinceSnap = () =>
  state.animation?.id === KEY.snap
    ? ((state.animation.progress - CLIMAX[KEY.snap]) * DURATION[KEY.snap]) / VIDEO_FRAME
    : null;

export const dimBeforeSnap = () => {
  const frames = framesSinceSnap();
  return frames == null || frames >= 0
    ? 0
    : smooth(state.animation.progress / CLIMAX[KEY.snap]);
};

// how far the map is knocked down, in pixels. Text stays where it is
export const snapShake = () => {
  const frames = framesSinceSnap();
  return frames > 0 ? 7 * Math.exp(-0.3 * frames) * Math.sin(1.3 * frames) : 0;
};

// seconds since this character's line started to break up
export const dustSeconds = (character) =>
  state.animation?.id === KEY.snap
    ? ((state.animation.progress - CLIMAX[KEY.snap] - dustDelay(character)) *
        DURATION[KEY.snap]) /
      1000
    : -1;

export let dustCount;
export let presentCount;
export const setPieceProgress = () =>
  state.animation && CLIMAX[state.animation.id] ? state.animation.progress : null;
const dustDelay = (character) => ((character.phase * 1.7) % 1) * 0.34;
export const dustAmount = (character) =>
  state.animation && state.animation.id === KEY.snap
    ? clamp((state.animation.progress - CLIMAX[KEY.snap] - dustDelay(character)) / 0.32, 0, 1)
    : 1;
// While the snap is open, everything after the return goes dark, so the five years without
// half of everyone sink in. From 0 to 1. It lifts when you zoom out or move on.
export const returnDarkness = () => {
  if (state.selected.id !== KEY.snap || state.following) return 0;
  const progress = setPieceProgress();
  const dusted = progress == null ? 1 : smooth((progress - CLIMAX[KEY.snap]) / 0.5);
  const zoomedIn = smooth((state.detail - 0.5) / 0.4);
  const inView = smooth((xAt(snapAt) / state.width - 0.1) / 0.2);
  return dusted * zoomedIn * inView;
};

export const drawnUntil = (character) => {
  if (!state.animation) return 1e9;
  const progress = smooth(state.animation.progress);
  if (state.animation.id === 'boot') return unitsAtX(state.width * progress);
  if (state.animation.id === KEY.blipReturn && character.blipped)
    return state.animation.progress < CLIMAX[KEY.blipReturn]
      ? returnAt
      : returnAt +
          (smooth((state.animation.progress - CLIMAX[KEY.blipReturn]) / 0.4) *
            state.width *
            1.1) /
            state.scale;
  if (CLIMAX[state.animation.id]) return 1e9;
  if (
    (state.animation.id === KEY.daysOfFuturePast && earths[character.earthIndex].erased) ||
    (state.animation.id === KEY.battleworld &&
      character.moves.some((move) => move.at === eventById[KEY.battleworld].at))
  )
    return state.animation.at + (progress * state.width * 0.62) / state.scale;
  return 1e9;
};

export function initAnimation() {
  snapAt = eventById[KEY.snap].at;
  returnAt = eventById[KEY.blipReturn].at;
  dustCount = mapCharacters.filter((character) => character.blipped).length;
  presentCount = mapCharacters.filter(
    (character) =>
      !character.stone &&
      character.earthIndex === mainEarth &&
      character.from <= snapAt &&
      character.to > snapAt + 0.02 &&
      !character.gaps.some(
        (gap) => gap.kind !== 'blip' && gap.from <= snapAt && gap.to > snapAt,
      ),
  ).length;
}
