// Fits everything to the size of the window, and opens the map the first time
import { characterById, eventById } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import {
  baseScale,
  detailFor,
  homeView,
  measureView,
  panTo,
  sideShift,
  stopFlight,
  xAt,
} from '../view/camera.js';
import {
  bloomLayers,
  canvas,
  effectsCanvas,
  lineCanvas,
  lineCtx,
  trailCanvas,
} from '../view/canvas.js';
import { runEffects } from '../view/effects.js';
import { drawMap } from '../view/map.js';
import { followCharacter } from './following.js';
import { eventInLink, openPairInLink } from './links.js';
import { isDragging } from './map-input.js';
import { showEvent } from './show-event.js';

let isFirstSize = true;
let observer = null;
let openTimer = 0;

const isEventInView = () => {
  if (isFirstSize || !state.width || state.selected.tva) return false;
  const x = xAt(state.selected.at);
  return x > 0 && x < state.width;
};

function fit() {
  const inView = isEventInView();
  const oldBase = isFirstSize ? 1 : baseScale();
  resizeCanvases();
  if (isFirstSize && state.width) {
    isFirstSize = false;
    openMap();
  } else if (state.width && !isDragging()) keepView(inView, oldBase);
  drawMap();
}

function resizeCanvases() {
  state.width = canvas.clientWidth;
  state.height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = state.width * ratio;
  canvas.height = state.height * ratio;
  const phone = matchMedia('(max-height:520px) and (min-width:600px)').matches;
  state.railHeight = phone ? 34 : 44;
  state.rulerHeight = phone ? 32 : 38;
  state.laneScale = phone ? 0.74 : 1;
  measureView();
  // lines are drawn small and scaled up, which gives them their chunky pixels
  state.linePixel = state.width < 900 ? 1.5 : 2;
  state.lineWidthPx = Math.ceil(state.width / state.linePixel);
  state.lineHeightPx = Math.ceil(state.height / state.linePixel);
  for (const layer of [lineCanvas, trailCanvas, effectsCanvas]) {
    layer.width = state.lineWidthPx;
    layer.height = state.lineHeightPx;
  }
  for (const layer of bloomLayers) {
    layer.canvas.width = Math.ceil(state.width / layer.shrink);
    layer.canvas.height = Math.ceil(state.height / layer.shrink);
    layer.ctx.imageSmoothingQuality = 'medium';
  }
  lineCtx.setTransform(1 / state.linePixel, 0, 0, 1 / state.linePixel, 0, 0);
}

function openMap() {
  const { restored } = options;
  if (!options.calm)
    state.animation = {
      id: 'boot',
      start: performance.now() + 150,
      duration: 1100,
      progress: 0,
    };
  state.liveFrame = requestAnimationFrame(runEffects);
  Object.assign(state, homeView());
  const linked = !restored && eventInLink();
  if (linked) openTimer = setTimeout(() => showEvent(linked, true), 30);
  else if (!restored) openPairInLink();
  if (restored?.go) openTimer = setTimeout(() => reopen(restored));
}

// after a rebuild, go back to the event or character that was open
function reopen({ go, fly }) {
  if (eventById[go]) showEvent(eventById[go], fly);
  else if (characterById[go]) followCharacter(go);
}

// the same view as before, at the new size
function keepView(inView, oldBase) {
  stopFlight();
  const zoomedIn = detailFor(state.scale) > 0.5;
  state.scale *= baseScale() / oldBase;
  if (zoomedIn) state.scale = Math.max(state.scale, baseScale() * 3);
  if (!inView) return;
  state.center = state.selected.at + sideShift() / state.scale;
  if (zoomedIn) state.panY = panTo(state.selected);
}

export function initResize() {
  isFirstSize = true;
  observer = new ResizeObserver(fit);
  observer.observe(canvas);
}

export const stopResize = () => {
  clearTimeout(openTimer);
  observer.disconnect();
};
