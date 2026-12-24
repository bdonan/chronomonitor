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
  if (byId('idx').hidden) return;
  const { empty, matches } = matcher(byId('q').value);
  const list = byId('rows');
  byId('ph').hidden = !empty;
  if (empty) {
    const own = withHeistStops(eventsOnEarth(earthIdOf(state.selected)));
    list.replaceChildren(...own.map((event) => eventRow(event, event.title)));
    const open = list.querySelector('[aria-current]');
    if (open) list.scrollTop = open.offsetTop - list.offsetTop - 90;
    return;
  }
  list.replaceChildren(...searchResults(matches));
  if (!list.children.length)
    list.append(element('p', { text: 'Nothing matches. Try a film, a character or a year.' }));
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
    .map((c) => row('Who', swatch(c.color), c.name, 'On the full map', openOnFullMap(c.id)));
  const hidden = data.events
    .filter((event) => !eventById[event.id] && (options.spoilers || !event.doomsday))
    .filter((event) => matches(eventWords(event)))
    .map((event) =>
      row(
        Math.floor(event.date),
        element('i'),
        event.film,
        `${event.title} · on the full map`,
        openOnFullMap(event.id),
      ),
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
  const world = realName == name ? tabName(earth) : `${realName} · ${tabName(earth)}`;
  return row('Who', swatch(character.color), name, stone ? 'Infinity Stone' : world, () =>
    followCharacter(character.id),
  );
}

function eventRow(event, detail) {
  const when = event.tva ? `${event.index + 1}.` : Math.floor(event.date);
  const mark = element('i', { className: markFor(event) });
  const button = row(when, mark, event.film, detail, () => {
    if (state.following && !hasFollowed(event)) setFollowed([]);
    showEvent(event, true);
  });
  if (event == state.selected) button.setAttribute('aria-current', 'true');
  return button;
}

const markFor = (event) => {
  if (event.heistStop) return 'heist';
  if (event.nexus) return 'nexus';
  if (event.creditsScene) return 'credits';
  return event.shownAfter ? 'early' : '';
};

const swatch = (color) => {
  const mark = element('u');
  mark.style.background = color;
  return mark;
};

function row(when, mark, main, detail, open) {
  const button = element('button');
  const text = element('span', { text: main });
  text.append(element('em', { text: detail }));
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
  byId('ph').append(...data.phases.map(phaseButton));
  byId('q').oninput = renderEventList;
  byId('q').onkeydown = (e) => {
    if (e.key == 'Enter') byId('rows').querySelector('button')?.click();
  };
}

function phaseButton(id, i) {
  const button = element('button', { text: i + 1 });
  const { film } = data.events.find((event) => event.id == id);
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
