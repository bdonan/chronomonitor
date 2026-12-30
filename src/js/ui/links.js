// Links to an event, or to whether two characters have met: the part of the address after "#"
import { lifetime } from '../main.js';
import { people } from '../model/meetings.js';
import { events, heistStops, tvaStops } from '../model/timeline.js';
import { state } from '../state.js';
import { plainText } from '../util.js';
import { hasFollowed } from '../view/emphasis.js';
import { byId } from './dom.js';
import { openMet } from './finder.js';
import { setFollowed } from './following.js';
import { choosePair } from './met.js';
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

// "#met-tony-and-peter"
export const pairLink = ([first, second]) => `met-${first}-and-${second}`;

// opens the Met? tab if that's what the address asks for
export function openPairInLink() {
  const [, ...ids] = location.hash.match(/^#met-(.+)-and-(.+)$/) || [];
  const isPair = ids.length && ids[0] !== ids[1];
  if (!isPair || !ids.every((id) => people().some((one) => one.id === id))) return false;
  choosePair(ids);
  openMet();
  return true;
}

export function initLinks() {
  addEventListener(
    'hashchange',
    () => {
      if (location.hash === ownHash || openPairInLink()) return;
      const event = eventInLink();
      if (!event || event === state.selected) return;
      if (state.following && !hasFollowed(event)) setFollowed([]);
      showEvent(event, true);
    },
    { signal: lifetime.signal },
  );

  copyLinkFrom(byId('copy-link'), () => state.selected.id);
}

// makes a button copy a link, and say so for a moment. getHash: what goes after the "#"
export function copyLinkFrom(button, getHash) {
  const label = button.textContent;
  let timer = 0;
  const say = (text) => {
    clearTimeout(timer);
    button.textContent = text;
    timer = setTimeout(() => {
      button.textContent = label;
    }, 1800);
  };
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(`${pageAddress()}#${getHash()}`);
      say('Link copied');
    } catch {
      say('Couldn’t copy');
    }
  };
}
