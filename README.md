# Chronomonitor

An interactive map of Marvel film and show timelines, styled after the TVA screens in _Loki_. Each line is a character. Lines meet where characters share an event, across several Earths.

**[Open the map at chronomonitor.live](https://chronomonitor.live)**

![The map in its opening view](screenshot.png)

## What you can do

- Follow one hero, a team or a film series, and step through their story in order
- Search by film, hero or event
- Pick any two characters and see whether they've met, where, and who links them if they haven't
- Switch between Earths, and see where characters cross from one to another
- Follow the Infinity Stones and the stops on the time heist

_Avengers: Doomsday_ is hidden until you turn it on in the Menu. Everything else is shown, so expect spoilers for every other film and show.

## Contribute

Spotted a wrong date or a missing scene? You can fix it without writing any code: the events and characters are plain text files in [`data`](data). [CONTRIBUTING.md](CONTRIBUTING.md) shows how, or [open an issue](../../issues/new/choose) and describe it.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm install
npm start
```

Then open http://localhost:8080. The page reloads when you save a file.

| Command          | What it does                                                           |
| ---------------- | ---------------------------------------------------------------------- |
| `npm start`      | Runs the map on your computer                                          |
| `npm run check`  | Looks for mistakes in the data                                         |
| `npm test`       | Checks the data, builds the page and tries it in a browser             |
| `npm run format` | Tidies up the code                                                     |
| `npm run build`  | Makes `dist/index.html`, the whole map in one file that works anywhere |

`npm test` needs a browser to test in. Get it once with `npx playwright install chromium`.

## Dates

Some dates aren't given on screen. Those are worked out from the films or taken from fan wikis.

## License

| Part                                                | License                                    |
| --------------------------------------------------- | ------------------------------------------ |
| The code, and the page's original design            | [GNU AGPL 3.0 or later](LICENSE)           |
| The timeline data in [`data`](data)                 | [Creative Commons BY-SA 4.0](data/LICENSE) |
| The Chronomonitor logo, videos and scripts for them | Not licensed. All rights reserved          |

Copyright 2026 Ben Donan and contributors.

In short, you can use, change and share the code and the data, even commercially. If you share a changed version, or run one that people use online, you have to offer its source code under the same license. If you reuse the data, credit Chronomonitor and keep the same license. If you publish your own version, give it its own name and logo so nobody mixes the two up. The licenses themselves are what counts, not this summary.

These licenses don't cover:

- Marvel's characters, names and stories, which belong to Marvel and Disney
- The VT323 typeface, which has its own license, the [SIL Open Font License 1.1](src/fonts/OFL.txt)

Versions up to commit [`3169720`](../../tree/3169720) came out under the MIT License, and those copies stay under it.

This is an unofficial fan project. It isn't affiliated with or endorsed by Marvel or Disney, and it uses no official artwork.
