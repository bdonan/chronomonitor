// Every sound is a plain tone, so there are no audio files
import { byId } from './dom.js';

// nexus events that already set off the alarm. This one survives a rebuild
export const alarmed = new Set();

let audio = null;

// delay and length in seconds
export function playTone(frequency, delay, length, volume, type) {
  if (!byId('snd').checked) return;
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
  playTone(170, 0, 0.035, 0.25, 'square');
  playTone(90, 0.02, 0.05, 0.2, 'triangle');
}

export function beep() {
  for (const delay of [0.6, 1]) playTone(520, delay, 0.22, 0.09, 'square');
}

export function initSound() {
  byId('dock').addEventListener('pointerdown', (e) => {
    if (e.target.closest('.key,#chips button')) clack();
  });
}
