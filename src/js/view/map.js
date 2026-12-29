// Draws one frame of the map. Each step has its own file or function, and the order
// matters: later steps are drawn on top.
import { KEY } from '../model/key-events.js';
import { mainEarth } from '../model/layout.js';
import { byId } from '../ui/dom.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp, mix, smooth } from '../util.js';
import {
  CLIMAX,
  dimBeforeSnap,
  drawnUntil,
  dustAmount,
  isEndPlaying,
  returnDarkness,
  returnAt,
  setPieceProgress,
  snapAt,
  snapShake,
} from './animation.js';
import { earths, mapCharacters } from '../model/timeline.js';
import { clampView, earthEdges, mapHeight, mergeEnd, rowTop, unitsAtX, xAt } from './camera.js';
import { PIXEL, ctx, trailCtx } from './canvas.js';
import { drawDateGrid, drawDateRuler, visibleDates } from './date-ruler.js';
import { drawEarthLines } from './earth-lines.js';
import { requestDraw } from './effects.js';
import { isLit, leadEarth, lineAlpha, lineColor } from './emphasis.js';
import { drawEvents, eventsOnScreen } from './events.js';
import {
  drawBlipLabel,
  drawCharacterLabels,
  drawEarthNames,
  drawEventLabels,
  drawHoverLabel,
  drawRedlineLabel,
} from './labels.js';
import { drawLineEndLabels, drawLineEnds, visibleEnds } from './line-ends.js';
import { findDetours, placeMeetings } from './lines.js';
import { drawLinks } from './links.js';
import { meetingGradient, stampLines, strokeStretch } from './paint.js';
import { drawRail } from './tva-rail.js';
import { WHITE_HOT } from './colors.js';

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
  const alphas = new Map(mapCharacters.map((character) => [character, lineAlpha(character)]));
  drawCharacterLines(alphas);
  drawRowLines();
  drawEarthLines();
  shadeBattleworld();
  drawLinks();
  // a hit moves the map, never the words
  const shake = snapShake();
  ctx.translate(0, shake);
  stampLines(true);

  const visible = eventsOnScreen();
  const ends = visibleEnds();
  drawEvents(visible);
  drawLineEnds(ends);
  ctx.translate(0, -shake);
  dimMap();
  drawRedlineLabel();
  drawEarthNames();
  drawEventLabels(visible);
  drawLineEndLabels(ends);
  drawBlipLabel();
  drawCharacterLabels(alphas);
  darkenReturn();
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
  if (isEndPlaying()) {
    clearTimeout(state.animTimer);
    state.animTimer = setTimeout(requestDraw, clamp(state.drawCost * 1.5, 16, 90));
  }
  if (!animation) return;
  animation.progress = (now - animation.start) / animation.duration;
  if (animation.progress >= 1) {
    state.animation = null;
    return;
  }
  animation.progress = Math.max(0, animation.progress);
  clearTimeout(state.animTimer);
  state.animTimer = setTimeout(requestDraw, clamp(state.drawCost * 1.5, 16, 90));
}

// one thin rule between Earths, carried on from the keys on the left
function drawRowLines() {
  byId('earth-tabs').classList.toggle('earth-tabs--away', state.detail > 0.25);
  if (state.detail > 0.5) return;
  ctx.fillStyle = '#6b4420';
  ctx.globalAlpha = (1 - state.detail * 2) * 0.4;
  for (let i = 1; i < earths.length; i++)
    if (i !== leadEarth() && i !== leadEarth() + 1)
      ctx.fillRect(0, Math.round(rowTop(i)), state.width, 1);
  ctx.globalAlpha = 1;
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
  const { top, bottom } = earthEdges(mainEarth, snapAt);
  if (right <= left || bottom <= top) return;
  const snapping = setPieceProgress() != null && state.animation.id !== KEY.blipReturn;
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
  state.halo = lit ? Math.max(state.detail, state.following ? 1 : 0) : 0;
  const look = {
    color: strandColor(character, lit),
    width: strandWidth(character, lit),
    alpha,
  };
  const end = Math.min(character.to, drawnUntil(character));

  let { from } = character;
  for (const gap of character.gaps) {
    if (gap.to <= from) continue; // over before their line begins
    strokeStretch(character, { ...look, from, to: Math.min(gap.from, end) });
    drawGap(character, gap, Math.min(gap.to, end), look);
    from = gap.to;
  }
  // thinner once their story has caught up with the films
  const isEndless = character.stone || character.lastSeen == null;
  const fadeFrom = isEndless ? 1e9 : character.lastSeen + 40 / state.scale;
  if (Math.min(end, fadeFrom) > from)
    strokeStretch(character, { ...look, from, to: Math.min(end, fadeFrom) });
  if (end > Math.max(from, fadeFrom))
    strokeStretch(character, {
      ...thinner(look, 0.6, 0.6),
      from: Math.max(from, fadeFrom),
      to: end,
    });
}

function strandColor(character, lit) {
  const color = lineColor(character);
  const glows = lit && state.detail > 0.3 && !character.stone;
  return glows ? meetingGradient(character, color) : color;
}

function strandWidth(character, lit) {
  const width = mix(0.9, lit ? 2.5 : 1.5, state.detail);
  if (!state.followed.has(character.id)) return width;
  return width * (state.followed.size > 1 ? 1.15 : 1.4);
}

const thinner = (look, width, alpha) => ({
  ...look,
  width: look.width * width,
  alpha: look.alpha * alpha,
});

const INVISIBLE_GAPS = ['gone', 'captive', 'past'];

function drawGap(character, gap, to, look) {
  if (INVISIBLE_GAPS.includes(gap.kind)) return;
  const stretch = { from: gap.from, to };
  if (gap.kind === 'blip') {
    strokeStretch(character, { ...stretch, ...dustLook(character, look) });
    drawReturnPulse(character, gap, look);
  } else if (gap.kind === 'quantum')
    strokeStretch(character, { ...stretch, ...thinner(look, 0.7, 1), wavy: true });
  else
    strokeStretch(character, {
      ...stretch,
      ...thinner(look, 0.7, 0.5),
      dash: [PIXEL, PIXEL * 4],
    });
}

// a solid line breaking up into dots
function dustLook(character, look) {
  const dust = dustAmount(character);
  return {
    ...thinner(look, mix(1, 0.7, dust), mix(1, 0.42, dust)),
    dash: dust ? [PIXEL * mix(9, 1, Math.sqrt(dust)), PIXEL * mix(1.5, 5, dust)] : null,
  };
}

// it runs along the gap just before everyone comes back
function drawReturnPulse(character, gap, look) {
  const { animation } = state;
  const climax = CLIMAX[KEY.blipReturn];
  if (animation?.id !== KEY.blipReturn || animation.progress >= climax) return;
  const x = mix(-40, xAt(returnAt), (animation.progress / climax) ** 1.6);
  strokeStretch(character, {
    ...thinner(look, 1.3, 1),
    from: Math.max(gap.from, unitsAtX(x - 130)),
    to: Math.min(gap.to, unitsAtX(x)),
    color: WHITE_HOT,
  });
}

function shadeBattleworld() {
  const x = xAt(mergeEnd);
  if (!options.spoilers || x >= state.width || state.detail >= 0.5) return;
  ctx.fillStyle = '#0004';
  ctx.fillRect(Math.max(0, x), state.railHeight, state.width - x, mapHeight());
}

// a shadow over everyone who comes back, see returnDarkness
function darkenReturn() {
  const darkness = returnDarkness();
  const x = xAt(returnAt);
  if (!darkness || x > state.width + 50) return;
  const shadow = ctx.createLinearGradient(x - 50, 0, x + 10, 0);
  shadow.addColorStop(0, '#0d060200');
  shadow.addColorStop(1, '#0d0602');
  ctx.globalAlpha = darkness * 0.9;
  ctx.fillStyle = shadow;
  ctx.fillRect(x - 50, state.railHeight, state.width - x + 50, mapHeight());
  ctx.globalAlpha = 1;
}

// everything gets quieter just before the snap
function dimMap() {
  const amount = dimBeforeSnap();
  if (!amount) return;
  ctx.globalAlpha = amount * 0.55;
  ctx.fillStyle = '#0d0602';
  ctx.fillRect(0, state.railHeight, state.width, mapHeight());
  ctx.globalAlpha = 1;
}

// a bright bar at the moment of the snap and of the return
function drawSnapFlash() {
  if (setPieceProgress() == null) return;
  const { animation } = state;
  const progress = (animation.progress - CLIMAX[animation.id]) / 0.16;
  if (progress <= 0 || progress >= 1) return;
  const width = 2 + Math.round(progress * 5) * 2;
  ctx.globalAlpha = (1 - progress) * 0.7;
  ctx.fillStyle = WHITE_HOT;
  const { top, bottom } = earthEdges(mainEarth, animation.at);
  ctx.fillRect(xAt(animation.at) - width / 2, top, width, bottom - top);
  ctx.globalAlpha = 1;
}
