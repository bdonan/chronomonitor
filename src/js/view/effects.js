// Everything that moves on its own, drawn on a second canvas so the map below can rest:
// afterglow, lights running along the lines, dust, and the frame around the open event.
// This file also decides when things get drawn.
import { KEY } from '../model/key-events.js';
import { mapCharacters } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, smooth } from '../util.js';
import { CLIMAX, dustAmount, returnAt, snapAt } from './animation.js';
import { mapHeight, unitsAtX, xAt } from './camera.js';
import { PIXEL, effectsCtx, trailCanvas, trailCtx } from './canvas.js';
import { isLit, leadEarth, lineAlpha } from './emphasis.js';
import { lineY } from './lines.js';
import { drawMap } from './map.js';
import { updateNexusGraph } from './nexus-graph.js';

export const systemCalm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const FRAME_TIME = 66; // about 15 frames a second is enough, and saves battery
let lastFrame = 0;

export function runEffects(now) {
  if (!options.calm) state.liveFrame = requestAnimationFrame(runEffects);
  if (now - lastFrame < FRAME_TIME && !options.calm) return;
  lastFrame = now;
  if (state.width && !document.hidden) drawEffects(now);
}

export const stopEffects = () => cancelAnimationFrame(state.liveFrame);

// call this after changing anything that shows on the map
export function requestDraw() {
  // without moving effects nothing else redraws the second canvas
  if (options.calm) requestAnimationFrame(() => requestAnimationFrame(drawEffects));
  state.drawFrame ||= requestAnimationFrame(drawMap);
}

export function initEffects() {
  lastFrame = 0;
}

function drawEffects(now) {
  updateNexusGraph(now);
  drawAfterglow();
  effectsCtx.setTransform(1 / state.linePixel, 0, 0, 1 / state.linePixel, 0, 0);
  effectsCtx.save();
  effectsCtx.beginPath();
  effectsCtx.rect(0, state.railHeight, state.width, mapHeight());
  effectsCtx.clip();
  if (!options.calm) {
    if (!state.animation) drawLights(now / 1000);
    drawDust();
  }
  drawFocus(now);
  effectsCtx.restore();
}

// old positions of the lines, fading like on a tube screen
function drawAfterglow() {
  effectsCtx.setTransform(1, 0, 0, 1, 0, 0);
  effectsCtx.clearRect(0, 0, state.lineWidthPx, state.lineHeightPx);
  effectsCtx.globalAlpha = 0.4;
  effectsCtx.drawImage(trailCanvas, 0, 0);
  effectsCtx.globalAlpha = 1;
  trailCtx.save();
  trailCtx.setTransform(1, 0, 0, 1, 0, 0);
  trailCtx.globalCompositeOperation = 'destination-out';
  trailCtx.fillStyle = '#0006';
  trailCtx.fillRect(0, 0, state.lineWidthPx, state.lineHeightPx);
  trailCtx.restore();
}

// ----- small lights that run along the lines that matter right now
function drawLights(seconds) {
  const zoomedOut = state.detail < 0.5;
  const speed = zoomedOut ? 34 : 62;
  const gap = Math.max(360, state.width * 0.45);
  effectsCtx.lineCap = 'round';
  for (const character of mapCharacters) {
    if (!character.meetings || !carriesLights(character, zoomedOut)) continue;
    effectsCtx.strokeStyle = !zoomedOut && isLit(character) ? '#fff6dc' : '#ffe2ad';
    const start = ((seconds * speed + character.phase * 83) % gap) - 10;
    for (let x = start; x < state.width; x += gap) drawLight(character, x, zoomedOut);
  }
  effectsCtx.globalAlpha = 1;
}

function carriesLights(character, zoomedOut) {
  if (character.stone && lineAlpha(character) < 0.7) return false;
  if (state.following) return state.followed.has(character.id);
  // one line in seven is plenty when they're all close together
  if (zoomedOut)
    return character.earthIndex == leadEarth() && Math.floor(character.phase * 10) % 7 == 0;
  return lineAlpha(character) >= 0.7;
}

// a short tail, fainter towards the back
function drawLight(character, x, zoomedOut) {
  const end = Math.min(character.to, character.lastSeen ?? Infinity);
  const isBroken = (at) =>
    at < character.from ||
    at > end ||
    character.gaps.some((gap) => gap.kind != 'quantum' && at > gap.from && at < gap.to);
  let previous = null;
  for (let i = 0; i < 9; i++) {
    const at = unitsAtX(x - i * 5);
    if (isBroken(at)) return;
    const point = { x: x - i * 5, y: lineY(character, at) };
    if (previous) {
      effectsCtx.globalAlpha = (zoomedOut ? 0.75 : 0.95) * (1 - i / 9.5) ** 1.5;
      effectsCtx.lineWidth = 2.6 - i * 0.12;
      effectsCtx.beginPath();
      effectsCtx.moveTo(previous.x, previous.y);
      effectsCtx.lineTo(point.x, point.y);
      effectsCtx.stroke();
    }
    previous = point;
  }
}

// ----- the snap: specks drift off every line that vanishes
function drawDust() {
  const { animation } = state;
  if (animation?.id != KEY.snap || animation.progress <= CLIMAX[KEY.snap]) return;
  const left = Math.max(0, xAt(snapAt));
  const right = Math.min(state.width, xAt(returnAt));
  for (const character of mapCharacters) {
    if (!character.blipped) continue;
    if (state.following && !state.followed.has(character.id)) continue;
    const amount = dustAmount(character);
    if (amount <= 0 || amount >= 1) continue;
    effectsCtx.fillStyle = character.color;
    for (let i = 0; i < 16; i++) {
      const x = left + (right - left) * ((i * 0.618 + character.phase) % 1);
      const lightness = (i * 0.383 + character.phase * 3) % 1;
      const size = lightness > 0.6 ? PIXEL * 2 : PIXEL;
      effectsCtx.globalAlpha = (1 - amount) * (0.5 + lightness * 0.5);
      effectsCtx.fillRect(
        x + amount * (20 + lightness * 70),
        lineY(character, unitsAtX(x)) - amount * (8 + lightness * 42),
        size,
        size,
      );
    }
  }
  effectsCtx.globalAlpha = 1;
}

// ----- four corners that close in on the open event
function drawFocus(now) {
  const { selected, flare } = state;
  const node = state.hitNodes.find((n) => n.event == selected);
  if (!node || node.y <= state.railHeight) return;
  const isFlaring = flare?.event == selected;
  const closing = isFlaring ? clamp((now - flare.start) / 900, 0, 1) : 1;
  const blink = options.calm ? 0 : (Math.floor((now / 1000) * 1.5) % 2) * PIXEL;
  const distance = (1 - smooth(closing)) * 70 + blink;
  const length = 9;
  effectsCtx.fillStyle = selected.nexus ? '#ff5a36' : '#fff0cf';
  for (const sideX of [-1, 1])
    for (const sideY of [-1, 1]) {
      const x = node.x + sideX * (15 + distance);
      const y = node.y + sideY * (node.h + 16 + distance);
      effectsCtx.fillRect(sideX < 0 ? x : x - length, y - PIXEL / 2, length, PIXEL);
      effectsCtx.fillRect(x - PIXEL / 2, sideY < 0 ? y : y - length, PIXEL, length);
    }
  // a nexus event also sends out a cross
  const seconds = isFlaring && flare.graph ? (now - flare.start) / 1000 : 0;
  if (options.calm || seconds <= 0 || seconds >= 0.5) return;
  const reach = Math.floor(seconds * 14) * 22;
  effectsCtx.globalAlpha = 0.5 - seconds;
  effectsCtx.fillRect(node.x - reach, node.y - PIXEL, reach * 2, PIXEL * 2);
  effectsCtx.fillRect(node.x - PIXEL, node.y - reach, PIXEL * 2, reach * 2);
  effectsCtx.globalAlpha = 1;
}
