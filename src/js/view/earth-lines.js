// Zoomed out: one restless line per Earth, like the monitor in the show. Only nexus
// events grow a branch, and those climb past the red line.
import { data } from '../data.js';
import { battleworld, mainEarth } from '../model/layout.js';
import { unitsAt } from '../model/time-scale.js';
import { earths, events } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, mix, noise, smooth } from '../util.js';
import { drawnUntil, returnAt, snapAt } from './animation.js';
import {
  lastUnit,
  mergeEnd,
  mergeStart,
  overviewY,
  rowHeight,
  unitsAtX,
  xAt,
} from './camera.js';
import { lineCtx } from './canvas.js';
import { hasFollowed, leadEarth } from './emphasis.js';
import { jitter } from './lines.js';
import { drawTwig, strokeGlow } from './paint.js';
import { REDLINE_RED } from './colors.js';

const COLORS = {
  battleworld: { line: '#3dff95' },
  erased: { line: '#ff7a55', branch: '#ff8a66' },
  leading: { line: '#fff0d2', branch: '#ffeecb' },
  other: { line: '#e0a058', branch: '#e8b06a' },
};

export const redlineGap = (index) => rowHeight(index) * (index === mainEarth ? 0.42 : 0.36);

export function drawEarthLines() {
  const alpha = 1 - smooth(state.detail / 0.55);
  if (alpha < 0.02) return;
  // on opening, the lines are drawn from left to right
  const edge = state.animation?.id === 'boot' ? xAt(drawnUntil()) : 1e9;
  earths.forEach((earth, index) => drawEarth(earth, index, alpha, edge));
}

function drawEarth(earth, index, alpha, edge) {
  const own = events.filter((event) => event.earthIndex === index);
  if (!own.length) return;
  const end = endOf(earth, index);
  const left = Math.max(xAt(startOf(earth, index, own)), -5);
  const right = Math.min(xAt(end), state.width + 5, edge);
  if (right <= left) return;

  const leading = index === leadEarth();
  const line = {
    earth,
    index,
    leading,
    strength: strengthOf(earth, leading),
    alpha,
    edge,
    y: (x) => overviewY(index, unitsAtX(x)) + jitter(index, unitsAtX(x)),
  };
  if (hasRedlines(line)) drawRedlines(line);
  drawBranches(line, own);
  drawMainLine(line, left, right);
  if (options.spoilers && !state.following && earth.destroyedAt) drawDestruction(line, end);
  if (index === battleworld) drawStrands(line, left, right);
}

// the Earth of the open event is bright, and all of them step back for whoever is followed
const strengthOf = (earth, leading) => {
  if (state.following) return 0.2;
  if (leading) return 1;
  return earth.erased ? 0.4 : 0.3;
};

const hasRedlines = ({ earth, index, leading }) =>
  leading && !earth.erased && !state.following && index !== battleworld;

const startOf = (earth, index, own) => {
  if (index === mainEarth) return -1e3;
  return Math.min(...own.map((event) => event.at)) - (earth.id === '838' ? 1.6 : 0);
};

const endOf = (earth, index) => {
  if (earth.endsAt) return unitsAt(earth.endsAt);
  if (!options.spoilers || index === battleworld) return lastUnit;
  return unitsAt(earth.destroyedAt || 2028.99);
};

const colorsFor = ({ earth, index, leading }) => {
  if (index === battleworld) return COLORS.battleworld;
  if (earth.erased) return COLORS.erased;
  return leading ? COLORS.leading : COLORS.other;
};

function drawRedlines({ index, alpha }) {
  const gap = redlineGap(index);
  const y = (x) => overviewY(index, unitsAtX(x));
  const breakUp = options.spoilers ? xAt(mergeStart) : 1e9;
  const gone = xAt(mergeEnd);
  for (const side of [-1, 1]) {
    const path = new Path2D();
    for (let x = -5; x <= Math.min(state.width + 20, breakUp); x += 16)
      path.lineTo(x, y(x) + side * gap);
    // the red lines fall apart as Battleworld forms
    for (let x = Math.max(-5, breakUp); x < Math.min(state.width, gone); x += 11) {
      const progress = (x - breakUp) / (gone - breakUp);
      if (noise(x | 0, side + 2) < progress) continue;
      const drift = (noise(x | 0, side + 5) - 0.5) * 14 * progress;
      const top = y(x) + side * gap * (1 + progress * 0.25) + drift;
      path.moveTo(x, top);
      path.lineTo(x + 7, top);
    }
    lineCtx.strokeStyle = REDLINE_RED;
    lineCtx.globalAlpha = 0.85 * alpha;
    lineCtx.lineWidth = 1.3;
    lineCtx.stroke(path);
    lineCtx.globalAlpha = 1;
  }
}

function drawBranches(line, own) {
  const isShown = (event) => event.nexus && (!state.following || hasFollowed(event));
  for (const event of own.filter(isShown)) {
    const x = xAt(event.at);
    const growth = clamp((line.edge - x) / 160, 0, 1);
    if (x >= -90 && x <= state.width + 20 && growth) drawBranch(line, event, x, growth);
  }
}

function drawBranch(line, event, x, growth) {
  const { index, leading, strength, alpha } = line;
  const { shape } = event.nexus;
  const up = (shape + (noise(shape, 9) < 0.25 ? 1 : 0)) % 2 === 0;
  drawTwig(x, line.y(x), {
    direction: up ? -1 : 1,
    length: (redlineGap(index) * 1.4 * growth) / 0.62,
    seed: shape + index * 50 + 3,
    rootColor: colorsFor(line).branch || COLORS.other.branch,
    tipColor: REDLINE_RED,
    width: (leading ? 3 : 1.7) * (event === state.selected ? 1.35 : 1),
    alpha: alpha * (state.following ? 1 : strength),
    sideTwigs: leading,
  });
}

function drawMainLine(line, left, right) {
  const { index, leading, strength, alpha } = line;
  // on Earth-616 the line is thinner while half of everyone is gone
  const stretches =
    index === mainEarth
      ? [
          { from: left, to: clamp(xAt(snapAt), left, right) },
          {
            from: clamp(xAt(snapAt), left, right),
            to: clamp(xAt(returnAt), left, right),
            thin: true,
          },
          { from: clamp(xAt(returnAt), left, right), to: right },
        ]
      : [{ from: left, to: right }];
  let width = leading ? 3 : 1.7;
  let halo = leading ? 1 : 0.35;
  if (index === battleworld) {
    width = 4.2;
    halo = 0.12;
  }
  for (const { from, to, thin } of stretches) {
    if (to <= from) continue;
    const path = new Path2D();
    for (let x = from; x < to; x += 3) path.lineTo(x, line.y(x));
    path.lineTo(to, line.y(to));
    state.halo = halo;
    strokeGlow(path, {
      color: colorsFor(line).line,
      width: width * (thin ? 0.6 : 1),
      alpha:
        alpha * (thin ? 0.65 : 1) * (index === battleworld && !state.following ? 1 : strength),
    });
  }
  state.halo = 1;
}

// a dying Earth frays, and its dust drifts to where Battleworld begins
function drawDestruction({ earth, index, alpha, edge, y }, end) {
  const x = xAt(end);
  if (x <= -200 || x >= state.width + 10) return;
  for (let i = 0; i < 4; i++)
    drawTwig(x - 3, y(x), {
      direction: i % 2 ? 1 : -1,
      length: 14 + noise(index, i + 60) * 16,
      seed: index * 9 + i,
      rootColor: '#e0a058',
      tipColor: '#8c2413',
      width: 1.8,
      alpha: alpha * 0.7,
    });
  const target = { x: xAt(mergeEnd), y: overviewY(battleworld, mergeEnd) };
  lineCtx.fillStyle = earth.strand;
  for (let i = 0; i < 46; i++) {
    const progress = noise(index, i + 100) ** 0.8;
    const spread = (1 - progress) * 22;
    const dustX = mix(x + 4, target.x, progress) + (noise(index, i + 200) - 0.5) * 12;
    const dustY =
      mix(y(x), target.y, smooth(progress)) + (noise(index, i + 300) - 0.5) * spread;
    const size = state.linePixel * (noise(index, i + 400) > 0.7 ? 1.7 : 1);
    if (dustX > edge) continue;
    lineCtx.globalAlpha = alpha * (0.3 + 0.55 * noise(index, i + 500));
    lineCtx.fillRect(dustX, dustY, size, size);
  }
  lineCtx.globalAlpha = 1;
}

// Battleworld: strands of every lost Earth, held around one green line
const strandColors = data.earths
  .filter((earth) => earth.strand)
  .sort((a, b) => parseInt(a.id) - parseInt(b.id))
  .map((earth) => earth.strand);

function drawStrands({ index, alpha }, left, right) {
  const radius = rowHeight(index) * 0.27;
  const start = xAt(mergeEnd);
  state.halo = 0;
  strandColors.forEach((color, strandIndex) => {
    const path = new Path2D();
    for (let x = left; x <= right; x += 3) {
      const opening = smooth((x - left) / 70);
      const wave = Math.sin((x - start) / (17 + strandIndex * 2.6) + strandIndex * 1.9);
      path.lineTo(x, overviewY(index, unitsAtX(x)) + wave * radius * opening);
    }
    strokeGlow(path, { color, width: 1.7, alpha: alpha * (state.following ? 0.3 : 1) * 0.8 });
  });
  state.halo = 1;
}
