// The open event's name on the map. It goes wherever it covers the fewest lines.
import { KEY } from '../model/key-events.js';
import { mainEarth } from '../model/layout.js';
import { mapCharacters } from '../model/timeline.js';
import { state } from '../state.js';
import { CLIMAX, dustCount, presentCount, setPieceProgress } from './animation.js';
import {
  coveredBelow,
  isLandscapePhone,
  isNarrow,
  mapBottom,
  unitsAtX,
  xAt,
} from './camera.js';
import { WHITE_HOT } from './colors.js';
import { ctx } from './canvas.js';
import { redlineGap } from './earth-lines.js';
import { isLit } from './emphasis.js';
import { endLabel, visibleEnds } from './line-ends.js';
import { eventY, lineY } from './lines.js';
import { drawLabel } from './paint.js';

const ROW = 19;
const STEPS = [0, 20, 40, 60, 80, 100, 120]; // how much further away it can go
const SAMPLE = 12; // pixels between the places where lines are checked

let spot = null; // where it is now: {event, key, dx, dy}, from the event

const measure = (text, size) => {
  ctx.font = `${size}px VT323,monospace`;
  return ctx.measureText(text).width;
};

// "16 of 38 lines turn to dust"
function captionFor({ id }) {
  if (!CLIMAX[id] || state.detail <= 0.5 || state.following) return '';
  return id === KEY.snap
    ? `${dustCount} of ${presentCount} lines turn to dust`
    : `${dustCount} lines come back`;
}

export function drawSelectedLabel(event, half) {
  const x = xAt(event.at);
  const y = eventY(event);
  const rows = [
    { text: event.film, color: WHITE_HOT, size: 20 },
    { text: event.title, color: '#ffc27a', size: 16 },
  ];
  const caption = captionFor(event);
  if (caption) rows.push({ text: caption, color: WHITE_HOT, size: 16 });
  const width = Math.max(...rows.map(({ text, size }) => measure(text, size)));

  const place = placeFor(event, { x, y, half, width, height: rows.length * ROW + 4 });
  if (!place) return;
  rows.forEach(({ text, color, size }, i) => {
    // the caption lands with the hit
    if (i === 2 && setPieceProgress() != null && state.animation.progress <= CLIMAX[event.id])
      return;
    drawLabel(text, x + place.dx, y + place.dy + 16 + i * ROW, { color, size, force: true });
  });
}

function placeFor(event, box) {
  // zoomed out there is one thick line, and the usual place is clear of it
  if (state.detail < 0.5) {
    // the bar says it already on a phone, where there's no room to say it twice
    if (isNarrow() || isLandscapePhone()) return null;
    const room = state.width - 6 - box.width - box.x;
    return {
      dx: Math.max(6 - box.x, Math.min(12, room)),
      dy: event.earthIndex === mainEarth ? 6 - redlineGap(mainEarth) : box.half + 8,
    };
  }
  const old = spot?.event === event ? spot : null;
  // while the map flies to a new event, wait until it lands
  if (state.flight) return old;
  const { scale, center, panY, width, height, following, followed } = state;
  const key = [scale, center, panY, width, height, following, followed.size].join();
  if (old?.key !== key) spot = { event, key, ...bestPlace(event, box, old) };
  return spot;
}

function bestPlace(event, box, old) {
  const obstacles = findObstacles(event, box);
  const cost = (place) => costOf(place, box, obstacles);
  const [best] = placesAround(event, box)
    .map((place) => ({ ...place, total: cost(place) }))
    .sort((a, b) => a.total - b.total);
  // stay put unless somewhere else is clearly better, so it doesn't jump about
  const { dx, dy } = old && cost(old) <= best.total + 4 ? old : best;
  return { dx, dy };
}

function placesAround(event, { half, width, height }) {
  const places = [];
  const sides = [22, -22 - width, -width / 2];
  // the nexus graph pops up below its event
  const below = event.nexus || event.heistStop ? [0] : STEPS;
  for (const dx of sides) {
    const gap = dx === -width / 2 ? 22 : 8;
    for (const step of below) places.push({ dx, dy: half + gap + step });
    for (const step of STEPS) places.push({ dx, dy: -half - gap - height - step });
  }
  return places;
}

// points on the bright lines, and boxes around the symbols where lines end
function findObstacles(event, { x, width }) {
  const points = [];
  for (const character of mapCharacters) {
    if (!isLit(character)) continue;
    for (let px = x - width - 30; px <= x + width + 30; px += SAMPLE) {
      const at = unitsAtX(px);
      if (at >= character.from && at <= character.to)
        points.push({ x: px, y: lineY(character, at) });
    }
  }
  const boxes = visibleEnds().map((end) => {
    const label = isLit(end.character) ? measure(endLabel(end), 17) + 8 : 0;
    return { left: end.x - 12, right: end.x + 12 + label, top: end.y - 12, bottom: end.y + 12 };
  });
  for (const node of state.hitNodes)
    if (node.event !== event)
      boxes.push({
        left: node.x - 12,
        right: node.x + 12,
        top: node.y - node.halfHeight - 12,
        bottom: node.y + node.halfHeight + 12,
      });
  return { points, boxes };
}

function costOf({ dx, dy }, { x, y, half, width, height }, { points, boxes }) {
  const left = x + dx - 5;
  const right = x + dx + width + 5;
  const top = y + dy - 2;
  const bottom = y + dy + height + 2;
  const covered = points.filter(
    (point) => point.x > left && point.x < right && point.y > top && point.y < bottom,
  ).length;
  const hit = boxes.filter(
    (box) => box.left < right && box.right > left && box.top < bottom && box.bottom > top,
  ).length;
  const outside =
    left < 0 ||
    right > state.width ||
    top < state.railHeight + 30 ||
    bottom > mapBottom() - coveredBelow();
  // close to the event is better, and below it on the right is where people look first
  const distance = dy > 0 ? dy - half : -dy - half - height;
  const unusual = (dx > 0 ? 0 : 1) + (dy > 0 ? 0 : 1);
  return covered * 3 + hit * 30 + (outside ? 1000 : 0) + distance * 0.12 + unusual;
}
