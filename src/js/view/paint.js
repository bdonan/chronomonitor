import { KEY } from '../model/key-events.js';
import { battleworld } from '../model/layout.js';
import { earths } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, mix, noise, smooth } from '../util.js';
import { mergeEnd, xAt } from './camera.js';
import { bloomLayers, ctx, lineCanvas, lineCtx, trailCtx } from './canvas.js';
import { isLit } from './emphasis.js';
import { linePath } from './lines.js';
export const drawBloom = (x, y, rx, ry, rgb, alpha) => {
  const before = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(0.4, `rgba(${rgb},${alpha * 0.35})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
  ctx.globalAlpha = before;
};

const isTaken = (x, y, width, height) =>
  state.labelBoxes.some(
    (b) => x < b[0] + b[2] && x + width > b[0] && y < b[1] + b[3] && y + height > b[1],
  );
export function drawLabel(text, x, y, color, size, force) {
  ctx.font = `${size}px VT323,monospace`;
  const width = ctx.measureText(text).width;
  x = clamp(x, 6, Math.max(6, state.width - width - 6));
  if (!force && isTaken(x - 3, y - size * 0.75, width + 6, size)) return 0;
  state.labelBoxes.push([x - 3, y - size * 0.75, width + 6, size]);
  ctx.fillStyle = '#170d05c8';
  ctx.fillRect(x - 3, y - size * 0.72, width + 6, size * 0.95);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  return 1;
}

export function strokeGlow(path, color, width, alpha, dash) {
  width = Math.max(width, state.linePixel * 0.85);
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
const hotColor = () =>
  state.selected.id == KEY.battleworld ? [110, 240, 160] : [255, 205, 120];
export function meetingGradient(character, color) {
  const meetings = character.meetings.filter((q) => {
    const x = xAt(q.event.at);
    return x > -140 && x < state.width + 140;
  });
  if (!meetings.length) return color;
  const base = color.match(/\d+/g).map(Number);
  const gradient = lineCtx.createLinearGradient(0, 0, state.width, 0);
  const stops = Math.min(64, Math.ceil(state.width / 20));
  for (let i = 0; i <= stops; i++) {
    const x = (state.width * i) / stops;
    let heat = 0;
    for (const z of meetings) {
      const a = xAt(z.event.at);
      const b = xAt(z.event.at + z.event.hold);
      const u = x < a ? a - x : x > b ? x - b : 0;
      heat = Math.max(
        heat,
        z.event == state.selected
          ? clamp(1 - u / 52, 0, 1) ** 1.5 * (z.event.cast.length > 12 ? 0.55 : 0.9)
          : 0,
      );
    }
    heat *= state.detail;
    const blend =
      heat < 0.5
        ? base.map((n, j) => mix(n, hotColor()[j], heat * 2))
        : hotColor().map((n, j) => mix(n, [255, 248, 230][j], heat * 2 - 1));
    gradient.addColorStop(i / stops, `rgb(${blend.map(Math.round)})`);
  }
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
    const crowd = state.selected.cast.length > 12 ? 0.55 : 0.8;
    ctx.globalCompositeOperation = 'lighter';
    for (const layer of bloomLayers) {
      const { width, height } = layer.canvas;
      layer.ctx.clearRect(0, 0, width, height);
      layer.ctx.drawImage(source, 0, 0, width, height);
      source = layer.canvas;
      ctx.globalAlpha = layer.strength * mix(1, crowd, state.detail);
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
export function strokeStretch(character, from, to, color, width, alpha, dash, wavy) {
  const trips = character.trips.filter((trip) => trip.to > from && trip.from < to);
  const zoomedOut = options.spoilers && state.detail < 0.6 && !state.followed.has(character.id);
  const inBattleworld = zoomedOut && character.moves.some((move) => move.to == battleworld);
  // cut the line wherever its look changes
  const cuts = [from, to, ...trips.flatMap((trip) => [trip.from, trip.to])];
  if (zoomedOut) cuts.push(mergeEnd);
  const points = cuts.map((at) => clamp(at, from, to)).sort((a, b) => a - b);

  const erased = earths[character.earthIndex].erased;
  const merging = state.selected.id == KEY.battleworld && isLit(character);
  const loud = erased || merging;
  for (let i = 1; i < points.length; i++) {
    const [start, end] = [points[i - 1], points[i]];
    if (end - start < 1e-6) continue;
    const path = linePath(character, start, end, wavy);
    if (!path) continue;
    const middle = (start + end) / 2;
    if (inBattleworld && middle > mergeEnd) {
      strokeGlow(path, color, width, alpha * mix(0.16, 1, smooth(state.detail / 0.6)), dash);
    } else if (trips.some((trip) => middle > trip.from && middle < trip.to)) {
      const quiet = state.followed.has(character.id) || loud ? 1 : mix(0.75, 0.5, state.detail);
      strokeGlow(path, color, width * (loud ? 0.8 : 0.5), alpha * quiet, dash || []);
    } else strokeGlow(path, color, width, alpha, dash);
  }
}
