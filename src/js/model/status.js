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

export function statusOf(character, event) {
  const part = partAt(character, event);
  if (part) character = part;
  const special = event.castStatus?.[character.id] || event.status;
  if (special) return status(special);
  if (event.tva) return status('Outside time');
  if (event.heistStop) return status('Visiting', `In ${Math.floor(event.date)}, from 2023`);

  const now = unitsAt(event.date + 0.012) + event.hold;
  if (character.stone) {
    const step = character.path.filter((p) => p.at <= now).pop();
    if (!step?.holder) return status('Destroyed');
    return status(step.held ? 'Held' : 'Hidden', step.where);
  }
  const last = character.mapEvents.at(-1);
  if (last && (event == last || last.at < event.at)) {
    if (character.ending == 'died') return status('Deceased');
    if (character.ending == 'left') return status('In the past');
    if (character.ending == 'home') return status('Sent home');
  }
  if (character.ending == 'erased' && (now >= character.to || event.id == KEY.sentinelsWin))
    return status('Erased');
  const gap = character.gaps.find((g) => now >= g.from && now < g.to);
  if (gap) return status(GAP_LABELS[gap.kind] || 'Unknown');
  const lostTrack =
    event == last &&
    character.ending == 'unknown' &&
    character.to <= now + 0.05 &&
    character.to < unitsAt(LAST_YEAR) - 0.01;
  return status(lostTrack ? 'Unknown' : 'Alive');
}

export const nameAt = (character, at) =>
  character.names
    ? character.names.filter((n) => n.from <= at + 1e-6).pop().name
    : character.name;

// the moment to use for names. TVA stops come after everything, unless they have a date
export const nameTime = (event) => {
  if (event.tva) return event.date ? event.at : 1e9;
  return event.heistStop ? eventById[KEY.heist].at : event.at;
};

// Some people have more than one line, like Steve after he goes back in time. The extra
// lines say who they are "partOf", and following that person includes them.
export const ownerId = (id) => characterById[id]?.partOf || id;
const partsOf = (character) => characters.filter((c) => c.partOf == character.id);
const partAt = (character, event) =>
  partsOf(character).find((part) => event.everyone.includes(part.id));

const isSnapped = (c) => c.blipped && !c.events.some((e) => e.at == eventById[KEY.snap].at);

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
