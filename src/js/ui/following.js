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
    ({ members }) => members.length == state.followed.size && isWholeGroup(members),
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
  byId('who').querySelector('span').textContent = label;
  byId('who').setAttribute(
    'aria-label',
    state.following ? `Following ${label}. Change` : 'Find an event or character',
  );
  byId('clr').hidden = !state.following;
  if (!byId('pick').hidden) renderCastFooter();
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

const FINE = ['Alive', 'Held', 'Visiting'];

// a group's card counts how everyone in it is doing at the open event
export function showGroupStatus(event) {
  const counts = {};
  let present = 0;
  for (const id of state.followed) {
    const character = characterById[id];
    const attends = event.everyone.includes(id);
    if (event.tva && !attends) continue;
    if (!event.tva && character.from > nameTime(event) + 0.05) continue;
    // someone who isn't on this stop of the heist is still back in 2023
    const { label } = statusOf(
      character,
      event.heistStop && !attends ? eventById[KEY.heist] : event,
    );
    present++;
    counts[label] = (counts[label] || 0) + 1;
  }
  const alive = (counts.Alive || 0) + (counts.Visiting || 0);
  byId('stat').textContent = groupStatusText(present, alive, counts.Held || 0);
  byId('stat').className = present ? '' : 'away';

  const others = Object.entries(counts)
    .filter(([label]) => !FINE.includes(label))
    .map(([label, count]) => `${count} ${label.toLowerCase()}`);
  const when = event.heistStop ? 2023 : Math.floor(event.date);
  byId('grp').textContent = others.length
    ? `${groupName()}, ${event.tva ? 'at the TVA' : `as of ${when}`}: ${others.join(', ')}.`
    : '';

  const colors = [...state.followed].map((id) => characterById[id].color);
  const stripes = colors.map((color, i) => {
    const percent = (n) => `${(n / colors.length) * 100}%`;
    return `${color} ${percent(i)} ${percent(i + 1)}`;
  });
  byId('tone').style.background = `linear-gradient(${stripes.join()})`;
}

function groupStatusText(present, alive, held) {
  if (!present) return 'Not here yet';
  if (held && !alive) return `${held} of ${present} held`;
  if (alive < present) return `${alive} of ${present} alive`;
  return ['', 'Alive', 'Both alive'][present] || `All ${present} alive`;
}
