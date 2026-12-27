// Everything that changes while you use the map lives here, so any file can read or set
// it. Values that only one file cares about stay in that file.
import { KEY } from './model/key-events.js';
import { eventById } from './model/timeline.js';

// Listed here rather than added later, because that keeps reading them fast: some are
// read thousands of times for every frame
export const state = {
  // the view: what part of the map is on screen
  width: 0, // of the map, in CSS pixels
  height: 0,
  scale: 12, // pixels per time unit
  center: 0, // the time unit in the middle of the screen
  panY: 0, // how far down the zoomed-in map is scrolled
  detail: 0, // 0 is one line per Earth, 1 is one line per character
  laneScale: 1, // lanes are packed tighter on a phone held sideways
  railHeight: 44, // the TVA rail at the top
  rulerHeight: 38, // the date ruler at the bottom
  flight: null, // where the view is moving to, if it's moving

  // the story: what is open and who is followed
  selected: null, // the open event
  followed: new Set(), // character ids
  following: '', // the one id in "followed", '*' for several, '' for nobody
  onlyTogether: false, // step through shared events only
  isStepping: false, // true while Previous or Next runs
  cardClosed: false, // the Info card was closed on purpose, so leave it closed

  // drawing
  animation: null, // the scene playing on the map: {id, at, start, duration, progress}
  flare: null, // the flash around a newly opened event: {event, start, graph}
  hovered: null,
  hoveredCharacter: null, // {character, x, y} when hovering a zoomed-in strand
  hitNodes: [], // events on screen, for finding what was tapped
  labelBoxes: [], // text already on screen, so labels don't overlap
  linePixel: 1, // size of one "pixel" of a line, in CSS pixels
  lineWidthPx: 0, // size of the line canvas
  lineHeightPx: 0,
  halo: 1, // how much lines glow right now
  drawFrame: 0,
  liveFrame: 0,
  drawCost: 0,
  lastDraw: 0,
  settleTimer: 0,
  animTimer: 0,
  isMoving: false,
};

const defaults = { ...state };

export function resetState() {
  Object.assign(state, defaults, {
    selected: eventById[KEY.newYork],
    followed: new Set(),
    hitNodes: [],
    labelBoxes: [],
  });
}
