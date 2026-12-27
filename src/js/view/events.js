// The squares where characters meet
import { KEY } from '../model/key-events.js';
import { characterById, events, heistStops } from '../model/timeline.js';
import { state } from '../state.js';
import { drawnUntil } from './animation.js';
import { xAt } from './camera.js';
import { ctx } from './canvas.js';
import { crowdFade, hasFollowed, isFollowed, isHeistOpen, leadEarth } from './emphasis.js';
import { eventY } from './lines.js';
import { drawBloom } from './paint.js';
import { NEXUS_RED, WHITE_HOT } from './colors.js';

const onScreen = (event) => xAt(event.at) > -60 && xAt(event.at) < state.width + 60;

// the open event first, then the biggest: they get their labels before the others do
export const eventsOnScreen = () =>
  [...events, ...(isHeistOpen() && state.detail > 0.5 ? heistStops : [])]
    .filter(onScreen)
    .sort(
      (a, b) =>
        (b === state.selected) - (a === state.selected) ||
        !!b.major - !!a.major ||
        b.cast.length - a.cast.length,
    );

export const halfHeight = (event) =>
  state.detail < 0.5 ? 0 : event.spread * 4.5 * state.detail * state.laneScale;

const isDim = (event) => {
  if (event === state.selected) return false;
  if (state.following) return !hasFollowed(event);
  return state.detail < 0.5 ? event.earthIndex !== leadEarth() : crowdFade() < 0.7;
};

export function drawEvents(visible) {
  for (const event of [...visible].reverse()) {
    const open = event === state.selected;
    if (state.detail < 0.25 && !event.major && !open) continue;
    if (event.cast.every((id) => event.at > drawnUntil(characterById[id]))) continue;
    const x = xAt(event.at);
    const y = eventY(event);
    ctx.globalAlpha = isDim(event) ? 0.4 : 1;
    if (state.detail < 0.5) drawSquare(event, x, y, open);
    else drawStack(event, x, y, open);
    ctx.globalAlpha = 1;
    state.hitNodes.push({ event, x, y, halfHeight: halfHeight(event) });
  }
}

const fillSquare = (x, y, size) =>
  ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);

// zoomed out: one small square
function drawSquare(event, x, y, open) {
  let color = open ? '#fffaf0' : '#ffc46e';
  let glow = '255,226,160';
  if (event.nexus) {
    color = '#ff4a2a';
    glow = event.id === KEY.battleworld ? '110,255,160' : '255,80,40';
  }
  if (open) drawBloom(x, y, { radiusX: 46, radiusY: 46, rgb: glow, alpha: 0.7 });
  ctx.fillStyle = '#120803';
  fillSquare(x, y, open ? 15 : 11);
  ctx.fillStyle = color;
  fillSquare(x, y, open ? 11 : 7);
  ctx.fillStyle = '#120803';
  if (!open) fillSquare(x, y, 3);
}

// zoomed in: a frame with one square for each character
function drawStack(event, x, y, open) {
  const gap = 9 * state.detail * state.laneScale * event.fit;
  const height = (event.cast.length - 1) * gap;
  const top = y - height / 2;
  if (open) drawFlare(event, x, y, height);

  ctx.fillStyle = event.nexus ? NEXUS_RED : '#d9771c';
  if (open) ctx.fillStyle = WHITE_HOT;
  ctx.fillRect(Math.round(x - 10), Math.round(top - 7), 20, Math.round(height + 14));
  ctx.fillRect(Math.round(x - 7), Math.round(top - 10), 14, Math.round(height + 20));
  ctx.fillStyle = '#160a03';
  ctx.fillRect(Math.round(x - 7), Math.round(top - 7), 14, Math.round(height + 14));
  event.slots.forEach((id, i) => {
    ctx.fillStyle = open || isFollowed(id) ? characterById[id].color : '#d9771c';
    ctx.fillRect(
      Math.round(x - 4),
      Math.round(top + i * gap - 3 * state.laneScale),
      8,
      Math.round(6 * state.laneScale),
    );
  });
  ctx.fillStyle = open ? WHITE_HOT : '#cfa564';
  if (event.heistStop) drawDashedFrame(x, y, height);
  if (event.creditsScene || event.shownAfter) drawFilmHoles(event, x, y);
  state.labelBoxes.push([x - 11, top - 11, 22, height + 22]);
}

function drawFlare(event, x, y, height) {
  const strength = event.cast.length > 12 ? 0.4 : 1;
  const color = event.id === KEY.battleworld ? '90,255,150' : '255,214,140';
  drawBloom(x, y, {
    radiusX: 120,
    radiusY: height / 2 + 90,
    rgb: color,
    alpha: 0.5 * state.detail * strength,
  });
  drawBloom(x, y, {
    radiusX: 46,
    radiusY: height / 2 + 46,
    rgb: '255,246,224',
    alpha: 0.42 * state.detail * strength,
  });
  ctx.fillStyle = event.nexus ? '#ff7a50' : '#ffe2a6';
  const bars = [
    { distance: 17, alpha: 0.75, inset: 4 },
    { distance: 25, alpha: 0.42, inset: 12 },
    { distance: 32, alpha: 0.2, inset: 22 },
  ];
  for (const { distance, alpha, inset } of bars) {
    ctx.globalAlpha = alpha * state.detail;
    for (const side of [-1, 1])
      ctx.fillRect(
        Math.round(x + side * distance - 1),
        Math.round(y - height / 2 + inset - 18),
        2,
        Math.max(6, Math.round(height - inset * 2 + 36)),
      );
  }
  ctx.globalAlpha = 1;
}

// time heist stops
function drawDashedFrame(x, y, height) {
  for (let i = -16; i <= 14; i += 6) {
    ctx.fillRect(Math.round(x + i), Math.round(y - height / 2 - 17), 3, 2);
    ctx.fillRect(Math.round(x + i), Math.round(y + height / 2 + 16), 3, 2);
  }
  for (let i = -height / 2 - 14; i < height / 2 + 14; i += 6)
    for (const side of [-17, 15]) ctx.fillRect(Math.round(x + side), Math.round(y + i), 2, 3);
}

// credits scenes have holes on both sides, scenes shown early only on the left
function drawFilmHoles(event, x, y) {
  for (let i = -1; i <= 1; i++)
    for (const side of event.shownAfter ? [-15] : [-15, 12])
      ctx.fillRect(Math.round(x + side), Math.round(y + i * 7 - 2), 3, 4);
}
