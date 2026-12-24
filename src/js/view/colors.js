import { mix } from '../util.js';

// the colors that are used all over the map
export const WHITE_HOT = '#fff0cf';
export const TVA_ORANGE = '#ff8a1f';
export const NEXUS_RED = '#ff5a36';
export const REDLINE_RED = '#ff3a1c';
export const QUIET_TEXT = '#c4935a';

// as red, green and blue, for mixing
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const ORANGE = [255, 138, 31];
export const RED = [226, 62, 38];
export const tint = (hex, amount, base = ORANGE) =>
  `rgb(${rgb(hex).map((channel, i) => Math.round(mix(base[i], channel, amount)))})`;
