// Every sound is a plain tone, so there are no audio files
import { byId } from './dom.js';

// nexus events that already set off the alarm. This one survives a rebuild
export const alarmed = new Set();

let audio = null;

// delay and length in seconds
export function playTone(frequency, { delay, length, volume, type }) {
  if (!byId('sound').checked) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  } catch {
    // no sound is fine
  }
}

export function clack() {
  playTone(170, { delay: 0, length: 0.035, volume: 0.25, type: 'square' });
  playTone(90, { delay: 0.02, length: 0.05, volume: 0.2, type: 'triangle' });
}

export function beep() {
  for (const delay of [0.6, 1])
    playTone(520, { delay, length: 0.22, volume: 0.09, type: 'square' });
}

// a line ends
export const thud = (delay) => playTone(70, { delay, length: 0.35, volume: 0.3, type: 'sine' });

export function initSound() {
  byId('controls').addEventListener('pointerdown', (e) => {
    if (e.target.closest('.key, .event-cast__key')) clack();
  });
}
