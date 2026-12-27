# Contributing

Thanks for helping. Most changes are to the story, not the code, and those only need a text editor.

## What you agree to

You keep the copyright to your work. By sending a change, you agree that:

- You made it yourself, or you have the right to share it.
- It comes out under the same license as the part you changed: [AGPL 3.0 or later](LICENSE) for the code, [CC BY-SA 4.0](data/LICENSE) for anything in `data`.
- Ben Donan, who runs the project, can also use it outside those licenses. You give him permanent, worldwide permission, free of charge, to use, change, publish and relicense your change, and to pass that permission on. That includes videos and paid versions of the project.

The last point is there because the project may earn money one day, through videos for example. The open version of your change stays open either way.

If you can't agree to this, please [open an issue](../../issues/new/choose) that describes the change instead.

## Fix or add an event

Events are in `data/events`, one file for each Earth. You can edit them right on GitHub: open a file, press the pencil, and GitHub offers to send your change as a pull request.

This is a complete event:

```json
{
  "id": "battle-of-new-york",
  "film": "The Avengers",
  "title": "Battle of New York",
  "date": 2012.34,
  "cast": ["tony", "steve", "thor", "bruce", "natasha", "clint", "loki"],
  "text": "What happens, in a sentence or two."
}
```

- **id** is a unique name, in lower case with dashes. The title works well.
- **date** is a year with a decimal. The middle of 2012 is `2012.5`, and each month is about `0.08`. Keep the file in date order.
- **cast** uses the ids in `data/characters`.
- **text** should be short, and match what the film shows. If the films don't explain something, say that instead of guessing.

These are optional:

| Field             | What it does                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `major`           | `true` keeps it in "Major events only"                                                                                                                                         |
| `creditsScene`    | `true` for a scene in or after the credits                                                                                                                                     |
| `shownAfter`      | The film whose credits first showed this scene, if it belongs to a later film                                                                                                  |
| `lasts`           | How long it goes on, in years                                                                                                                                                  |
| `stones`          | Infinity Stones that are there but don't change hands                                                                                                                          |
| `nexus`           | Makes it a nexus event: a `kind` (`branch`, `cross`, `end`, `merge` or `one`), a `shape` (any whole number, it picks how the branch looks), and `from` and `to` for a crossing |
| `links`           | Dashed lines to other dates, for time travel                                                                                                                                   |
| `castStatus`      | What to show for one character here instead of "Alive", like `{ "steve-old": "Old man" }`                                                                                      |
| `doomsday`        | `true` hides it until Doomsday spoilers are on                                                                                                                                 |
| `withoutSpoilers` | Fields to use instead while Doomsday is hidden                                                                                                                                 |

## Add a character

Characters are in `data/characters`, again one file for each Earth:

```json
{
  "id": "tony",
  "name": "Tony Stark",
  "heroName": "Iron Man",
  "color": "#ff5140",
  "from": 1970.4,
  "to": 2023.8,
  "ending": "died"
}
```

- **from** and **to** are when their line starts and stops. It starts at their first event if that's later.
- **ending** says why it stops: `died`, `erased`, `left`, `over` or `home`. Leave it out if nobody knows.
- **alsoKnownAs** is extra words that search should find.
- **gaps** are times they're away, like `{ "from": 2018.39, "to": 2023.7924, "kind": "blip" }`. The kinds are `blip`, `frozen`, `quantum`, `captive`, `past` and `unknown`.
- **names** are what they're called from each date on.
- **moves** are changes of home Earth.
- **lane** is optional. It sets which row their line is in on Earth-616. Without it they get a free one.

Teams and film series are in `data/groups.json`.

## Spoilers

_Avengers: Doomsday_ stays hidden until someone turns it on. If you mention it anywhere, check that the event has `"doomsday": true`, or that `withoutSpoilers` has a version that doesn't give it away.

## Check your change

```sh
npm install
npm run check
npm start
```

`npm run check` tells you about misspelled ids, missing fields and dates out of order. The same checks run on your pull request, so you can also skip this and see what GitHub says.

## Change the code

```
data/             events, characters, Earths, teams: everything about the story
src/index.html    the page
src/styles/       how it looks: one file for each part, listed in index.css
src/js/
  main.js         starts everything, and rebuilds it when a Menu option changes
  state.js        everything that changes while you use the map
  model/          turns the data into characters, events, lanes and dates
  view/           draws the map
  ui/             the panels, keys and gestures
scripts/          build, local server and data check
tests/            tries the finished page in a real browser
```

Some words the code uses a lot:

- A **date** is a year, like `2012.5`. Busy years get more room on the map, so dates are turned into **units** first, usually in a variable called `at`. `unitsAt(date)` and `xAt(at)` do the conversions.
- **detail** is how far you're zoomed in. At 0 there's one line for each Earth, and at 1 there's one for each character.
- A **meeting** is a character's place in an event, and a **detour** is their line stepping around one they aren't part of.

A few things to keep in mind:

- Call `requestDraw()` after changing something that shows on the map.
- Turning on spoilers rebuilds everything. Each `init` function runs again, so set its variables there, and give listeners on `window` the `lifetime.signal`.
- It has to work with a keyboard, a screen reader, a phone, and with moving effects off.
- No official artwork, logos or photos. Everything is drawn in code.

### Code style

`npm run lint` checks all of this, and `npm run format` fixes what it can.

**HTML**

- Use the element that says what it is: `nav`, `main`, `section`, `button`. No inline styles or scripts.
- Ids and classes are lower case with dashes, and say what the thing is.
- Ids are for the code and for `aria-` attributes. Styles only use classes.

**CSS**

- Classes are named `block`, `block__part` and `block--variant`, like `event-card__title`.
- Colors and sizes used in more than one place are variables in `tokens.css`.
- Rules for phones go inside the part they change.
- No `!important`. The layers in `index.css` decide what wins.
- There's no Sass, because plain CSS has variables and nesting now.

**JavaScript**

- Use whole words for names. Only `x`, `y`, `i`, `e` for a browser event, and `a` and `b` in a sort can be short.
- Keep functions small, with four parameters at most. After that, pass an object.
- Use `===`. The one exception is `== null`, for "null or undefined".
- Write a comment when the reason isn't clear from the code.

Run `npm run format`, `npm run lint` and `npm test` before you send it.
