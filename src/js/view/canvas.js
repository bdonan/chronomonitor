import { byId } from '../ui/dom.js';
const makeLayer = () => {
  const layer = document.createElement('canvas');
  return [layer, layer.getContext('2d')];
};

export let canvas;
export let ctx;
export let effectsCanvas;
export let effectsCtx;
export let lineCanvas;
export let lineCtx;
export let trailCanvas;
export let trailCtx;
// The glow: the lines are copied into smaller and smaller canvases and added back on top.
// That's far cheaper than blurring.
const BLOOM = [
  { shrink: 4, strength: 0.2 },
  { shrink: 8, strength: 0.4 },
  { shrink: 16, strength: 0.7 },
];
export let bloomLayers;
export const PIXEL = 2;
export function initCanvas() {
  canvas = byId('map-canvas');
  ctx = canvas.getContext('2d');
  effectsCanvas = byId('effects-canvas');
  effectsCtx = effectsCanvas.getContext('2d');
  [lineCanvas, lineCtx] = makeLayer();
  [trailCanvas, trailCtx] = makeLayer();
  bloomLayers = BLOOM.map(({ shrink, strength }) => {
    const [layer, layerCtx] = makeLayer();
    return { canvas: layer, ctx: layerCtx, shrink, strength };
  });
}
