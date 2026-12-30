// Keys that work anywhere on the page. Keys for the map itself are in map-input.js
import { lifetime } from '../main.js';
import { state } from '../state.js';
import { canvas } from '../view/canvas.js';
import { byId } from './dom.js';
import { switchBy } from './earth-tabs.js';
import { closeFinder, openCastList, openEventList } from './finder.js';
import { followCharacter } from './following.js';
import { showNearby } from './map-input.js';
import { openMenu } from './menu.js';
import { stopPicking } from './met.js';

const isOpen = (id) => !byId(id).hidden;

// Escape closes one thing at a time, the one on top first
function closeTopmost() {
  if (isOpen('menu')) {
    openMenu(false);
    byId('menu-button').focus();
  } else if (isOpen('event-panel')) {
    openEventList(false);
    byId('find-button').focus();
  } else if (isOpen('cast-panel')) {
    openCastList(false);
    byId('find-button').focus();
  } else if (isOpen('met-panel')) {
    if (stopPicking()) return;
    closeFinder();
    byId('find-button').focus();
  } else if (isOpen('nearby-events')) {
    showNearby(null);
    canvas.focus();
  } else if (isOpen('event-card')) {
    byId('card-button').click();
    byId('card-button').focus();
  } else if (state.following) followCharacter('');
}

const isTyping = (target) => target.closest('input, textarea, select');

function handleShortcut(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
  if (e.key === '[') byId('previous-event').click();
  else if (e.key === ']') byId('next-event').click();
  else if (e.key === 'i') byId('card-button').click();
  else if (e.key === '/') {
    e.preventDefault();
    openEventList(true);
    byId('event-search').focus();
  }
}

export function initKeyboard() {
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        closeTopmost();
        return;
      }
      const direction = { PageUp: -1, PageDown: 1 }[e.key];
      // inside a list, these keys scroll it
      if (
        direction &&
        !e.target.closest('#event-panel, #event-card, #cast-panel, #met-panel')
      ) {
        e.preventDefault();
        switchBy(direction);
        return;
      }
      handleShortcut(e);
    },
    { signal: lifetime.signal },
  );
}
