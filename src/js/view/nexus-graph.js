// The small animated graph for nexus events and time heist stops. It pops up under the
// event, and also sits in the Info card.
import { earths } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { byId } from '../ui/dom.js';
import { clamp, mix, smooth } from '../util.js';
import { coveredBelow, isLandscapePhone, mapBottom } from './camera.js';
import { CREAM, HEIGHT, Pen, SHARPNESS, WIDTH } from './pen.js';
import { NEXUS_RED } from './colors.js';

const TITLES = {
  branch: 'REDLINE IMMINENT',
  cross: 'CROSSING EARTHS',
  end: 'TIMELINE ERASED',
  back: 'BACK IN TIME',
  merge: 'WORLDS COLLIDE',
  one: 'ONE TIMELINE',
};

const AMBER = '#ffc46e';
const RED = '#ff4a2a';
const GREEN = '#8dffb4';
const TEXT = '#ffd9a0';
const DIM_TEXT = '#d9a765';

let popUp = null;
let inCard = null;

export function initNexusGraph() {
  [popUp, inCard] = ['graph-popup', 'card-graph'].map((id) => {
    const canvas = byId(id);
    canvas.width = WIDTH * SHARPNESS;
    canvas.height = HEIGHT * SHARPNESS;
    return { canvas, ctx: canvas.getContext('2d') };
  });
}

export function updateNexusGraph(now) {
  const { selected, flare } = state;
  const hasGraph = selected.nexus || selected.heistStop;
  const seconds = flare ? (now - flare.start) / 1000 : 9;
  const cardOpen = !byId('event-card').hidden;
  const place = hasGraph && !cardOpen && shouldPopUp(seconds) && popUpPlace();
  popUp.canvas.hidden = !place;
  if (place) {
    Object.assign(popUp.canvas.style, place);
    drawGraph(popUp.ctx, selected, selected.heistStop ? seconds + 0.75 : seconds);
  }
  if (hasGraph && cardOpen) drawGraph(inCard.ctx, selected, Math.max(0, seconds));
}

function shouldPopUp(seconds) {
  const { selected, flare } = state;
  if (options.calm || !flare?.graph || flare.event !== selected) return false;
  // on a heist stop it plays during the trip back, before the map arrives
  return selected.heistStop ? seconds > -0.55 && seconds < 2.1 : seconds > 0 && seconds < 5.5;
}

// in the empty space under the event, as large as fits in whole screen pixels
function popUpPlace() {
  const node = state.hitNodes.find(({ event }) => event === state.selected);
  const trip = Boolean(state.selected.heistStop);
  if (!node && !trip) return null;
  const room = popUpRoom(node, trip);
  const ratio = devicePixelRatio || 1;
  const fits = Math.min((room.height - 6) / HEIGHT, room.width / WIDTH);
  const size = Math.min(2, Math.floor(fits * ratio) / ratio);
  if (size < 0.9) return null;
  const width = WIDTH * size;
  const middle = trip ? state.width / 2 : node.x;
  const left = clamp(middle - width / 2 - 3, 12, state.width - width - 18);
  return {
    top: `${room.top}px`,
    left: `${isLandscapePhone() ? 8 : left}px`,
    width: `${width + 6}px`,
    height: `${HEIGHT * size + 6}px`,
  };
}

function popUpRoom(node, trip) {
  const { railHeight } = state;
  const width = state.width - 24;
  if (isLandscapePhone())
    return { top: railHeight + 8, height: 200, width: trip ? width : node.x - 34 };
  if (trip) return { top: railHeight + 34, height: 190, width };
  const top = node.y + node.halfHeight + 56;
  return { top, height: mapBottom() - coveredBelow() - top - 6, width };
}

function drawGraph(ctx, event, seconds) {
  const year = String(Math.floor(event.date));
  const nexus = event.heistStop ? { kind: 'back', from: '2023', to: year } : event.nexus;
  const progress = options.calm ? 1 : smooth((seconds - 0.4) / 1.6);
  const pen = new Pen(ctx, seconds);
  const graph = {
    ...nexus,
    progress,
    done: progress >= 1,
    time: options.calm ? 0 : seconds,
    year,
    earth: earths[event.earthIndex].subtitle,
  };
  pen.clear();
  const title = nexus.title || TITLES[nexus.kind];
  const typed = options.calm ? title : title.slice(0, Math.ceil(seconds * 34));
  pen.text(typed, WIDTH / 2, 13, {
    color: nexus.kind === 'one' ? '#ff8a5a' : '#ff6a48',
    align: 'center',
  });
  GRAPHS[nexus.kind](pen, graph);
  pen.scanLines();
}

const GRAPHS = {
  // a new branch climbs to the red line
  branch(pen, { progress, done, year, earth }) {
    pen.redline(29, done);
    pen.redline(72, done);
    pen.vein(54);
    const joints = pen.twig(42, 54, {
      angle: -0.62,
      length: 64,
      seed: 5,
      width: 2.2,
      progress,
    });
    const side = (joint, start, twig) => {
      if (progress > start && joints[joint])
        pen.twig(...joints[joint], { ...twig, progress: (progress - start) / (1 - start) });
    };
    side(4, 0.45, { angle: -0.1, length: 34, seed: 9, width: 1.3 });
    side(6, 0.6, { angle: -0.95, length: 13, seed: 12, width: 1 });
    pen.dot(42, 54, RED);
    pen.text(year, 42, 84, { color: TEXT, align: 'center' });
    pen.text(earth, WIDTH - 5, 84, { color: DIM_TEXT, align: 'right' });
  },

  // the timeline burns away from right to left
  end(pen, { progress, done, year, earth }) {
    const burning = WIDTH - (WIDTH - 40) * progress;
    pen.redline(23, done);
    pen.redline(70, done);
    pen.vein(46, { to: 40 });
    pen.vein(46, { from: 40, to: burning, color: NEXUS_RED, width: 1.6 });
    pen.dust(
      { x: burning, y: 46 },
      { x: burning + 60, y: 38 },
      { count: 26, color: NEXUS_RED },
    );
    if (done) {
      pen.twig(40, 46, { angle: -0.7, length: 16, seed: 3, width: 1.2 });
      pen.twig(40, 46, { angle: 0.6, length: 14, seed: 4, width: 1.2 });
    }
    pen.dot(40, 46, RED);
    pen.text(year, 40, 84, { color: TEXT, align: 'center' });
    pen.text(earth, WIDTH - 5, 84, { color: DIM_TEXT, align: 'right' });
  },

  // someone climbs from one line to the other
  cross(pen, graph) {
    drawCrossing(pen, graph, 61, 31);
    pen.text(graph.to, WIDTH - 5, 50, { color: TEXT, align: 'right' });
    pen.text(graph.from, 5, 84, { color: DIM_TEXT });
  },

  // the same, but down into the past
  back(pen, graph) {
    drawCrossing(pen, graph, 31, 61);
    pen.text(graph.from, WIDTH - 5, 50, { color: DIM_TEXT, align: 'right' });
    pen.text(graph.to, WIDTH - 5, 84, { color: TEXT, align: 'right' });
  },

  // two Earths swing together and break
  merge(pen, { progress, done, from, to }) {
    const middle = WIDTH / 2;
    const gap = 22 * (1 - smooth(progress) * 0.92);
    const line = (side) => (x) =>
      46 +
      side * gap * (1 - 0.35 * smooth((x - 20) / (middle - 20))) +
      Math.sin(x * 0.2 + side) * 0.8;
    const end = middle * (0.4 + 0.6 * progress);
    pen.line(line(-1), 0, end, { color: CREAM, width: 1.8 });
    pen.line(line(1), 0, end, { color: AMBER, width: 1.8 });
    if (done) {
      for (let i = 0; i < 4; i++) {
        const angle = i * 1.2 - 1.8;
        const edge = { x: middle + Math.cos(angle) * 64, y: 46 + Math.sin(angle) * 26 };
        pen.dust({ x: middle, y: 46 }, edge, {
          count: 12,
          color: i % 2 ? AMBER : NEXUS_RED,
        });
      }
      pen.dot(middle, 46, RED, 1.5);
    }
    pen.text(from, 5, 30, { color: DIM_TEXT });
    pen.text(to, 5, 78, { color: DIM_TEXT });
  },

  // Battleworld: every Earth runs into one green line, and only two still have life
  one(pen, { progress, done, time, to }) {
    const knot = 84;
    const reach = Math.min(1, progress * 1.6);
    const lines = [
      { y: 24, dead: '#ffd23f' },
      { y: 35 },
      { y: 46, dead: '#ff5a4a' },
      { y: 57 },
      { y: 68, dead: '#5aa2ff' },
    ];
    lines.forEach(({ y, dead }, i) => {
      const line = (x) =>
        mix(y, 46, smooth((x - 14) / (knot - 14))) + Math.sin(x * 0.3 + i) * 0.5;
      if (!dead) {
        pen.line(line, 0, knot * reach, { color: CREAM, width: 1.8 });
        return;
      }
      const end = Math.min(knot * reach, 20 + i * 8);
      pen.line(line, 0, end, { color: dead, width: 1.1, alpha: 0.7 });
      pen.dust({ x: end, y: line(end) }, { x: knot, y: 46 }, { count: 16, color: dead, reach });
    });
    if (progress > 0.55) {
      const end = knot + ((WIDTH - knot) * (progress - 0.55)) / 0.45;
      ['#ffd23f', '#7fc4ff', '#ff5a4a', '#ff9a2e'].forEach((color, i) => {
        const strand = (x) =>
          46 + Math.sin(x * 0.16 + i * 1.6 + time * 1.5) * 5 * smooth((x - knot) / 18);
        pen.line(strand, knot, end, { color, width: 0.9, alpha: 0.75 });
      });
      const green = (x) => 46 + Math.sin(x * 0.12 + time * 3) * 0.8;
      pen.line(green, knot, end, { color: '#3dff95', width: 2.6 });
    }
    if (done) pen.dot(knot, 46, GREEN, 1.4);
    pen.text(to, WIDTH - 5, 84, { color: GREEN, align: 'right' });
  },
};

function drawCrossing(pen, { progress, done }, from, to) {
  pen.vein(31);
  pen.vein(61);
  const path = (x) => mix(from, to, smooth((x - 24) / 40));
  pen.line(path, 20, 20 + 106 * progress, { color: AMBER, width: 2.2 });
  pen.dot(20, from, RED);
  if (done) pen.dot(126, to, '#ffe2a6');
}
