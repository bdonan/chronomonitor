// Who has met whom: every event two characters share, and who links them if there's none
import { ownerId } from './status.js';
import { characterById, characters, events, heistStops, tvaStops } from './timeline.js';

// everyone who can be picked. Extra lines, like Steve in the past, belong to their owner
export const people = () =>
  characters.filter((character) => !character.stone && ownerId(character.id) === character.id);

// Who is really there. Someone who turns to dust elsewhere isn't at the snap in Wakanda
export const isAt = (id, event) => event.everyone.some((other) => ownerId(other) === id);

export const attendees = (event) => [
  ...new Set(event.everyone.filter((id) => !characterById[id].stone).map(ownerId)),
];

const everyEvent = () => [...events, ...heistStops, ...tvaStops];

// in date order. Most TVA stops have no date, so they go last
export const meetingsOf = (first, second) =>
  everyEvent()
    .filter((event) => isAt(first, event) && isAt(second, event))
    .sort((a, b) => (a.date ?? Infinity) - (b.date ?? Infinity) || a.at - b.at);

// everyone each character has shared an event with
function acquaintances() {
  const known = new Map(people().map(({ id }) => [id, new Set()]));
  for (const event of everyEvent()) {
    const there = attendees(event);
    for (const id of there)
      for (const other of there) if (other !== id) known.get(id).add(other);
  }
  return known;
}

// people both have met, the ones they've each seen most often first
export function mutualContacts(first, second) {
  const known = acquaintances();
  const strength = (id) =>
    Math.min(meetingsOf(id, first).length, meetingsOf(id, second).length);
  return [...known.get(first)]
    .filter((id) => known.get(second).has(id))
    .map((id) => ({ id, strength: strength(id) }))
    .sort((a, b) => b.strength - a.strength)
    .map(({ id }) => id);
}

// the shortest way from one to the other through people who have met: [first, …, second]
export function shortestChain(first, second) {
  const known = acquaintances();
  const cameFrom = new Map([[first, null]]);
  const queue = [first];
  while (queue.length && !cameFrom.has(second)) {
    const id = queue.shift();
    for (const next of known.get(id))
      if (!cameFrom.has(next)) {
        cameFrom.set(next, id);
        queue.push(next);
      }
  }
  if (!cameFrom.has(second)) return [];
  const chain = [];
  for (let id = second; id; id = cameFrom.get(id)) chain.unshift(id);
  return chain;
}
