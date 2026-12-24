// The small animated graph for nexus events and time heist stops. It pops up under the
// event, and also sits in the Info card.
import { earths } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { byId } from '../ui/dom.js';
import { clamp, mix, noise, smooth } from '../util.js';
import { coveredBelow, isLandscapePhone, mapBottom } from './camera.js';

// drawn on a small grid at three times the size
const WIDTH = 160;
const HEIGHT = 88;
const SHARPNESS = 3;

const TITLES = {
  branch: 'REDLINE IMMINENT',
  cross: 'CROSSING EARTHS',
  end: 'TIMELINE ERASED',
  back: 'BACK IN TIME',
  merge: 'WORLDS COLLIDE',
  one: 'ONE TIMELINE',
};

const CREAM = '#fff0d2';
const AMBER = '#ffc46e';
const RED = '#ff4a2a';
const GREEN = '#8dffb4';
const TEXT = '#ffd9a0';
const DIM_TEXT = '#d9a765';

let popUp = null;
let inCard = null;

export function initNexusGraph() {
  [popUp, inCard] = ['red', 'red2'].map((id) => {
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
  const cardOpen = !byId('more').hidden;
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
  if (options.calm || !flare?.graph || flare.event != selected) return false;
  // on a heist stop it plays during the trip back, before the map arrives
  return selected.heistStop ? seconds > -0.55 && seconds < 2.1 : seconds > 0 && seconds < 5.5;
}

// in the empty space under the event, as large as fits in whole screen pixels
function popUpPlace() {
  const node = state.hitNodes.find((n) => n.event == state.selected);
  const trip = !!state.selected.heistStop;
  const phone = isLandscapePhone();
  if (!node && !trip) return null;
  let top = state.railHeight + (phone ? 8 : 34);
  let height = phone ? 200 : 190;
  if (!phone && !trip) {
    top = node.y + node.h + 56;
    height = mapBottom() - coveredBelow() - top - 6;
  }
  const width = phone && !trip ? node.x - 34 : state.width - 24;
  const ratio = devicePixelRatio || 1;
  const fits = Math.min((height - 6) / HEIGHT, width / WIDTH);
  const size = Math.min(2, Math.floor(fits * ratio) / ratio);
  if (size < 0.9) return null;
  const middle = trip ? state.width / 2 : node.x;
  const left = clamp(middle - (WIDTH * size) / 2 - 3, 12, state.width - WIDTH * size - 18);
  return {
    top: `${top}px`,
    left: `${phone ? 8 : left}px`,
    width: `${WIDTH * size + 6}px`,
    height: `${HEIGHT * size + 6}px`,
  };
}

function drawGraph(ctx, event, seconds) {
  const year = String(Math.floor(event.date));
  const nexus = event.heistStop ? { kind: 'back', from: '2023', to: year } : event.nexus;
  const progress = options.calm ? 1 : smooth((seconds - 0.4) / 1.6);
  const pen = makePen(ctx, seconds);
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
  pen.text(typed, WIDTH / 2, 13, nexus.kind == 'one' ? '#ff8a5a' : '#ff6a48', 'center');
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
    pen.text(year, 42, 84, TEXT, 'center');
    pen.text(earth, WIDTH - 5, 84, DIM_TEXT, 'right');
  },

  // the timeline burns away from right to left
  end(pen, { progress, done, year, earth }) {
    const burning = WIDTH - (WIDTH - 40) * progress;
    pen.redline(23, done);
    pen.redline(70, done);
    pen.vein(46, { to: 40 });
    pen.vein(46, { from: 40, to: burning, color: '#ff5a36', width: 1.6 });
    pen.dust(burning, 46, burning + 60, 38, { count: 26, color: '#ff5a36' });
    if (done) {
      pen.twig(40, 46, { angle: -0.7, length: 16, seed: 3, width: 1.2 });
      pen.twig(40, 46, { angle: 0.6, length: 14, seed: 4, width: 1.2 });
    }
    pen.dot(40, 46, RED);
    pen.text(year, 40, 84, TEXT, 'center');
    pen.text(earth, WIDTH - 5, 84, DIM_TEXT, 'right');
  },

  // someone climbs from one line to the other
  cross(pen, graph) {
    drawCrossing(pen, graph, 61, 31);
    pen.text(graph.to, WIDTH - 5, 50, TEXT, 'right');
    pen.text(graph.from, 5, 84, DIM_TEXT);
  },

  // the same, but down into the past
  back(pen, graph) {
    drawCrossing(pen, graph, 31, 61);
    pen.text(graph.from, WIDTH - 5, 50, DIM_TEXT, 'right');
    pen.text(graph.to, WIDTH - 5, 84, TEXT, 'right');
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
        pen.dust(middle, 46, middle + Math.cos(angle) * 64, 46 + Math.sin(angle) * 26, {
          count: 12,
          color: i % 2 ? AMBER : '#ff5a36',
        });
      }
      pen.dot(middle, 46, RED, 1.5);
    }
    pen.text(from, 5, 30, DIM_TEXT);
    pen.text(to, 5, 78, DIM_TEXT);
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
      pen.dust(end, line(end), knot, 46, { count: 16, color: dead, reach });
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
    pen.text(to, WIDTH - 5, 84, GREEN, 'right');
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

// the shapes every graph is made of: bright veins on dark glass, with a soft glow
function makePen(ctx, seconds) {
  const time = options.calm ? 0 : seconds;
  const pen = {
    clear() {
      ctx.setTransform(SHARPNESS, 0, 0, SHARPNESS, 0, 0);
      ctx.shadowBlur = 0;
      const glass = ctx.createRadialGradient(WIDTH / 2, 46, 8, WIDTH / 2, 46, 100);
      glass.addColorStop(0, '#2b1a09');
      glass.addColorStop(1, '#0a0502');
      ctx.fillStyle = glass;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.textBaseline = 'alphabetic';
    },
    text(text, x, y, color, align = 'left') {
      ctx.font = '16px VT323,monospace';
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    },
    // y is a function of x
    line(y, from, to, { color, width, alpha = 1, step = 2 }) {
      if (to <= from) return;
      ctx.beginPath();
      for (let x = from; x < to; x += step) ctx.lineTo(x, y(x));
      ctx.lineTo(to, y(to));
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.lineWidth = width;
      ctx.shadowBlur = width * 7;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    },
    // a timeline, never quite still
    vein(y, { from = 0, to = WIDTH, color = CREAM, width = 1.8 } = {}) {
      const wave = (x) =>
        y + Math.sin(x * 0.21 + y) * 0.9 + Math.sin(x * 0.47 + time * 2 + y) * 0.6;
      pen.line(wave, from, to, { color, width });
    },
    redline(y, blinking) {
      const bright = blinking && !options.calm && Math.floor(seconds * 2) % 2;
      const look = { color: '#ff3a1c', width: 0.8, alpha: bright ? 1 : 0.7, step: WIDTH };
      pen.line(() => y, 0, WIDTH, look);
    },
    dot(x, y, color, size = 1) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 13 * size);
      glow.addColorStop(0, `${color}cc`);
      glow.addColorStop(1, `${color}00`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - 14 * size, y - 14 * size, 28 * size, 28 * size);
      ctx.fillStyle = '#120803';
      ctx.fillRect(x - 3.6, y - 3.6, 7.2, 7.2);
      ctx.fillStyle = color;
      ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    },
    // a branch turning from cream to red. Returns its joints, so more can grow from them
    twig(x, y, { angle: target, length, seed, width, progress = 1 }) {
      const count = 12;
      const joints = [[x, y]];
      let angle = target * 0.25;
      for (let i = 0; i < count * progress; i++) {
        angle += (target - angle) * 0.3 + (noise(seed, i) - 0.5) * 0.42;
        const [px, py] = joints[i];
        joints.push([
          px + (Math.cos(angle) * length) / count,
          py + (Math.sin(angle) * length) / count,
        ]);
      }
      ctx.shadowBlur = 8;
      for (let i = 1; i < joints.length; i++) {
        const along = i / count;
        const redness = Math.max(0, (along - 0.45) / 0.55);
        const green = Math.round(mix(238, 70, redness));
        const blue = Math.round(mix(205, 35, redness));
        ctx.beginPath();
        ctx.moveTo(...joints[i - 1]);
        ctx.lineTo(...joints[i]);
        ctx.strokeStyle = `rgb(255,${green},${blue})`;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.lineWidth = width * (1 - along * 0.75);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      return joints;
    },
    // specks drifting from one point to another
    dust(x0, y0, x1, y1, { count, color, reach = 1 }) {
      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const along = (noise(i, 7) + time * 0.12) % 1;
        if (along > reach) continue;
        ctx.globalAlpha = (1 - along) * 0.8;
        ctx.fillRect(
          mix(x0, x1, along) + (noise(i, 9) - 0.5) * 8,
          mix(y0, y1, along) + (noise(i, 11) - 0.5) * 16 * along,
          1.3,
          1.3,
        );
      }
      ctx.globalAlpha = 1;
    },
    scanLines() {
      ctx.fillStyle = '#00000030';
      for (let y = 0; y < HEIGHT; y += 2) ctx.fillRect(0, y, WIDTH, 0.7);
    },
  };
  return pen;
}
