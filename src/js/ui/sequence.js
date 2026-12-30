// Which events Previous and Next step through
import { KEY } from '../model/key-events.js';
import { isAt } from '../model/meetings.js';
import { eventsFor } from '../model/status.js';
import { characterById, eventById, events, heistStops, tvaStops } from '../model/timeline.js';
import { state } from '../state.js';
import { hasFollowed } from '../view/emphasis.js';
import { byId } from './dom.js';
import { showEvent } from './show-event.js';

const onSameEarth = () =>
  events.filter((event) => event.earthIndex === state.selected.earthIndex);

// an Earth with a single event steps through every timeline instead
export const isLoneEvent = () =>
  !state.following && !state.selected.tva && onSameEarth().length < 2;

export function currentList() {
  if (state.followed.size > 1) return groupEvents(state.onlyTogether);
  if (state.following) return eventsFor(characterById[state.following]);
  if (state.selected.tva) return tvaStops;
  const list = isLoneEvent() ? [...events] : onSameEarth();
  return list.sort((a, b) => a.at - b.at);
}

// TVA stops have no date, so they go last. The one Steve and Thor visit does have one
const isUndated = (event) => (event.tva && !event.date ? 1 : 0);

export function groupEvents(sharedOnly) {
  const followed = [...state.followed];
  const theirs = new Set(followed.flatMap((id) => eventsFor(characterById[id])));
  // the snap is part of everyone's story who turned to dust, wherever they were
  const isShared = (event) => followed.filter((id) => isAt(id, event)).length > 1;
  return [...theirs]
    .filter((event) => !sharedOnly || isShared(event))
    .sort((a, b) => isUndated(a) - isUndated(b) || a.at - b.at);
}

// the time heist's stops come right after the heist, if whoever is followed makes them
export function withHeistStops(list) {
  const index = list.indexOf(eventById[KEY.heist]);
  if (index < 0) return list;
  const isTheirs = (stop) => {
    if (!state.following) return true;
    if (!state.onlyTogether) return hasFollowed(stop);
    return stop.everyone.filter((id) => state.followed.has(id)).length > 1;
  };
  return [
    ...list.slice(0, index + 1),
    ...heistStops.filter(isTheirs),
    ...list.slice(index + 1),
  ];
}

export const currentSequence = () => withHeistStops(currentList());

// the next stop in either direction, also when the open event isn't on the list
export function neighbor(direction) {
  const list = currentSequence();
  const index = list.indexOf(state.selected);
  if (index >= 0) return list[index + direction];
  return direction > 0
    ? list.find((event) => event.at > state.selected.at)
    : list.findLast((event) => event.at < state.selected.at);
}

function step(direction) {
  state.isStepping = true;
  showEvent(neighbor(direction) || state.selected, true);
  state.isStepping = false;
}

export function initSequence() {
  byId('previous-event').onclick = () => step(-1);
  byId('next-event').onclick = () => step(1);
}
