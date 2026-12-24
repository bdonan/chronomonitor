// Links to an event: the part of the address after "#"
import { lifetime } from '../main.js';
import { events, heistStops, tvaStops } from '../model/timeline.js';
import { state } from '../state.js';
import { plainText } from '../util.js';
import { hasFollowed } from '../view/emphasis.js';
import { byId } from './dom.js';
import { setFollowed } from './following.js';
import { showEvent } from './show-event.js';

// Links point at whichever copy of the page you're using. The one on claude.ai runs inside
// a frame with an address of its own, so it needs the address people know it by.
const CLAUDE_COPY = 'https://claude.ai/artifact/WqoRjzb6rhWeTYicYCzX2V';
const pageAddress = () =>
  window.top === window.self && location.protocol.startsWith('http')
    ? location.href.split('#')[0]
    : CLAUDE_COPY;

const slugOf = (event) => plainText(event.title).replace(/ /g, '-');
let ownHash = '';

export function setLink(event) {
  const hash = `#${slugOf(event)}`;
  if (location.hash === hash) return;
  ownHash = hash;
  try {
    location.replace(hash);
  } catch {
    // some embedded pages can't change their address
  }
}

export const eventInLink = () =>
  location.hash.length > 1 &&
  [...events, ...tvaStops, ...heistStops].find((e) => `#${slugOf(e)}` === location.hash);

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
  const say = (text) => {
    copy.textContent = text;
    setTimeout(() => {
      copy.textContent = 'Copy link to this event';
    }, 1800);
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(`${pageAddress()}#${slugOf(state.selected)}`);
      say('Link copied');
    } catch {
      say('Couldn’t copy here');
    }
  };
}
