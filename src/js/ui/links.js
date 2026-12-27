// Links to an event: the part of the address after "#"
import { lifetime } from '../main.js';
import { events, heistStops, tvaStops } from '../model/timeline.js';
import { state } from '../state.js';
import { plainText } from '../util.js';
import { hasFollowed } from '../view/emphasis.js';
import { byId } from './dom.js';
import { setFollowed } from './following.js';
import { showEvent } from './show-event.js';

// Links point at whichever copy of the page you're using, falling back to the live site
// when opened from a local file or an embedded frame.
const LIVE_SITE = 'https://chronomonitor.live/';
const pageAddress = () =>
  window.top === window.self && location.protocol.startsWith('http')
    ? location.href.split('#')[0]
    : LIVE_SITE;

const slugOf = (event) => plainText(event.title).replace(/ /g, '-');
let ownHash = '';

export function setLink(event) {
  const hash = `#${event.id}`;
  if (location.hash === hash) return;
  ownHash = hash;
  try {
    location.replace(hash);
  } catch {
    // some embedded pages can't change their address
  }
}

export const eventInLink = () => {
  if (location.hash.length <= 1) return null;
  const target = location.hash.slice(1);
  return [...events, ...tvaStops, ...heistStops].find(
    (event) => event.id === target || slugOf(event) === target,
  );
};

export function initLinks() {
  addEventListener(
    'hashchange',
    () => {
      if (location.hash === ownHash) return;
      const event = eventInLink();
      if (!event || event === state.selected) return;
      if (state.following && !hasFollowed(event)) setFollowed([]);
      showEvent(event, true);
    },
    { signal: lifetime.signal },
  );

  const copy = byId('copy-link');
  let copyTimer = 0;
  const say = (text) => {
    clearTimeout(copyTimer);
    copy.textContent = text;
    copyTimer = setTimeout(() => {
      copy.textContent = 'Copy link to this event';
    }, 1800);
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(`${pageAddress()}#${state.selected.id}`);
      say('Link copied');
    } catch {
      say('Couldn’t copy here');
    }
  };
}
