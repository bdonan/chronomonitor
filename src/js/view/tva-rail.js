// The rail along the top: the TVA sits outside time, so it ignores panning and zooming
import { KEY } from '../model/key-events.js';
import { battleworld } from '../model/layout.js';
import { characterById, eventById, tvaStops } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { xAt } from './camera.js';
import { ctx } from './canvas.js';
import { hasFollowed } from './emphasis.js';
import { eventY, lineY } from './lines.js';
import { drawLabel, stampLines, strokeGlow } from './paint.js';
import { QUIET_TEXT, TVA_ORANGE, WHITE_HOT } from './colors.js';

const ROWS = [
  { name: 'Loki', owner: 'loki-variant' },
  { name: 'Deadpool', owner: 'wade' },
];
const stopsIn = (row) => tvaStops.filter((stop) => stop.row === row);
const isWide = () => state.width >= 700;

function railPosition(stop) {
  const left = isWide() ? 216 : 132;
  const right = state.width - (isWide() ? 108 : 24);
  // in stops from the left: Loki's row, a gap, then Deadpool's
  const deadpoolStart = options.spoilers ? 7.5 : 7;
  const place = stop.row ? deadpoolStart + stop.index : stop.index;
  const y = state.railHeight / 2 - (isWide() ? 0 : 7);
  return { x: left + ((right - left) * place) / (deadpoolStart + 1), y };
}

export function drawRail() {
  drawBar();
  // ties can hang below the rail, so that much of the line layer gets stamped again
  let lowest = state.railHeight;
  const rows = ROWS.map(({ owner }, row) => {
    const stops = stopsIn(row);
    const theirs =
      state.followed.has(owner) || (state.selected.tva && state.selected.cast[0] === owner);
    const color = theirs ? characterById[owner].color : TVA_ORANGE;
    const away = state.following && !state.followed.has(owner) && !stops.some(hasFollowed);
    const alpha = away || isDestroyed() ? 0.25 : 1;
    const path = new Path2D();
    stops.map(railPosition).forEach(({ x, y }, i) => {
      if (i) path.lineTo(x, y);
      else path.moveTo(x, y);
    });
    strokeGlow(path, { color, width: 2, alpha });
    for (const tie of tiesFor(row, owner, stops))
      lowest = Math.max(lowest, drawTie(tie, color, alpha));
    return { stops, color, alpha };
  });
  lowest = Math.max(lowest, drawVisitorTies());
  stampLines(false, Math.min(state.height, lowest + 10));
  for (const row of rows) drawStops(row);

  if (state.selected.tva) {
    const { x } = railPosition(state.selected);
    state.labelBoxes = [];
    drawLabel(state.selected.title, x - 7, state.railHeight + 20, {
      color: WHITE_HOT,
      size: 20,
      force: true,
    });
  }
}

const isDestroyed = () => options.spoilers && state.selected.earthIndex === battleworld;

function drawBar() {
  const middle = state.railHeight / 2;
  ctx.fillStyle = '#160a03';
  ctx.fillRect(0, 0, state.width, state.railHeight);
  ctx.fillStyle = TVA_ORANGE;
  ctx.fillRect(0, state.railHeight - 2, state.width, 2);
  ctx.fillStyle = '#ffd092';
  ctx.font = '20px VT323,monospace';
  ctx.fillText('TVA', 16, isWide() ? middle + 6 : 18);
  if (isWide()) {
    ctx.fillStyle = QUIET_TEXT;
    ctx.font = '16px VT323,monospace';
    ctx.fillText(isDestroyed() ? 'Destroyed' : 'Outside time', 56, middle + 6);
    ctx.textAlign = 'right';
    ROWS.forEach(({ name }, row) =>
      ctx.fillText(name, railPosition(stopsIn(row)[0]).x - 14, middle + 6),
    );
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = QUIET_TEXT;
    ctx.font = '16px VT323,monospace';
    ctx.fillText('Outside time', 16, state.railHeight - 9);
    ROWS.forEach(({ name }, row) =>
      ctx.fillText(name, railPosition(stopsIn(row)[0]).x - 7, state.railHeight - 9),
    );
  }
}

// where someone leaves the map for the TVA, and where they come back
function tiesFor(row, owner, stops) {
  const newYork = eventById[KEY.newYork];
  const shown =
    state.followed.has(owner) ||
    (state.selected.tva && state.selected.cast[0] === owner) ||
    (row === 0 && state.selected === newYork);
  if (!shown) return [];
  if (row === 0) return [{ at: newYork.at, y: eventY(newYork), stop: stops[0] }];
  const { at } = eventById[KEY.wadeTaken];
  const y = lineY(characterById.wade, at);
  return [
    { at: at - 6 / state.scale, y, stop: stops[0] },
    { at: at + 6 / state.scale, y, stop: stops[1] },
  ];
}

function drawTie({ at, y, stop }, color, alpha) {
  const x = xAt(at);
  if (x < 0 || x > state.width) return 0;
  const end = railPosition(stop);
  const path = new Path2D();
  path.moveTo(x, Math.max(y, state.railHeight));
  path.bezierCurveTo(x, state.railHeight - 6, end.x, state.railHeight + 16, end.x, end.y);
  strokeGlow(path, { color, width: 1.6, alpha: alpha * 0.8, dash: [3, 5] });
  return y;
}

// Steve and Thor's trip to the TVA: there and back
function drawVisitorTies() {
  const stop = eventById[KEY.tooLateForLoki];
  let lowest = 0;
  for (const id of stop?.tiedTo || []) {
    const shown = state.followed.has(id) || (state.selected === stop && !state.following);
    const x = xAt(stop.at);
    if (!shown || x < -60 || x > state.width + 60) continue;
    const y = lineY(characterById[id], stop.at);
    const end = railPosition(stop);
    lowest = Math.max(lowest, y);
    for (const side of [-5, 5]) {
      const path = new Path2D();
      path.moveTo(x + side, Math.max(y, state.railHeight));
      path.bezierCurveTo(
        x + side,
        state.railHeight + 30,
        end.x + side,
        state.railHeight + 40,
        end.x + side * 0.6,
        end.y,
      );
      strokeGlow(path, {
        color: characterById[id].color,
        width: 1.6,
        alpha: 0.85,
        dash: [4, 5],
      });
    }
  }
  return lowest;
}

function drawStops({ stops, color, alpha }) {
  for (const stop of stops) {
    const { x, y } = railPosition(stop);
    const open = stop === state.selected;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = open ? WHITE_HOT : color;
    ctx.fillRect(x - 7, y - 7, 14, 14);
    ctx.fillStyle = open ? TVA_ORANGE : '#2f1a0a';
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.globalAlpha = 1;
    state.hitNodes.push({ event: stop, x, y, halfHeight: 0 });
  }
}
