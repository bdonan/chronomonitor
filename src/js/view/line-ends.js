// The small symbol where a line stops, and what it says when you follow that character
import { KEY } from '../model/key-events.js';
import { ENDING_LABELS, nameAt } from '../model/status.js';
import { unitsAt } from '../model/time-scale.js';
import { eventById, mapCharacters } from '../model/timeline.js';
import { state } from '../state.js';
import { drawnUntil, framesSinceEnd } from './animation.js';
import { lastUnit, xAt } from './camera.js';
import { ctx } from './canvas.js';
import { isLit, lineAlpha, lineColor } from './emphasis.js';
import { lineY } from './lines.js';
import { drawLabel } from './paint.js';
import { NEXUS_RED, WHITE_HOT } from './colors.js';

const CROSS = ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
const ARROW = ['..#..', '...#.', '#####', '...#.', '..#..'];
const SYMBOLS = {
  died: CROSS,
  gone: CROSS,
  left: ARROW,
  home: ARROW,
  over: ARROW,
  back: ['..#..', '.#...', '#####', '.#...', '..#..'],
  erased: ['....#', '...#.', '..#..', '.#...', '#....'],
  unknown: ['.###.', '...#.', '..#..', '.....', '..#..'],
};

export function visibleEnds() {
  if (state.detail <= 0.4) return [];
  const ends = [];
  for (const character of mapCharacters) {
    if (character.to < lastUnit && character.to <= drawnUntil(character))
      ends.push({ character, at: character.to, kind: character.ending });
    // a stone's line also stops where Thanos destroys it, before it's borrowed from the past
    if (character.stone)
      ends.push({
        character,
        at: eventById[KEY.stonesDestroyed]?.at ?? unitsAt(2018.51),
        kind: 'gone',
      });
  }
  return ends
    .filter(({ at }) => xAt(at) >= -20 && xAt(at) <= state.width)
    .filter(({ character }) => lineAlpha(character) >= 0.1)
    .map((end) => ({ ...end, ...placeEnd(end) }));
}

// clear of the last event, so the symbol isn't hidden behind it
function placeEnd({ character, at }) {
  const last = character.meetings.filter((meeting) => meeting.event.at <= at + 1e-6).pop();
  const x = Math.max(xAt(at), last ? xAt(last.event.at) + 26 : xAt(at));
  return { x, y: lineY(character, at) };
}

// The X comes in large, is shut in two frames, goes a little too far and settles
const symbolScale = (frames) => {
  if (frames === Infinity) return 1;
  if (frames < 0) return 1 - frames * 0.7;
  return 1 - 0.35 * Math.exp(-0.32 * frames) * Math.sin(0.9 * frames);
};

export function drawLineEnds(ends = visibleEnds()) {
  for (const { character, at, kind, x, y } of ends) {
    const frames = framesSinceEnd(character);
    if (frames < -2) continue;
    const dotSize = 3 * symbolScale(frames);
    ctx.globalAlpha = lineAlpha(character);
    ctx.fillStyle = lineColor(character);
    ctx.fillRect(xAt(at), y - 1, x - xAt(at), 3);
    ctx.fillStyle = '#160a03';
    if (frames >= 0) ctx.fillRect(x - 8, y - 8, 17, 17);
    ctx.fillStyle = isLit(character) ? WHITE_HOT : lineColor(character);
    if (kind === 'erased') ctx.fillStyle = NEXUS_RED;
    SYMBOLS[kind].forEach((row, rowIndex) =>
      [...row].forEach((dot, i) => {
        if (dot === '#')
          ctx.fillRect(
            Math.round(x + 0.5 + (i - 2.5) * dotSize),
            Math.round(y + 0.5 + (rowIndex - 2.5) * dotSize),
            Math.ceil(dotSize),
            Math.ceil(dotSize),
          );
      }),
    );
    ctx.globalAlpha = 1;
  }
}

export const endLabel = ({ character, at, kind }) =>
  kind === 'died' ? `${nameAt(character, at)} dies` : ENDING_LABELS[kind];

// the words follow three frames after the X
export function drawLineEndLabels(ends = visibleEnds()) {
  for (const end of ends) {
    const { character, x, y } = end;
    if (!isLit(character) || framesSinceEnd(character) < 3) continue;
    const text = endLabel(end);
    drawLabel(text, x + 13, y + 5, { color: WHITE_HOT, size: 17 });
  }
}
