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

export function buildLayout() {
  mainEarth = earthIndexOf('616');
  battleworld = earthIndexOf('battleworld');
  mergeFrom = unitsAt(2028.2);
  mergeTo = unitsAt(2028.9);
  totalHeight = 0;
  earths.forEach((earth, index) => {
    earth.characters = mapCharacters.filter((c) => c.earth == earth.id && !c.stone);
    const lanes = shareLanes(earth.characters);
    earth.characters.forEach((c) => {
      c.earthIndex = index;
      c.lane = lanes.get(c);
    });
    earth.laneCount = new Set(lanes.values()).size;
    // people who move here later get lanes of their own at the bottom
    for (const c of mapCharacters)
      for (const move of c.moves) if (move.to == index) move.lane = earth.laneCount++;
    earth.height = (earth.laneCount + 3) * LANE;
    earth.top = totalHeight;
    totalHeight += earth.height;
  });
  for (const c of characters) if (c.stone) c.earthIndex = mainEarth;
  placeEvents();
}

// Characters can share a lane if one leaves the story before the other arrives. On
// Earth-616, "lane" in the data keeps people who meet often close together. Anyone
// without a lane gets the first one that's free for their whole story.
function shareLanes(list) {
  if (!list.some((c) => c.lane != null)) return new Map(list.map((c, i) => [c, i]));
  const wanted = new Map(list.filter((c) => c.lane != null).map((c) => [c, c.lane]));
  for (const c of list) {
    if (wanted.has(c)) continue;
    let lane = 0;
    const taken = (n) =>
      [...wanted].some(([other, l]) => l == n && other.from < c.to && other.to > c.from);
    while (taken(lane)) lane++;
    wanted.set(c, lane);
  }
  const used = [...new Set(wanted.values())].sort((a, b) => a - b);
  return new Map([...wanted].map(([c, lane]) => [c, used.indexOf(lane)]));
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
  earths[index].height - (index == battleworld ? slack(at) : 0);
export const laneY = (index, lane, at) =>
  bandTop(index, at) + ((lane + 2.2) * LANE * bandHeight(index, at)) / earths[index].height;

const laneOnEarth = (c, index) => {
  if (c.stone) return null;
  return c.earthIndex == index ? c.lane : c.moves.find((move) => move.to == index)?.lane;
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
    const side = stop.side == 'above' ? -1 : 1;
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

const laneYBefore = (c, at) => {
  let { earthIndex, lane } = c;
  for (const move of c.moves)
    if (at > move.at + 1e-6) {
      earthIndex = move.to;
      lane = move.lane;
    }
  return laneY(earthIndex, lane, at);
};

// which step of an Infinity Stone's path applies at this moment
export const stoneStepAt = (path, at) => {
  let i = 0;
  while (i < path.length - 1 && at >= path[i + 1].at) i++;
  return path[i];
};
