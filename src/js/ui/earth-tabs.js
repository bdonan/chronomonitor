// The row or column of keys that switches between Earths
import { earths, events, tvaStops } from '../model/timeline.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { isNarrow } from '../view/camera.js';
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
  scrollToOpenTab(options.calm ? 'auto' : 'smooth');
  renderEventList();
}

// on a phone the tabs are a row that scrolls sideways
export function scrollToOpenTab(behavior) {
  const row = byId('earth-tabs');
  const open = row.querySelector('[aria-pressed=true]');
  if (!open || !isNarrow()) return;
  const left = open.offsetLeft - row.clientWidth / 2 + open.offsetWidth / 2;
  row.scrollTo({ left, behavior });
}

export function initEarthTabs() {
  currentDate = 2012;
  const makeTab = (earth) => {
    let variant = '';
    if (earth.erased) variant = ' earth-tab--erased';
    else if (earth.id === 'battleworld') variant = ' earth-tab--battleworld';
    const tab = element('button', {
      text: tabName(earth.id),
      className: `earth-tab${variant}`,
    });
    if (earth.strand) tab.style.setProperty('--tab-led', earth.strand);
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
