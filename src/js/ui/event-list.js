// The Events tab of the Find panel: search, phases and the list
import { data } from '../data.js';
import {
  characters,
  eventById,
  events,
  heistStops,
  hiddenCharacters,
  tvaStops,
} from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { matcher } from '../util.js';
import { isLandscapePhone, isNarrow } from '../view/camera.js';
import { hasFollowed } from '../view/emphasis.js';
import { byId, element } from './dom.js';
import { earthIdOf, eventsOnEarth, tabName } from './earth-tabs.js';
import { openEventList } from './finder.js';
import { followCharacter, setFollowed } from './following.js';
import { rebuild } from './menu.js';
import { withHeistStops } from './sequence.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

export function renderEventList() {
  if (byId('event-panel').hidden) return;
  const { empty, matches } = matcher(byId('event-search').value);
  const list = byId('event-list');
  byId('phases').hidden = !empty;
  if (empty) {
    const own = withHeistStops(eventsOnEarth(earthIdOf(state.selected)));
    list.replaceChildren(...own.map((event) => eventRow(event, event.title)));
    const open = list.querySelector('[aria-current]');
    if (open) list.scrollTop = open.offsetTop - list.offsetTop - 90;
    return;
  }
  list.replaceChildren(...searchResults(matches));
  if (!list.children.length)
    list.append(
      element('p', {
        text: 'Nothing matches. Try a film, a character or a year.',
        className: 'panel__empty',
      }),
    );
  list.scrollTop = 0;
}

function searchResults(matches) {
  const byDate = [...events].sort((a, b) => a.date - b.date);
  const isMatch = (character) => !character.partOf && matches(characterWords(character));
  return [
    ...characters.filter(isMatch).map(characterRow),
    ...(options.majorOnly ? resultsOnFullMap(matches) : []),
    ...[...byDate, ...tvaStops, ...heistStops]
      .filter((event) => matches(eventWords(event)))
      .map((event) => eventRow(event, `${event.title} · ${tabName(earthIdOf(event))}`)),
  ];
}

// what "Major events only" is hiding. Choosing one goes back to the full map
function resultsOnFullMap(matches) {
  const openOnFullMap = (id) => () => rebuild({ majorOnly: false, go: id, fly: true });
  const people = hiddenCharacters
    .filter((character) => matches(characterWords(character)))
    .map(({ id, name, color }) =>
      listRow({
        when: 'Who',
        mark: swatch(color),
        title: name,
        detail: 'On the full map',
        open: openOnFullMap(id),
      }),
    );
  const hidden = data.events
    .filter((event) => !eventById[event.id] && (options.spoilers || !event.doomsday))
    .filter((event) => matches(eventWords(event)))
    .map((event) =>
      listRow({
        when: Math.floor(event.date),
        mark: eventMark(''),
        title: event.film,
        detail: `${event.title} · on the full map`,
        open: openOnFullMap(event.id),
      }),
    );
  return [...people, ...hidden];
}

const characterWords = ({ name, realName, alsoKnownAs = '' }) =>
  `${name} ${realName} ${alsoKnownAs}`;

function eventWords(event) {
  const words = [event.film, event.title, event.tva ? 'tva' : Math.floor(event.date)];
  if (event.heistStop) words.push('time heist');
  if (event.creditsScene || event.shownAfter) words.push('post credits scene');
  if (event.shownAfter) words.push('shown early', event.shownAfter);
  return words.join(' ');
}

function characterRow(character) {
  const { name, realName, stone, earth } = character;
  const world = realName === name ? tabName(earth) : `${realName} · ${tabName(earth)}`;
  return listRow({
    when: 'Who',
    mark: swatch(character.color),
    title: name,
    detail: stone ? 'Infinity Stone' : world,
    open: () => followCharacter(character.id),
  });
}

function eventRow(event, detail) {
  const button = listRow({
    when: event.tva ? `${event.index + 1}.` : Math.floor(event.date),
    mark: eventMark(markFor(event)),
    title: event.film,
    detail,
    open: () => {
      if (state.following && !hasFollowed(event)) setFollowed([]);
      showEvent(event, true);
    },
  });
  if (event === state.selected) button.setAttribute('aria-current', 'true');
  return button;
}

const markFor = (event) => {
  if (event.heistStop) return 'heist';
  if (event.nexus) return 'nexus';
  if (event.creditsScene) return 'credits';
  return event.shownAfter ? 'early' : '';
};

const eventMark = (kind) =>
  element('span', {
    className: kind ? `event-row__mark event-row__mark--${kind}` : 'event-row__mark',
  });

const swatch = (color) => {
  const mark = element('span', { className: 'event-row__color' });
  mark.style.background = color;
  return mark;
};

function listRow({ when, mark, title, detail, open }) {
  const button = element('button', { className: 'event-row' });
  const text = element('span', { text: title });
  text.append(element('span', { text: detail, className: 'event-row__detail' }));
  button.append(element('span', { text: when }), mark, text);
  button.onclick = () => {
    clack();
    closeOnPhone();
    open();
  };
  return button;
}

// on a phone the panel covers the map, so choosing something closes it
const closeOnPhone = () => {
  if (isNarrow() || isLandscapePhone()) openEventList(false);
};

export function initEventList() {
  byId('phases').append(...data.phases.map(phaseButton));
  byId('event-search').oninput = renderEventList;
  byId('event-search').onkeydown = (e) => {
    if (e.key === 'Enter') byId('event-list').querySelector('button')?.click();
  };
}

function phaseButton(id, i) {
  const button = element('button', { text: i + 1, className: 'phases__key' });
  const { film } = data.events.find((event) => event.id === id);
  button.setAttribute('aria-label', `Phase ${i + 1}, starts at ${film}`);
  button.onclick = () => {
    clack();
    closeOnPhone();
    if (state.following) setFollowed([]);
    if (eventById[id]) showEvent(eventById[id], true);
    else rebuild({ majorOnly: false, go: id, fly: true });
  };
  return button;
}
