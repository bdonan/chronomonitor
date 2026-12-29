import {
  battleworld,
  crowdAt,
  laneY,
  mainEarth,
  mergeFrom,
  mergeTo,
  stoneStepAt,
} from '../model/layout.js';
import { characterById, earths, events } from '../model/timeline.js';
import { state } from '../state.js';
import { clamp, mix, smooth } from '../util.js';
import { blendY, overviewY, rowHeight, unitsAtX, xAt } from './camera.js';
import { PIXEL } from './canvas.js';
export const jitter = (earthIndex, at) =>
  (earthIndex === mainEarth ? 1.5 : 1) *
  (Math.sin(at * 0.83 + earthIndex * 2) * 2.1 +
    Math.sin(at * 2.3 + earthIndex) * 1.3 +
    Math.sin(at * 5.9 + earthIndex * 3) * 0.8);
export const eventY = (event) =>
  blendY(
    overviewY(event.earthIndex, event.at) + jitter(event.earthIndex, event.at),
    event.laneCenter,
  );
function homeY(character, at) {
  let { earthIndex, lane } = character;
  for (const move of character.moves) if (at > move.at) ({ to: earthIndex, lane } = move);
  // the weave gets wider as more people join it
  const crowd = 0.2 + 0.8 * crowdAt(earths[earthIndex], at);
  const spread = rowHeight(earthIndex) * (earthIndex === mainEarth ? 0.18 : 0.16) * crowd;
  const overview =
    overviewY(earthIndex, at) +
    jitter(earthIndex, at) +
    spread *
      (Math.sin(at * character.wobble + character.phase) * 0.75 +
        Math.sin(at * 0.31 + character.phase * 2) * 0.35);
  return blendY(overview, laneY(earthIndex, lane, at));
}

// How far around each of a character's events their line bends, and where it goes between
// them. Runs on every frame, because the answer depends on the zoom.
export function placeMeetings(character) {
  const list = character.mapEvents;
  const { detail, scale, laneScale } = state;
  character.meetings = list.map((event, i) => {
    const far = isAwayFromHome(character, event);
    const crowd = Math.max(0, event.cast.length - 7) * 7;
    const reach = (far ? mix(70, 190, detail) : mix(48, 84 + crowd, detail)) / scale;
    // never past the halfway point to the event before or after
    const roomBefore = i ? timeBetween(list[i - 1], event) / 2 : Infinity;
    const roomAfter = i < list.length - 1 ? timeBetween(event, list[i + 1]) / 2 : Infinity;
    const place = event.slotOf(character.id) - (event.cast.length - 1) / 2;
    return {
      event,
      far,
      reach,
      strength: event.major || far ? 1 : detail,
      before: Math.min(reach, roomBefore),
      after: Math.min(reach, roomAfter),
      offset: place * event.fit * mix(0.6, 9 * laneScale, detail),
    };
  });
  character.trips = [];
  character.meetings.forEach((meeting, i) => {
    const previous = character.meetings[i - 1];
    const next = character.meetings[i + 1];
    meeting.homing = next && !character.stone ? homingBetween(character, meeting, next) : 1;
    addTrips(character, meeting, previous, next);
  });
}

const timeBetween = (first, second) => second.at - first.at - first.hold;

function isAwayFromHome(character, event) {
  let { earthIndex: home } = character;
  for (const move of character.moves) if (event.at > move.at) home = move.to;
  return event.earthIndex !== home || character.moves.some((move) => move.at === event.at);
}

// Between two events: 1 is go home, 0 is cut straight across, and in between is a blend
function homingBetween(character, meeting, next) {
  const { event } = meeting;
  const inGap = character.gaps.some(
    (gap) => gap.from < next.event.at && gap.to > event.at + event.hold,
  );
  if (inGap) return 1;
  const { detail } = state;
  const gap = timeBetween(event, next.event) * state.scale;
  const abroad = next.event.earthIndex !== event.earthIndex || (meeting.far && next.far);
  if (abroad) return smooth((gap - mix(40, 420, detail)) / mix(40, 260, detail));
  const room = (meeting.reach + next.reach) * state.scale;
  return 1 - (1 - smooth((gap / room - 0.42) / 0.6)) * detail;
}

// the stretches spent on the way to another Earth, which are drawn thinner
function addTrips(character, meeting, previous, next) {
  const { event, far } = meeting;
  const end = event.at + event.hold;
  const cameStraight = previous && previous.homing < 0.5;
  if (far && !cameStraight)
    character.trips.push({ from: event.at - meeting.before, to: event.at });
  if (meeting.homing < 0.5) {
    if (next.event.earthIndex !== event.earthIndex)
      character.trips.push({ from: end, to: next.event.at });
  } else if (far) character.trips.push({ from: end, to: end + meeting.after });
}

// lines step around a meeting they aren't part of
const pushClear = (character, y, event) => {
  const middle = eventY(event);
  const radius = event.spread * 4.5 * state.laneScale * state.detail + 22 * state.laneScale;
  const reach = radius * 2 + 14;
  const distance = y - middle;
  if (Math.abs(distance) >= reach) return 0;
  return (
    (distance < 0 ? -1 : 1) * (radius + (Math.abs(distance) * (reach - radius)) / reach) -
    distance
  );
};

export function findDetours(character) {
  character.detours = [];
  character.busy = character.meetings.map((meeting, i) => [
    meeting.event.at - meeting.before,
    meeting.homing < 1
      ? character.meetings[i + 1].event.at
      : meeting.event.at + meeting.event.hold + meeting.after,
  ]);
  if (character.stone || state.detail < 0.35) return;
  character.detours = eventsPassedBy(character)
    .map((event) => detourAround(character, event))
    .filter(({ shift }) => Math.abs(shift) >= 0.5)
    .sort((a, b) => a.at - b.at);
  character.busy = character.busy
    .concat(
      character.detours.map(({ at, hold, before, after }) => [at - before, at + hold + after]),
    )
    .sort((a, b) => a[0] - b[0]);
  shareRoom(character.detours);
}

// events on screen during their life that they have no part in
function eventsPassedBy(character) {
  const from = Math.max(unitsAtX(-160), character.from);
  const to = Math.min(unitsAtX(state.width + 160), character.to);
  return events.filter(
    (event) =>
      event.at >= from &&
      event.at <= to &&
      !event.everyone.includes(character.id) &&
      !character.mapEvents.some((own) => own.at === event.at),
  );
}

function detourAround(character, event) {
  const { at, hold } = event;
  const push = pushClear(character, flowY(character, at), event);
  const shift = push * smooth((state.detail - 0.35) / 0.4);
  let before = Math.max(64, Math.abs(shift) * 1.5) / state.scale;
  let after = before;
  // not into the meetings on either side
  for (const { event: own } of character.meetings)
    if (own.at < at) before = Math.min(before, at - own.at - own.hold);
    else after = Math.min(after, own.at - at);
  return { at, hold, shift, before, after };
}

// two detours to opposite sides share the room between them
function shareRoom(detours) {
  for (let i = 1; i < detours.length; i++) {
    const first = detours[i - 1];
    const second = detours[i];
    const gap = second.at - first.at;
    const needed = first.after + second.before;
    if (first.shift * second.shift > 0 || gap >= needed) continue;
    first.after *= gap / needed;
    second.before *= gap / needed;
  }
}

// 1 from start to end, easing to 0 over the time before and after
const closeness = (at, start, end, { before, after }) => {
  if (at < start) return smooth((at - start + before) / before);
  return at > end ? smooth(1 - (at - end) / after) : 1;
};

const detourOffset = (character, at) => {
  if (!character.detours) return 0;
  let up = 0;
  let down = 0;
  for (const detour of character.detours) {
    const amount = closeness(at, detour.at, detour.at + detour.hold, detour);
    up = Math.max(up, detour.shift * amount);
    down = Math.min(down, detour.shift * amount);
  }
  return up + down;
};

const besideHolder = (stone, step, at) =>
  characterById[step.holder]
    ? lineY(characterById[step.holder], at) +
      (step.held ? 5 : 12) * state.detail +
      stone.stone * 3.5 * state.detail
    : blendY(overviewY(stone.earthIndex, at), 0);

// where a line sits when no event is pulling on it
export function restingY(character, at) {
  if (!character.stone) return homeY(character, at);
  const i = character.path.indexOf(stoneStepAt(character.path, at));
  const step = character.path[i];
  const shown = step.holder ? step : character.path[Math.max(0, i - 1)];
  const y = besideHolder(character, shown, at);
  const handover =
    i && character.path[i - 1].holder && step.holder
      ? smooth(((at - step.at) * state.scale) / 60)
      : 1;
  return handover < 1
    ? mix(besideHolder(character, character.path[i - 1], at), y, handover)
    : y;
}

function flowY(character, at) {
  let y = restingY(character, at);
  let hop = null;
  for (let i = 0; i < character.meetings.length; i++) {
    const meeting = character.meetings[i];
    const next = character.meetings[i + 1];
    const start = meeting.event.at;
    const end = start + meeting.event.hold;
    if (meeting.homing < 1 && at > end && at < next.event.at)
      hop = [
        mix(
          eventY(meeting.event) + meeting.offset,
          eventY(next.event) + next.offset,
          smooth((at - end) / (next.event.at - end)),
        ),
        1 - (1 - meeting.homing) * Math.min(meeting.strength, next.strength),
      ];
    if (at < start - meeting.before || at > end + meeting.after) continue;
    const pull = closeness(at, start, end, meeting);
    y = mix(y, eventY(meeting.event) + meeting.offset, pull * meeting.strength);
  }
  return hop ? mix(hop[0], y, hop[1]) : y;
}

export const lineY = (character, at) => flowY(character, at) + detourOffset(character, at);
// the drawn shape of a stretch of line, or null if none of it is on screen
export function linePath(character, from, to, wavy) {
  const left = Math.max(xAt(from), -20);
  const right = Math.min(xAt(to), state.width + 20);
  if (right <= left) return null;
  const path = new Path2D();
  const start = xAt(from);
  const width = xAt(to) - start;
  let onScreen = false;
  pointsBetween(character, { from, to, left, right, wavy }).forEach((x, i) => {
    let y = lineY(character, unitsAtX(x));
    if (wavy) {
      // the Quantum Realm: ripples that slow down along the way
      const along = clamp((x - start) / width, 0, 1);
      const height = 8 * state.detail * Math.sin(along * Math.PI) ** 0.3;
      y += Math.sin((Math.sqrt(along) * width) / 4) * height;
    }
    if (y > state.railHeight - 40 && y < state.height + 20) onScreen = true;
    if (i) path.lineTo(x, y);
    else path.moveTo(x, y);
  });
  return onScreen ? path : null;
}

// Where to work out the line's height. Zoomed in, a line is flat unless it's near a
// meeting, so only those parts need more than their two ends.
function pointsBetween(character, { from, to, left, right, wavy }) {
  const step = wavy ? 1.5 : PIXEL * 2.5;
  const mostlyFlat = !wavy && isMostlyFlat(character, from, to);
  const points = mostlyFlat ? [left, right] : [];
  const stretches = mostlyFlat ? busyStretches(character, left, right) : [[left, right]];
  for (const [start, end] of stretches) {
    for (let x = start; x < end; x += step) points.push(x);
    points.push(end);
  }
  for (const event of character.mapEvents)
    for (const at of [event.at, event.at + event.hold]) {
      const x = xAt(at);
      if (x > left && x < right) points.push(x);
    }
  return points.sort((a, b) => a - b);
}

function isMostlyFlat({ stone, earthIndex }, from, to) {
  const worldsStandStill = earthIndex > battleworld || to < mergeFrom || from > mergeTo;
  return state.detail > 0.999 && !stone && worldsStandStill;
}

const busyStretches = ({ busy }, left, right) =>
  busy
    .map(([start, end]) => [Math.max(left, xAt(start)), Math.min(right, xAt(end))])
    .filter(([start, end]) => end > start);
