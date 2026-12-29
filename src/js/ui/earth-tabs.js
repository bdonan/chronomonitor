// The keys that switch between Earths. camera.js puts each one on its row of the map
import { earths, events, tvaStops } from '../model/timeline.js';
import { state } from '../state.js';
import { byId, element } from './dom.js';
import { renderEventList } from './event-list.js';
import { setFollowed } from './following.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

// the date to stay close to when switching. It's kept while a TVA stop is open
let currentDate = 2012;

export const earthIdOf = (event) => (event.tva ? 'tva' : earths[event.earthIndex].id);

export const tabName = (id) => {
  if (id === 'tva') return 'TVA';
  const earth = earths.find((e) => e.id === id);
  return earth.tabName || earth.name;
};

export const eventsOnEarth = (id) =>
  id === 'tva'
    ? tvaStops
    : events.filter((event) => earthIdOf(event) === id).sort((a, b) => a.date - b.date);

// jump to another timeline at the event closest to the date you are on
function switchEarth(id) {
  if (state.following) setFollowed([]);
  const distance = (event) => Math.abs(event.date - currentDate);
  const list = eventsOnEarth(id);
  const closest = list.reduce((best, event) =>
    distance(event) < distance(best) ? event : best,
  );
  showEvent(id === 'tva' ? list[0] : closest, true);
}

// Page Up and Page Down go through the TVA too, which has no key of its own
export function switchBy(direction) {
  const ids = ['tva', ...earths.map((earth) => earth.id)];
  const index = ids.indexOf(earthIdOf(state.selected));
  switchEarth(ids[(index + direction + ids.length) % ids.length]);
}

export function syncTabs(event) {
  if (!event.tva) currentDate = event.date;
  for (const tab of byId('earth-tabs').children)
    tab.setAttribute('aria-pressed', tab.dataset.earth === earthIdOf(event));
  renderEventList();
}

export function initEarthTabs() {
  currentDate = 2012;
  const makeTab = (earth) => {
    const tab = element('button', {
      text: tabName(earth.id),
      className: earth.erased ? 'earth-tab earth-tab--erased' : 'earth-tab',
    });
    tab.append(element('span', { text: earth.subtitle, className: 'earth-tab__subtitle' }));
    tab.dataset.earth = earth.id;
    tab.onclick = () => {
      clack();
      switchEarth(earth.id);
    };
    return tab;
  };
  byId('earth-tabs').append(...earths.map(makeTab));
}
