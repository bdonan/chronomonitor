// Text on the map
import { bandHeight, bandTop, battleworld, mainEarth, mergeTo } from '../model/layout.js';
import { nameAt } from '../model/status.js';
import { characterById, earths, mapCharacters } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { mix } from '../util.js';
import { returnAt, snapAt } from './animation.js';
import {
  blendY,
  isLandscapePhone,
  mapBottom,
  mergeEnd,
  mergeStart,
  overviewY,
  rowHeight,
  unitsAtX,
  xAt,
} from './camera.js';
import { ctx } from './canvas.js';
import { redlineGap } from './earth-lines.js';
import { crowdFade, hasFollowed, isFollowed, isLit, leadEarth, lineAlpha } from './emphasis.js';
import { drawSelectedLabel } from './event-label.js';
import { halfHeight } from './events.js';
import { eventY, lineY, restingY } from './lines.js';
import { drawLabel } from './paint.js';
import { QUIET_TEXT, WHITE_HOT } from './colors.js';

const measure = (text, size) => {
  ctx.font = `${size}px VT323,monospace`;
  return ctx.measureText(text).width;
};

// keeps text of this width inside the screen
const keepIn = (x, width) => Math.max(6, Math.min(x, state.width - 6 - width));

export function drawRedlineLabel() {
  const lead = leadEarth();
  if (state.detail >= 0.3 || state.following || state.selected.tva || isLandscapePhone())
    return;
  if (earths[lead].erased || lead === battleworld) return;
  if (options.spoilers && xAt(mergeStart) < state.width - 70) return;
  const y = overviewY(lead, unitsAtX(state.width)) - redlineGap(lead) - 6;
  ctx.globalAlpha = 1 - state.detail / 0.3;
  drawLabel('Redline', state.width - 58, y, { color: '#ff6a48', size: 17, force: true });
  ctx.globalAlpha = 1;
}

export function drawEarthNames() {
  earths.forEach((earth, index) => {
    const x = earthNameX(index);
    if (x > state.width) return;
    const y = earthNameY(index, unitsAtX(x));
    if (y >= state.railHeight + 8 && y <= mapBottom()) drawEarthName(earth, index, x, y);
  });
}

// at the left edge, except Battleworld's name, which sits where that world begins
function earthNameX(index) {
  if (index !== battleworld) return 10;
  const x = Math.max(10, xAt(mergeEnd) + 16);
  return x > state.width ? x : Math.min(x, Math.max(10, state.width - 98));
}

function earthNameY(index, at) {
  const top = bandTop(index, at) * state.laneScale - state.panY;
  const bottom = top + bandHeight(index, at) * state.laneScale;
  const belowRail = state.railHeight + 20 + (state.selected.tva ? 24 : 0);
  const zoomedIn = Math.min(Math.max(top + 20, belowRail), bottom - 14);
  return mix(zoomedOutNameY(index, at), zoomedIn, state.detail);
}

function zoomedOutNameY(index, at) {
  if (index === battleworld) return overviewY(index, mergeTo) - rowHeight(index) * 0.38;
  const lift = Math.max(rowHeight(index) * 0.3, isLandscapePhone() ? 13 : 20);
  return Math.max(state.railHeight + 17, overviewY(index, at) - lift);
}

function drawEarthName(earth, index, x, y) {
  const phone = isLandscapePhone();
  let color = state.detail < 0.5 && index !== leadEarth() ? '#e0994e' : '#ffd092';
  if (earth.erased) color = '#ff7d5e';
  drawLabel(earth.name, x, y, { color, size: phone ? 18 : 22, force: true });
  const after = x + ctx.measureText(earth.name).width + 10;
  const hasRoom = index !== battleworld || after + 90 < state.width;
  if (!phone && hasRoom)
    drawLabel(earth.subtitle, after, y, { color: QUIET_TEXT, size: 17, force: true });
}

export function drawEventLabels(visible) {
  for (const event of visible) {
    const x = xAt(event.at);
    const y = eventY(event);
    const half = halfHeight(event);
    if (event === state.selected) {
      drawSelectedLabel(event, half);
      continue;
    }
    if (state.detail < 0.5) continue;
    if (state.following ? !hasFollowed(event) : crowdFade() < 0.7) continue;
    // below the event, or above it if that's taken
    if (!drawLabel(event.film, x + 14, y + half + 24, { color: '#ffb868', size: 18 }))
      drawLabel(event.film, x + 14, y - half - 14, { color: '#ffb868', size: 18 });
  }
}

export function drawBlipLabel() {
  const left = Math.max(0, xAt(snapAt));
  const right = Math.min(state.width, xAt(returnAt));
  const width = right - left;
  if (state.detail <= 0.5) {
    if (width <= 55 || isLandscapePhone()) return;
    const label = 'THE BLIP';
    const top = overviewY(mainEarth - 0.5, snapAt) + 18;
    drawLabel(
      label,
      (left + right - measure(label, 16)) / 2,
      Math.max(state.railHeight + 20, top),
      {
        color: QUIET_TEXT,
        size: 16,
      },
    );
    return;
  }
  if (width <= 190) return;
  const top = blendY(overviewY(mainEarth - 0.5, snapAt), bandTop(mainEarth, snapAt)) + 44;
  drawLabel(
    'The Blip: five years',
    (left + right) / 2 - 65,
    Math.max(state.railHeight + 44, top),
    { color: QUIET_TEXT, size: 18 },
  );
}

const inView = (y) => y > state.railHeight + 34 && y < mapBottom() - 4;
const labelColor = (character) => (isLit(character) ? character.color : '#eda254');

export function drawCharacterLabels(alphas) {
  if (state.detail <= 0.55) return;
  const brightestFirst = [...mapCharacters].sort((a, b) => alphas.get(b) - alphas.get(a));
  for (const character of brightestFirst) {
    if (state.following && !isFollowed(character.id)) continue;
    if (lineAlpha(character) < 0.1) continue;
    const x = drawName(character);
    if (character.names) drawNewNames(character, x);
    if (character.stone && state.followed.has(character.id) && state.followed.size < 3)
      drawStoneHolders(character);
  }
  drawQuantumLabel();
}

const HIDDEN_GAPS = ['gone', 'captive', 'past'];

// the name goes on the first calm, visible stretch of the line. Returns where that was
function drawName(character) {
  const places = [
    10,
    xAt(character.from) + 8,
    ...character.meetings.map(
      (meeting) => xAt(meeting.event.at + meeting.event.hold + meeting.after) + 4,
    ),
  ].sort((a, b) => a - b);
  for (const x of places) {
    const at = unitsAtX(x);
    if (x < 10 || x > state.width - 70) continue;
    if (at < character.from || at > character.to - 40 / state.scale) continue;
    if (
      character.gaps.some(
        (gap) => HIDDEN_GAPS.includes(gap.kind) && at > gap.from && at < gap.to,
      )
    )
      continue;
    const y = lineY(character, at);
    if (y < state.railHeight + 34 || y > mapBottom() - 4) continue;
    if (Math.abs(y - restingY(character, at)) > 16) continue;
    if (Math.abs(lineY(character, at + 30 / state.scale) - y) > 5) continue;
    ctx.globalAlpha = Math.max(lineAlpha(character), 0.9);
    const drawn = drawLabel(nameAt(character, at), x, y - 5, {
      color: labelColor(character),
      size: 17,
    });
    ctx.globalAlpha = 1;
    if (drawn) return x;
  }
  return -1e9;
}

// "now Iron Man", where someone takes on a new name
function drawNewNames(character, nameX) {
  for (const { from, name } of character.names.slice(1)) {
    const meeting = character.meetings.find(({ event }) => Math.abs(event.at - from) < 0.02);
    const at = meeting ? meeting.event.at + meeting.event.hold + meeting.after : from;
    const x = xAt(at) + 6;
    if (x < 10 || x < nameX + 130 || x > state.width - 90) continue;
    const y = lineY(character, unitsAtX(x));
    if (inView(y))
      drawLabel(`now ${name}`, x, y - 5, { color: labelColor(character), size: 17 });
  }
}

function drawStoneHolders(stone) {
  stone.path.forEach((step, i) => {
    if (!step.holder) return;
    const meeting = stone.meetings.find(({ event }) => Math.abs(event.at - step.at) < 1e-6);
    const x = Math.max(10, xAt(step.at + (meeting?.after || 0)) + 6);
    if (x > state.width - 60 || x > xAt(stone.path[i + 1].at) - 30) return;
    const y = lineY(stone, unitsAtX(x));
    const text = step.held ? step.where : `Hidden: ${step.where}`;
    if (inView(y)) drawLabel(text, x, y + 17, { color: '#ffe6bd', size: 17 });
  });
}

function drawQuantumLabel() {
  const { scott } = characterById;
  if (!scott || (state.following && !state.followed.has('scott'))) return;
  const gap = scott.gaps.find(({ kind }) => kind === 'quantum');
  if (!gap) return;
  const left = Math.max(xAt(gap.from), 0);
  const right = Math.min(xAt(gap.to), state.width);
  if (right - left <= 150) return;
  const x = (left + right) / 2;
  const y = lineY(scott, unitsAtX(x)) + 26;
  drawLabel('Quantum Realm: 5 years outside, 5 hours inside', x - 140, y, {
    color: '#ffe0a8',
    size: 18,
  });
}

export function drawHoverLabel() {
  const { hovered, hoveredCharacter } = state;
  if (hovered && hovered !== state.selected) {
    drawHoveredEvent(hovered);
    return;
  }
  if (!hovered && hoveredCharacter && state.detail >= 0.5) {
    const { character, x, y } = hoveredCharacter;
    const text = nameAt(character, unitsAtX(x));
    drawLabel(text, x + 12, Math.max(state.railHeight + 22, y - 10), {
      color: character.color,
      size: 18,
      force: true,
    });
  }
}

function drawHoveredEvent(hovered) {
  const node = state.hitNodes.find((candidate) => candidate.event === hovered);
  if (!node) return;
  const widest = Math.max(measure(hovered.film, 20), measure(hovered.title, 17));
  const left = keepIn(node.x + 14, widest);
  const belowRail = node.y < state.railHeight;
  const y = belowRail
    ? node.y + 34
    : Math.max(state.railHeight + 24, node.y - node.halfHeight - 30);
  drawLabel(hovered.film, left, y, { color: WHITE_HOT, size: 20, force: true });
  drawLabel(hovered.title, left, y + 18, { color: '#ffc27a', size: 17, force: true });
}
