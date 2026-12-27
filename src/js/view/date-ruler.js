import { dateAt, densityAt, unitsAt } from '../model/time-scale.js';
import { state } from '../state.js';
import { earthEdges, mapBottom, mapHeight, unitsAtX, xAt } from './camera.js';
import { ctx } from './canvas.js';
import { TVA_ORANGE, WHITE_HOT } from './colors.js';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const STEPS = [1 / 12, 0.25, 1, 2, 5, 10, 20, 50]; // years between marks

const isWholeYear = (date) => Math.abs(date - Math.round(date)) < 1e-6;
const xOf = (date) => xAt(unitsAt(date));

// which dates get a label and which get a small mark, so neither gets crowded
export function visibleDates() {
  const first = dateAt(unitsAtX(-30));
  const last = dateAt(unitsAtX(state.width + 30));
  const stepFor = (date, monthRoom, yearRoom) =>
    STEPS.find(
      (step) => step * densityAt(date) * state.scale >= (step < 1 ? monthRoom : yearRoom),
    ) || 50;
  const candidates = [];
  const marks = [];
  for (const step of STEPS) {
    if (step < 1 && step * 9 * state.scale < 8) continue;
    for (let i = Math.ceil(first / step - 1e-6); i * step <= last; i++) {
      const date = i * step;
      if (stepFor(date, 58, 48) === step) candidates.push(date);
      else if (stepFor(date, 9, 9) === step) marks.push(date);
    }
  }
  const labels = [];
  candidates.sort((a, b) => isWholeYear(b) - isWholeYear(a) || a - b);
  for (const date of candidates)
    if (!labels.some((other) => Math.abs(xOf(other) - xOf(date)) < 44)) labels.push(date);
  return { labels, marks };
}

export function drawDateGrid({ labels }) {
  ctx.fillStyle = '#ff8a1f14';
  for (const date of labels) ctx.fillRect(xOf(date), state.railHeight, 1, mapHeight());
  if (state.selected.tva) return;
  ctx.fillStyle = '#fff0cf30';
  // only on its own Earth, because other Earths don't share its "now"
  const { at, earthIndex } = state.selected;
  const { top, bottom } = earthEdges(earthIndex, at);
  if (bottom > top) ctx.fillRect(xAt(at) - 0.5, top, 1, bottom - top);
}

export function drawDateRuler({ labels, marks }) {
  const top = mapBottom();
  ctx.fillStyle = '#2f1a0a';
  ctx.fillRect(0, top, state.width, state.rulerHeight);
  ctx.fillStyle = TVA_ORANGE;
  ctx.fillRect(0, top, state.width, 2);
  ctx.font = '20px VT323,monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a1f88';
  for (const date of marks) ctx.fillRect(xOf(date), top, 1, 6);
  for (const date of labels) {
    const x = xOf(date);
    const year = Math.floor(date + 1e-6);
    const month = Math.round((date - year) * 12);
    ctx.fillStyle = TVA_ORANGE;
    ctx.fillRect(x - 1, top, 2, 11);
    if (x < 22 || x > state.width - 22) continue;
    ctx.fillStyle = month ? '#e9b877' : '#ffe0a8';
    ctx.fillText(month ? MONTHS[month] : year, x, state.height - 10);
  }
  ctx.textAlign = 'left';
  if (state.selected.tva) return;
  // the pointer under the open event
  const x = xAt(state.selected.at);
  ctx.fillStyle = WHITE_HOT;
  ctx.beginPath();
  ctx.moveTo(x - 6, top - 7);
  ctx.lineTo(x + 6, top - 7);
  ctx.lineTo(x, top + 2);
  ctx.fill();
}
