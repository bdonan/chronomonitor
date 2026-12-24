// Dates are decimal years: 2012.5 is the middle of 2012. The map doesn't give every
// year the same room, so dates are turned into "units" first, and busy years get more.
import { options } from '../options.js';

let steps = [];

export function buildTimeScale() {
  // [from this year on, units per year]
  const density = [
    [1930, 0.35],
    [1995, 0.6],
    [2008, 1.4],
    [2018, 4],
    [2018.2, 15],
    [2018.55, 0.5],
    [2023.5, 5],
    [2023.7885, 500], // the time heist, the return and Battle of Earth: two days
    [2023.796, 30],
    [2023.87, 5],
    [2025.2, 3.6],
    ...(options.spoilers
      ? [
          [2028, 9],
          [2029.15, innerWidth <= 900 ? 15 : 6],
        ]
      : [[2028.15, 2]]),
    [2032, 2],
  ];
  let units = 0;
  steps = density.map(([year, perYear], i) => {
    if (i) units += (year - density[i - 1][0]) * density[i - 1][1];
    return { year, perYear, units };
  });
}

const stepFor = (value, key) => {
  let i = 0;
  while (i < steps.length - 2 && value >= steps[i + 1][key]) i++;
  return steps[i];
};

export const unitsAt = (date) => {
  const step = stepFor(date, 'year');
  return step.units + (date - step.year) * step.perYear;
};

export const dateAt = (units) => {
  const step = stepFor(units, 'units');
  return step.year + (units - step.units) / step.perYear;
};

export const densityAt = (date) =>
  Math.min(stepFor(date - 1e-6, 'year').perYear, stepFor(date + 1e-6, 'year').perYear);
