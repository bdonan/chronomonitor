// The Find panel: one panel with an Events tab and a Cast tab
import { state } from '../state.js';
import { openCard } from './card.js';
import { renderCastList } from './cast-list.js';
import { byId } from './dom.js';
import { renderEventList } from './event-list.js';
import { showHint } from './hint.js';
import { clack } from './sound.js';

let lastTab = 'ev';

// tab: 'ev', 'cast', or '' to close. The typed words can carry over between tabs
function openFinder(tab, keepQuery) {
  let query = '';
  if (keepQuery) query = byId(tab == 'cast' ? 'q' : 'pq').value;
  if (tab) lastTab = tab;
  openCastList(tab == 'cast', query);
  if (tab == 'ev') byId('q').value = query;
  openEventList(tab == 'ev');
  if (!tab) byId('who').focus();
  // on a touch screen, focusing the search box would bring up the keyboard
  else if (matchMedia('(pointer:fine)').matches) byId(tab == 'ev' ? 'q' : 'pq').focus();
}

export function openEventList(open) {
  byId('idx').hidden = !open;
  byId('who').setAttribute('aria-expanded', open);
  if (!open) return;
  makeRoom();
  renderEventList();
}

export function openCastList(open, query = '') {
  byId('pick').hidden = !open;
  byId('who').setAttribute('aria-expanded', open);
  if (!open) return;
  byId('idx').hidden = true;
  makeRoom();
  byId('pq').value = query;
  renderCastList();
  byId('pl').scrollTop = 0;
}

const makeRoom = () => {
  showHint(false);
  state.cardClosed = true;
  openCard(false);
};

export function initFinder() {
  lastTab = 'ev';
  for (const button of document.querySelectorAll('.ft button')) {
    const tab = button.dataset.f;
    if (tab)
      button.setAttribute('aria-pressed', !!button.closest(tab == 'ev' ? '#idx' : '#pick'));
    button.onclick = () => {
      clack();
      openFinder(tab, tab && tab != lastTab);
    };
  }
  byId('who').onclick = () => {
    clack();
    const closed = byId('idx').hidden && byId('pick').hidden;
    if (closed) openFinder(state.following ? 'cast' : lastTab);
    else openFinder('');
  };
}
