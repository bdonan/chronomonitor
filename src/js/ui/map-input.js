// Dragging, pinching, scrolling, tapping and arrow keys on the map
import { earths, mapCharacters, tvaStops } from '../model/timeline.js';
import { state } from '../state.js';
import { clamp } from '../util.js';
import {
  bandY,
  baseScale,
  coveredBelow,
  flyTo,
  isNarrow,
  mapBottom,
  middleY,
  overviewY,
  stopFlight,
  unitsAtX,
  zoomAt,
  zoomStep,
} from '../view/camera.js';
import { canvas } from '../view/canvas.js';
import { requestDraw } from '../view/effects.js';
import { lineAlpha } from '../view/emphasis.js';
import { lineY } from '../view/lines.js';
import { openCard } from './card.js';
import { byId, element } from './dom.js';
import { followCharacter, setFollowed } from './following.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

const TAP_DISTANCE = 5; // moving less than this still counts as a tap

let pointers = new Map(); // pointer id: {x, y}
let dragDistance = 0;
let pinchDistance = 0;

export const isDragging = () => pointers.size > 0;

const closest = (list, distance) =>
  list.reduce((best, item) => (distance(item) < distance(best) ? item : best), list[0]);
// events are tall, so distance is measured to the nearest part of them
const distanceTo = (node, x, y) =>
  Math.hypot(node.x - x, Math.max(0, Math.abs(node.y - y) - node.halfHeight));

// a small menu for events too close together to tell which one was meant
export function showNearby(list, x, y) {
  const box = byId('nearby-events');
  box.hidden = !list;
  if (!list) return;
  box.replaceChildren(
    ...list.map((event) => {
      const button = element('button', { text: event.film, className: 'nearby__event' });
      button.append(
        element('small', {
          text: `${event.title}, ${Math.floor(event.date)}`,
          className: 'nearby__title',
        }),
      );
      button.onclick = () => {
        clack();
        showNearby(null);
        if (!state.cardClosed) openCard(true);
        showEvent(event, true);
      };
      return button;
    }),
  );
  const top = state.railHeight + 6;
  const lowest = mapBottom() - coveredBelow() - box.offsetHeight - 6;
  box.style.left = `${clamp(x - box.offsetWidth / 2, 8, state.width - box.offsetWidth - 8)}px`;
  box.style.top = `${clamp(y + 18, top, Math.max(top, lowest))}px`;
  box.firstChild.focus({ preventScroll: true });
}

function tap(x, y, pointerType) {
  const zoomedOut = state.detail < 0.5;
  if (zoomedOut) {
    const crowd = eventsNear(x, y, pointerType === 'mouse' ? 8 : 22);
    if (crowd.length > 1) return showNearby(crowd, x, y);
  }
  const node = closest(state.hitNodes, (candidate) => distanceTo(candidate, x, y));
  if (node && distanceTo(node, x, y) < 24) {
    if (!state.cardClosed) openCard(true);
    // the open card would cover it, so move the map
    const covered = isNarrow() && node.y > mapBottom() - coveredBelow() - 20;
    return showEvent(node.event, zoomedOut || covered);
  }
  if (y < state.railHeight) return showEvent(tvaStops[0]);
  if (y > mapBottom()) return;
  if (zoomedOut) zoomToEarth(x, y);
  else tapLine(x, y);
}

const eventsNear = (x, y, radius) => {
  const distance = (node) => Math.hypot(node.x - x, node.y - y);
  return state.hitNodes
    .filter((node) => !node.event.tva && distance(node) < radius)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 4)
    .map((node) => node.event)
    .sort((a, b) => a.at - b.at);
};

function zoomToEarth(x, y) {
  const at = unitsAtX(x);
  const index = closest([...earths.keys()], (i) => Math.abs(overviewY(i, at) - y));
  flyTo({
    scale: Math.max(110, baseScale() * 3),
    center: at,
    panY: bandY(index, at) * state.laneScale - middleY(),
  });
}

// find the closest visible character strand within reach of (x, y)
function characterAt(x, y) {
  const at = unitsAtX(x);
  const distance = (character) => Math.abs(lineY(character, at) - y);
  const line = closest(
    mapCharacters.filter(
      (character) =>
        character.meetings &&
        lineAlpha(character) >= 0.1 &&
        at >= character.from &&
        at <= character.to,
    ),
    distance,
  );
  return line && distance(line) < 13 ? line : null;
}

// tapping a line follows that character; tapping nothing stops following
function tapLine(x, y) {
  const at = unitsAtX(x);
  const line = characterAt(x, y);
  if (line) {
    setFollowed([line.id]);
    showEvent(closest(line.events, (event) => Math.abs(event.at - at)));
  } else if (state.following) followCharacter('');
}

function hover(x, y) {
  const node = state.hitNodes.find((candidate) => distanceTo(candidate, x, y) < 14);
  const event = node ? node.event : null;
  const onMap = !event && state.detail >= 0.5 && y >= state.railHeight && y <= mapBottom();
  const character = onMap ? characterAt(x, y) : null;
  const nextStrand = character ? { character, x, y } : null;
  const unchanged = event === state.hovered && !nextStrand && !state.hoveredCharacter;
  if (unchanged) return;
  state.hovered = event;
  state.hoveredCharacter = nextStrand;
  canvas.style.cursor = event || character ? 'pointer' : '';
  requestDraw();
}

const pan = (dx, dy) => {
  state.center -= dx / state.scale;
  if (state.detail > 0.1) state.panY -= dy / state.detail;
};

const pinchState = () => {
  const [a, b] = [...pointers.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
};

function movePointer(e) {
  const before = pointers.get(e.pointerId);
  const now = { x: e.offsetX, y: e.offsetY };
  if (!before) {
    if (e.pointerType === 'mouse') hover(now.x, now.y);
    return;
  }
  if (pointers.size === 1) {
    pointers.set(e.pointerId, now);
    dragDistance += Math.abs(now.x - before.x) + Math.abs(now.y - before.y);
    if (dragDistance > TAP_DISTANCE) pan(now.x - before.x, now.y - before.y);
  } else {
    dragDistance = 99; // lifting a finger after a pinch isn't a tap
    const from = pinchState();
    pointers.set(e.pointerId, now);
    const to = pinchState();
    pan(to.x - from.x, to.y - from.y);
    if (pinchDistance) zoomAt(to.distance / pinchDistance, to.x, to.y);
    pinchDistance = to.distance;
  }
  requestDraw();
}

function pressKey(e) {
  const step = 60;
  const actions = {
    ArrowLeft: () => (state.center -= step / state.scale),
    ArrowRight: () => (state.center += step / state.scale),
    ArrowUp: () => (state.panY -= step),
    ArrowDown: () => (state.panY += step),
    '+': () => zoomStep(1.6),
    '=': () => zoomStep(1.6),
    '-': () => zoomStep(0.6),
  };
  if (!actions[e.key]) return;
  actions[e.key]();
  e.preventDefault();
  requestDraw();
}

export function initMapInput() {
  pointers = new Map();
  dragDistance = 0;
  pinchDistance = 0;
  const release = (e) => {
    pointers.delete(e.pointerId);
    pinchDistance = 0;
  };
  canvas.onpointerdown = (e) => {
    stopFlight();
    state.hoveredCharacter = null;
    canvas.setPointerCapture(e.pointerId);
    if (!pointers.size) dragDistance = 0;
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    pinchDistance = 0;
  };
  canvas.onpointermove = movePointer;
  canvas.onpointercancel = release;
  canvas.onpointerup = (e) => {
    const isTap = pointers.size === 1 && dragDistance <= TAP_DISTANCE;
    release(e);
    if (!isTap) return;
    if (byId('nearby-events').hidden) tap(e.offsetX, e.offsetY, e.pointerType);
    else showNearby(null);
  };
  canvas.onpointerleave = () => {
    if (!state.hovered && !state.hoveredCharacter) return;
    state.hovered = null;
    state.hoveredCharacter = null;
    canvas.style.cursor = '';
    requestDraw();
  };
  canvas.onkeydown = pressKey;
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      stopFlight();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        state.center += (e.deltaX || e.deltaY) / state.scale;
        requestDraw();
      } else zoomAt(Math.exp(-clamp(e.deltaY, -80, 80) * 0.004), e.offsetX, e.offsetY);
    },
    { passive: false },
  );
}
