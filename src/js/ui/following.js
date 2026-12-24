// Who is followed: nobody, one character, or a group
import { KEY } from '../model/key-events.js';
import { eventsFor, nameTime, statusOf } from '../model/status.js';
import { characterById, eventById, filmSeries, teams } from '../model/timeline.js';
import { state } from '../state.js';
import { renderCastFooter } from './cast-list.js';
import { byId } from './dom.js';
import { currentSequence, groupEvents, withHeistStops } from './sequence.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

export const isWholeGroup = (ids) =>
  ids.length > 0 && ids.every((id) => state.followed.has(id));

export const groupName = () => {
  const group = [...teams, ...filmSeries].find(
    ({ members }) => members.length === state.followed.size && isWholeGroup(members),
  );
  return group ? group.name : `${state.followed.size} characters`;
};

export function setFollowed(ids) {
  state.followed = new Set(ids.filter((id) => characterById[id]));
  const [first = ''] = state.followed;
  state.following = state.followed.size > 1 ? '*' : first;
  if (state.followed.size < 2) state.onlyTogether = false;

  let label = 'Find';
  if (state.following)
    label = state.followed.size > 1 ? groupName() : characterById[first].name;
  byId('find-label').textContent = label;
  byId('find-button').setAttribute(
    'aria-label',
    state.following ? `Following ${label}. Change` : 'Find an event or character',
  );
  byId('stop-following').hidden = !state.following;
  if (!byId('cast-panel').hidden) renderCastFooter();
}

export function followCharacter(id) {
  setFollowed(id ? [id] : []);
  if (!id) return showEvent(state.selected);
  const theirs = withHeistStops(eventsFor(characterById[id]));
  showEvent(
    theirs.includes(state.selected) ? state.selected : characterById[id].events[0],
    true,
  );
}

export function toggleCharacters(ids) {
  clack();
  const next = new Set(state.followed);
  const remove = isWholeGroup(ids);
  for (const id of ids)
    if (remove) next.delete(id);
    else next.add(id);
  state.onlyTogether = false;
  setFollowed([...next]);
  showFirstShared();
}

// land on the first event they share, then Next takes over
export function showFirstShared() {
  if (!state.following) return showEvent(state.selected);
  const list = currentSequence();
  const shared = state.followed.size > 1 ? groupEvents(true) : list;
  if (list.includes(state.selected) && shared.includes(state.selected))
    return showEvent(state.selected, true);
  showEvent(shared[0] || list[0] || state.selected, true);
}

// look: 'bad', 'away' or '' for the normal one, see model/status.js
export function setStatusLook(look) {
  byId('character-status').className = look ? `status status--${look}` : 'status';
}

const FINE = ['Alive', 'Held', 'Visiting'];

// a group's card counts how everyone in it is doing at the open event
export function showGroupStatus(event) {
  const { present, counts } = countStatuses(event);
  const { Alive = 0, Visiting = 0, Held = 0 } = counts;
  byId('character-status').textContent = groupStatusText(present, Alive + Visiting, Held);
  setStatusLook(present ? '' : 'away');
  byId('group-status').textContent = othersText(event, counts);
  byId('character-color').style.background = stripes(
    [...state.followed].map((id) => characterById[id].color),
  );
}

// how many are in the story by now, and how many have each status
function countStatuses(event) {
  const counts = {};
  let present = 0;
  for (const id of state.followed) {
    const character = characterById[id];
    const attends = event.everyone.includes(id);
    const isPresent = event.tva ? attends : character.from <= nameTime(event) + 0.05;
    if (!isPresent) continue;
    // someone who isn't on this stop of the heist is still back in 2023
    const moment = event.heistStop && !attends ? eventById[KEY.heist] : event;
    const { label } = statusOf(character, moment);
    present++;
    counts[label] = (counts[label] || 0) + 1;
  }
  return { present, counts };
}

// "Avengers, as of 2018: 3 snapped away, 1 deceased."
function othersText(event, counts) {
  const others = Object.entries(counts)
    .filter(([label]) => !FINE.includes(label))
    .map(([label, count]) => `${count} ${label.toLowerCase()}`);
  if (!others.length) return '';
  const when = event.heistStop ? 2023 : Math.floor(event.date);
  const moment = event.tva ? 'at the TVA' : `as of ${when}`;
  return `${groupName()}, ${moment}: ${others.join(', ')}.`;
}

// one equal stripe for each color
function stripes(colors) {
  const percent = (position) => `${(position / colors.length) * 100}%`;
  const parts = colors.map((color, i) => `${color} ${percent(i)} ${percent(i + 1)}`);
  return `linear-gradient(${parts.join()})`;
}

function groupStatusText(present, alive, held) {
  if (!present) return 'Not here yet';
  if (held && !alive) return `${held} of ${present} held`;
  if (alive < present) return `${alive} of ${present} alive`;
  return ['', 'Alive', 'Both alive'][present] || `All ${present} alive`;
}
