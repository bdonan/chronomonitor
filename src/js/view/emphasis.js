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
export const isLit = (character) => {
  const { selected } = state;
  if (state.following) return isFollowed(character.id);
  if (!selected || selected.tva) return false;
  // the snap and the return light up everyone who vanished
  const isDusted = character.blipped && CLIMAX[selected.id] != null;
  return isDusted || selected.everyone.includes(character.id);
};

export const lineAlpha = (character) => {
  if (character.stone) return stoneAlpha(character);
  if (state.following) return isFollowed(character.id) ? 1 : 0.16;
  return mix(zoomedOutAlpha(character), isLit(character) ? 1 : crowdFade(), state.detail);
};

const stoneAlpha = (stone) => {
  if (state.following) return state.followed.has(stone.id) ? 1 : 0;
  return isLit(stone) ? state.detail : 0;
};

// Earth-616 has so many lines that each one is fainter
const zoomedOutAlpha = ({ earthIndex }) => {
  const isMain = earthIndex === mainEarth;
  if (earthIndex === leadEarth()) return isMain ? 0.27 : 0.6;
  if (earths[earthIndex].erased) return 0.5;
  return isMain ? 0.2 : 0.4;
};

export const lineColor = (character) =>
  tint(
    character.color,
    isLit(character) ? Math.max(state.detail, state.following ? 1 : 0) : 0,
    earths[character.earthIndex].erased ? RED : ORANGE,
  );
export const isHeistOpen = () =>
  state.selected && (state.selected.heistStop || state.selected.id === KEY.heist);
