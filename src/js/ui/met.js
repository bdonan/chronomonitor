// The Met? tab of the Find panel: pick two characters and see every event they share
import {
  attendees,
  meetingsOf,
  mutualContacts,
  people,
  shortestChain,
} from '../model/meetings.js';
import { characterById } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { matcher, plainText } from '../util.js';
import { isLandscapePhone, isNarrow } from '../view/camera.js';
import { byId, element } from './dom.js';
import { tabName } from './earth-tabs.js';
import { closeFinder } from './finder.js';
import { setFollowed } from './following.js';
import { copyLinkFrom, pairLink } from './links.js';
import { drawStrands } from './met-strands.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

const SLOTS = ['met-first', 'met-second'];
const CROWD = 8; // with this many there, two people may never have spoken
const MOST_CONTACTS = 5;

let pair = ['tony', 'peter'];
let picking = -1; // which slot is being filled, -1 for neither

// ----- choosing who
export function choosePair(ids) {
  pair = [...ids];
  picking = -1;
}

// start with whoever is being followed
export function usePairFollowed() {
  const followed = [...state.followed].filter((id) => !characterById[id].stone);
  if (followed.length === 2) choosePair(followed);
  else if (followed.length === 1 && !pair.includes(followed[0]))
    choosePair([followed[0], pair[1]]);
}

// "Major events only" and the spoiler choice can both hide someone
function replaceHidden() {
  const everyone = people().map(({ id }) => id);
  pair.forEach((id, i) => {
    if (!everyone.includes(id)) pair[i] = everyone.find((other) => !pair.includes(other));
  });
}

export function renderMet() {
  replaceHidden();
  SLOTS.forEach(fillSlot);
  const isPicking = picking >= 0;
  byId('met-picker').hidden = !isPicking;
  byId('met-result').hidden = isPicking;
  byId('met-footer').hidden = isPicking;
  if (isPicking) renderPicker();
  else renderResult();
}

function fillSlot(slot, i) {
  const { name, color, earth } = characterById[pair[i]];
  const text = element('span', { text: name, className: 'met-slot__name' });
  text.append(element('small', { text: tabName(earth), className: 'met-slot__earth' }));
  byId(slot).replaceChildren(swatch(color), text);
  byId(slot).setAttribute('aria-label', `${name}, ${tabName(earth)}. Change`);
  byId(slot).setAttribute('aria-expanded', picking === i);
}

// a name that starts with what was typed goes first: "thor" is Thor, then Mighty Thor
function renderPicker() {
  const query = byId('met-search').value;
  const typed = plainText(query);
  const { matches } = matcher(query);
  const rank = ({ name, earth }) =>
    (plainText(name) === typed ? 0 : 4) +
    (plainText(name).startsWith(typed) ? 0 : 2) +
    (earth === '616' ? 0 : 1);
  const found = people()
    .filter(({ id }) => id !== pair[1 - picking])
    .filter(({ name, realName, alsoKnownAs = '' }) =>
      matches(`${name} ${realName} ${alsoKnownAs}`),
    )
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  byId('met-people').replaceChildren(...found.map(personRow));
  if (!found.length)
    byId('met-people').append(note('Nobody matches. Try a hero or a real name.'));
  byId('met-people').scrollTop = 0;
}

function personRow({ id, name, realName, color, earth }) {
  const detail = realName === name ? tabName(earth) : `${realName} · ${tabName(earth)}`;
  return listRow([swatch(color)], name, detail, () => {
    const slot = SLOTS[picking];
    choosePair(pair.map((other, i) => (i === picking ? id : other)));
    renderMet();
    byId(slot).focus();
  });
}

// Escape goes back to the answer first. Says whether there was anything to go back from
export function stopPicking() {
  if (picking < 0) return false;
  const slot = SLOTS[picking];
  picking = -1;
  renderMet();
  byId(slot).focus();
  return true;
}

// ----- the answer
function renderResult() {
  const meetings = meetingsOf(...pair);
  const [first, second] = pair.map((id) => characterById[id]);
  byId('met-show').disabled = !meetings.length;
  byId('met-answer').textContent = meetings.length
    ? `${times(meetings.length)} on record`
    : 'Not on record';
  byId('met-text').textContent = meetings.length
    ? firstMeeting(meetings[0])
    : `No ${options.majorOnly ? 'major event' : 'event on the map'} has both ${first.name} and ${second.name}.`;
  byId('met-stamp').textContent = meetings.length ? 'Yes' : 'No file';
  byId('met-details').replaceChildren(
    ...(meetings.length ? everyMeeting(first, second, meetings) : whoLinksThem()),
  );
  byId('met-result').scrollTop = 0;
}

const times = (count) => ['', 'Once', 'Twice'][count] || `${count} times`;
const yearOf = (event) => (event.date ? String(Math.floor(event.date)) : 'TVA');
const firstMeeting = (event) =>
  `First together in ${event.film}${event.date ? `, ${yearOf(event)}` : ''}.`;

const everyMeeting = (first, second, meetings) => [
  drawStrands(
    [first.color, second.color],
    meetings.map((event) => ({ date: event.date, label: yearOf(event) })),
    `Two lines that touch ${times(meetings.length).toLowerCase()}`,
  ),
  heading('Every time'),
  ...meetings.map(meetingRow),
];

function meetingRow(event, i) {
  const { length } = attendees(event);
  const mark = element('span', {
    className: i ? 'event-row__mark' : 'event-row__mark event-row__mark--first-meeting',
  });
  return listRow(
    [element('span', { text: yearOf(event) }), mark],
    event.film,
    length < CROWD ? event.title : `${event.title} · crowd of ${length}`,
    () => showOnMap(event),
  );
}

function whoLinksThem() {
  const chain = shortestChain(...pair);
  if (!chain.length) return [note('Nobody on the map links them either.')];
  if (chain.length === 3)
    return [
      heading('But they both know'),
      ...mutualContacts(...pair)
        .slice(0, MOST_CONTACTS)
        .map(contactRow),
    ];
  return [
    heading('The shortest way between them'),
    ...chain.slice(1).map((id, i) => stepRow(chain[i], id)),
  ];
}

function contactRow(id) {
  const { name, color } = characterById[id];
  const detail = pair
    .map((other) => `${characterById[other].name} ×${meetingsOf(id, other).length}`)
    .join(' · ');
  return listRow([swatch(color)], name, detail, () => showPair([pair[0], id]));
}

function stepRow(from, to) {
  const [event] = meetingsOf(from, to);
  return listRow(
    [swatch(characterById[to].color)],
    `${characterById[from].name} met ${characterById[to].name}`,
    event.date ? `${event.film}, ${yearOf(event)}` : event.film,
    () => showPair([from, to]),
  );
}

function showPair(ids) {
  choosePair(ids);
  renderMet();
  byId(SLOTS[0]).focus();
}

// follow just these two, so Previous and Next visit the events they share
function showOnMap(event) {
  setFollowed(pair);
  state.onlyTogether = true;
  // on a phone the panel covers the map
  if (isNarrow() || isLandscapePhone()) closeFinder();
  showEvent(event, true);
}

function randomPair() {
  const pool = people().filter(({ earth }) => earth === '616');
  const take = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id;
  choosePair([take(), take()]);
  renderMet();
}

// ----- small parts
const heading = (text) =>
  element('h2', { text, className: 'cast-list__title met-result__title' });
const note = (text) => element('p', { text, className: 'panel__empty met-result__note' });

const swatch = (color) => {
  const mark = element('span', { className: 'event-row__color' });
  mark.style.background = color;
  return mark;
};

// start: what comes before the text, a color or a year and a mark
function listRow(start, title, detail, open) {
  const button = element('button', {
    className: start.length > 1 ? 'event-row' : 'event-row event-row--person',
  });
  const text = element('span', { text: title });
  text.append(element('span', { text: detail, className: 'event-row__detail' }));
  button.append(...start, text);
  button.onclick = () => {
    clack();
    open();
  };
  return button;
}

export function initMet() {
  picking = -1;
  SLOTS.forEach((slot, i) => {
    byId(slot).onclick = () => {
      clack();
      if (picking === i) {
        stopPicking();
        return;
      }
      picking = i;
      byId('met-search').value = '';
      renderMet();
      byId('met-search').focus();
    };
  });
  byId('met-search').oninput = renderPicker;
  byId('met-search').onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); // or the same key press also lands on the slot that gets the focus
    byId('met-people').querySelector('button')?.click();
  };
  byId('met-random').onclick = () => {
    clack();
    randomPair();
  };
  byId('met-show').onclick = () => {
    clack();
    showOnMap(meetingsOf(...pair)[0]);
  };
  copyLinkFrom(byId('met-copy'), () => pairLink(pair));
}
