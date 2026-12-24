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
  const { matches } = matcher(byId('pq').value);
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
    ...EARTH_ORDER.map((id) => earths.find((earth) => earth.id == id))
      .filter(Boolean)
      .map((earth) => [earth.name, people(earth.characters)]),
    ['The TVA, outside time', people(characters.filter((c) => c.earth == 'tva'))],
    ['Infinity Stones', characters.filter((c) => c.stone && isMatch(c)).map(characterButton)],
  ].filter(([, buttons]) => buttons.length);

  byId('pl').replaceChildren(
    ...sections.flatMap(([title, buttons]) => {
      const box = element('div');
      box.append(...buttons);
      return [element('h2', { text: title }), box];
    }),
  );
  if (!sections.length)
    byId('pl').append(
      element('p', { text: 'Nobody matches. Try a character, a real name or a team.' }),
    );
  renderCastFooter();
}

function groupButton({ name, members }) {
  const button = keyFor(members);
  button.append(name, element('small', { text: members.length }));
  return button;
}

function characterButton({ id, name, color }) {
  const button = keyFor([id]);
  const swatch = element('i');
  swatch.style.background = color;
  button.append(swatch, name);
  return button;
}

function keyFor(ids) {
  const button = element('button');
  membersOf.set(button, ids);
  button.onclick = () => toggleCharacters(ids);
  return button;
}

export function renderCastFooter() {
  const count = state.followed.size;
  byId('pn').textContent = summary(count);
  byId('px').disabled = !count;
  byId('pm').hidden = count < 2;
  if (count > 1) {
    const shared = groupEvents(true).length;
    byId('pa').textContent = `All events · ${groupEvents(false).length}`;
    byId('pt').textContent = `Together · ${shared}`;
    byId('pt').disabled = !shared;
    byId('pa').setAttribute('aria-pressed', !state.onlyTogether);
    byId('pt').setAttribute('aria-pressed', state.onlyTogether);
  }
  for (const button of byId('pl').querySelectorAll('button'))
    button.setAttribute('aria-pressed', isWholeGroup(membersOf.get(button)));
}

function summary(count) {
  if (!count) return 'Everyone';
  if (count == 1) {
    const [id] = state.followed;
    return characters.find((c) => c.id == id).name;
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
  byId('px').onclick = followNobody;
  byId('clr').onclick = () => {
    followNobody();
    byId('who').focus();
  };
  byId('pd').onclick = () => {
    clack();
    openCastList(false);
    byId('who').focus();
  };
  byId('pa').onclick = stepThrough(false);
  byId('pt').onclick = stepThrough(true);
  byId('pq').oninput = renderCastList;
  byId('pq').onkeydown = (e) => {
    if (e.key == 'Enter') byId('pl').querySelector('button')?.click();
  };
}
