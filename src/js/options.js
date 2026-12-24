// The choices in the Menu. They change what the model contains, so main.js rebuilds
// the whole map whenever one of them changes.
export const options = {
  spoilers: false, // show Avengers: Doomsday. The page always opens with this off
  majorOnly: false, // leave out events that aren't marked "major"
  calm: false, // no moving effects
  restored: null, // what to go back to after a rebuild, see restart() in main.js
};
