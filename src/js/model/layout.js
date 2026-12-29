// Where every line sits on the zoomed-in map. Each Earth is a band, and each band is
// split into lanes with one character in each.
import { KEY } from './key-events.js';
import { unitsAt } from './time-scale.js';
import {
  characterById,
  characters,
  earthIndexOf,
  earths,
  eventById,
  events,
  heistStops,
  mapCharacters,
} from './timeline.js';

const LANE = 27;

export let totalHeight = 0;
export let mainEarth = 0; // index of Earth-616
export let battleworld = -1; // index of Battleworld, or -1 while it's hidden
export let mergeFrom = 0; // Battleworld's band opens between these two
export let mergeTo = 0;

// How full an Earth is at any moment, from 0 to 1, so its strands can spread as people arrive
const STEP = 0.5;
const SOFTEN = 8; // steps on each side, so the edges swell instead of jumping
function measureCrowd(earth) {
  const first = unitsAt(1938);
  const count = Math.ceil((unitsAt(2031) - first) / STEP) + 1;
  const present = Array.from({ length: count }, (empty, i) => {
    const at = first + i * STEP;
    return earth.characters.filter(({ from, to }) => from <= at && to >= at).length;
  });
  const most = Math.max(1, ...present);
  earth.crowd = present.map((here, i) => {
    const near = present.slice(Math.max(0, i - SOFTEN), i + SOFTEN + 1);
    return Math.sqrt(near.reduce((a, b) => a + b, 0) / near.length / most);
  });
  earth.crowdFrom = first;
}

export function crowdAt({ crowd, crowdFrom }, at) {
  const place = Math.max(0, Math.min(crowd.length - 1.001, (at - crowdFrom) / STEP));
  const i = Math.floor(place);
  return crowd[i] + (crowd[i + 1] - crowd[i]) * (place - i);
}

export function buildLayout() {
  mainEarth = earthIndexOf('616');
  battleworld = earthIndexOf('battleworld');
  mergeFrom = unitsAt(2028.2);
  mergeTo = unitsAt(2028.9);
  totalHeight = 0;
  earths.forEach((earth, index) => {
    earth.characters = mapCharacters.filter(
      (character) => character.earth === earth.id && !character.stone,
    );
    measureCrowd(earth);
    const lanes = shareLanes(earth.characters);
    earth.characters.forEach((character) => {
      character.earthIndex = index;
      character.lane = lanes.get(character);
    });
    earth.laneCount = new Set(lanes.values()).size;
    // people who move here later get lanes of their own at the bottom
    for (const character of mapCharacters)
      for (const move of character.moves) if (move.to === index) move.lane = earth.laneCount++;
    earth.height = (earth.laneCount + 3) * LANE;
    earth.top = totalHeight;
    totalHeight += earth.height;
  });
  for (const character of characters) if (character.stone) character.earthIndex = mainEarth;
  placeEvents();
}

// Characters can share a lane if one leaves the story before the other arrives. On
// Earth-616, "lane" in the data keeps people who meet often close together. Anyone
// without a lane gets the first one that's free for their whole story.
function shareLanes(list) {
  if (!list.some((character) => character.lane != null))
    return new Map(list.map((character, i) => [character, i]));
  const wanted = new Map(
    list
      .filter((character) => character.lane != null)
      .map((character) => [character, character.lane]),
  );
  for (const character of list) {
    if (wanted.has(character)) continue;
    let lane = 0;
    const taken = (candidate) =>
      [...wanted].some(
        ([other, usedLane]) =>
          usedLane === candidate && other.from < character.to && other.to > character.from,
      );
    while (taken(lane)) lane++;
    wanted.set(character, lane);
  }
  const used = [...new Set(wanted.values())].sort((a, b) => a - b);
  return new Map([...wanted].map(([character, lane]) => [character, used.indexOf(lane)]));
}

// Battleworld's band is nearly shut until 2028, then the worlds above and below part around it
export const shutAmount = (at) => {
  const x = Math.max(0, Math.min(1, (at - mergeFrom) / (mergeTo - mergeFrom)));
  return 1 - x * x * (3 - 2 * x);
};

const slack = (at) =>
  battleworld < 0 ? 0 : (earths[battleworld].height - 12) * shutAmount(at);
export const bandTop = (index, at) =>
  earths[index].top + (index <= battleworld ? slack(at) : 0);
export const bandHeight = (index, at) =>
  earths[index].height - (index === battleworld ? slack(at) : 0);
export const laneY = (index, lane, at) =>
  bandTop(index, at) + ((lane + 2.2) * LANE * bandHeight(index, at)) / earths[index].height;

const laneOnEarth = (character, index) => {
  if (character.stone) return null;
  return character.earthIndex === index
    ? character.lane
    : character.moves.find((move) => move.to === index)?.lane;
};

function placeEvents() {
  // an event sits in the middle of the lanes of the people in it
  for (const event of events) {
    const lanes = event.cast
      .map((id) => laneOnEarth(characterById[id], event.earthIndex))
      .filter((lane) => lane != null);
    const middle = lanes.length ? lanes.reduce((a, b) => a + b) / lanes.length : -1;
    event.laneCenter = laneY(event.earthIndex, middle, event.at);
  }
  keepSnapScenesApart();
  for (const stop of heistStops) {
    const visited = eventById[stop.beside];
    const side = stop.side === 'above' ? -1 : 1;
    stop.laneCenter = visited
      ? visited.laneCenter + side * (visited.spread * 4.5 + stop.spread * 4.5 + 84)
      : laneY(stop.earthIndex, characterById.steve.lane, stop.at);
  }
  // the order of the squares inside an event follows the order the lines arrive in
  for (const event of events) {
    event.slots = [...event.cast].sort(
      (a, b) =>
        laneYBefore(characterById[a], event.at) - laneYBefore(characterById[b], event.at),
    );
    event.slotOf = (id) => {
      const { stone, path } = characterById[id];
      if (!stone)
        return event.slots.indexOf(event.cast.includes(id) ? id : id.replace(/-erased$/, ''));
      const { holder } = stoneStepAt(path, event.at + 1e-6);
      return event.slots.indexOf(event.cast.includes(holder) ? holder : event.slots[0]);
    };
  }
}

function keepSnapScenesApart() {
  const scenes = KEY.snapScenes
    .map((id) => eventById[id])
    .filter(Boolean)
    .sort((a, b) => a.laneCenter - b.laneCenter);
  const middle = scenes.indexOf(eventById[KEY.snap]);
  const half = (event) => event.spread * 4.5 + 44;
  const room = (a, b) => half(a) + half(b);
  for (let i = middle - 1; i >= 0; i--)
    scenes[i].laneCenter = Math.min(
      scenes[i].laneCenter,
      scenes[i + 1].laneCenter - room(scenes[i], scenes[i + 1]),
    );
  for (let i = middle + 1; i < scenes.length; i++)
    scenes[i].laneCenter = Math.max(
      scenes[i].laneCenter,
      scenes[i - 1].laneCenter + room(scenes[i], scenes[i - 1]),
    );
}

const laneYBefore = (character, at) => {
  let { earthIndex, lane } = character;
  for (const move of character.moves)
    if (at > move.at + 1e-6) ({ to: earthIndex, lane } = move);
  return laneY(earthIndex, lane, at);
};

// which step of an Infinity Stone's path applies at this moment
export const stoneStepAt = (path, at) => {
  let i = 0;
  while (i < path.length - 1 && at >= path[i + 1].at) i++;
  return path[i];
};
