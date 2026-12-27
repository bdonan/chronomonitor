// Turns /data into the objects the rest of the code works with: earths, characters,
// events, TVA stops and time heist stops. Each one points to the others.
import { data } from '../data.js';
import { options } from '../options.js';
import { KEY } from './key-events.js';
import { unitsAt } from './time-scale.js';

export let earths = [];
export let characters = [];
export let mapCharacters = []; // everyone except the TVA, who have no line on the map
export let characterById = {};
export let events = [];
export let eventById = {}; // events, TVA stops and time heist stops
export let tvaStops = [];
export let heistStops = [];
export let hiddenCharacters = []; // left out by "Major events only"
export let teams = [];
export let filmSeries = [];

export const LAST_YEAR = 2031;

// Every event has all of these fields, and so does every character. Browsers read objects
// much faster when they look alike, and drawing one frame reads them many thousands of times.
const EVENT = {
  id: '',
  film: '',
  title: '',
  date: undefined,
  cast: undefined,
  text: '',
  major: false,
  doomsday: false,
  creditsScene: false,
  shownAfter: undefined,
  nexus: undefined,
  stones: undefined,
  erasedCast: undefined,
  variantsHere: undefined,
  castStatus: undefined,
  status: undefined,
  links: undefined,
  linksShownFor: undefined,
  linksAlwaysShown: false,
  journey: undefined,
  lasts: 0,
  earth: undefined,
  withoutSpoilers: undefined,
  endIsKnown: false,
  // TVA stops and time heist stops
  tva: false,
  row: 0,
  index: 0,
  tiedTo: undefined,
  heistStop: 0,
  beside: undefined,
  side: undefined,
  // worked out from the rest
  at: 0, // the date in units
  hold: 0, // how long it lasts in units
  earthIndex: undefined,
  everyone: undefined, // the cast, their erased selves and any Infinity Stones
  spread: 0, // how tall it is when zoomed in
  fit: 1,
  laneCenter: 0,
  slots: undefined, // the cast in the order their squares are drawn
  slotOf: undefined,
};
const CHARACTER = {
  id: '',
  name: '',
  heroName: undefined,
  realName: '',
  alsoKnownAs: undefined,
  color: '',
  earth: undefined,
  from: 0,
  to: 0,
  lane: undefined,
  gaps: undefined,
  ending: 'unknown',
  names: undefined,
  moves: undefined,
  variant: false,
  doomsday: false,
  keepInMajorView: false,
  keepStart: false,
  partOf: undefined,
  joinsAfter: undefined,
  withoutSpoilers: undefined,
  endIsKnown: false,
  stone: 0, // 1 to 6 for Infinity Stones, which are followed like characters
  path: undefined, // who holds a stone, and when
  // worked out from the rest
  events: undefined,
  mapEvents: undefined, // events without TVA stops
  lastSeen: undefined,
  earthIndex: 0,
  phase: 0, // makes each line sway in its own way
  wobble: 0,
  blipped: false,
  // worked out again for every frame, see view/lines.js
  meetings: undefined,
  trips: undefined,
  detours: undefined,
  busy: undefined,
};

export const earthIndexOf = (id) => earths.findIndex((earth) => earth.id === id);

const visible = (item) => options.spoilers || !item.doomsday;
// "withoutSpoilers" in the data replaces fields while Doomsday is hidden
const withSpoilerSetting = ({ withoutSpoilers, ...item }) =>
  options.spoilers
    ? item
    : { ...item, ...withoutSpoilers, endIsKnown: withoutSpoilers?.to != null };

export function buildTimeline() {
  earths = data.earths.filter(visible).map((earth) => ({ ...earth, events: [] }));
  events = buildEvents();
  for (const event of events) earths[event.earthIndex].events.push(event);
  characters = buildCharacters();
  characterById = Object.fromEntries(characters.map((character) => [character.id, character]));
  addStones();
  tvaStops = buildTvaStops();

  eventById = {};
  for (const event of [...events, ...tvaStops]) {
    eventById[event.id] = event;
    event.spread = Math.min(event.cast.length - 1, 23);
    event.fit = event.cast.length > 1 ? event.spread / (event.cast.length - 1) : 1;
    for (const id of event.everyone) characterById[id].events.push(event);
  }
  heistStops = eventById[KEY.heist] ? buildHeistStops() : [];
  for (const stop of heistStops) eventById[stop.id] = stop;

  for (const character of characters) {
    character.events.sort((a, b) => a.at - b.at);
    character.mapEvents = character.events.filter((event) => !event.tva);
    trimLine(character);
  }
  mapCharacters = characters.filter((character) => character.earth !== 'tva');
  mapCharacters.forEach((character, i) => {
    character.phase = i * 2.39996;
    character.wobble = 0.62 + ((i * 7) % 5) * 0.13;
    character.blipped = character.gaps.some((gap) => gap.kind === 'blip');
  });
  teams = buildGroups(data.teams, 2);
  filmSeries = buildGroups(data.filmSeries, 1);
}

function buildEvents() {
  return data.events
    .filter(visible)
    .map(withSpoilerSetting)
    .filter((event) => !options.majorOnly || event.major)
    .map((event) => ({
      ...EVENT,
      ...event,
      at: unitsAt(event.date),
      hold: event.lasts ? unitsAt(event.date + event.lasts) - unitsAt(event.date) : 0,
      earthIndex: earthIndexOf(event.earth),
      everyone: [...event.cast, ...(event.erasedCast || []), ...stonesAt(event)],
    }));
}

// the stones present at an event: the ones it lists, then the ones changing hands there
const stonesAt = (event) => [
  ...new Set([
    ...(event.stones || []),
    ...data.stones
      .filter((stone) => stone.path.some((step) => step.event === event.id))
      .map((stone) => stone.id),
  ]),
];

function buildCharacters() {
  const inMajorEvents = new Set(
    data.events
      .filter((event) => event.major && visible(event))
      .flatMap((event) => [...event.cast, ...(event.erasedCast || [])]),
  );
  const kept = (character) =>
    !options.majorOnly || character.keepInMajorView || inMajorEvents.has(character.id);
  const known = data.characters.filter(visible).map(withSpoilerSetting).map(addNames);
  hiddenCharacters = known.filter((character) => !kept(character));
  return known.filter(kept).map((character) => {
    const { from: start = 0 } = character;
    let { to = 0, gaps = [] } = character;
    if (!options.spoilers && character.earth !== 'tva') {
      // Nobody's fate after 2027 is given away: their line just carries on
      if (to > 2027 && !character.endIsKnown) to = LAST_YEAR;
      gaps = gaps.filter((gap) => gap.from < 2024);
    }
    return {
      ...CHARACTER,
      ...character,
      from: unitsAt(start),
      to: unitsAt(to),
      gaps: gaps.map((gap) => ({ ...gap, from: unitsAt(gap.from), to: unitsAt(gap.to) })),
      moves: (character.moves || []).map(({ date, earth }) => ({
        at: unitsAt(date),
        to: earthIndexOf(earth),
      })),
      names: character.names
        ?.filter(visible)
        .map(({ from, name }) => ({ from: from ? unitsAt(from) : -1e9, name })),
      events: [],
    };
  });
}

// the hero name goes on the map. Search also finds the real name
const addNames = (character) => ({
  ...character,
  realName: character.name,
  name: character.heroName || character.name,
});

function addStones() {
  data.stones.forEach((stone, i) => {
    const path = stone.path.map((step) => ({
      ...step,
      at: unitsAt(step.event ? data.events.find((e) => e.id === step.event).date : step.date),
    }));
    const character = {
      ...CHARACTER,
      ...stone,
      realName: stone.name,
      earth: '616',
      stone: i + 1,
      path,
      from: path[0].at,
      to: path.at(-1).at,
      ending: 'back',
      moves: [],
      gaps: path
        .slice(0, -1)
        .map((step, stepIndex) => ({ ...step, next: path[stepIndex + 1].at }))
        .filter((step) => !step.held)
        .map((step) => ({
          from: step.at,
          to: step.next,
          kind: step.holder ? 'hidden' : 'gone',
        })),
      events: [],
    };
    characters.push(character);
    characterById[stone.id] = character;
  });
}

// TVA stops have an order, never a date. "Too late to save Loki" is the exception:
// Steve and Thor travel there from a known day.
function buildTvaStops() {
  const stops = data.tvaStops.filter(visible);
  return stops.map((stop) => {
    const row = stop.row === 'deadpool' ? 1 : 0;
    const index = stops.filter((other) => other.row === stop.row).indexOf(stop);
    return {
      ...EVENT,
      ...stop,
      tva: true,
      row,
      index,
      everyone: stop.cast,
      at: tvaStopAt(stop, row, index),
    };
  });
}

const tvaStopAt = ({ date }, row, index) => {
  if (row) return unitsAt(2024.5) + index * 0.01;
  return date ? unitsAt(date) : index;
};

// Stops on the time heist sit in the past beside the events they visit
function buildHeistStops() {
  return data.heistStops.map((stop, i) => ({
    ...EVENT,
    ...stop,
    film: eventById[KEY.heist].film,
    heistStop: i + 1,
    at: unitsAt(stop.date),
    earthIndex: eventById[KEY.heist].earthIndex,
    hold: 0,
    everyone: [...stop.cast, ...stop.stones],
    slots: stop.cast,
    spread: stop.cast.length - 1,
    fit: 1,
  }));
}

// a line starts where its character enters the story and stops at the event that ends it
function trimLine(character) {
  const list = character.mapEvents;
  if (character.stone || !list.length) return;
  const [first] = list;
  const last = list.at(-1);
  if (list.length < 2 && character.ending !== 'unknown')
    character.from = Math.max(character.from, first.at - 1.6);
  else if (!character.keepStart) character.from = first.at;
  if (
    ['died', 'left', 'home'].includes(character.ending) &&
    character.to < unitsAt(LAST_YEAR) - 0.01
  )
    character.to = last.at + last.hold + 0.02;
  character.lastSeen = last.at + last.hold;
}

const buildGroups = (groups, minimum) =>
  groups
    .map(({ name, members }) => ({ name, members: members.filter((id) => characterById[id]) }))
    .filter((group) => group.members.length >= minimum);
