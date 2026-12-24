// Opens the built page in a real browser and uses it the way people do
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { readData } from '../scripts/read-data.js';

const PAGE = new URL('../dist/index.html', import.meta.url).href;
const data = readData();

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(() => browser.close());

async function openPage({ width = 1280, height = 800, hash = '' } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: 'reduce', // nothing to wait for
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // tests shouldn't depend on the network
  await page.route('https://**', (route) => route.abort());
  await page.goto(PAGE + hash);
  await page.waitForFunction(() => document.querySelector('#ttl').textContent);
  return { page, errors, close: () => context.close() };
}

const revealDoomsday = async (page) => {
  await page.click('#gear');
  await page.click('#set label:has(#spo)');
  await page.click('#yes');
};
const openCast = async (page) => {
  await page.click('#who');
  if (await page.isHidden('#pick')) await page.click('#idx .ft [data-f=cast]');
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
      const count = document.querySelectorAll('#pl button').length;
      for (let i = 0; i < count; i++) {
        const button = document.querySelectorAll('#pl button')[i];
        const name = button.textContent;
        button.click();
        for (let n = 0; n < 200 && !byId('prev').disabled; n++) byId('prev').click();
        let steps = 0;
        while (!byId('next').disabled && steps < 200) {
          byId('next').click();
          steps++;
        }
        if (steps >= 200) problems.push(`${name}: Next never ends`);
        if (/NaN|undefined/.test(byId('file').textContent)) problems.push(`${name}: bad text`);
        byId('px').click();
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
  const cast = await page.innerText('#pl');
  await page.click('#pick .ft [data-f=ev]');
  let found = '';
  // an empty tab only lists one Earth, so search for a letter that's in nearly everything
  for (const letter of 'aeiou') {
    await page.fill('#q', letter);
    found += await page.innerText('#rows');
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
    () => document.querySelector('#evt').textContent == 'Into the ice',
  );
  assert.deepEqual(errors, []);
  await close();
});

test('it works on a phone, upright and sideways', async () => {
  const { page, errors, close } = await openPage({ width: 390, height: 844 });
  await page.click('#hint button');
  await page.click('#next');
  await page.click('#tog');
  assert.ok(await page.isVisible('#txt'));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.click('#next');
  assert.ok(await page.isVisible('#ttl'));
  assert.deepEqual(errors, []);
  await close();
});

test('Major events only leads back to the full map', async () => {
  const { page, errors, close } = await openPage();
  await page.click('#gear');
  await page.click('#set label:has(#maj)');
  await page.click('#who');
  await page.fill('#q', 'Quicksilver');
  await page.click('#rows button');
  await page.waitForFunction(() =>
    document.querySelector('#who').textContent.includes('Quicksilver'),
  );
  assert.deepEqual(errors, []);
  await close();
});
