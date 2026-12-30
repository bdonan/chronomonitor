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
import { closeFinder } from './finder.js';
import { showHint } from './hint.js';

export function openCard(open) {
  // the Cast tab stays, so you can keep choosing who to follow
  if (open && byId('cast-panel').hidden) closeFinder();
  byId('event-card').hidden = !open;
  byId('card-button').setAttribute('aria-pressed', open);
  byId('card-button').setAttribute('aria-expanded', open);
  measureView();
}

export function initCard() {
  byId('card-button').onclick = () => {
    showHint(false);
    closeFinder();
    const open = byId('event-card').hidden;
    state.cardClosed = !open;
    openCard(open);
    chooseSide();
    keepEventInView();
    requestDraw();
  };
}

// on a big screen the card takes the half its event isn't in
export function chooseSide(at = state.selected.at) {
  const left = !state.selected.tva && xAt(at) > state.width / 2 + 40;
  byId('event-card').classList.toggle('event-card--left', left);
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
