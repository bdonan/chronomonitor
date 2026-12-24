// The Cast tab of the Find panel: teams, film series and characters
import { characters, earths, filmSeries, teams } from '../model/timeline.js';
import { state } from '../state.js';
import { matcher } from '../util.js';
import { byId, element } from './dom.js';
import { openCastList } from './finder.js';
import {
  groupName,
  isWholeGroup,
  setFollowed,
  showFirstShared,
  toggleCharacters,
} from './following.js';
import { groupEvents } from './sequence.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

// Earth-616 first, then the rest in the order people are likely to look for them
const EARTH_ORDER = [
  '616',
  '10005',
  '10005-erased',
  '828',
  '838',
  '96283',
  '120703',
  '1127',
  'battleworld',
];

// which characters each key follows
const membersOf = new WeakMap();

export function renderCastList() {
  const { matches } = matcher(byId('cast-search').value);
  const isMatch = ({ name, realName, alsoKnownAs = '' }) =>
    matches(`${name} ${realName} ${alsoKnownAs}`);
  const groups = (list) => list.filter(({ name }) => matches(name)).map(groupButton);
  const people = (list) =>
    list
      .filter((character) => !character.partOf && isMatch(character))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(characterButton);

  const sections = [
    ['Teams', groups(teams)],
    ['Film series', groups(filmSeries)],
    ...EARTH_ORDER.map((id) => earths.find((earth) => earth.id === id))
      .filter(Boolean)
      .map((earth) => [earth.name, people(earth.characters)]),
    [
      'The TVA, outside time',
      people(characters.filter((character) => character.earth === 'tva')),
    ],
    [
      'Infinity Stones',
      characters
        .filter((character) => character.stone && isMatch(character))
        .map(characterButton),
    ],
  ].filter(([, buttons]) => buttons.length);

  byId('cast-list').replaceChildren(
    ...sections.flatMap(([title, buttons]) => {
      const box = element('div', { className: 'cast-list__group' });
      box.append(...buttons);
      return [element('h2', { text: title, className: 'cast-list__title' }), box];
    }),
  );
  if (!sections.length)
    byId('cast-list').append(
      element('p', {
        text: 'Nobody matches. Try a character, a real name or a team.',
        className: 'panel__empty',
      }),
    );
  renderCastFooter();
}

function groupButton({ name, members }) {
  const button = keyFor(members);
  button.append(name, element('small', { text: members.length, className: 'cast-key__count' }));
  return button;
}

function characterButton({ id, name, color }) {
  const button = keyFor([id]);
  const swatch = element('span', { className: 'cast-key__color' });
  swatch.style.background = color;
  button.append(swatch, name);
  return button;
}

function keyFor(ids) {
  const button = element('button', { className: 'cast-key' });
  membersOf.set(button, ids);
  button.onclick = () => toggleCharacters(ids);
  return button;
}

export function renderCastFooter() {
  const count = state.followed.size;
  byId('followed-summary').textContent = summary(count);
  byId('clear-followed').disabled = !count;
  byId('event-scope').hidden = count < 2;
  if (count > 1) {
    const shared = groupEvents(true).length;
    byId('all-events').textContent = `All events · ${groupEvents(false).length}`;
    byId('shared-events').textContent = `Together · ${shared}`;
    byId('shared-events').disabled = !shared;
    byId('all-events').setAttribute('aria-pressed', !state.onlyTogether);
    byId('shared-events').setAttribute('aria-pressed', state.onlyTogether);
  }
  for (const button of byId('cast-list').querySelectorAll('button'))
    button.setAttribute('aria-pressed', isWholeGroup(membersOf.get(button)));
}

function summary(count) {
  if (!count) return 'Everyone';
  if (count === 1) {
    const [id] = state.followed;
    return characters.find((character) => character.id === id).name;
  }
  const name = groupName();
  return name.endsWith('characters') ? name : `${name}, ${count}`;
}

export function initCastList() {
  const followNobody = () => {
    clack();
    setFollowed([]);
    showEvent(state.selected);
  };
  const stepThrough = (onlyTogether) => () => {
    clack();
    state.onlyTogether = onlyTogether;
    renderCastFooter();
    showFirstShared();
  };
  byId('clear-followed').onclick = followNobody;
  byId('stop-following').onclick = () => {
    followNobody();
    byId('find-button').focus();
  };
  byId('cast-done').onclick = () => {
    clack();
    openCastList(false);
    byId('find-button').focus();
  };
  byId('all-events').onclick = stepThrough(false);
  byId('shared-events').onclick = stepThrough(true);
  byId('cast-search').oninput = renderCastList;
  byId('cast-search').onkeydown = (e) => {
    if (e.key === 'Enter') byId('cast-list').querySelector('button')?.click();
  };
}
