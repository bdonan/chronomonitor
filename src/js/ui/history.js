// The Back key. Jumps are remembered; stepping with Previous and Next isn't.
import { state } from '../state.js';
import { flyTo } from '../view/camera.js';
import { byId } from './dom.js';
import { setFollowed } from './following.js';
import { showEvent } from './show-event.js';
import { clack } from './sound.js';

let trail = [];
let lastStop = null;

export function rememberStop(event, go) {
  if (go && !state.isStepping && lastStop && lastStop.event !== event) {
    const { scale, center, panY } = state;
    trail.push({ ...lastStop, scale, center, panY });
    if (trail.length > 30) trail.shift();
  }
  lastStop = { event, followed: [...state.followed], onlyTogether: state.onlyTogether };
  byId('back').hidden = !trail.length;
}

export function initHistory() {
  trail = [];
  lastStop = null;
  byId('back').onclick = () => {
    const stop = trail.pop();
    if (!stop) return;
    clack();
    setFollowed(stop.followed);
    state.onlyTogether = stop.onlyTogether;
    showEvent(stop.event);
    flyTo({ scale: stop.scale, center: stop.center, panY: stop.panY });
    byId('announcement').textContent = `Back to ${stop.event.film}, ${stop.event.title}`;
    if (byId('back').hidden) byId('find-button').focus();
  };
}
