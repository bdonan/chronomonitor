import {
  bandHeight,
  bandTop,
  battleworld,
  mainEarth,
  shutAmount,
  totalHeight,
} from '../model/layout.js';
import { unitsAt } from '../model/time-scale.js';
import { earthIndexOf, earths } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { byId } from '../ui/dom.js';
import { clamp, mix, smooth } from '../util.js';
import { requestDraw } from './effects.js';

// What part of the map is on screen, and how dates and lanes become x and y

const landscapeQuery = matchMedia('(max-height:520px) and (min-width:600px)');
const narrowQuery = matchMedia('(max-width:900px)');
const DESKTOP_CONTROLS = 104; // the room the event bar takes
let landscapePhone = false;
let narrow = false;
let reservedBelow = 0; // room the controls take from the zoomed-out map

export const isLandscapePhone = () => landscapePhone;
export const isNarrow = () => narrow;

export function measureView() {
  landscapePhone = landscapeQuery.matches;
  narrow = narrowQuery.matches && !landscapePhone;
  const hint = byId('hint').hidden ? 0 : byId('hint').offsetHeight + 8;
  const dock = byId('controls');
  if (landscapePhone) reservedBelow = 66;
  else if (narrow) {
    // the open card may cover the map, but the controls and the hint shouldn't
    const controls = dock.classList.contains('controls--card-open')
      ? 0
      : dock.offsetHeight - hint + 10;
    reservedBelow = Math.max(128, controls) + hint;
  } else {
    const controls = dock.classList.contains('controls--card-open')
      ? DESKTOP_CONTROLS
      : Math.max(DESKTOP_CONTROLS, dock.offsetHeight - hint + 14);
    reservedBelow = controls + hint;
  }
}

export function coveredBelow() {
  if (landscapePhone) return 66;
  return narrow ? byId('controls').offsetHeight + 16 : DESKTOP_CONTROLS;
}

// on a phone held sideways, an open card covers the right side
export const sideShift = () =>
  landscapePhone && (!byId('event-card').hidden || !byId('event-panel').hidden) ? 155 : 0;

let homeFrom = 0; // what the map shows when it opens
let homeTo = 0;
let firstUnit;
export let lastUnit;
let flightFrame;
export const minScale = () => state.width / (lastUnit - firstUnit);
export const baseScale = () => Math.max(24, state.width / (homeTo - homeFrom));
// the map is the part between the TVA rail and the date ruler
export const mapBottom = () => state.height - state.rulerHeight;

export const mapHeight = () => mapBottom() - state.railHeight;

export const detailFor = (scale) => smooth(Math.log(scale / baseScale()) / Math.log(3));
export const xAt = (at) => (at - state.center) * state.scale + state.width / 2;
export const unitsAtX = (x) => (x - state.width / 2) / state.scale + state.center;
let weights;
let weightSum;
let weightsBefore;
export const rowHeight = (earthIndex) =>
  (weights[earthIndex] / weightSum) * (mapHeight() - reservedBelow - 6);
const nearestEarth = (index) => clamp(Math.round(index), 0, weights.length - 1);
export const overviewY = (index, at) => {
  if (options.spoilers && at > mergeStart && (index === mainEarth || index === fantasticFour))
    return mix(
      rowY(index, at),
      rowY(battleworld, at),
      smooth((at - mergeStart) / (mergeEnd - mergeStart)),
    );
  return rowY(index, at);
};

export let mergeStart;
export let mergeEnd;
let fantasticFour;
const rowY = (index, at) => {
  const nearest = nearestEarth(index);
  const shut = battleworld < 0 ? 0 : (weights[battleworld] - 0.1) * shutAmount(at);
  const pixels = (mapHeight() - reservedBelow - 6) / weightSum;
  return (
    state.railHeight +
    6 +
    (weightsBefore[nearest] +
      (nearest > battleworld ? -shut / 2 : shut / 2) +
      (index - nearest + 0.5) * (weights[nearest] - (nearest === battleworld ? shut : 0))) *
      pixels
  );
};

export const bandY = (index, at) => {
  const nearest = clamp(Math.round(index), 0, earths.length - 1);
  return bandTop(nearest, at) + (index - nearest + 0.5) * bandHeight(nearest, at);
};

export const blendY = (overview, lanes) =>
  mix(overview, lanes * state.laneScale - state.panY, state.detail);

// the top and bottom of one Earth's part of the map, as far as it's on screen
export const earthEdges = (index, at) => {
  const start = bandTop(index, at);
  const top = blendY(overviewY(index - 0.5, at), start);
  const bottom = blendY(overviewY(index + 0.5, at), start + bandHeight(index, at));
  return { top: Math.max(state.railHeight, top), bottom: Math.min(mapBottom(), bottom) };
};

export const clampView = () => {
  state.scale = clamp(state.scale, minScale(), 1100);
  state.detail = detailFor(state.scale);
  const half = state.width / 2 / state.scale;
  state.center =
    half * 2 >= lastUnit - firstUnit
      ? (firstUnit + lastUnit) / 2
      : clamp(state.center, firstUnit + half, lastUnit - half);
  state.panY = clamp(
    state.panY,
    -state.railHeight - 10,
    Math.max(
      -state.railHeight - 10,
      totalHeight * state.laneScale - state.height + state.rulerHeight + 30 + coveredBelow(),
    ),
  );
};

export const stopFlight = () => {
  cancelAnimationFrame(flightFrame);
  state.flight = null;
};

const flightTime = ({ trip }) => {
  if (options.calm) return 1;
  return trip ? 1500 : 650;
};

export function flyTo(target) {
  cancelAnimationFrame(flightFrame);
  const from = {
    scale: state.scale,
    center: state.center,
    panY: state.panY,
  };
  const start = performance.now();
  const duration = flightTime(target);
  const to = (state.flight = {
    ...(state.flight || {
      scale: state.scale,
      center: state.center,
      panY: state.panY,
    }),
    ...target,
  });
  const { trip } = target;
  delete to.trip;
  if (to.at != null) {
    to.center = to.at + sideShift() / to.scale;
    delete to.at;
  }
  const frame = (now) => {
    const progress = smooth((now - start) / duration);
    state.scale = from.scale * (to.scale / from.scale) ** progress;
    if (trip)
      state.scale = Math.max(
        minScale(),
        state.scale * (1 - 0.72 * Math.sin(Math.PI * progress)),
      );
    state.center = mix(from.center, to.center, progress);
    state.panY = mix(from.panY, to.panY, progress);
    requestDraw();
    if (progress < 1) flightFrame = requestAnimationFrame(frame);
    else state.flight = null;
  };
  flightFrame = requestAnimationFrame(frame);
}

export const middleY = () => state.railHeight + (mapHeight() - coveredBelow()) / 2;
export function zoomAt(factor, x, y) {
  clampView();
  const at = unitsAtX(x);
  let low = -0.5;
  let high = earths.length - 0.5;
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    blendY(overviewY(middle, at), bandY(middle, at)) < y ? (low = middle) : (high = middle);
  }
  state.scale = clamp(state.scale * factor, minScale(), 1100);
  state.detail = detailFor(state.scale);
  state.center = at - (x - state.width / 2) / state.scale;
  if (state.detail > 0.02)
    state.panY =
      bandY(low, at) * state.laneScale -
      (y - (1 - state.detail) * overviewY(low, at)) / state.detail;
  requestDraw();
}

export const zoomStep = (factor) => {
  const x = state.selected.tva ? 0 : xAt(state.selected.at);
  const onScreen = !state.selected.tva && x > 0 && x < state.width;
  const scale = clamp(state.scale * factor, minScale(), 1100);
  flyTo({
    scale,
    ...(onScreen && factor > 1
      ? {
          at: state.selected.at,
          panY: panTo(state.selected),
        }
      : {}),
  });
};

// scrolls so this event is in the middle
export const panTo = (event) => event.laneCenter * state.laneScale - middleY();

export const homeView = () => ({
  scale: state.width / (homeTo - homeFrom),
  center: (homeFrom + homeTo) / 2,
});

export function initCamera() {
  measureView();
  homeFrom = unitsAt(1970);
  homeTo = unitsAt(2030.6);
  firstUnit = unitsAt(1938);
  lastUnit = unitsAt(2031);
  flightFrame = 0;
  weights = earths.map((earth) => earth.weight);
  weightSum = weights.reduce((a, b) => a + b);
  weightsBefore = weights.map((weight, i) => weights.slice(0, i).reduce((a, b) => a + b, 0));
  mergeStart = unitsAt(2028.32);
  mergeEnd = unitsAt(2028.99);
  fantasticFour = earthIndexOf('828');
}
