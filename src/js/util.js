export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const mix = (from, to, amount) => from + (to - from) * amount;
// 0 to 1, easing in and out
export const smooth = (amount) => {
  const x = clamp(amount, 0, 1);
  return x * x * (3 - 2 * x);
};

// the same "random" number between 0 and 1 for the same two inputs
export const noise = (i, seed) => {
  const value = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

// lower case, no accents or punctuation: used for search and for links
export const plainText = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
// does the text contain every typed word? "spiderman" finds "Spider-Man" too
export const matcher = (query) => {
  const words = plainText(query).split(' ').filter(Boolean);
  const matches = (text) => {
    const plain = plainText(text);
    const joined = plain.replace(/ /g, '');
    return words.every((word) => plain.includes(word) || joined.includes(word));
  };
  return { empty: !words.length, matches };
};

// browser storage can be missing or blocked, and the map has to work without it
export const load = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const save = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // nothing to do: the choice just won't be remembered
  }
};
