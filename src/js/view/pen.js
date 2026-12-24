// The shapes every nexus graph is made of: bright veins on dark glass, with a soft glow
import { options } from '../options.js';
import { mix, noise } from '../util.js';
import { REDLINE_RED } from './colors.js';

// drawn on a small grid at three times the size
export const WIDTH = 160;
export const HEIGHT = 88;
export const SHARPNESS = 3;

export const CREAM = '#fff0d2';

export class Pen {
  constructor(ctx, seconds) {
    this.ctx = ctx;
    this.seconds = seconds;
    this.time = options.calm ? 0 : seconds;
  }

  clear() {
    const { ctx } = this;
    ctx.setTransform(SHARPNESS, 0, 0, SHARPNESS, 0, 0);
    ctx.shadowBlur = 0;
    const glass = ctx.createRadialGradient(WIDTH / 2, 46, 8, WIDTH / 2, 46, 100);
    glass.addColorStop(0, '#2b1a09');
    glass.addColorStop(1, '#0a0502');
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'alphabetic';
  }

  text(text, x, y, { color, align = 'left' }) {
    const { ctx } = this;
    ctx.font = '16px VT323,monospace';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // heightAt gives the line's y at any x
  line(heightAt, from, to, { color, width, alpha = 1, step = 2 }) {
    if (to <= from) return;
    const { ctx } = this;
    ctx.beginPath();
    for (let x = from; x < to; x += step) ctx.lineTo(x, heightAt(x));
    ctx.lineTo(to, heightAt(to));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.lineWidth = width;
    ctx.shadowBlur = width * 7;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // a timeline, never quite still
  vein(y, { from = 0, to = WIDTH, color = CREAM, width = 1.8 } = {}) {
    const wave = (x) =>
      y + Math.sin(x * 0.21 + y) * 0.9 + Math.sin(x * 0.47 + this.time * 2 + y) * 0.6;
    this.line(wave, from, to, { color, width });
  }

  redline(y, blinking) {
    const bright = blinking && !options.calm && Math.floor(this.seconds * 2) % 2;
    const look = { color: REDLINE_RED, width: 0.8, alpha: bright ? 1 : 0.7, step: WIDTH };
    this.line(() => y, 0, WIDTH, look);
  }

  dot(x, y, color, size = 1) {
    const { ctx } = this;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 13 * size);
    glow.addColorStop(0, `${color}cc`);
    glow.addColorStop(1, `${color}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 14 * size, y - 14 * size, 28 * size, 28 * size);
    ctx.fillStyle = '#120803';
    ctx.fillRect(x - 3.6, y - 3.6, 7.2, 7.2);
    ctx.fillStyle = color;
    ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
  }

  // a branch turning from cream to red. Returns its joints, so more can grow from them
  twig(x, y, { angle: target, length, seed, width, progress = 1 }) {
    const count = 12;
    const joints = [[x, y]];
    let angle = target * 0.25;
    for (let i = 0; i < count * progress; i++) {
      angle += (target - angle) * 0.3 + (noise(seed, i) - 0.5) * 0.42;
      const [lastX, lastY] = joints[i];
      joints.push([
        lastX + (Math.cos(angle) * length) / count,
        lastY + (Math.sin(angle) * length) / count,
      ]);
    }
    const { ctx } = this;
    ctx.shadowBlur = 8;
    for (let i = 1; i < joints.length; i++) {
      const along = i / count;
      const redness = Math.max(0, (along - 0.45) / 0.55);
      const green = Math.round(mix(238, 70, redness));
      const blue = Math.round(mix(205, 35, redness));
      ctx.beginPath();
      ctx.moveTo(...joints[i - 1]);
      ctx.lineTo(...joints[i]);
      ctx.strokeStyle = `rgb(255,${green},${blue})`;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.lineWidth = width * (1 - along * 0.75);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    return joints;
  }

  // specks drifting from one point to another
  dust(from, to, { count, color, reach = 1 }) {
    const { ctx } = this;
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const along = (noise(i, 7) + this.time * 0.12) % 1;
      if (along > reach) continue;
      const x = mix(from.x, to.x, along) + (noise(i, 9) - 0.5) * 8;
      const y = mix(from.y, to.y, along) + (noise(i, 11) - 0.5) * 16 * along;
      ctx.globalAlpha = (1 - along) * 0.8;
      ctx.fillRect(x, y, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;
  }

  scanLines() {
    this.ctx.fillStyle = '#00000030';
    for (let y = 0; y < HEIGHT; y += 2) this.ctx.fillRect(0, y, WIDTH, 0.7);
  }
}
