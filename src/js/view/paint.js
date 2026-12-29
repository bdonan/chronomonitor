import { KEY } from '../model/key-events.js';
import { battleworld } from '../model/layout.js';
import { earths } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, mix, noise, smooth } from '../util.js';
import { isNarrow, mergeEnd, xAt } from './camera.js';
import { bloomLayers, ctx, lineCanvas, lineCtx, trailCtx } from './canvas.js';
import { isLit } from './emphasis.js';
import { linePath } from './lines.js';
export const drawBloom = (x, y, { radiusX, radiusY, rgb, alpha }) => {
  const before = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(1, radiusY / radiusX);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radiusX);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(0.4, `rgba(${rgb},${alpha * 0.35})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-radiusX, -radiusX, radiusX * 2, radiusX * 2);
  ctx.restore();
  ctx.globalAlpha = before;
};

const isTaken = (x, y, width, height) =>
  state.labelBoxes.some(
    (box) =>
      x < box[0] + box[2] && x + width > box[0] && y < box[1] + box[3] && y + height > box[1],
  );
// Returns whether there was room for it. "force" draws it on top of other labels
export function drawLabel(text, wantedX, y, { color, size, force = false }) {
  ctx.font = `${size}px VT323,monospace`;
  const { width } = ctx.measureText(text);
  const x = clamp(wantedX, 6, Math.max(6, state.width - width - 6));
  if (!force && isTaken(x - 3, y - size * 0.75, width + 6, size)) return false;
  state.labelBoxes.push([x - 3, y - size * 0.75, width + 6, size]);
  ctx.fillStyle = '#170d05c8';
  ctx.fillRect(x - 3, y - size * 0.72, width + 6, size * 0.95);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  return true;
}

export function strokeGlow(path, { color, width: wantedWidth, alpha, dash }) {
  const width = Math.max(wantedWidth, state.linePixel * 0.85);
  lineCtx.lineJoin = lineCtx.lineCap = 'round';
  lineCtx.strokeStyle = color;
  lineCtx.setLineDash(dash || []);
  const glow = dash ? 0 : state.halo;
  if (glow > 0.05) {
    lineCtx.globalCompositeOperation = 'lighter';
    lineCtx.globalAlpha = 0.16 * alpha * glow;
    lineCtx.lineWidth = width * 2.8;
    lineCtx.stroke(path);
    lineCtx.globalCompositeOperation = 'source-over';
  }
  lineCtx.globalAlpha = alpha;
  lineCtx.lineWidth = width;
  lineCtx.stroke(path);
  if (glow > 0.05) {
    lineCtx.strokeStyle = '#fffaf0';
    lineCtx.globalAlpha = alpha * glow * (state.detail < 0.5 && !state.following ? 0.85 : 0);
    lineCtx.lineWidth = width * 0.4;
    lineCtx.stroke(path);
  }
  lineCtx.setLineDash([]);
  lineCtx.globalAlpha = 1;
}

// strands burn to white gold where they are woven together, like the Loom
const WHITE_GOLD = [255, 248, 230];
const hotColor = () =>
  state.selected.id === KEY.battleworld ? [110, 240, 160] : [255, 205, 120];

const blend = (from, to, amount) => from.map((channel, i) => mix(channel, to[i], amount));

const HEAT_REACH = 52;

export function meetingGradient(character, color) {
  const meeting = character.meetings.find(({ event }) => event === state.selected);
  if (!meeting) return color;
  const { event } = meeting;
  const start = xAt(event.at) - HEAT_REACH;
  const end = xAt(event.at + event.hold) + HEAT_REACH;
  const span = end - start;
  if (end <= 0 || start >= state.width || span <= 0) return color;

  const base = color.match(/\d+/g).map(Number);
  const hot = hotColor();
  const peak = (event.cast.length > 12 ? 0.55 : 0.9) * state.detail;
  const toRgb = (heat) => {
    const channels =
      heat < 0.5 ? blend(base, hot, heat * 2) : blend(hot, WHITE_GOLD, heat * 2 - 1);
    return `rgb(${channels.map(Math.round)})`;
  };
  const mid = toRgb(0.35 * peak);
  const full = toRgb(peak);
  const left = HEAT_REACH / span;
  const right = 1 - left;
  const gradient = lineCtx.createLinearGradient(start, 0, end, 0);
  gradient.addColorStop(0, color);
  gradient.addColorStop(left * 0.5, mid);
  gradient.addColorStop(left, full);
  gradient.addColorStop(right, full);
  gradient.addColorStop(right + left * 0.5, mid);
  gradient.addColorStop(1, color);
  return gradient;
}

// a branch leaning forward and tapering. The same seed always gives the same shape
export function drawTwig(
  x,
  y,
  { direction, length, seed, rootColor, tipColor, width, alpha, sideTwigs },
) {
  const joints = 10;
  const step = length / joints;
  const tilt = 0.42 + noise(seed, 1) * 0.72;
  const points = [];
  let angle = 0.15 * direction;
  let px = x;
  let py = y;
  for (let i = 0; i <= joints; i++) {
    points.push({ x: px, y: py, angle });
    angle += (tilt * direction - angle) * 0.34 + (noise(seed, i + 3) - 0.5) * 0.55;
    px += Math.cos(angle) * step;
    py += Math.sin(angle) * step;
  }
  const tip = points[joints];
  const gradient = lineCtx.createLinearGradient(x, y, tip.x, tip.y);
  gradient.addColorStop(0, rootColor);
  gradient.addColorStop(0.35, rootColor);
  gradient.addColorStop(1, tipColor);

  // out along one side and back along the other, thinner towards the tip
  const path = new Path2D();
  const edge = (i, side) => {
    const point = points[i];
    const half = width * 0.5 * (1 - i / joints) ** 0.75 + 0.3;
    path.lineTo(
      point.x + side * Math.sin(point.angle) * half,
      point.y - side * Math.cos(point.angle) * half,
    );
  };
  for (let i = 0; i <= joints; i++) edge(i, 1);
  for (let i = joints; i >= 0; i--) edge(i, -1);
  lineCtx.fillStyle = gradient;
  lineCtx.globalAlpha = alpha;
  lineCtx.fill(path);
  lineCtx.globalAlpha = 1;

  if (!sideTwigs || length <= 24) return;
  const drawSide = (joint, size, turn) =>
    drawTwig(points[joint].x, points[joint].y, {
      direction: direction * turn,
      length: length * size,
      seed: seed * 7 + joint,
      rootColor,
      tipColor,
      width: width * 0.6,
      alpha: alpha * 0.9,
    });
  drawSide(3, 0.42, 1);
  if (length > 44) drawSide(5, 0.36, noise(seed, 40) < 0.6 ? -0.35 : 1);
}

export function stampLines(withGlow, low = state.height) {
  const rows = Math.min(state.lineHeightPx, Math.ceil(low / state.linePixel));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    lineCanvas,
    0,
    0,
    state.lineWidthPx,
    rows,
    0,
    0,
    state.lineWidthPx * state.linePixel,
    rows * state.linePixel,
  );
  ctx.imageSmoothingEnabled = true;
  if (withGlow) {
    let source = lineCanvas;
    // on a phone everything is closer together, and full glow would hide the events
    const zoomedOut = isNarrow() ? 0.45 : 0.85;
    const crowd = state.selected.cast.length > 12 ? 0.55 : 0.8;
    ctx.globalCompositeOperation = 'lighter';
    for (const layer of bloomLayers) {
      const { width, height } = layer.canvas;
      layer.ctx.clearRect(0, 0, width, height);
      layer.ctx.drawImage(source, 0, 0, width, height);
      source = layer.canvas;
      ctx.globalAlpha = layer.strength * mix(zoomedOut, crowd, state.detail);
      ctx.drawImage(layer.canvas, 0, 0, state.width, state.height);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  if (withGlow) trailCtx.drawImage(lineCanvas, 0, 0);
  lineCtx.save();
  lineCtx.setTransform(1, 0, 0, 1, 0, 0);
  lineCtx.clearRect(0, 0, state.lineWidthPx, rows);
  lineCtx.restore();
}

// A stretch of a character's line. Trips to another Earth are thin and quiet, and so is
// everything after the Earths merge, where Battleworld's own strands take over
export function strokeStretch(character, { from, to, wavy = false, ...look }) {
  const zoomedOut = options.spoilers && state.detail < 0.6 && !state.followed.has(character.id);
  const inBattleworld = zoomedOut && character.moves.some((move) => move.to === battleworld);
  const trips = character.trips.filter((trip) => trip.to > from && trip.from < to);
  // cut the line wherever its look changes
  const cuts = [from, to, ...trips.flatMap((trip) => [trip.from, trip.to])];
  if (zoomedOut) cuts.push(mergeEnd);
  const points = cuts.map((at) => clamp(at, from, to)).sort((a, b) => a - b);

  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1];
    const end = points[i];
    const path = end - start < 1e-6 ? null : linePath(character, start, end, wavy);
    if (!path) continue;
    const middle = (start + end) / 2;
    if (inBattleworld && middle > mergeEnd) strokeGlow(path, mergedLook(look));
    else if (trips.some((trip) => middle > trip.from && middle < trip.to))
      strokeGlow(path, tripLook(character, look));
    else strokeGlow(path, look);
  }
}

const mergedLook = (look) => ({
  ...look,
  alpha: look.alpha * mix(0.16, 1, smooth(state.detail / 0.6)),
});

function tripLook(character, look) {
  const merging = state.selected.id === KEY.battleworld && isLit(character);
  const loud = merging || earths[character.earthIndex].erased;
  const quiet = loud || state.followed.has(character.id) ? 1 : mix(0.75, 0.5, state.detail);
  return {
    ...look,
    width: look.width * (loud ? 0.8 : 0.5),
    alpha: look.alpha * quiet,
    dash: look.dash || [], // an empty dash is a solid line without the glow
  };
}
