// The Find panel: one panel with an Events tab and a Cast tab
import { state } from '../state.js';
import { openCard } from './card.js';
import { renderCastList } from './cast-list.js';
import { byId } from './dom.js';
import { renderEventList } from './event-list.js';
import { showHint } from './hint.js';
import { clack } from './sound.js';

let lastTab = 'events';

// tab: 'events', 'cast', or '' to close. The typed words can carry over between tabs
function openFinder(tab, keepQuery) {
  let query = '';
  if (keepQuery) query = byId(tab === 'cast' ? 'event-search' : 'cast-search').value;
  if (tab) lastTab = tab;
  openCastList(tab === 'cast', query);
  if (tab === 'events') byId('event-search').value = query;
  openEventList(tab === 'events');
  if (!tab) byId('find-button').focus();
  // on a touch screen, focusing the search box would bring up the keyboard
  else if (matchMedia('(pointer:fine)').matches)
    byId(tab === 'events' ? 'event-search' : 'cast-search').focus();
}

const syncExpanded = () => {
  const open = !byId('event-panel').hidden || !byId('cast-panel').hidden;
  byId('find-button').setAttribute('aria-expanded', open);
};

export function openEventList(open) {
  byId('event-panel').hidden = !open;
  syncExpanded();
  if (!open) return;
  makeRoom();
  renderEventList();
}

export function openCastList(open, query = '') {
  byId('cast-panel').hidden = !open;
  if (open) byId('event-panel').hidden = true;
  syncExpanded();
  if (!open) return;
  makeRoom();
  byId('cast-search').value = query;
  renderCastList();
  byId('cast-list').scrollTop = 0;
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
    if (tab)
      button.setAttribute(
        'aria-pressed',
        Boolean(button.closest(tab === 'events' ? '#event-panel' : '#cast-panel')),
      );
    button.onclick = () => {
      clack();
      openFinder(tab, tab && tab !== lastTab);
    };
  }
  byId('find-button').onclick = () => {
    clack();
    const closed = byId('event-panel').hidden && byId('cast-panel').hidden;
    if (closed) openFinder(state.following ? 'cast' : lastTab);
    else openFinder('');
  };
}
