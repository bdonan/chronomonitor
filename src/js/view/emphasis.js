import { KEY } from '../model/key-events.js';
import { mainEarth } from '../model/layout.js';
import { ownerId } from '../model/status.js';
import { earths } from '../model/timeline.js';
import { state } from '../state.js';
import { clamp, mix } from '../util.js';
import { CLIMAX } from './animation.js';
import { xAt } from './camera.js';
import { ORANGE, RED, tint } from './colors.js';
export const isFollowed = (id) => state.followed.has(ownerId(id));
export const hasFollowed = (event) => event.everyone.some(isFollowed);
export const leadEarth = () =>
  state.selected && !state.selected.tva ? state.selected.earthIndex : mainEarth;
export const crowdFade = () =>
  state.selected && !state.selected.tva && !state.following
    ? clamp(
        Math.abs(xAt(state.selected.at) - state.width / 2) / (state.width * 0.5),
        0.34,
        0.75,
      )
    : 0.75;
export const isLit = (character) =>
  state.following
    ? isFollowed(character.id)
    : state.selected &&
      !state.selected.tva &&
      (state.selected.everyone.includes(character.id) ||
        (character.blipped && !!CLIMAX[state.selected.id]));
export const lineAlpha = (character) => {
  if (character.stone)
    return state.following
      ? state.followed.has(character.id)
        ? 1
        : 0
      : isLit(character)
        ? state.detail
        : 0;
  if (state.following) return isFollowed(character.id) ? 1 : 0.16;
  return mix(
    character.earthIndex == leadEarth()
      ? character.earthIndex == mainEarth
        ? 0.27
        : 0.6
      : earths[character.earthIndex].erased
        ? 0.5
        : character.earthIndex == mainEarth
          ? 0.2
          : 0.4,
    isLit(character) ? 1 : crowdFade(),
    state.detail,
  );
};

export const lineColor = (character) =>
  tint(
    character.color,
    isLit(character) ? Math.max(state.detail, state.following ? 1 : 0) : 0,
    earths[character.earthIndex].erased ? RED : ORANGE,
  );
export const isHeistOpen = () =>
  state.selected && (state.selected.heistStop || state.selected.id == KEY.heist);
