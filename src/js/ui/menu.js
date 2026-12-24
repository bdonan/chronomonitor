import { lifetime, restart } from '../main.js';
import { options } from '../options.js';
import { state } from '../state.js';
import { save } from '../util.js';
import { systemCalm } from '../view/effects.js';
import { byId } from './dom.js';
import { clack } from './sound.js';

export function openMenu(open) {
  if (!open) byId('sure').hidden = true;
  byId('set').hidden = !open;
  byId('gear').setAttribute('aria-expanded', open);
}

// start again with some choices changed, and everything else as it is now
export const rebuild = (changes) =>
  restart({
    spoilers: options.spoilers,
    majorOnly: options.majorOnly,
    followed: [...state.followed],
    still: !byId('mot').checked,
    sound: byId('snd').checked,
    ...changes,
  });

export function initMenu() {
  byId('gear').onclick = () => {
    clack();
    openMenu(byId('set').hidden);
  };
  addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('#set,#gear')) openMenu(false);
    },
    { capture: true, signal: lifetime.signal },
  );
  initChoices();
  initSpoilerChoice();
}

function initChoices() {
  const effects = byId('mot');
  effects.checked = !options.calm;
  effects.disabled = systemCalm; // the system setting wins
  effects.onchange = () => {
    clack();
    save('tl-still', effects.checked ? '0' : '1');
    rebuild({ go: state.selected.id });
  };
  const sound = byId('snd');
  if (options.restored) sound.checked = options.restored.sound;
  sound.onchange = clack;
  const major = byId('maj');
  major.checked = options.majorOnly;
  major.onchange = () => {
    clack();
    rebuild({ majorOnly: !options.majorOnly, go: state.selected.id });
  };
}

// showing Doomsday takes a second yes. Hiding it again doesn't
function initSpoilerChoice() {
  const spoilers = byId('spo');
  const question = byId('sure');
  spoilers.checked = options.spoilers;
  spoilers.onchange = () => {
    clack();
    if (options.spoilers) {
      rebuild({ spoilers: false });
      return;
    }
    spoilers.checked = false;
    question.hidden = !question.hidden;
    if (question.hidden) return;
    byId('no').focus();
    question.scrollIntoView({ block: 'nearest' });
  };
  byId('no').onclick = () => {
    clack();
    question.hidden = true;
    spoilers.focus();
  };
  byId('yes').onclick = () => {
    clack();
    rebuild({ spoilers: true });
  };
}
