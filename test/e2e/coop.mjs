// Browser check of playing together: whole pages, on the relay that tools/serve.js has beside the game. People first: an invitation, a
// code typed in, setting off, going down and being got up, the menu, the host going home and coming back. Then a beginner who goes along
// to a harder tier, and four bots, who finish a mission between them.
// Usage: node test/e2e/coop.mjs [--port 8126] [--only people|tiers|bots]
// Not a node:test file on purpose, so `npm test` stays browser-free.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const port = Number(arg('port', 8126));
const only = arg('only', '');
const outDir = resolve(root, 'test/e2e/out-coop');
mkdirSync(outDir, { recursive: true });
const url = (query = '') => `http://localhost:${port}/${query}`;

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));
const browser = await chromium.launch();
const failures = [];
const errors = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

async function newPage(name, { width = 1280, height = 720, phone = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  if (!phone) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://localhost:${port}` });
  const page = await context.newPage();
  const quiet = /fonts\.(googleapis|gstatic)/;
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !quiet.test(m.text())) errors.push(`${name}: ${m.text()}`); });
  return page;
}
const shot = (page, name) => page.screenshot({ path: resolve(outDir, `${name}.png`) });
const state = (page) => page.evaluate(() => {
  const { run, view, party, ui } = window.__bb;
  return {
    screen: ui.screen, party: party.state, members: party.members.length, out: party.out && party.out.mission, runs: !!(run && run.session.horde), t: view && view.t, over: view && view.hud.state,
    heroes: view ? view.heroes.map((h) => ({ classId: h.classId, down: h.down, raise: h.raise, x: h.x, me: h.id === view.me })) : [], use: view && view.hud.use && view.hud.use.kind, enemies: view ? view.enemies.length : 0,
  };
});
/** Wait until something is so of a page; says so if it never is. */
async function until(page, what, test, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    const now = await state(page);
    if (test(now)) { check(true, what); return now; }
    if (Date.now() > end) { check(false, `${what} (${JSON.stringify(now).slice(0, 400)})`); return now; }
    await page.waitForTimeout(60);
  }
}
const texts = (page, selector) => page.$$eval(selector, (all) => all.map((el) => el.textContent.trim()));

async function people() {
  const [ann, bob, cat] = [await newPage('ann'), await newPage('bob', { width: 844, height: 390, phone: true }), await newPage('cat', { width: 1024, height: 600 })];

  // Ann starts a party, and gets a link to send.
  await ann.goto(url());
  await ann.click('[data-action="play"]');
  await ann.click('[data-action="party"]');
  await shot(ann, '1-play-together');
  await ann.click('[data-action="party-start"]');
  await until(ann, 'a party is started, with one in it', (s) => s.party === 'up' && s.members === 1);
  const code = await ann.getAttribute('[data-party-code]', 'data-party-code');
  check(/^[B-Z]{5}$/.test(code), `it has a code to read out (${code})`);
  check(ann.url().includes(`party=${code}`), 'which is in the address, so that a page that is loaded again comes back to it');
  await ann.click('[data-action="party-invite"]');
  await ann.waitForTimeout(200);
  const link = await ann.evaluate(() => navigator.clipboard.readText());
  check(link === url(`?party=${code}`), `the link to send is short and to the point (${link})`);

  // Bob follows the link, on a phone. Cat types the code in, wrong at first.
  await bob.goto(link);
  await until(bob, 'whoever follows the link is in the party before they have pressed anything', (s) => s.party === 'up' && s.members === 2);
  await bob.tap('[data-action="play"]');
  await bob.tap('[data-class="warden"]');
  await cat.goto(url());
  await cat.click('[data-action="play"]');
  await cat.click('[data-class="hexer"]');
  await cat.click('[data-action="party"]');
  await cat.fill('[data-field="party-code"]', 'aeiou');
  await cat.click('[data-action="party-join"]');
  check((await texts(cat, '.bb-party-card .bb-reason')).join() !== '', 'a code that is none is turned down, and it is said why');
  await cat.fill('[data-field="party-code"]', ` ${code.toLowerCase()} `);
  await cat.press('[data-field="party-code"]', 'Enter');
  await until(cat, 'one that is typed in works, small letters and all', (s) => s.party === 'up' && s.members === 3);
  await ann.waitForTimeout(500);
  check((await texts(ann, '.bb-seat-name')).join() === 'Fletcher,Warden,Hexer,Nobody yet', `Ann sees who has come: ${(await texts(ann, '.bb-seat-name')).join()}`);
  await shot(ann, '2-three-in-it');
  await bob.tap('[data-action="party"]');
  await bob.waitForTimeout(300);
  await shot(bob, '3-on-a-phone');
  const cut = await bob.evaluate(() => { const card = document.querySelector('.bb-party-card'); return card.scrollHeight - card.clientHeight; });
  check(cut <= 1, `the card fits on a phone held sideways (${cut} px too tall)`);
  await cat.click('[data-action="party-close"]');
  await bob.tap('[data-action="party-close"]');
  for (const [page, width, height] of [[ann, 1280, 720], [cat, 1024, 600], [bob, 568, 320], [bob, 667, 375], [bob, 844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll('.bb-camp-bar *')].map((el) => el.getBoundingClientRect().right)) - innerWidth);
    check(over <= 1, `the bar with the party in it fits a window of ${width} by ${height}${over > 1 ? ` (${Math.round(over)} px too wide)` : ''}`);
    await shot(page, `bar-${width}`);
  }
  await bob.tap('[data-action="party"]');

  // One sets off, everybody goes; Bob has the card open and goes all the same.
  await ann.click('[data-action="party-close"]');
  await ann.click('[data-action="start-mission"]');
  await Promise.all([[ann, 'Ann'], [bob, 'Bob'], [cat, 'Cat']].map(([page, name]) => until(page, `${name} is out there with the other two`, (s) => s.screen === null && s.heroes.length === 3, 40000)));
  let runs = [];
  for (let i = 0; i < 40 && runs.length !== 1; i++) { await ann.waitForTimeout(250); runs = (await Promise.all([ann, bob, cat].map(state))).filter((s) => s.runs); }
  check(runs.length === 1, 'and one of them runs the horde');
  const covered = await bob.evaluate(() => {
    window.__bb.ui.toast('The Hexer is with you.');
    const note = document.querySelector('.bb-toast').getBoundingClientRect();
    return [...document.querySelectorAll('#touch button')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > note.left && r.left < note.right && r.bottom > note.top && r.top < note.bottom; }).map((el) => el.textContent);
  });
  check(covered.length === 0, `who has come is said beside Bob's buttons, not on them (${covered.join() || 'none'})`);
  await shot(bob, '4-out-there-phone');

  // Bob goes down, and Ann gets him up.
  await bob.evaluate(async () => { const { hurtHero } = await import('/src/sim/hero-body.js'); const { debug } = window.__bb.run.hero; Object.assign(debug.hero, { hp: 1, invulnT: 0 }); hurtHero(debug, 10, debug.hero.x - 10, 0); });
  await until(ann, 'Ann sees Bob go down', (s) => s.heroes.some((h) => h.classId === 'warden' && h.down));
  await ann.evaluate(() => { const other = window.__bb.view.heroes.find((h) => h.down); window.__bb.run.hero.debug.hero.x = other.x - 30; });
  await until(ann, 'and is asked to do something about it', (s) => s.use === 'ally');
  await ann.keyboard.down('f');
  await until(ann, 'holding the key gets him up bit by bit', (s) => s.heroes.some((h) => h.down && h.raise > 0.3));
  await Promise.all([shot(ann, '5-getting-him-up'), shot(cat, '6-seen-by-the-third')]);
  await until(bob, 'and up he is', (s) => s.heroes.find((h) => h.me).down === false, 5000);
  await ann.keyboard.up('f');

  // There is no pausing.
  await ann.keyboard.press('Escape');
  const before = await state(ann);
  await ann.waitForTimeout(700);
  const after = await state(ann);
  check(after.screen === 'pause' && after.t > before.t + 0.3, 'time goes on behind the menu');
  check(await ann.$('[data-action="restart"]') === null, 'which does not offer to start again');
  await shot(ann, '7-no-pausing');

  // The host goes home; the others carry on; and she can come back.
  await ann.click('[data-action="leave"]');
  await until(cat, 'the host leaves, and the other two play on', (s) => s.heroes.length === 2 && s.over === 'playing');
  await cat.waitForTimeout(400);
  const left = [await state(bob), await state(cat)];
  check(left.filter((s) => s.runs).length === 1, 'with the horde on one of their devices');
  await ann.click('[data-action="back-to-camp"]');
  await ann.click('[data-tab="missions"]');
  check((await texts(ann, '[data-action="start-mission"]')).join() === 'Join them', 'in the camp she can see that they are still out');
  check((await state(ann)).screen === 'camp', 'and is not dragged back in');
  await Promise.all([bob, cat].map((page) => page.evaluate(() => window.__bb.party.awake(false)))); // both look at something else for a moment
  await until(ann, 'the others may be gone for a moment', (s) => s.out === null);
  await Promise.all([bob, cat].map((page) => page.evaluate(() => window.__bb.party.awake(true))));
  await until(ann, 'and be back', (s) => s.out !== null);
  await ann.waitForTimeout(300);
  check((await state(ann)).screen === 'camp', 'which is no reason to drag her in either');
  await shot(ann, '8-join-them');
  await ann.click('[data-action="start-mission"]');
  const back = await until(ann, 'she joins them again', (s) => s.screen === null && s.heroes.length === 3, 40000);
  const [me] = back.heroes.filter((h) => h.me);
  check(back.heroes.some((h) => !h.me && Math.abs(h.x - me.x) < 400), 'and turns up beside one of them');
  await until(ann, 'and does not take the horde off anybody', (s) => !s.runs && s.enemies > 0);

  // Everybody leaves the party, and the game is as it was.
  await ann.keyboard.press('Escape');
  await ann.click('[data-action="leave"]');
  await ann.click('[data-action="back-to-camp"]');
  await ann.click('[data-action="party"]');
  await ann.click('[data-action="party-leave"]');
  await until(ann, 'she leaves the party', (s) => s.party === 'off');
  check(!ann.url().includes('party='), 'and it is gone from the address');
  await ann.click('[data-action="party-close"]');
  await ann.click('[data-tab="missions"]');
  await ann.click('[data-action="start-mission"]');
  await until(ann, 'alone she plays alone, with second winds', (s) => s.screen === null && s.heroes.length === 1, 40000);
  check(await ann.evaluate(() => window.__bb.view.hud.secondWinds) === 2, 'two of them');
}

/** Somebody who has the Barrowfields' second tier takes a beginner there. */
async function tiers() {
  const [old, young] = [await newPage('old'), await newPage('young', { width: 844, height: 390, phone: true })];
  await old.goto(url());
  await old.evaluate(async () => {
    const [{ newSave, applyMissionResult, storeSave }, { MISSION_ORDER }] = await Promise.all([import('/src/game/save.js'), import('/src/data/missions/index.js')]);
    const done = (save, missionId) => applyMissionResult(save, { missionId, state: 'complete', time: 300, kills: 100, gold: 2000, xp: 2600, downs: 0, score: 9000, stars: 3, items: [], fervorPeak: 3 }, []).save;
    storeSave(localStorage, MISSION_ORDER.slice(0, 5).reduce(done, newSave({ seed: 3 })));
  });
  await old.goto(url('?party=VWXZB'));
  await old.click('[data-action="play"]');
  await old.click('[data-realm="barrowfields"]');
  await old.click('[data-tier="2"]');
  await old.click('[data-mission="barrowfields-2"]');
  await young.goto(url('?party=VWXZB'));
  await young.tap('[data-action="play"]');
  await until(old, 'a beginner has come', (s) => s.members === 2);
  await old.click('[data-action="start-mission"]');
  await Promise.all([old, young].map((page) => until(page, 'and goes along', (s) => s.screen === null && s.heroes.length === 2, 40000)));
  const seen = (page) => page.evaluate(() => { const { run, save } = window.__bb; const { id, tier, level, stars } = run.mission; return { same: JSON.stringify([id, tier, level, stars]), tier, itemLevel: run.itemLevel, hero: save.characters[save.activeClass].level }; });
  const [a, b] = [await seen(old), await seen(young)];
  check(a.tier === 2 && a.same === b.same, `to the same mission: tier 2, the same enemies and the same stars (${a.same}, ${b.same})`);
  check(b.itemLevel <= b.hero + 2, `where what the beginner finds can be worn by a beginner (level ${b.itemLevel} at ${b.hero})`);

  await old.keyboard.press('Escape');
  await old.click('[data-action="leave"]');
  await until(young, 'the other goes home, and the beginner carries on', (s) => s.runs && s.heroes.length === 1 && s.over === 'playing');
  await old.click('[data-action="back-to-camp"]');
  await until(old, 'who can be joined again', (s) => s.out === 'barrowfields-2');
  await old.click('[data-action="start-mission"]');
  await until(old, 'and is', (s) => s.screen === null && s.heroes.length === 2, 40000);
  await young.keyboard.press('Escape');
  await young.click('[data-action="leave"]');
  await young.click('[data-action="back-to-camp"]');
  await until(young, 'home again, the beginner sees where the other is', (s) => s.out === 'barrowfields-2');
  await young.waitForTimeout(300);
  await shot(young, '11-a-tier-not-open');
  const card = await young.locator('.bb-mission').textContent();
  check(/Tier 2/i.test(card) && /Join them/.test(card) && await young.locator('[data-tier]').count() === 0, 'on a card that says tier 2, and leaves nothing to choose');
  check((await seen(young)).same === a.same, 'though it is not open to them');

  // The other goes home for good, and the beginner is left with what is open to them.
  await old.keyboard.press('Escape');
  await old.click('[data-action="leave"]');
  await until(young, 'the other is home as well', (s) => s.out === null);
  await young.waitForTimeout(300);
  const own = await young.locator('.bb-mission').textContent();
  check(!/Tier 2/i.test(own) && /Let's go!/.test(own), 'and the beginner has a mission of their own to go to');
}

async function bots() {
  const code = 'QWRTZ';
  const classes = ['fletcher', 'reaver', 'hexer', 'warden'];
  const pages = await Promise.all(classes.map(async (classId) => {
    const page = await newPage(classId, { width: 800, height: 450 });
    await page.goto(url(`?bot=1&speed=6&class=${classId}&party=${code}&seed=3`));
    return page;
  }));
  await Promise.all(pages.map((page, i) => until(page, `the ${classes[i]} is out with the other three`, (s) => s.heroes.length === 4, 60000)));
  await shot(pages[0], '9-four-of-them');
  const seen = () => Promise.all(pages.map((page) => page.evaluate(() => window.__bb.run.hero.debug.totals.deathsSeen)));
  const ends = await Promise.all(pages.map((page, i) => until(page, `the ${classes[i]} is home again`, (s) => s.screen === 'results', 120000)));
  const counts = await seen();
  const results = await Promise.all(pages.map((page) => page.evaluate(() => ({ state: window.__bb.result.state, kills: window.__bb.result.kills, gold: window.__bb.result.gold, purse: window.__bb.save.gold, stars: Object.keys(window.__bb.save.missions).length }))));
  console.log('     ', JSON.stringify(results), 'deaths seen', counts.join());
  check(ends.length === 4 && results.every((r) => r.state === 'complete'), 'the mission is done');
  check(new Set(counts).size === 1 && counts[0] > 100, `and all four have seen the same dead (${counts.join()})`);
  check(results.every((r) => r.purse >= r.gold && r.stars === 1), 'and each has it in a save of their own');
  check(new Set(results.map((r) => r.gold)).size > 1, 'with what they found themselves');
  await shot(pages[2], '10-results');
}

try {
  const wanted = (name) => only === '' || only === name;
  await Promise.all([wanted('people') && people(), wanted('tiers') && tiers()]);
  if (wanted('bots')) await bots(); // by themselves: four pages at six times the pace leave nothing for others to paint a mission with
} catch (error) {
  check(false, `it got to the end (${error.message.split('\n')[0]})`);
}
if (errors.length) { console.log(`PAGE ERRORS:\n${[...new Set(errors)].slice(0, 20).join('\n')}`); failures.push('page errors'); }
await browser.close();
server.kill();
console.log(failures.length ? `coop: FAILED (${failures.length})` : 'coop: ok');
process.exit(failures.length ? 1 : 0);
