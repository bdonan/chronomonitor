// Opening and closing the Info card
import { state } from '../state.js';
import {
  detailFor,
  flyTo,
  isLandscapePhone,
  isNarrow,
  measureView,
  panTo,
  xAt,
} from '../view/camera.js';
import { requestDraw } from '../view/effects.js';
import { byId } from './dom.js';
import { openCastList, openEventList } from './finder.js';
import { showHint } from './hint.js';

export function openCard(open) {
  if (open && !byId('event-panel').hidden) openEventList(false);
  byId('controls').classList.toggle('controls--card-open', open);
  byId('event-card').hidden = !open;
  byId('card-button').setAttribute('aria-pressed', open);
  byId('card-button').setAttribute('aria-expanded', open);
  measureView();
}

export function initCard() {
  byId('card-button').onclick = () => {
    showHint(false);
    if (!byId('cast-panel').hidden) openCastList(false);
    const open = byId('event-card').hidden;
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
