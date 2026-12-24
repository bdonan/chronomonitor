// The small symbol where a line stops, and what it says when you follow that character
import { KEY } from '../model/key-events.js';
import { ENDING_LABELS, nameAt } from '../model/status.js';
import { unitsAt } from '../model/time-scale.js';
import { eventById, mapCharacters } from '../model/timeline.js';
import { state } from '../state.js';
import { drawnUntil } from './animation.js';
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

function visibleEnds() {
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

export function drawLineEnds() {
  for (const { character, at, kind, x, y } of visibleEnds()) {
    ctx.globalAlpha = lineAlpha(character);
    ctx.fillStyle = lineColor(character);
    ctx.fillRect(xAt(at), y - 1, x - xAt(at), 3);
    ctx.fillStyle = '#160a03';
    ctx.fillRect(x - 8, y - 8, 17, 17);
    ctx.fillStyle = isLit(character) ? WHITE_HOT : lineColor(character);
    if (kind === 'erased') ctx.fillStyle = NEXUS_RED;
    SYMBOLS[kind].forEach((row, rowIndex) =>
      [...row].forEach((dot, i) => {
        if (dot === '#')
          ctx.fillRect(Math.round(x - 7 + i * 3), Math.round(y - 7 + rowIndex * 3), 3, 3);
      }),
    );
    ctx.globalAlpha = 1;
  }
}

export function drawLineEndLabels() {
  for (const { character, at, kind, x, y } of visibleEnds()) {
    if (!isLit(character)) continue;
    const text = kind === 'died' ? `${nameAt(character, at)} dies` : ENDING_LABELS[kind];
    drawLabel(text, x + 13, y + 5, { color: WHITE_HOT, size: 17 });
  }
}
