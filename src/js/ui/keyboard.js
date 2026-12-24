// Keys that work anywhere on the page. Keys for the map itself are in map-input.js
import { lifetime } from '../main.js';
import { state } from '../state.js';
import { canvas } from '../view/canvas.js';
import { byId } from './dom.js';
import { switchBy } from './earth-tabs.js';
import { openCastList, openEventList } from './finder.js';
import { followCharacter } from './following.js';
import { showNearby } from './map-input.js';
import { openMenu } from './menu.js';

const isOpen = (id) => !byId(id).hidden;

// Escape closes one thing at a time, the one on top first
function closeTopmost() {
  if (isOpen('set')) {
    openMenu(false);
    byId('gear').focus();
  } else if (isOpen('idx')) {
    openEventList(false);
    byId('who').focus();
  } else if (isOpen('pick')) {
    openCastList(false);
    byId('who').focus();
  } else if (isOpen('near')) {
    showNearby(null);
    canvas.focus();
  } else if (isOpen('more')) {
    byId('tog').click();
    byId('tog').focus();
  } else if (state.following) followCharacter('');
}

export function initKeyboard() {
  addEventListener(
    'keydown',
    (e) => {
      if (e.key == 'Escape') closeTopmost();
      const direction = { PageUp: -1, PageDown: 1 }[e.key];
      // inside a list, these keys scroll it
      if (!direction || e.target.closest('#idx,#more,#pick')) return;
      e.preventDefault();
      switchBy(direction);
    },
    { signal: lifetime.signal },
  );
}
