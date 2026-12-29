// Everything that moves on its own, drawn on a second canvas so the map below can rest:
// afterglow, lights running along the lines, dust, and the frame around the open event.
// This file also decides when things get drawn.
import { KEY } from '../model/key-events.js';
import { mapCharacters } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { mix, noise, smooth } from '../util.js';
import {
  END_DELAY,
  dustSeconds,
  framesSinceEnd,
  isEndPlaying,
  returnAt,
  returnDarkness,
  snapAt,
  snapShake,
} from './animation.js';
import { mapHeight, unitsAtX, xAt } from './camera.js';
import { PIXEL, effectsCtx, trailCanvas, trailCtx } from './canvas.js';
import { isLit, leadEarth, lineAlpha } from './emphasis.js';
import { visibleEnds } from './line-ends.js';
import { lineY } from './lines.js';
import { drawMap } from './map.js';
import { updateNexusGraph } from './nexus-graph.js';
import { NEXUS_RED, REDLINE_RED, WHITE_HOT, rgb } from './colors.js';

export const systemCalm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const FRAME_TIME = 66; // about 15 frames a second is enough, and saves battery
const HIT_FRAME_TIME = 30; // twice that while something big plays
const HOT = rgb(WHITE_HOT);
let lastFrame = 0;
let calmFrame = 0;

export function runEffects(now) {
  if (!options.calm) state.liveFrame = requestAnimationFrame(runEffects);
  const frameTime = state.animation || isEndPlaying() ? HIT_FRAME_TIME : FRAME_TIME;
  if (now - lastFrame < frameTime && !options.calm) return;
  lastFrame = now;
  if (state.width && !document.hidden) drawEffects(now);
}

export const stopEffects = () => {
  cancelAnimationFrame(state.liveFrame);
  cancelAnimationFrame(calmFrame);
  calmFrame = 0;
};

// call this after changing anything that shows on the map
export function requestDraw() {
  // without moving effects nothing else redraws the second canvas
  if (options.calm && !calmFrame)
    calmFrame = requestAnimationFrame(() => {
      calmFrame = requestAnimationFrame((now) => {
        calmFrame = 0;
        drawEffects(now);
      });
    });
  state.drawFrame ||= requestAnimationFrame(drawMap);
}

export function initEffects() {
  lastFrame = 0;
  calmFrame = 0;
}

function drawEffects(now) {
  updateNexusGraph(now);
  drawAfterglow();
  effectsCtx.setTransform(1 / state.linePixel, 0, 0, 1 / state.linePixel, 0, 0);
  effectsCtx.save();
  effectsCtx.beginPath();
  effectsCtx.rect(0, state.railHeight, state.width, mapHeight());
  effectsCtx.clip();
  effectsCtx.translate(0, snapShake());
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
  // only over the map, not the rail or the ruler
  const top = Math.ceil(state.railHeight / state.linePixel);
  const height = Math.floor(mapHeight() / state.linePixel);
  const box = [0, top, state.lineWidthPx, height];
  if (height > 0) effectsCtx.drawImage(trailCanvas, ...box, ...box);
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
  const end = returnDarkness() > 0.5 ? Math.min(state.width, xAt(returnAt)) : state.width;
  effectsCtx.lineCap = 'round';
  for (const character of mapCharacters) {
    if (!character.meetings || !carriesLights(character, zoomedOut)) continue;
    effectsCtx.strokeStyle = !zoomedOut && isLit(character) ? '#fff6dc' : '#ffe2ad';
    const start = ((seconds * speed + character.phase * 83) % gap) - 10;
    for (let x = start; x < end; x += gap) drawLight(character, x, zoomedOut);
  }
  effectsCtx.globalAlpha = 1;
}

function carriesLights(character, zoomedOut) {
  if (character.stone && lineAlpha(character) < 0.7) return false;
  if (state.following) return state.followed.has(character.id);
  // one line in seven is plenty when they're all close together
  if (zoomedOut)
    return character.earthIndex === leadEarth() && Math.floor(character.phase * 10) % 7 === 0;
  return lineAlpha(character) >= 0.7;
}

// a short tail, fainter towards the back
function drawLight(character, x, zoomedOut) {
  const end = Math.min(character.to, character.lastSeen ?? Infinity);
  const isBroken = (at) =>
    at < character.from ||
    at > end ||
    character.gaps.some((gap) => gap.kind !== 'quantum' && at > gap.from && at < gap.to);
  let previous = null;
  for (let i = 0; i < 9; i++) {
    const at = unitsAtX(x - i * 5);
    if (isBroken(at)) return;
    const point = { x: x - i * 5, y: lineY(character, at) };
    // on a near-vertical line the tail would stretch into a tall streak
    if (previous && zoomedOut && Math.abs(previous.y - point.y) > 12) return;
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

// ----- the snap: every line that vanishes breaks into hard squares
const DUST_GAP = 4; // pixels of line for each speck

function drawDust() {
  if (state.animation?.id !== KEY.snap) return;
  const left = Math.max(0, xAt(snapAt));
  const right = Math.min(state.width, xAt(returnAt));
  for (const character of mapCharacters) {
    if (!character.blipped) continue;
    if (state.following && !state.followed.has(character.id)) continue;
    const seconds = dustSeconds(character);
    if (seconds <= 0) continue;
    const color = rgb(character.color);
    const count = Math.ceil((right - left) / DUST_GAP);
    for (let i = 0; i < count; i++) {
      const seed = character.phase * 50 + i;
      const age = seconds - noise(seed, 1) * 0.7;
      const life = 0.4 + noise(seed, 2) * 0.5;
      const level = dustLevel(1 - age / life);
      if (age <= 0 || !level) continue;
      drawSpeck(character, left + noise(seed, 3) * (right - left), { seed, age, level, color });
    }
  }
  effectsCtx.globalAlpha = 1;
}

// dims in three steps, then switches off
const dustLevel = (left) => {
  if (left > 0.62) return 1;
  if (left > 0.36) return 0.62;
  return left > 0.16 ? 0.32 : 0;
};

// thrown clear of the line, then slowing down. White-hot at first, then the line's color
function drawSpeck(character, x, { seed, age, level, color }) {
  const size = state.linePixel * (noise(seed, 4) > 0.8 ? 2 : 1);
  const thrown = 1 - Math.exp(-age * 4);
  const away = x + thrown * (6 + noise(seed, 5) * 46);
  const up = thrown * (noise(seed, 6) * 44 - 8);
  const snapTo = (value) => Math.round(value / size) * size;
  const heat = Math.exp(-age * 6);
  effectsCtx.globalAlpha = level;
  effectsCtx.fillStyle = `rgb(${color.map((channel, i) => Math.round(mix(channel, HOT[i], heat)))})`;
  effectsCtx.fillRect(snapTo(away), snapTo(lineY(character, unitsAtX(x)) - up), size, size);
}

// ----- four corners that close in on the open event
function drawFocus(now) {
  const { selected, flare } = state;
  const node = state.hitNodes.find((candidate) => candidate.event === selected);
  if (!node || node.y <= state.railHeight) return;
  const sinceFlare = flare?.event === selected ? now - flare.start : Infinity;
  effectsCtx.fillStyle = selected.nexus ? NEXUS_RED : WHITE_HOT;
  drawCorners(node, cornerDistance(now, sinceFlare));
  drawHits(node, now);
}

// they start far out, then blink gently in place
function cornerDistance(now, sinceFlare) {
  const blink = options.calm ? 0 : (Math.floor((now / 1000) * 1.5) % 2) * PIXEL;
  return (1 - smooth(sinceFlare / 900)) * 70 + blink;
}

function drawCorners(node, distance) {
  const length = 9;
  for (const sideX of [-1, 1])
    for (const sideY of [-1, 1]) {
      const x = node.x + sideX * (15 + distance);
      const y = node.y + sideY * (node.halfHeight + 16 + distance);
      effectsCtx.fillRect(sideX < 0 ? x : x - length, y - PIXEL / 2, length, PIXEL);
      effectsCtx.fillRect(x - PIXEL / 2, sideY < 0 ? y : y - length, PIXEL, length);
    }
}

// ----- a ring marks a hit: a nexus event, or the end of someone's line
const RING_SECONDS = 0.5;

function drawHits(node, now) {
  const { selected, flare } = state;
  if (options.calm || flare?.event !== selected) return;
  const ended = visibleEnds().filter(({ character }) => framesSinceEnd(character) < Infinity);
  if (ended.length) {
    // several at once still make one ring
    const middle = (axis) => ended.reduce((sum, end) => sum + end[axis], 0) / ended.length;
    effectsCtx.strokeStyle = REDLINE_RED;
    drawRing(middle('x'), middle('y'), (now - flare.start - END_DELAY) / 1000);
  } else if (flare.graph) {
    effectsCtx.strokeStyle = selected.nexus ? REDLINE_RED : WHITE_HOT;
    drawRing(node.x, node.y, (now - flare.start) / 1000);
  }
}

function drawRing(x, y, seconds) {
  if (seconds < 0 || seconds >= RING_SECONDS) return;
  const left = 1 - seconds / RING_SECONDS;
  effectsCtx.globalAlpha = left ** 1.5;
  effectsCtx.lineWidth = PIXEL * 2;
  effectsCtx.beginPath();
  effectsCtx.arc(x, y, 14 + 62 * (1 - left ** 3), 0, Math.PI * 2);
  effectsCtx.stroke();
  effectsCtx.globalAlpha = 1;
}
