// Gathers everything in /data into plain arrays. Nothing here knows about drawing.
import earthList from '../../data/earths.json';
import groups from '../../data/groups.json';
import stones from '../../data/infinity-stones.json';
import heistStops from '../../data/time-heist-stops.json';
import tvaStops from '../../data/tva-stops.json';
import tvaCharacters from '../../data/characters/tva.json';

import doomsdayEarthEvents from '../../data/events/1127-doomsdays-other-earth.json';
import erasedXMenEvents from '../../data/events/10005-x-men-erased.json';
import xMenEvents from '../../data/events/10005-x-men.json';
import fantasticFourEvents from '../../data/events/828-fantastic-four.json';
import battleworldEvents from '../../data/events/battleworld.json';
import sacredTimelineEvents from '../../data/events/616-sacred-timeline.json';
import illuminatiEvents from '../../data/events/838-illuminati.json';
import spiderMan2002Events from '../../data/events/96283-spider-man-2002.json';
import spiderMan2012Events from '../../data/events/120703-spider-man-2012.json';

import doomsdayEarthCharacters from '../../data/characters/1127-doomsdays-other-earth.json';
import erasedXMenCharacters from '../../data/characters/10005-x-men-erased.json';
import xMenCharacters from '../../data/characters/10005-x-men.json';
import fantasticFourCharacters from '../../data/characters/828-fantastic-four.json';
import battleworldCharacters from '../../data/characters/battleworld.json';
import sacredTimelineCharacters from '../../data/characters/616-sacred-timeline.json';
import illuminatiCharacters from '../../data/characters/838-illuminati.json';
import spiderMan2002Characters from '../../data/characters/96283-spider-man-2002.json';
import spiderMan2012Characters from '../../data/characters/120703-spider-man-2012.json';

// The keys match the ids in data/earths.json
const eventsByEarth = {
  1127: doomsdayEarthEvents,
  '10005-erased': erasedXMenEvents,
  10005: xMenEvents,
  828: fantasticFourEvents,
  battleworld: battleworldEvents,
  616: sacredTimelineEvents,
  838: illuminatiEvents,
  96283: spiderMan2002Events,
  120703: spiderMan2012Events,
};

const charactersByEarth = {
  1127: doomsdayEarthCharacters,
  '10005-erased': erasedXMenCharacters,
  10005: xMenCharacters,
  828: fantasticFourCharacters,
  battleworld: battleworldCharacters,
  616: sacredTimelineCharacters,
  838: illuminatiCharacters,
  96283: spiderMan2002Characters,
  120703: spiderMan2012Characters,
};

const withEarth = (byEarth) =>
  earthList.flatMap(({ id }) => byEarth[id].map((item) => ({ ...item, earth: id })));

export const data = {
  earths: earthList,
  events: withEarth(eventsByEarth),
  characters: [
    ...withEarth(charactersByEarth),
    ...tvaCharacters.map((character) => ({ ...character, earth: 'tva' })),
  ],
  stones,
  tvaStops,
  heistStops,
  ...groups,
};
