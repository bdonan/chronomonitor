// Dashed arcs between two dates: trips through time, and the "links" in the event data
import { KEY } from '../model/key-events.js';
import { laneY } from '../model/layout.js';
import { unitsAt } from '../model/time-scale.js';
import { earthIndexOf, eventById, events, heistStops } from '../model/timeline.js';
import { state } from '../state.js';
import { blendY, overviewY, xAt } from './camera.js';
import { ctx } from './canvas.js';
import { hasFollowed, isHeistOpen } from './emphasis.js';
import { eventY } from './lines.js';
import { strokeGlow } from './paint.js';
import { WHITE_HOT } from './colors.js';

export function drawLinks() {
  for (const event of events) {
    if (!event.links) continue;
    const open = isOpen(event);
    if (!open && !isAlwaysShown(event)) continue;
    const alpha = open ? 0.95 : quietAlpha(event);
    for (const link of linksOf(event)) {
      // on one stop of the time heist, only that stop's link shows
      const isOtherStop = state.selected.heistStop && link.stop !== state.selected;
      if (!isOtherStop) drawLink(event, link, alpha, open);
    }
  }
}

const isAlwaysShown = ({ linksAlwaysShown, linksShownFor }) =>
  linksAlwaysShown || linksShownFor?.some((id) => state.followed.has(id));

const quietAlpha = (event) => {
  if (!state.following) return 0.35;
  return hasFollowed(event) ? 0.6 : 0;
};

const isOpen = (event) =>
  state.selected === event ||
  (event.id === KEY.sentinelsWin && state.selected === eventById[KEY.daysOfFuturePast]) ||
  (event.id === KEY.heist && state.selected.heistStop);

const linksOf = (event) =>
  event.id === KEY.heist && isHeistOpen()
    ? heistStops.map((stop) => ({ date: stop.date, earth: '616', stop }))
    : event.links;

function drawLink(event, link, alpha, open) {
  const here = { x: xAt(event.at), y: eventY(event) };
  const there = otherEnd(link);
  const middle = {
    x: (here.x + there.x) / 2,
    y: Math.max(
      state.railHeight - 30,
      Math.min(here.y, there.y) - 34 - Math.abs(here.x - there.x) * 0.1,
    ),
  };
  const path = new Path2D();
  path.moveTo(here.x, here.y);
  path.quadraticCurveTo(middle.x, middle.y, there.x, there.y);
  strokeGlow(path, { color: WHITE_HOT, width: open ? 1.8 : 1.2, alpha, dash: [5, 6] });
  drawArrow(link.arrivesHere ? here : there, middle, alpha);
}

function otherEnd({ date, earth, stop }) {
  const at = unitsAt(date);
  if (stop && state.detail > 0.5) return { x: xAt(at), y: eventY(stop) };
  // attach to an event if there is one at that moment
  const earthIndex = earthIndexOf(earth);
  const distance = (event) => Math.abs(event.at - at);
  const [nearest] = events
    .filter((event) => event.earthIndex === earthIndex && distance(event) < 0.25)
    .sort((a, b) => distance(a) - distance(b));
  const y = nearest
    ? eventY(nearest)
    : blendY(overviewY(earthIndex, at), laneY(earthIndex, 7, at));
  return { x: xAt(at), y };
}

function drawArrow(tip, from, alpha) {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = WHITE_HOT;
  ctx.beginPath();
  ctx.moveTo(tip.x - 9 * Math.cos(angle), tip.y - 9 * Math.sin(angle));
  for (const turn of [-0.4, 0.4])
    ctx.lineTo(tip.x - 20 * Math.cos(angle + turn), tip.y - 20 * Math.sin(angle + turn));
  ctx.fill();
  ctx.globalAlpha = 1;
}
