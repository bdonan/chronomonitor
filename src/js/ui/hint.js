import { options } from '../options.js';
import { load, save } from '../util.js';
import { measureView } from '../view/camera.js';
import { requestDraw } from '../view/effects.js';
import { byId } from './dom.js';

// the spoiler warning shown on a first visit
export const showHint = (open) => {
  if (byId('hint').hidden === !open) return;
  byId('hint').hidden = !open;
  if (!open) save('tl-tip', '1');
  measureView();
  requestDraw();
};

export function initHint() {
  byId('hint').querySelector('button').onclick = () => showHint(false);
  if (options.restored || load('tl-tip')) byId('hint').hidden = true;
}
