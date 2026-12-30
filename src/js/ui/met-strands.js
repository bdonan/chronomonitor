// The small drawing in the Met? tab: two lines that touch wherever the characters meet
import { clamp, smooth } from '../util.js';

const WIDTH = 400;
const HEIGHT = 92;
const MARGIN = 40;
const MIDDLE = 38;
const APART = 20; // how far each line is from the middle between meetings
const LABEL_ROOM = 46;

const shape = (tag, attributes, text = '') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.textContent = text;
  return node;
};

const line = (stroke, path) => {
  const node = shape('path', { stroke, class: 'met-strands__line' });
  node.setAttribute('d', path);
  return node;
};

// colors: one for each line. meetings: [{date, label}], in order
export function drawStrands(colors, meetings, description) {
  const places = placesFor(meetings);
  const svg = shape('svg', {
    viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
    role: 'img',
    'aria-label': description,
    'shape-rendering': 'crispEdges',
    class: 'met-strands',
  });
  svg.append(
    ...colors.map((color, i) => line(color, strand(places, i ? 1 : -1))),
    ...places.map((x, i) =>
      shape('rect', {
        x: Math.round(x) - 5,
        y: MIDDLE - 7,
        width: 10,
        height: 14,
        class: i ? 'met-strands__meeting' : 'met-strands__meeting met-strands__meeting--first',
      }),
    ),
    ...labels(places, meetings),
  );
  return svg;
}

// Even steps, with some extra room for the years in between, so close events don't pile up
function placesFor(meetings) {
  if (meetings.length === 1) return [WIDTH / 2];
  let total = 0;
  const steps = meetings.map(({ date }, i) => {
    const years = i && date ? date - meetings[i - 1].date : 0;
    if (i) total += 1 + clamp(years * 0.8, 0, 3);
    return total;
  });
  return steps.map((step) => MARGIN + (step / total) * (WIDTH - MARGIN * 2));
}

function strand(places, side) {
  const gaps = places.slice(1).map((x, i) => (x - places[i]) / 2);
  const reach = clamp(Math.min(...gaps), 8, 26);
  let path = '';
  for (let x = 0; x <= WIDTH; x += 4) {
    const distance = Math.min(...places.map((place) => Math.abs(place - x)));
    const away = 3 + APART * smooth((distance - 4) / reach);
    const y = Math.round((MIDDLE + side * away) / 2) * 2;
    path += path ? `H${x}V${y}` : `M${x} ${y}`;
  }
  return path;
}

// each year once, where there's room
function labels(places, meetings) {
  const shown = [];
  let last = -Infinity;
  places.forEach((x, i) => {
    const { label } = meetings[i];
    if (x - last < LABEL_ROOM || label === meetings[i - 1]?.label) return;
    last = x;
    shown.push(shape('text', { x, y: 86, class: 'met-strands__year' }, label));
  });
  return shown;
}
