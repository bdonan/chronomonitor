// Opens an event: fills in the card, plays its animation and moves the map to it
import { KEY } from '../model/key-events.js';
import { nameAt, nameTime, ownerId, statusOf } from '../model/status.js';
import { unitsAt } from '../model/time-scale.js';
import { characterById, earths } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { clamp } from '../util.js';
import { CLIMAX, DURATION, END_DELAY, FLARE_DELAY, endsAt } from '../view/animation.js';
import { baseScale, flyTo, panTo } from '../view/camera.js';
import { requestDraw } from '../view/effects.js';
import { byId, element } from './dom.js';
import { earthIdOf, eventsOnEarth, syncTabs, tabName } from './earth-tabs.js';
import { followCharacter, groupName, setStatusLook, showGroupStatus } from './following.js';
import { showHint } from './hint.js';
import { rememberStop } from './history.js';
import { setLink } from './links.js';
import { currentList, currentSequence, isLoneEvent, neighbor } from './sequence.js';
import { alarmed, beep, playTone, thud } from './sound.js';

// go: move the map there and play the event's animation. Without it, only the card changes
export function showEvent(event, go = false) {
  const previous = state.selected;
  rememberStop(event, go);
  // jumping through time zooms out on the way
  const trip =
    go &&
    previous !== event &&
    !!(
      event.heistStop ||
      previous.heistStop ||
      (event.journey && event.journey === previous.journey)
    );
  state.selected = event;
  if (go) {
    if (!event.doomsday) setLink(event);
    showHint(false);
    byId('announcement').textContent = announcement(event);
  }
  fillCard(event);
  fillBar(event);
  syncTabs(event);
  if (go) {
    byId('event-card').classList.remove('event-card--left');
    playAnimation(event, trip);
    moveTo(event, trip);
  }
  requestDraw();
}

const followedCharacter = () => characterById[state.following];
const yearOf = (event) => Math.floor(event.date);

// read out by screen readers
function announcement(event) {
  const followed = followedCharacter();
  let text = `${event.film}, ${event.title}`;
  if (!event.tva) text += `, ${yearOf(event)}`;
  if (followed)
    text += `. ${nameAt(followed, nameTime(event))}: ${statusOf(followed, event).label}`;
  return text;
}

// ----- the Info card
function fillCard(event) {
  const earth = earths[event.earthIndex];
  byId('case-number').textContent =
    `Case ${event.tva ? 'TVA' : earth.case}-${caseNumber(event)}`;
  byId('event-title').textContent = event.title;
  byId('event-place').textContent = whereAndWhen(event, earth);
  byId('event-text').textContent = event.text + extraText(event);
  const stamp = stampFor(event, earth);
  byId('event-stamp').textContent = stamp;
  byId('event-stamp').hidden = !stamp;
  const graph = graphDescription(event);
  byId('card-graph').hidden = !graph;
  byId('card-graph').setAttribute('aria-label', graph);
  byId('copy-link').hidden = !!event.doomsday;
  byId('event-cast').replaceChildren(
    ...peopleIn(event).map((id) => characterButton(id, event)),
  );
}

const caseNumber = (event) => {
  if (event.heistStop) return `H${event.heistStop}`;
  const index = eventsOnEarth(earthIdOf(event)).indexOf(event);
  return String(index + 1).padStart(3, '0');
};

const whereAndWhen = (event, earth) => {
  if (event.tva) return 'TVA, outside time';
  if (event.heistStop) return `${yearOf(event)}, visited from 2023`;
  return `${yearOf(event)}, ${earth.name}, ${earth.subtitle}`;
};

function extraText(event) {
  const followed = followedCharacter();
  let text = '';
  if (event.id === KEY.heist) text += ' Use the next key to go back with them.';
  if (event.shownAfter) text += ` First shown after the credits of ${event.shownAfter}.`;
  if (followed && event.id === KEY.snap && !event.everyone.includes(followed.id))
    text += ` ${nameAt(followed, event.at)} isn’t in Wakanda, but turns to dust at the same moment.`;
  return text;
}

const stampFor = (event, earth) => {
  if (earth?.erased) return 'Erased';
  if (event.nexus) return 'Nexus event';
  if (event.creditsScene) return 'Credits scene';
  if (event.heistStop) return 'Time heist';
  return event.shownAfter ? 'Shown early' : '';
};

// what the small animated graph shows, for screen readers
function graphDescription(event) {
  if (event.heistStop) return `Graph: a line drops from 2023 back to ${yearOf(event)}.`;
  if (!event.nexus) return '';
  const { kind, from, to } = event.nexus;
  const text = {
    branch: `a new branch climbs from ${yearOf(event)} to the red line`,
    end: 'this timeline is erased',
    one: 'Earth-616 and Earth-828 fuse into a single line, Battleworld',
    cross: `someone crosses from ${from} to ${to}`,
    merge: `${from} and ${to} collide`,
  }[kind];
  return `Nexus event graph: ${text}.`;
}

const peopleIn = (event) => [
  ...event.cast,
  ...event.everyone.filter((id) => characterById[id].stone),
];

function characterButton(id, event) {
  const character = characterById[id];
  const button = element('button', {
    text: nameAt(character, nameTime(event)),
    className: 'event-cast__key',
  });
  if (character.variant || event.variantsHere?.includes(id))
    button.append(element('small', { text: 'Variant', className: 'event-cast__note' }));
  button.style.borderLeftColor = character.color;
  const owner = ownerId(id);
  button.onclick = () => followCharacter(state.following === owner ? '' : owner);
  button.setAttribute('aria-pressed', state.followed.has(owner));
  return button;
}

// ----- the bar with Previous and Next
function fillBar(event) {
  byId('film-title').textContent = event.film;
  byId('bar-event-title').textContent = event.title;
  byId('find-button').classList.toggle('find-button--following', Boolean(state.following));
  fillStatus(event);
  byId('event-position').textContent = positionText(event);
  const scope = scopeText(event);
  byId('previous-event').setAttribute('aria-label', `Previous event ${scope}`);
  byId('next-event').setAttribute('aria-label', `Next event ${scope}`);
  byId('previous-event').disabled = !neighbor(-1);
  byId('next-event').disabled = !neighbor(1);
}

function fillStatus(event) {
  const followed = followedCharacter();
  byId('character-status').hidden = !state.following;
  byId('character-color').hidden = !state.following;
  byId('group-status').textContent = '';
  if (!state.following) return;
  if (!followed) {
    showGroupStatus(event);
    return;
  }
  const { label, look, detail } = statusOf(followed, event);
  byId('character-color').style.background = followed.color;
  byId('character-status').textContent = (followed.stone && detail) || label;
  setStatusLook(look);
}

// "2012 · event 4 of 27"
function positionText(event) {
  if (event.heistStop) {
    const stops = currentSequence().filter((stop) => stop.heistStop);
    return `${yearOf(event)} · Heist stop ${stops.indexOf(event) + 1} of ${stops.length}`;
  }
  const list = currentList();
  const place = list.includes(event) ? list.indexOf(event) + 1 : '–';
  const count = `${place} of ${list.length}`;
  if (event.tva) return state.following ? count : `Event ${count}`;
  return `${yearOf(event)} · ${state.following ? '' : 'event '}${count}`;
}

function scopeText(event) {
  const followed = followedCharacter();
  if (followed) return `for ${nameAt(followed, nameTime(event))}`;
  if (state.following) return `for ${groupName()}`;
  return isLoneEvent() ? 'in all timelines' : `in ${tabName(earthIdOf(event))}`;
}

// ----- animation and sound
function playAnimation(event, trip) {
  const climax = CLIMAX[event.id];
  if (state.animation?.id !== 'boot') state.animation = null;
  state.flare = { event, start: performance.now() + (options.calm ? 0 : FLARE_DELAY) };
  if (!options.calm) animateMap(event, climax);
  if (!options.calm && !climax) playEndSound(event);
  if (event.heistStop && trip) {
    state.flare.graph = true;
    playTripSound();
  }
  // the TVA alarm goes off once for each nexus event
  if (event.nexus && !climax && !alarmed.has(event.id)) {
    alarmed.add(event.id);
    state.flare.graph = true;
    beep();
  }
}

// a few events play out on the map: the snap, the return, a timeline erased, Battleworld
function animateMap(event, climax) {
  const animate = (delay, duration) => {
    const start = performance.now() + delay;
    state.animation = { id: event.id, at: event.at, start, duration, progress: 0 };
  };
  if ([KEY.daysOfFuturePast, KEY.battleworld].includes(event.id)) animate(650, 1500);
  if (!climax) return;
  animate(700, DURATION[event.id]);
  playSnapSound(event, 0.7 + (climax * DURATION[event.id]) / 1000);
}

// on the same frame as the X
function playEndSound(event) {
  if (event.cast.some((id) => endsAt(characterById[id], event)))
    thud((FLARE_DELAY + END_DELAY) / 1000);
}

function playTripSound() {
  [660, 520, 390, 260].forEach((tone, i) =>
    playTone(tone, { delay: 0.1 + i * 0.16, length: 0.3, volume: 0.08, type: 'triangle' }),
  );
}

function playSnapSound(event, delay) {
  if (event.id === KEY.snap) {
    playTone(1500, { delay, length: 0.04, volume: 0.25, type: 'square' });
    playTone(58, { delay: delay + 0.05, length: 1.3, volume: 0.3, type: 'sine' });
    return;
  }
  [262, 330, 392, 523].forEach((tone, i) =>
    playTone(tone, { delay: delay + i * 0.09, length: 0.7, volume: 0.09, type: 'triangle' }),
  );
}

// ----- moving the map
function moveTo(event, trip) {
  const base = baseScale();
  const there = { center: 0, at: event.at, panY: panTo(event) };
  if (event.id === KEY.tooLateForLoki)
    // wide enough to see the whole trip to the TVA and back
    flyTo({ ...there, scale: base * 1.2, panY: 0 });
  else if (CLIMAX[event.id])
    flyTo({ ...there, scale: Math.max(base * 3.05, Math.min(state.scale, base * 3.6)) });
  else if (event.heistStop || (trip && !event.tva))
    flyTo({ ...there, trip, scale: Math.max(base * 3.05, Math.min(150, base * 5)) });
  else if (!event.tva) flyTo({ ...there, scale: comfortableScale(event) });
}

// close enough to tell this event from its neighbors, without zooming more than needed
function comfortableScale(event) {
  let gap = 9;
  for (const id of event.cast)
    for (const other of characterById[id].mapEvents)
      if (other !== event) gap = Math.min(gap, Math.max(0.02, Math.abs(other.at - event.at)));
  const room = event.at > unitsAt(2027.9) ? 340 : 120;
  const wanted = Math.min(room / gap, 850);
  return clamp(state.scale, Math.max(130, baseScale() * 3, wanted), Math.max(400, wanted));
}
