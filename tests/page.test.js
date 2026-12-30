// Opens the built page in a real browser and uses it the way people do
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { readData } from '../scripts/read-data.js';

const PAGE = new URL('../dist/index.html', import.meta.url).href;
const data = readData();

let browser;
before(async () => {
  try {
    browser = await chromium.launch();
  } catch {
    browser = await chromium.launch({ channel: 'chrome' });
  }
});
after(() => browser?.close());

async function openPage({
  width = 1280,
  height = 800,
  hash = '',
  reducedMotion = 'reduce', // nothing to wait for
} = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // tests shouldn't depend on the network
  await page.route('https://**', (route) => route.abort());
  await page.goto(PAGE + hash);
  await page.waitForFunction(() => document.querySelector('#film-title').textContent);
  return { page, errors, close: () => context.close() };
}

const revealDoomsday = async (page) => {
  await page.click('#menu-button');
  await page.click('#menu label:has(#spoilers)');
  await page.click('#spoilers-yes');
};
const openCast = async (page) => {
  await page.click('#find-button');
  if (await page.isHidden('#cast-panel'))
    await page.click('#event-panel .panel__tabs [data-tab=cast]');
};

for (const spoilers of [false, true])
  test(`every character can be followed from start to end, spoilers ${spoilers ? 'on' : 'off'}`, async () => {
    const { page, errors, close } = await openPage();
    if (spoilers) await revealDoomsday(page);
    await openCast(page);
    // runs inside the page, because clicking thousands of times from here is slow
    const stuck = await page.evaluate(() => {
      const byId = (id) => document.getElementById(id);
      const problems = [];
      const count = document.querySelectorAll('#cast-list button').length;
      for (let i = 0; i < count; i++) {
        const button = document.querySelectorAll('#cast-list button')[i];
        const name = button.textContent;
        button.click();
        for (let clicks = 0; clicks < 200 && !byId('previous-event').disabled; clicks++)
          byId('previous-event').click();
        let steps = 0;
        while (!byId('next-event').disabled && steps < 200) {
          byId('next-event').click();
          steps++;
        }
        if (steps >= 200) problems.push(`${name}: Next never ends`);
        if (/NaN|undefined/.test(byId('selected-event').textContent))
          problems.push(`${name}: bad text`);
        byId('clear-followed').click();
      }
      return problems;
    });
    await page.waitForTimeout(200);
    assert.deepEqual(stuck, []);
    assert.deepEqual(errors, []);
    await close();
  });

test('nothing from Doomsday shows until it is turned on', async () => {
  const { page, close } = await openPage();
  const secrets = [
    ...data.events.filter(({ item }) => item.doomsday).map(({ item }) => item.title),
    ...data.tvaStops.filter((stop) => stop.doomsday).map((stop) => stop.title),
    ...data.characters
      .filter(({ item }) => item.doomsday)
      .map(({ item }) => item.heroName || item.name),
  ];
  assert.ok(secrets.length > 5);

  await openCast(page);
  const cast = await page.innerText('#cast-list');
  await page.click('#cast-panel .panel__tabs [data-tab=events]');
  let found = '';
  // an empty tab only lists one Earth, so search for a letter that's in nearly everything
  for (const letter of 'aeiou') {
    await page.fill('#event-search', letter);
    found += await page.innerText('#event-list');
  }
  for (const secret of secrets) {
    assert.ok(!cast.includes(secret), `the cast list gives away "${secret}"`);
    assert.ok(!found.includes(secret), `search gives away "${secret}"`);
  }
  await close();
});

test('a link opens its event', async () => {
  const { page, errors, close } = await openPage({ hash: '#into-the-ice' });
  await page.waitForFunction(
    () => document.querySelector('#event-title').textContent === 'Into the ice',
  );
  assert.deepEqual(errors, []);
  await close();
});

test('the bar names the open event, and a shared link has a picture', async () => {
  const { page, close } = await openPage({ hash: '#the-snap-in-wakanda' });
  await page.waitForFunction(
    () => document.querySelector('#bar-event-title').textContent === 'The snap in Wakanda',
  );
  const picture = await page.getAttribute('meta[property="og:image"]', 'content');
  const file = new URL(`../dist${new URL(picture).pathname}`, import.meta.url);
  assert.ok(existsSync(file), 'the preview picture is missing from dist');
  await close();
});

test('the hits play without errors', async () => {
  const { page, errors, close } = await openPage({ reducedMotion: 'no-preference' });
  // the snap, a death, and a nexus event
  for (const hash of ['the-snap-in-wakanda', 'lokis-last-trick', 'battle-of-new-york']) {
    await page.evaluate((slug) => {
      document.location.hash = slug;
    }, hash);
    await page.waitForTimeout(1800);
  }
  assert.deepEqual(errors, []);
  await close();
});

test('it works on a phone, upright and sideways', async () => {
  const { page, errors, close } = await openPage({ width: 390, height: 844 });
  await page.click('#hint button');
  await page.click('#next-event');
  await page.click('#card-button');
  assert.ok(await page.isVisible('#event-text'));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.click('#next-event');
  assert.ok(await page.isVisible('#film-title'));
  assert.deepEqual(errors, []);
  await close();
});

test('Major events only leads back to the full map', async () => {
  const { page, errors, close } = await openPage();
  await page.click('#menu-button');
  await page.click('#menu label:has(#major-only)');
  await page.click('#find-button');
  await page.fill('#event-search', 'Quicksilver');
  await page.click('#event-list button');
  await page.waitForFunction(() =>
    document.querySelector('#find-button').textContent.includes('Quicksilver'),
  );
  assert.deepEqual(errors, []);
  await close();
});

const openMet = async (page) => {
  await page.click('#find-button');
  await page.click('.panel:not([hidden]) .panel__tabs [data-tab=met]');
};
const pickPair = async (page, ...names) => {
  for (const [i, name] of names.entries()) {
    await page.click(i ? '#met-second' : '#met-first');
    await page.fill('#met-search', name);
    await page.keyboard.press('Enter');
  }
};

test('Met? says whether two characters have met, and shows it on the map', async () => {
  const { page, errors, close } = await openPage();
  await openMet(page);
  // "thor" has to find Thor before Mighty Thor
  await pickPair(page, 'thor', 'captain marvel');
  assert.equal(await page.innerText('#met-first .met-slot__name'), 'Thor\nSacred Timeline');
  assert.equal(await page.innerText('#met-answer'), '3 times on record');
  await page.click('#met-show');
  assert.equal(await page.textContent('#bar-event-title'), 'The Garden');
  assert.match(await page.textContent('#event-position'), /1 of 3/);

  await pickPair(page, 'shuri', 'jessica jones');
  assert.equal(await page.innerText('#met-answer'), 'Not on record');
  assert.ok(await page.isDisabled('#met-show'));
  assert.match(await page.innerText('#met-details'), /shortest way/);

  // Escape leaves the picker first, then the panel
  await page.click('#met-first');
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#met-answer'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#met-panel'));
  assert.deepEqual(errors, []);
  await close();
});

test('Met? has an answer for every character, and never gives Doomsday away', async () => {
  const { page, errors, close } = await openPage();
  const secrets = data.events.filter(({ item }) => item.doomsday).map(({ item }) => item.title);
  const ids = data.characters
    .filter(({ item }) => !item.doomsday && !item.partOf)
    .map(({ item }) => item.id);
  await openMet(page);
  const problems = await page.evaluate(
    async ({ ids: everyone, secrets: hidden }) => {
      const found = [];
      const opened = new Set();
      const panel = document.querySelector('#met-panel');
      // the same few against everyone, so it covers every character without taking minutes
      for (const first of ['tony', 'thor', 'jessica', 'logan'])
        for (const second of everyone) {
          if (first === second) continue;
          await new Promise((done) => {
            document.defaultView.addEventListener('hashchange', done, { once: true });
            document.location.hash = `met-${first}-and-${second}`;
          });
          const link = panel.querySelector('#met-first').getAttribute('aria-label');
          opened.add(`${link} ${panel.querySelector('#met-second').textContent}`);
          const text = panel.textContent + panel.innerHTML;
          if (/NaN|undefined|Infinity,/.test(text)) found.push(`${first}, ${second}: bad text`);
          for (const secret of hidden)
            if (text.includes(secret)) found.push(`${first}, ${second}: "${secret}"`);
        }
      if (opened.size < everyone.length * 3) found.push(`only ${opened.size} pairs opened`);
      return found;
    },
    { ids, secrets },
  );
  assert.deepEqual(problems, []);
  assert.deepEqual(errors, []);
  await close();
});

test('a link opens a pair, and a broken one is ignored', async () => {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [844, 390],
  ]) {
    const { page, errors, close } = await openPage({
      width,
      height,
      hash: '#met-strange-and-loki',
    });
    assert.equal(await page.innerText('#met-answer'), 'Once on record');
    for (const id of ['met-first', 'met-answer', 'met-copy', 'met-show'])
      assert.ok(await page.isVisible(`#${id}`), `${id} is missing at ${width} wide`);
    await page.click('#met-show');
    assert.equal(await page.textContent('#bar-event-title'), 'Loki falls for 30 minutes');
    assert.equal(await page.isHidden('#met-panel'), width < 900);
    assert.deepEqual(errors, []);
    await close();
  }
  const { page, errors, close } = await openPage({ hash: '#met-tony-and-nobody' });
  assert.ok(await page.isHidden('#met-panel'));
  assert.deepEqual(errors, []);
  await close();
});

test('people snapped away in different places don’t count as together', async () => {
  const { page, close } = await openPage();
  await openCast(page);
  for (const name of ['Black Widow', 'Yelena Belova']) {
    await page.fill('#cast-search', name);
    await page.keyboard.press('Enter');
  }
  assert.equal(await page.textContent('#shared-events'), 'Together · 1');
  await close();
});
