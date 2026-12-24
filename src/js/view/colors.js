import { mix } from '../util.js';
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const ORANGE = [255, 138, 31];
export const RED = [226, 62, 38];
export const tint = (h, f, o = ORANGE) =>
  `rgb(${rgb(h).map((v, i) => Math.round(mix(o[i], v, f)))})`;
