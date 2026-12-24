// Opening and closing the Info card
import { state } from '../state.js';
import { detailFor, flyTo, isLandscapePhone, isNarrow, panTo, xAt } from '../view/camera.js';
import { requestDraw } from '../view/effects.js';
import { byId } from './dom.js';
import { openCastList, openEventList } from './finder.js';
import { showHint } from './hint.js';

export function openCard(open) {
  if (open && !byId('idx').hidden) openEventList(false);
  byId('dock').classList.toggle('info', open);
  byId('more').hidden = !open;
  byId('tog').setAttribute('aria-pressed', open);
  byId('tog').setAttribute('aria-expanded', open);
}

export function initCard() {
  byId('tog').onclick = () => {
    showHint(false);
    if (!byId('pick').hidden) openCastList(false);
    const open = byId('more').hidden;
    state.cardClosed = !open;
    openCard(open);
    keepEventInView();
    requestDraw();
  };
}

// the card covers part of the map on a phone, so shift the open event clear of it
function keepEventInView() {
  const { selected, flight } = state;
  if (selected.tva) return;
  const detail = flight ? detailFor(flight.scale) : state.detail;
  const x = xAt(selected.at);
  if (isLandscapePhone() && state.detail > 0.5) flyTo({ at: selected.at });
  if (isNarrow() && detail > 0.5 && (flight || (x > 0 && x < state.width)))
    flyTo({ panY: panTo(selected) });
}
