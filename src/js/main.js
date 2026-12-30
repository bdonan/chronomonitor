// Starts the map, and rebuilds it when a Menu option changes what's on it.
import { buildLayout } from './model/layout.js';
import { buildTimeScale } from './model/time-scale.js';
import { buildTimeline, eventById } from './model/timeline.js';
import { KEY } from './model/key-events.js';
import { options } from './options.js';
import { resetState, state } from './state.js';
import { initCard } from './ui/card.js';
import { initCastList } from './ui/cast-list.js';
import { byId } from './ui/dom.js';
import { initEarthTabs } from './ui/earth-tabs.js';
import { initEventList } from './ui/event-list.js';
import { initFinder } from './ui/finder.js';
import { setFollowed } from './ui/following.js';
import { initHint } from './ui/hint.js';
import { initHistory } from './ui/history.js';
import { initKeyboard } from './ui/keyboard.js';
import { initLinks } from './ui/links.js';
import { initMapInput } from './ui/map-input.js';
import { initMenu } from './ui/menu.js';
import { initMet } from './ui/met.js';
import { initResize, stopResize } from './ui/resize.js';
import { initSequence } from './ui/sequence.js';
import { showEvent } from './ui/show-event.js';
import { initSound } from './ui/sound.js';
import { initZoomKeys } from './ui/zoom-keys.js';
import { load } from './util.js';
import { initAnimation } from './view/animation.js';
import { initCamera, stopFlight } from './view/camera.js';
import { initCanvas } from './view/canvas.js';
import { initEffects, requestDraw, stopEffects, systemCalm } from './view/effects.js';
import { initNexusGraph } from './view/nexus-graph.js';

// A rebuild puts these elements back to how they were in index.html
const PARTS = [
  'earth-tabs',
  'map',
  'menu-button',
  'menu',
  'event-panel',
  'cast-panel',
  'met-panel',
  'controls',
];
const fresh = PARTS.map((id) => byId(id).outerHTML);

// Listeners on the window use this signal, so a rebuild can remove them all at once
export let lifetime = new AbortController();

function start({ spoilers = false, majorOnly = false, restored = null } = {}) {
  options.spoilers = spoilers;
  options.majorOnly = majorOnly;
  options.restored = restored;
  options.calm = systemCalm || (restored ? restored.still : load('tl-still') === '1');
  lifetime = new AbortController();

  buildTimeScale();
  buildTimeline();
  buildLayout();
  resetState();

  initCanvas();
  initEffects();
  initCamera();
  initAnimation();
  initNexusGraph();
  initSound();
  initCard();
  initZoomKeys();
  initHint();
  initMenu();
  initMapInput();
  initKeyboard();
  initLinks();
  initHistory();
  initEarthTabs();
  initEventList();
  initFinder();
  initSequence();
  initCastList();
  initMet();
  initResize();

  document.fonts?.load('18px VT323').then(() => {
    requestDraw();
  });
  if (restored?.followed?.length) setFollowed(restored.followed);
  showEvent(eventById[KEY.newYork]);
}

// restored: {followed, still, sound, go, fly}. "go" is the event or character to open
export function restart({ spoilers, majorOnly, ...restored }) {
  lifetime.abort();
  stopResize();
  stopFlight();
  stopEffects();
  clearTimeout(state.settleTimer);
  clearTimeout(state.animTimer);
  cancelAnimationFrame(state.drawFrame);
  PARTS.forEach((id, i) => {
    byId(id).outerHTML = fresh[i];
  });
  start({ spoilers, majorOnly, restored });
  byId('menu-button').focus();
}

start();

// Courier Prime is only for the Info card, so fetch it once the map is up
addEventListener('load', () => {
  const loadCardFont = () => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap';
    document.head.append(link);
  };
  setTimeout(() => (self.requestIdleCallback || setTimeout)(loadCardFont), 1300);
});
