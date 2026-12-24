// Draws one frame of the map. Each step has its own file or function, and the order
// matters: later steps are drawn on top.
import { KEY } from '../model/key-events.js';
import { bandHeight, bandTop, mainEarth } from '../model/layout.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, mix, smooth } from '../util.js';
import {
  CLIMAX,
  drawnUntil,
  dustAmount,
  returnAt,
  setPieceProgress,
  snapAt,
} from './animation.js';
import { mapCharacters } from '../model/timeline.js';
import {
  blendY,
  clampView,
  mapBottom,
  mapHeight,
  mergeEnd,
  overviewY,
  unitsAtX,
  xAt,
} from './camera.js';
import { PIXEL, ctx, trailCtx } from './canvas.js';
import { drawDateGrid, drawDateRuler, visibleDates } from './date-ruler.js';
import { drawEarthLines } from './earth-lines.js';
import { requestDraw } from './effects.js';
import { isLit, lineAlpha, lineColor } from './emphasis.js';
import { drawEvents, eventsOnScreen } from './events.js';
import {
  drawBlipLabel,
  drawCharacterLabels,
  drawEarthNames,
  drawEventLabels,
  drawHoverLabel,
  drawRedlineLabel,
  drawSnapCaption,
} from './labels.js';
import { drawLineEndLabels, drawLineEnds } from './line-ends.js';
import { findDetours, placeMeetings } from './lines.js';
import { drawLinks } from './links.js';
import { meetingGradient, stampLines, strokeStretch } from './paint.js';
import { drawRail } from './tva-rail.js';

export function drawMap() {
  state.drawFrame = 0;
  if (!state.lineWidthPx) return;
  clampView();
  const start = performance.now();
  advanceAnimation(start);
  clearFrame();

  const dates = visibleDates();
  drawDateGrid(dates);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, state.railHeight, state.width, mapHeight());
  ctx.clip();

  drawBlipYears();
  mapCharacters.forEach(placeMeetings);
  mapCharacters.forEach(findDetours);
  const alphas = new Map(mapCharacters.map((c) => [c, lineAlpha(c)]));
  drawCharacterLines(alphas);
  drawEarthLines();
  shadeBattleworld();
  drawLinks();
  stampLines(true);

  const visible = eventsOnScreen();
  drawEvents(visible);
  drawRedlineLabel();
  drawEarthNames();
  drawLineEnds();
  drawEventLabels(visible);
  drawLineEndLabels();
  drawSnapCaption();
  drawBlipLabel();
  drawCharacterLabels(alphas);
  drawSnapFlash();
  ctx.restore();

  drawRail();
  drawDateRuler(dates);
  drawHoverLabel();
  state.drawCost = performance.now() - start;
}

function advanceAnimation(now) {
  state.isMoving = !!state.animation || now - state.lastDraw < 110;
  state.lastDraw = now;
  clearTimeout(state.settleTimer);
  if (state.isMoving) state.settleTimer = setTimeout(requestDraw, 130);
  const { animation } = state;
  if (!animation) return;
  animation.progress = (now - animation.start) / animation.duration;
  if (animation.progress >= 1) {
    state.animation = null;
    return;
  }
  animation.progress = Math.max(0, animation.progress);
  setTimeout(requestDraw, clamp(state.drawCost * 1.5, 16, 90));
}

function clearFrame() {
  // the last frames fade out instead of vanishing, like an old monitor
  trailCtx.save();
  trailCtx.setTransform(1, 0, 0, 1, 0, 0);
  trailCtx.globalCompositeOperation = 'destination-out';
  trailCtx.fillStyle = '#0004';
  trailCtx.fillRect(0, 0, state.lineWidthPx, state.lineHeightPx);
  trailCtx.restore();
  const ratio = Math.min(devicePixelRatio || 1, 2);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, state.width, state.height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  state.hitNodes = [];
  state.labelBoxes = [];
}

// the dark stretch on Earth-616 between the snap and the return
function drawBlipYears() {
  const left = Math.max(-5, xAt(snapAt));
  const right = Math.min(state.width + 5, xAt(returnAt));
  const bandStart = bandTop(mainEarth, snapAt);
  const top = Math.max(state.railHeight, blendY(overviewY(mainEarth - 0.5, snapAt), bandStart));
  const bottom = Math.min(
    mapBottom(),
    blendY(overviewY(mainEarth + 0.5, snapAt), bandStart + bandHeight(mainEarth, snapAt)),
  );
  if (right <= left || bottom <= top) return;
  const snapping = setPieceProgress() != null && state.animation.id != KEY.blipReturn;
  ctx.globalAlpha = snapping ? smooth((state.animation.progress - CLIMAX[KEY.snap]) / 0.5) : 1;
  ctx.fillStyle = '#080301b0';
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.fillStyle = '#ff8a1f70';
  for (const x of [xAt(snapAt), xAt(returnAt)])
    for (let y = top; y < bottom; y += 10) ctx.fillRect(Math.round(x) - 1, y, 2, 5);
  ctx.globalAlpha = 1;
}

// one world leads when zoomed out; one cast leads when zoomed in
function drawCharacterLines(alphas) {
  const faintestFirst = [...mapCharacters].sort((a, b) => alphas.get(a) - alphas.get(b));
  for (const character of faintestFirst) {
    const alpha = alphas.get(character);
    if (alpha >= 0.02) drawCharacterLine(character, alpha);
  }
  state.halo = 1;
}

function drawCharacterLine(character, alpha) {
  const lit = isLit(character);
  const plain = lineColor(character);
  state.halo = lit ? Math.max(state.detail, state.following ? 1 : 0) : 0;
  const color =
    lit && state.detail > 0.3 && !character.stone ? meetingGradient(character, plain) : plain;
  const emphasis = state.followed.size > 1 ? 1.15 : 1.4;
  const width =
    mix(0.9, lit ? 2.5 : 1.5, state.detail) * (state.followed.has(character.id) ? emphasis : 1);
  const end = Math.min(character.to, drawnUntil(character));

  let from = character.from;
  for (const gap of character.gaps) {
    if (gap.to <= from) continue; // over before their line begins
    strokeStretch(character, from, Math.min(gap.from, end), color, width, alpha);
    drawGap(character, gap, Math.min(gap.to, end), color, width, alpha);
    from = gap.to;
  }
  // thinner once their story has caught up with the films
  const fadeFrom =
    character.stone || character.lastSeen == null ? 1e9 : character.lastSeen + 40 / state.scale;
  if (Math.min(end, fadeFrom) > from)
    strokeStretch(character, from, Math.min(end, fadeFrom), color, width, alpha);
  if (end > Math.max(from, fadeFrom))
    strokeStretch(character, Math.max(from, fadeFrom), end, color, width * 0.6, alpha * 0.6);
}

const INVISIBLE_GAPS = ['gone', 'captive', 'past'];

function drawGap(character, gap, to, color, width, alpha) {
  if (INVISIBLE_GAPS.includes(gap.kind)) return;
  if (gap.kind == 'quantum') {
    strokeStretch(character, gap.from, to, color, width * 0.7, alpha, null, true);
    return;
  }
  if (gap.kind != 'blip') {
    const dots = [PIXEL, PIXEL * 4];
    strokeStretch(character, gap.from, to, color, width * 0.7, alpha * 0.5, dots);
    return;
  }
  const dust = dustAmount(character);
  const dots = dust ? [PIXEL * mix(9, 1, Math.sqrt(dust)), PIXEL * mix(1.5, 5, dust)] : null;
  strokeStretch(
    character,
    gap.from,
    to,
    color,
    width * mix(1, 0.7, dust),
    alpha * mix(1, 0.42, dust),
    dots,
  );
  // a pulse runs along the gap just before everyone comes back
  const { animation } = state;
  const climax = CLIMAX[KEY.blipReturn];
  if (animation?.id == KEY.blipReturn && animation.progress < climax) {
    const x = mix(-40, xAt(returnAt), (animation.progress / climax) ** 1.6);
    strokeStretch(
      character,
      Math.max(gap.from, unitsAtX(x - 130)),
      Math.min(gap.to, unitsAtX(x)),
      '#fff0cf',
      width * 1.3,
      alpha,
    );
  }
}

function shadeBattleworld() {
  const x = xAt(mergeEnd);
  if (!options.spoilers || x >= state.width || state.detail >= 0.5) return;
  ctx.fillStyle = '#0004';
  ctx.fillRect(Math.max(0, x), state.railHeight, state.width - x, mapHeight());
}

// a bright bar at the moment of the snap and of the return
function drawSnapFlash() {
  if (setPieceProgress() == null) return;
  const { animation } = state;
  const progress = (animation.progress - CLIMAX[animation.id]) / 0.16;
  if (progress <= 0 || progress >= 1) return;
  const width = 2 + Math.round(progress * 5) * 2;
  ctx.globalAlpha = (1 - progress) * 0.7;
  ctx.fillStyle = '#fff0cf';
  ctx.fillRect(xAt(animation.at) - width / 2, state.railHeight, width, mapHeight());
  ctx.globalAlpha = 1;
}
