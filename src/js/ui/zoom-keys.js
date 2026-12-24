import { flyTo, minScale, zoomStep } from '../view/camera.js';
import { byId } from './dom.js';

export function initZoomKeys() {
  byId('zoom-in').onclick = () => zoomStep(2);
  byId('zoom-out').onclick = () => zoomStep(0.5);
  byId('see-all').onclick = () => flyTo({ scale: minScale() });
  if (document.fullscreenEnabled) {
    byId('full-screen').hidden = false;
    byId('full-screen').onclick = toggleFullScreen;
  }
  for (const button of document.querySelectorAll('#view-keys button'))
    button.title = button.getAttribute('aria-label');
}

async function toggleFullScreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen();
  } catch {
    byId('full-screen').hidden = true;
    return;
  }
  // phones turn sideways, where the map has the most room. Not all of them allow it
  screen.orientation?.lock?.('landscape').catch(() => {});
}
