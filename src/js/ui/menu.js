import { lifetime, restart } from '../main.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { load, save } from '../util.js';
import { systemCalm } from '../view/effects.js';
import { byId } from './dom.js';
import { clack } from './sound.js';

export function openMenu(open) {
  if (!open) byId('spoiler-question').hidden = true;
  byId('menu').hidden = !open;
  byId('menu-button').setAttribute('aria-expanded', open);
}

// start again with some choices changed, and everything else as it is now
export const rebuild = (changes) =>
  restart({
    spoilers: options.spoilers,
    majorOnly: options.majorOnly,
    followed: [...state.followed],
    still: !byId('moving-effects').checked,
    sound: byId('sound').checked,
    ...changes,
  });

export function initMenu() {
  byId('menu-button').onclick = () => {
    clack();
    openMenu(byId('menu').hidden);
  };
  addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('#menu, #menu-button')) openMenu(false);
    },
    { capture: true, signal: lifetime.signal },
  );
  initChoices();
  initSpoilerChoice();
}

function initChoices() {
  const effects = byId('moving-effects');
  effects.checked = !options.calm;
  effects.disabled = systemCalm; // the system setting wins
  effects.onchange = () => {
    clack();
    save('tl-still', effects.checked ? '0' : '1');
    rebuild({ go: state.selected.id });
  };
  const sound = byId('sound');
  sound.checked = options.restored ? options.restored.sound : load('tl-sound') === '1';
  sound.onchange = () => {
    save('tl-sound', sound.checked ? '1' : '0');
    clack();
  };
  const major = byId('major-only');
  major.checked = options.majorOnly;
  major.onchange = () => {
    clack();
    rebuild({ majorOnly: !options.majorOnly, go: state.selected.id });
  };
}

// showing Doomsday takes a second yes. Hiding it again doesn't
function initSpoilerChoice() {
  const spoilers = byId('spoilers');
  const question = byId('spoiler-question');
  spoilers.checked = options.spoilers;
  spoilers.onchange = () => {
    clack();
    if (options.spoilers) {
      rebuild({
        spoilers: false,
        go: state.selected.doomsday ? undefined : state.selected.id,
      });
      return;
    }
    spoilers.checked = false;
    question.hidden = !question.hidden;
    if (question.hidden) return;
    byId('spoilers-no').focus();
    question.scrollIntoView({ block: 'nearest' });
  };
  byId('spoilers-no').onclick = () => {
    clack();
    question.hidden = true;
    spoilers.focus();
  };
  byId('spoilers-yes').onclick = () => {
    clack();
    rebuild({ spoilers: true, go: state.selected.id });
  };
}
