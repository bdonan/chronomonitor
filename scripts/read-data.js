// Reads /data straight from disk, for scripts that run outside the browser
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (file) => fileURLToPath(new URL(`../data/${file}`, import.meta.url));

export function readData() {
  const problems = [];
  const read = (file) => {
    try {
      return JSON.parse(readFileSync(path(file), 'utf8'));
    } catch (error) {
      problems.push(`data/${file} isn't valid JSON. ${error.message}`);
      return [];
    }
  };
  const readFolder = (folder) =>
    readdirSync(path(folder))
      .filter((name) => name.endsWith('.json'))
      .flatMap((name) =>
        read(`${folder}/${name}`).map((item) => ({ item, file: `data/${folder}/${name}` })),
      );
  return {
    problems,
    earths: read('earths.json'),
    events: readFolder('events'),
    characters: readFolder('characters'),
    stones: read('infinity-stones.json'),
    tvaStops: read('tva-stops.json'),
    heistStops: read('time-heist-stops.json'),
    groups: read('groups.json'),
  };
}
