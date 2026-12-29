// What a character is called, and how they're doing, at any event
import { KEY } from './key-events.js';
import { unitsAt } from './time-scale.js';
import { LAST_YEAR, characterById, characters, eventById } from './timeline.js';

const GAP_LABELS = {
  blip: 'Snapped away',
  frozen: 'Frozen',
  quantum: 'Quantum Realm',
  captive: 'Captive',
  past: 'In the past',
};

// how each label is drawn: "bad" in red, "away" as an outline, anything else filled in
const LOOKS = {
  Deceased: 'bad',
  Erased: 'bad',
  Destroyed: 'bad',
  'Snapped away': 'bad',
  Alive: '',
  Held: '',
  'Old man': '',
};

const status = (label, detail) => ({ label, look: LOOKS[label] ?? 'away', detail });

export function statusOf(someone, event) {
  const character = partAt(someone, event) || someone;
  const special = event.castStatus?.[character.id] || event.status;
  if (special) return status(special);
  if (event.tva) return status('Outside time');
  if (event.heistStop) return status('Visiting', `In ${Math.floor(event.date)}, from 2023`);

  const now = unitsAt(event.date + 0.0005) + event.hold;
  if (character.stone) return stoneStatus(character, now);
  return status(
    endingLabel(character, event, now) ||
      gapLabel(character, now) ||
      (isLostTrackOf(character, event, now) ? 'Unknown' : 'Alive'),
  );
}

function stoneStatus({ path }, now) {
  const step = path.filter(({ at }) => at <= now).pop();
  if (step?.returned) return status('Returned', 'Returned to the past');
  if (!step?.holder) return status('Destroyed');
  return status(step.held ? 'Held' : 'Hidden', step.where);
}

// endings that count from a character's last event on
const LAST_EVENT_LABELS = { died: 'Deceased', left: 'In the past', home: 'Sent home' };

function endingLabel({ ending, mapEvents, to }, event, now) {
  const last = mapEvents.at(-1);
  const isOver = last && (event === last || last.at < event.at);
  if (isOver && LAST_EVENT_LABELS[ending]) return LAST_EVENT_LABELS[ending];
  const isErased = ending === 'erased' && (now >= to || event.id === KEY.sentinelsWin);
  return isErased ? 'Erased' : '';
}

function gapLabel({ gaps }, now) {
  const current = gaps.find((gap) => now >= gap.from && now < gap.to);
  return current ? GAP_LABELS[current.kind] || 'Unknown' : '';
}

const isLostTrackOf = ({ ending, mapEvents, to }, event, now) =>
  ending === 'unknown' &&
  event === mapEvents.at(-1) &&
  to <= now + 0.05 &&
  to < unitsAt(LAST_YEAR) - 0.01;

export const nameAt = (character, at) =>
  character.names
    ? (character.names.filter((entry) => entry.from <= at + 1e-6).pop()?.name ?? character.name)
    : character.name;

// the moment to use for names. TVA stops come after everything, unless they have a date
export const nameTime = (event) => {
  if (event.tva) return event.date ? event.at : 1e9;
  return event.heistStop ? eventById[KEY.heist].at : event.at;
};

// Some people have more than one line, like Steve after he goes back in time. The extra
// lines say who they are "partOf", and following that person includes them. "Major events
// only" can hide that person, and then the extra line is followed by itself.
export const ownerId = (id) => {
  const owner = characterById[id]?.partOf;
  return characterById[owner] ? owner : id;
};
const partsOf = (character) => characters.filter((other) => other.partOf === character.id);
const partAt = (character, event) =>
  partsOf(character).find((part) => event.everyone.includes(part.id));

const isSnapped = (other) =>
  other.blipped && !other.events.some((e) => e.at === eventById[KEY.snap].at);

// everything that happens to a character, in the order they live through it
export function eventsFor(character) {
  if (isSnapped(character))
    return [...character.events, eventById[KEY.snap]].sort((a, b) => a.at - b.at);
  const parts = partsOf(character);
  if (!parts.length) return character.events;
  const list = [...character.events];
  for (const part of parts) {
    const after = eventById[part.joinsAfter];
    const index = after ? list.indexOf(after) + 1 : list.length;
    list.splice(index, 0, ...part.events);
  }
  return list;
}

// what the end of a line says on the map
export const ENDING_LABELS = {
  left: 'Stayed in the past',
  over: 'Leaves for Earth-616',
  home: 'Sent home',
  erased: 'Erased',
  back: 'Returned to the past',
  gone: 'Destroyed',
  unknown: 'Fate unknown',
};
