// Looks for mistakes in /data: misspelled ids and fields, missing text, dates that don't
// make sense. Run it with "npm run check". It also runs on every pull request.
import { KEY } from '../src/js/model/key-events.js';
import { readData } from './read-data.js';

const FIELDS = {
  event: {
    required: ['id', 'film', 'title', 'date', 'cast', 'text'],
    optional: [
      'lasts',
      'major',
      'doomsday',
      'creditsScene',
      'shownAfter',
      'nexus',
      'stones',
      'erasedCast',
      'variantsHere',
      'castStatus',
      'links',
      'linksShownFor',
      'linksAlwaysShown',
      'journey',
      'withoutSpoilers',
    ],
  },
  character: {
    required: ['id', 'name', 'color'],
    optional: [
      'heroName',
      'alsoKnownAs',
      'from',
      'to',
      'lane',
      'gaps',
      'ending',
      'names',
      'moves',
      'variant',
      'doomsday',
      'keepInMajorView',
      'keepStart',
      'partOf',
      'joinsAfter',
      'withoutSpoilers',
    ],
  },
};
const ENDINGS = ['died', 'erased', 'left', 'over', 'home'];
const GAPS = ['blip', 'frozen', 'quantum', 'captive', 'past', 'unknown'];
const NEXUS = ['branch', 'cross', 'end', 'merge', 'one'];

const data = readData();
const problems = [...data.problems];

const eventIds = new Set(data.events.map(({ item }) => item.id));
const stopIds = new Set([...data.tvaStops, ...data.heistStops].map((stop) => stop.id));
const characterIds = new Set(data.characters.map(({ item }) => item.id));
const stoneIds = new Set(data.stones.map((stone) => stone.id));
const earthIds = new Set(data.earths.map((earth) => earth.id));

// ----- small helpers
const isDate = (value) => typeof value === 'number' && value >= 1900 && value <= 2032;
const suggest = (id, known) => {
  const near = [...known]
    .filter((other) => other.includes(id) || id.includes(other))
    .slice(0, 3);
  return near.length ? ` Did you mean ${near.join(' or ')}?` : '';
};
const checkIds = (where, ids, known, kind) => {
  for (const id of ids || [])
    if (!known.has(id))
      problems.push(`${where}: there's no ${kind} with the id "${id}".${suggest(id, known)}`);
};
const checkFields = (where, item, { required, optional }) => {
  for (const field of required)
    if (item[field] == null || item[field] === '')
      problems.push(`${where}: "${field}" is missing.`);
  for (const field of Object.keys(item))
    if (!required.includes(field) && !optional.includes(field))
      problems.push(
        `${where}: "${field}" isn't a field the map knows. Check the spelling, or see CONTRIBUTING.md.`,
      );
};
const checkUnique = (kind, ids) => {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) problems.push(`Two ${kind} share the id "${id}". Ids must be unique.`);
    seen.add(id);
  }
};

// ----- events
checkUnique('events or stops', [
  ...data.events.map(({ item }) => item.id),
  ...data.tvaStops.map((stop) => stop.id),
  ...data.heistStops.map((stop) => stop.id),
]);
for (const { item: event, file } of data.events) {
  const where = `${file}, "${event.title || event.id}"`;
  checkFields(where, event, FIELDS.event);
  if (event.date != null && !isDate(event.date))
    problems.push(`${where}: the date should be a number like 2012.5, from 1900 to 2032.`);
  if (event.cast && !event.cast.length)
    problems.push(`${where}: an event needs at least one character in "cast".`);
  checkIds(where, event.cast, characterIds, 'character');
  checkIds(where, event.erasedCast, characterIds, 'character');
  checkIds(where, event.variantsHere, characterIds, 'character');
  checkIds(where, event.linksShownFor, characterIds, 'character');
  checkIds(where, Object.keys(event.castStatus || {}), characterIds, 'character');
  checkIds(where, event.withoutSpoilers?.cast, characterIds, 'character');
  checkIds(where, event.stones, stoneIds, 'Infinity Stone');
  for (const link of [...(event.links || []), ...(event.withoutSpoilers?.links || [])]) {
    checkIds(where, [link.earth], earthIds, 'Earth');
    if (!isDate(link.date)) problems.push(`${where}: a link needs a date like 1949.3.`);
  }
  if (event.nexus && !NEXUS.includes(event.nexus.kind))
    problems.push(`${where}: the nexus kind should be one of ${NEXUS.join(', ')}.`);
  if (event.nexus && typeof event.nexus.shape !== 'number')
    problems.push(`${where}: a nexus event needs a "shape", any whole number.`);
  if (event.doomsday && event.withoutSpoilers)
    problems.push(`${where}: a "doomsday" event is hidden, so "withoutSpoilers" does nothing.`);
}
for (const file of new Set(data.events.map((e) => e.file))) {
  const list = data.events.filter((e) => e.file === file);
  const dates = list.map((e) => e.item.date);
  const wrong = dates.findIndex((date, i) => i && date < dates[i - 1]);
  if (wrong > 0)
    problems.push(
      `${file}: events should be in date order. ${dates[wrong]} comes after ${dates[wrong - 1]}.`,
    );
  if (!list.some(({ item }) => item.major))
    problems.push(`${file}: needs at least one event marked "major": true.`);
}

// ----- characters
const dateOf = (id) => data.events.find(({ item }) => item.id === id)?.item.date;
const blip = { from: dateOf(KEY.snap), to: dateOf(KEY.blipReturn) };
checkUnique('characters', [...data.characters.map(({ item }) => item.id), ...stoneIds]);
const appearing = new Set([
  ...data.events.flatMap(({ item }) => [...(item.cast || []), ...(item.erasedCast || [])]),
  ...data.tvaStops.flatMap((stop) => stop.cast),
]);
for (const { item: character, file } of data.characters) {
  const where = `${file}, "${character.name || character.id}"`;
  checkFields(where, character, FIELDS.character);
  if (!/^#[0-9a-f]{6}$/i.test(character.color || ''))
    problems.push(`${where}: the color should look like "#5b9bff".`);
  if (!appearing.has(character.id))
    problems.push(`${where}: isn't in any event, so there's nothing to draw.`);
  if (character.ending && !ENDINGS.includes(character.ending))
    problems.push(`${where}: the ending should be one of ${ENDINGS.join(', ')}.`);
  for (const gap of character.gaps || []) {
    if (!GAPS.includes(gap.kind))
      problems.push(`${where}: a gap's kind should be one of ${GAPS.join(', ')}.`);
    if (!isDate(gap.from) || !isDate(gap.to) || gap.from >= gap.to)
      problems.push(`${where}: a gap needs a "from" date that's before its "to" date.`);
    if (gap.kind === 'blip' && (gap.from !== blip.from || gap.to !== blip.to))
      problems.push(`${where}: the blip goes from ${blip.from} to ${blip.to}.`);
  }
  const moves = [...(character.moves || []), ...(character.withoutSpoilers?.moves || [])];
  checkIds(
    where,
    moves.map((move) => move.earth),
    earthIds,
    'Earth',
  );
  if (character.partOf) checkIds(where, [character.partOf], characterIds, 'character');
  if (file.endsWith('/tva.json')) continue;
  if (!isDate(character.from) || !isDate(character.to) || character.from >= character.to)
    problems.push(`${where}: needs a "from" date that's before its "to" date.`);
}

// ----- everything that points at events and characters
const allEvents = new Set([...eventIds, ...stopIds]);
checkIds('data/groups.json, phases', data.groups.phases, eventIds, 'event');
for (const group of [...data.groups.teams, ...data.groups.filmSeries])
  checkIds(
    `data/groups.json, "${group.name}"`,
    group.members,
    new Set([...characterIds, ...stoneIds]),
    'character',
  );
for (const stone of data.stones)
  for (const step of stone.path) {
    const where = `data/infinity-stones.json, "${stone.name}"`;
    if (step.event) checkIds(where, [step.event], eventIds, 'event');
    if (step.holder) checkIds(where, [step.holder], characterIds, 'character');
  }
for (const stop of data.tvaStops)
  checkIds(`data/tva-stops.json, "${stop.title}"`, stop.cast, characterIds, 'character');
for (const stop of data.heistStops) {
  const where = `data/time-heist-stops.json, "${stop.title}"`;
  checkIds(where, stop.cast, characterIds, 'character');
  checkIds(where, stop.stones, stoneIds, 'Infinity Stone');
  if (stop.beside) checkIds(where, [stop.beside], eventIds, 'event');
}
checkIds('src/js/model/key-events.js', Object.values(KEY).flat(), allEvents, 'event');

if (problems.length) {
  console.error(`${problems.length} to fix:\n`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else
  console.log(
    `Data looks good: ${data.events.length} events and ${data.characters.length} characters on ${data.earths.length} Earths.`,
  );
