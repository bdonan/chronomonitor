// The Find panel: one panel with an Events tab, a Cast tab and a Met? tab
import { state } from '../state.js';
import { openCard } from './card.js';
import { renderCastList } from './cast-list.js';
import { byId } from './dom.js';
import { renderEventList } from './event-list.js';
import { showHint } from './hint.js';
import { renderMet, usePairFollowed } from './met.js';
import { clack } from './sound.js';

const PANELS = { events: 'event-panel', cast: 'cast-panel', met: 'met-panel' };
const SEARCHES = { events: 'event-search', cast: 'cast-search' };
let lastTab = 'events';

const isOpen = (tab) => !byId(PANELS[tab]).hidden;

// tab: 'events', 'cast' or 'met'. The typed words can carry over between tabs
function openFinder(tab, keepQuery) {
  const search = keepQuery && SEARCHES[lastTab];
  const query = search ? byId(search).value : '';
  lastTab = tab;
  if (tab === 'met') {
    usePairFollowed();
    openMet();
    byId('met-first').focus();
    return;
  }
  if (tab === 'cast') openCastList(true, query);
  else {
    byId('event-search').value = query;
    openEventList(true);
  }
  // on a touch screen, focusing the search box would bring up the keyboard
  if (matchMedia('(pointer:fine)').matches) byId(SEARCHES[tab]).focus();
}

export function closeFinder() {
  for (const tab of Object.keys(PANELS)) showPanel(tab, false);
}

// only one tab is open at a time
function showPanel(tab, open) {
  if (open) for (const id of Object.values(PANELS)) byId(id).hidden = true;
  byId(PANELS[tab]).hidden = !open;
  byId('find-button').setAttribute('aria-expanded', Object.keys(PANELS).some(isOpen));
}

export function openEventList(open) {
  showPanel('events', open);
  if (!open) return;
  makeRoom();
  renderEventList();
}

export function openCastList(open, query = '') {
  showPanel('cast', open);
  if (!open) return;
  makeRoom();
  byId('cast-search').value = query;
  renderCastList();
  byId('cast-list').scrollTop = 0;
}

export function openMet() {
  lastTab = 'met';
  showPanel('met', true);
  makeRoom();
  renderMet();
}

const makeRoom = () => {
  showHint(false);
  state.cardClosed = true;
  openCard(false);
};

export function initFinder() {
  lastTab = 'events';
  for (const button of document.querySelectorAll('.panel__tabs button')) {
    const { tab } = button.dataset;
    if (tab) button.setAttribute('aria-pressed', Boolean(button.closest(`#${PANELS[tab]}`)));
    button.onclick = () => {
      clack();
      if (tab) openFinder(tab, tab !== lastTab);
      else {
        closeFinder();
        byId('find-button').focus();
      }
    };
  }
  byId('find-button').onclick = () => {
    clack();
    if (Object.keys(PANELS).some(isOpen)) closeFinder();
    else openFinder(state.following && lastTab !== 'met' ? 'cast' : lastTab);
  };
}
