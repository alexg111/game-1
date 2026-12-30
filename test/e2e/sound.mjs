// Browser check of the sound: every sound, every tune and a whole mission through the browser's own audio, judged by numbers,
// then the real game with a mouse and with a finger: heard, muted, remembered, and quiet while out of sight.
// Usage: node test/e2e/sound.mjs [--port 8151]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLASSES = ['fletcher', 'reaver', 'hexer', 'warden'];
const { chromium } = createRequire(import.meta.url)('playwright');
const at = process.argv.indexOf('--port');
const port = at > 0 ? Number(process.argv[at + 1]) : 8151;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'test/e2e/out-sound');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

// ---- by numbers ----

/** Runs in the page: the game's own player on an OfflineAudioContext, fed events, and what came out of it. */
async function measure({ classId, sound }) {
  const [{ createSound }, { SOUNDS }, { MENU }, { DT, FX }] = await Promise.all(['audio/player.js', 'audio/sounds.js', 'audio/menu.js', 'shared/contracts.js'].map((f) => import(`/src/${f}`)));
  const RATE = 44100;
  const db = (x) => Math.round(200 * Math.log10(x || 1e-9)) / 10;
  /** `feed(player, tick)` hands over events; every tick() is one step of game time. */
  async function record(seconds, feed) {
    const real = new OfflineAudioContext(2, RATE * seconds, RATE);
    let now = 0;
    let live = [];
    let most = 0;
    const ctx = { // the real thing, except that it runs on game time while the events are handed over
      state: 'running', destination: real.destination, get currentTime() { return now; },
      createBufferSource() {
        const source = real.createBufferSource();
        const start = source.start.bind(source);
        source.start = (when) => { live.push({ end: when + source.buffer.duration / source.playbackRate.value, source }); most = Math.max(most, live.length); start(when); };
        return source;
      },
    };
    for (const make of ['createGain', 'createDynamicsCompressor', 'createStereoPanner', 'createBuffer']) ctx[make] = (...args) => real[make](...args);
    const player = createSound(() => ctx);
    player.set(sound);
    player.tap();
    const done = [];
    feed(player, () => {
      now += DT;
      live = live.filter((v) => { if (v.end > now) return true; done.push(v.source); v.source.onended(); return false; });
    });
    for (const { source } of live) done.push(source);
    for (const source of done) source.onended = null;
    const both = await real.startRendering();
    const out = both.getChannelData(0);
    const [left, right] = [out, both.getChannelData(1)].map((ear) => ear.reduce((p, x) => Math.max(p, Math.abs(x)), 0));
    const peak = Math.max(left, right);
    const loud = [];
    for (let i = 0; i + RATE * 0.4 <= out.length; i += RATE * 0.4) loud.push(db(Math.sqrt(out.subarray(i, i + RATE * 0.4).reduce((s, x) => s + x * x, 0) / (RATE * 0.4))));
    loud.sort((a, b) => a - b);
    return { peak, left, right, most, median: loud[loud.length >> 1], busy: loud[Math.floor(loud.length * 0.9)], max: loud.at(-1) };
  }

  if (classId) {
    const [{ createSession }, { botInput }, { MISSIONS }, { defaultHeroStats }, { createDropRoller }] = await Promise.all(['sim/session.js', 'sim/bot.js', 'data/missions/index.js', 'game/stats.js', 'game/drops.js'].map((f) => import(`/src/${f}`)));
    const mission = MISSIONS['barrowfields-1'];
    const stats = defaultHeroStats(classId, 1);
    return record(330, (player, tick) => {
      const session = createSession({ mission, seed: 1, heroes: [{ id: 'h', stats }], dropRoller: createDropRoller({ missionLevel: 1, classId }) });
      const hero = session.hero('h');
      let view = hero.view();
      for (let i = 0; i < 320 * 60 && !hero.result(); i++) {
        session.step({ h: botInput(view, stats) }, DT);
        view = hero.view();
        const me = view.heroes[0].x;
        player.react(view.events, (x) => (x - me) / 550);
        tick();
      }
    });
  }
  const heard = {
    bow: { type: FX.SHOT, kind: 'shortbow', hero: 'h' }, archer: { type: FX.SHOT, kind: 'bonearrow' }, axe: { type: FX.SHOT, kind: 'handaxe', hero: 'h' },
    hammer: { type: FX.SHOT, kind: 'tentmallet', hero: 'h' }, wand: { type: FX.SHOT, kind: 'hazelwand', hero: 'h' }, staff: { type: FX.SHOT, kind: 'weathervane', hero: 'h' }, censer: { type: FX.SHOT, kind: 'kippersmoker', hero: 'h' }, grace: { type: FX.SHOT, kind: 'chapelcenser', hero: 'h' },
    javelin: { type: FX.SHOT, kind: 'javelin', hero: 'h' }, dart: { type: FX.SHOT, kind: 'wardarts', hero: 'h' }, harpoon: { type: FX.SHOT, kind: 'harpoon', hero: 'h' },
    sweep: { type: FX.SHOT, kind: 'greataxe', hero: 'h' }, knife: { type: FX.SHOT, kind: 'breadknives', hero: 'h' }, tome: { type: FX.SHOT, kind: 'unabridged', hero: 'h' },
    flutter: { type: FX.SHOT, kind: 'homingpigeons', hero: 'h' }, honk: { type: FX.SHOT, kind: 'loosegoose', hero: 'h' }, chain: { type: FX.SHOT, kind: 'bellclapper', hero: 'h' },
    gong: { type: FX.SHOT, kind: 'dinnergong', hero: 'h' }, flame: { type: FX.SHOT, kind: 'fireeatersflask', hero: 'h' }, squirt: { type: FX.SHOT, kind: 'gravypump', hero: 'h' },
    shine: { type: FX.SHOT, kind: 'burningglass', hero: 'h' }, jar: { type: FX.SHOT, kind: 'glowwormjar', hero: 'h' }, gale: { type: FX.SHOT, kind: 'bottleddraught', hero: 'h' },
    lid: { type: FX.SHOT, kind: 'dustbinlid', hero: 'h' }, punt: { type: FX.SHOT, kind: 'pigsbladder', hero: 'h' }, slop: { type: FX.SHOT, kind: 'stockpot', hero: 'h' },
    snap: { type: FX.EXPLODE, kind: 'largemousetrap', hero: 'h' }, whooo: { type: FX.EXPLODE, kind: 'ghost', hero: 'h' }, swig: { type: FX.HEAVY, kind: 'drink', hero: 'h' },
    hit: { type: FX.HIT, kind: 'rusher' }, crit: { type: FX.CRIT, kind: 'rusher' }, kill: { type: FX.KILL, kind: 'rusher' }, boom: { type: FX.EXPLODE, kind: 'firepot' },
    jump: { type: FX.JUMP }, springs: { type: FX.JUMP, kind: 'bed' }, dodge: { type: FX.DODGE, kind: 'dash' }, thump: { type: FX.DODGE, kind: 'dig' }, coin: { type: FX.PICKUP, kind: 'gold' },
    pocket: { type: FX.PICKUP, kind: 'item' }, treasure: { type: FX.TREASURE }, snatch: { type: FX.SNATCH }, register: { type: FX.CHEER },
    chest: { type: FX.CHEST }, blessing: { type: FX.SHRINE, kind: 'gale' }, hurt: { type: FX.HERO_HURT }, toll: { type: FX.TOLL },
    cart: { type: FX.SHOT, kind: 'cart' }, sling: { type: FX.SHOT, kind: 'doorknob' }, thud: { type: FX.HIT, kind: 'rusher' }, spill: { type: FX.KILL, kind: 'rusher' }, kettle: { type: FX.CHEER },
    spring: { type: FX.SHOT, kind: 'hexbolt' }, clank: { type: FX.HIT, kind: 'rusher' }, undone: { type: FX.KILL, kind: 'rusher' }, alarm: { type: FX.EXPLODE, kind: 'burster' }, weight: { type: FX.EXPLODE, kind: 'escapement' }, ratchet: { type: FX.CHEER },
    cavein: { type: FX.EXPLODE, kind: 'roof' }, unpropped: { type: FX.PART, kind: 'prop' },
    unswung: { type: FX.PART, kind: 'pendulum' }, unweighted: { type: FX.PART, kind: 'weights' }, unwound: { type: FX.PART, kind: 'key' },
    heave: { type: FX.SHOT, kind: 'loaf' }, crust: { type: FX.EXPLODE, kind: 'loaf' }, dismiss: { type: FX.KILL, kind: 'rusher' }, drumroll: { type: FX.CHEER }, dong: { type: FX.EXPLODE, kind: 'bellfounder' },
    yelp: { type: FX.KILL, kind: 'hound' }, tinkle: { type: FX.SHOT, kind: 'note' }, stamp: { type: FX.MACHINE, kind: 'press' }, ballista: { type: FX.SHOT, kind: 'bolt' },
    puncture: { type: FX.KILL, kind: 'balloon' }, boulder: { type: FX.EXPLODE, kind: 'boulder' }, slung: { type: FX.JUMP, kind: 'sling' }, furnace: { type: FX.MACHINE, kind: 'bronze' }, unhung: { type: FX.PART, kind: 'bells' },
  };
  const OWN = { warren: ['sling', 'thud', 'spill', 'kettle', 'cavein', 'unpropped'], clockwork: ['spring', 'clank', 'undone', 'alarm', 'weight', 'ratchet', 'unswung', 'unweighted', 'unwound'], army: ['heave', 'crust', 'dismiss', 'drumroll', 'dong', 'furnace', 'unhung'] }; // what the other factions have instead of the first's
  const whose = (name) => Object.keys(OWN).find((faction) => OWN[faction].includes(name)) || 'risen';
  const out = {};
  for (const name of Object.keys(SOUNDS)) out[name] = await record(6, (player, tick) => { for (let i = 0; i < 60; i++) tick(); player.react([heard[name]], undefined, whose(name)); }); // (the limiter needs a moment to settle)
  for (const name of Object.keys(MENU)) out[name] = await record(3, (player, tick) => { for (let i = 0; i < 60; i++) tick(); player.menu(name); });
  const everything = Object.values(heard).flatMap((event) => [event, event, event]);
  out.crush = await record(62, (player, tick) => { for (let i = 1; i < 60 * 60; i++) { tick(); if (i % 90 === 0) player.react([...everything]); } }); // each time a little different
  out.archer.far = await record(6, (player, tick) => { for (let i = 0; i < 60; i++) tick(); player.react([heard.archer], () => -3); });
  return out;
}

/** Mix every tune, and measure one time round it. */
async function measureTunes() {
  const [{ mix }, { TUNES }] = await Promise.all(['band', 'music'].map((m) => import(`/src/audio/${m}.js`)));
  const out = {};
  for (const [name, { loud }] of Object.entries(TUNES)) {
    const { buffer, seconds, gain } = await mix(name);
    const ears = [0, 1].map((i) => buffer.getChannelData(i).subarray(0, Math.round(seconds * buffer.sampleRate)));
    const eighths = Array.from({ length: 8 }, (_, i) => { const part = ears[0].subarray((i * ears[0].length) / 8, ((i + 1) * ears[0].length) / 8); return gain * Math.sqrt(part.reduce((s, x) => s + x * x, 0) / part.length); });
    out[name] = { loud, seconds, quietest: Math.min(...eighths), loudest: Math.max(...eighths), peak: gain * Math.max(...ears.map((e) => e.reduce((p, x) => Math.max(p, Math.abs(x)), 0))), seam: gain * Math.max(...ears.map((e) => Math.abs(e[0] - e.at(-1)))) };
  }
  return out;
}

async function numbers() {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/src/audio/sounds.js`); // any page from here will do
  const full = { volume: 1, muted: false };
  const [each, muted, ...runs] = await Promise.all([{ sound: full }, { sound: { volume: 1, muted: true } }, ...CLASSES.map((classId) => ({ classId, sound: full }))].map((o) => page.evaluate(measure, o)));
  const { crush, ...sounds } = each;
  check(crush.peak < 1, `every sound at its limit at once, 39 times over, does not clip (peak ${crush.peak.toFixed(2)}, ${crush.most} at once)`);
  for (const [name, { peak, max }] of Object.entries(sounds)) check(peak > 0.05 && peak < 1, `${name} is heard, and does not clip (peak ${peak.toFixed(2)}, ${max} dB)`);
  const { far } = each.archer;
  check(far.left > far.right * 2 && far.right > 0.05, `an archer off to the left is heard from the left (${far.left.toFixed(2)} against ${far.right.toFixed(2)})`);
  check(Object.values(muted).every(({ peak }) => peak === 0), 'mute silences every one of them');
  for (const [i, m] of runs.entries()) {
    const who = CLASSES[i];
    check(m.peak < 1, `a ${who}'s whole mission at full volume does not clip (peak ${m.peak.toFixed(2)}, at most ${m.most} sounds at once)`);
    check(m.max - m.busy < 12 && m.busy > -26 && m.busy < -10, `and stays even: usually ${m.median} dB, busy ${m.busy} dB, loudest ${m.max} dB`);
  }
  for (const [name, t] of Object.entries(await page.evaluate(measureTunes))) {
    check(t.quietest > t.loud * 0.5 && t.loudest < t.loud * 1.6 && t.peak < 0.3 && t.seam < 0.005, `the tune for ${name}: ${t.seconds.toFixed(0)} s, even, under the fight, and round again without a click (peak ${t.peak.toFixed(2)})`);
  }
  await page.close();
}

// ---- in the game ----

async function open(options) {
  const context = await browser.newContext(options);
  await context.addInitScript(() => { // listen in on whatever reaches the speakers
    window.__audio = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(...a) { super(...a); this.ear = this.createAnalyser(); this.ear.fftSize = 32768; window.__audio.push(this); } };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) { if (to === this.context.destination && this.context.ear) connect.call(this, this.context.ear); return connect.call(this, to, ...rest); };
    window.__played = []; // what was started: how long it is, and whether it goes round
    const begin = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...rest) { if (!(this.context instanceof OfflineAudioContext)) window.__played.push({ seconds: this.buffer.duration, tune: this.loop }); return begin.apply(this, rest); };
    window.__loud = () => { const { ear } = window.__audio.at(-1); const x = new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/?seed=1`);
  await page.waitForFunction(() => window.__bb && document.querySelector('[data-action="play"]'));
  return {
    page,
    errors,
    state: () => page.evaluate(() => window.__audio.map((a) => a.state).join()),
    reaches: (state) => page.waitForFunction((s) => window.__audio.at(-1).state === s, state, { timeout: 5000 }).then(() => true, () => false),
    loud: () => page.evaluate(() => window.__loud()),
    /** How many sounds that are not music have been started; and wait for that many tunes. */
    sounds: () => page.evaluate(() => window.__played.filter((p) => !p.tune).length),
    tunes: (many) => page.waitForFunction((n) => window.__played.filter((p) => p.tune).length === n, many, { timeout: 20000 }).then(() => true, () => false),
    kept: () => page.evaluate(() => window.__bb.save.settings.sound),
    async start(press) {
      await press('[data-action="play"]');
      await press('[data-action="start-mission"]');
      await page.waitForFunction(() => window.__bb.view, null, { timeout: 60000 });
    },
  };
}

async function mouse() {
  const { page, errors, state, reaches, loud, sounds, tunes, kept, start } = await open({ viewport: { width: 1280, height: 720 } });
  check(await state() === '', 'no audio is asked for before the first click');
  await page.click('[data-action="play"]');
  check(await reaches('running'), 'the first click starts it');
  await page.waitForTimeout(100);
  check(await sounds() === 1, 'and is heard itself');
  check(await tunes(1), 'the camp has music');
  await page.waitForTimeout(1500);
  check(await loud() > 0.005, 'that can be heard');
  const before = await sounds();
  await page.click('[data-tab="merchant"]');
  await page.click('[data-tab="missions"]');
  check(await sounds() === before + 2, 'the tabs are heard');
  await page.click('[data-action="start-mission"]');
  check(await tunes(2), 'and so has the realm, from the moment one sets off');
  await page.waitForFunction(() => window.__bb.view, null, { timeout: 60000 });
  await page.mouse.move(900, 300);
  const still = await sounds();
  await page.mouse.down();
  await page.waitForTimeout(900);
  check(await loud() > 0.02 && await sounds() > still, 'shooting is heard');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  check(await loud() < 0.001, 'a paused game is quiet');
  await page.focus('.bb-pause [data-action="music"]');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1200);
  check(await loud() > 0.005 && (await kept()).music === 0.75, 'but turning the music up there is heard');
  await page.waitForTimeout(3500);
  check(await loud() < 0.001, 'for a moment');
  await page.click('.bb-pause [data-action="mute"]');
  check((await kept()).muted && await page.locator('[aria-label="Unmute"]').isVisible(), 'mute, from the pause screen');
  await page.screenshot({ path: resolve(outDir, 'pause.png') });
  await page.click('[data-action="resume"]');
  await page.mouse.down();
  await page.waitForTimeout(900);
  check(await page.evaluate(() => window.__bb.view.projectiles.length > 0) && await loud() === 0, 'shooting while muted is silent');
  await page.keyboard.press('Escape');
  await page.click('[data-action="restart"]');
  await page.waitForFunction(() => window.__bb.view && window.__bb.view.hud.time < 2, null, { timeout: 60000 });
  check(!await page.evaluate(() => window.__bb.paused), 'starting over from the pause screen');
  await page.reload();
  await page.click('[data-action="play"]');
  check((await kept()).muted && await page.locator('.bb-camp [aria-label="Unmute"]').isVisible(), 'mute survives a reload');
  await page.click('.bb-camp [data-action="mute"]');
  await page.focus('.bb-camp [data-action="volume"]');
  const quiet = await sounds();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
  check(await loud() > 0.005 && await sounds() > quiet, 'changing the volume in the camp plays a sound to judge it by');
  await page.reload();
  await page.click('[data-action="play"]');
  const { volume, muted } = await kept();
  check(Math.abs(volume - 0.5) < 1e-9 && !muted && await page.inputValue('.bb-camp [data-action="volume"]') === '50', 'and so does the volume');
  await page.screenshot({ path: resolve(outDir, 'camp.png') });
  check(await tunes(1), 'there is music again');
  await page.focus('.bb-camp [data-action="music"]');
  await page.keyboard.press('Home');
  await page.waitForTimeout(2500);
  check(await loud() < 0.001, 'the music all the way down is none');
  await page.click('[data-tab="merchant"]');
  await page.waitForTimeout(50);
  check(await loud() > 0.005, 'and the menus are still heard');
  await page.reload();
  await page.click('[data-action="play"]');
  await page.waitForTimeout(3000);
  check((await kept()).music === 0 && await tunes(0) && await page.inputValue('.bb-camp [data-action="music"]') === '0', 'it stays down after a reload');
  check(errors.length === 0, `no errors ${errors[0] || ''}`);
}

async function finger() {
  const { page, errors, reaches, loud, kept, start } = await open({ viewport: { width: 667, height: 280 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await start((what) => page.locator(what).tap());
  check(await reaches('running'), 'a finger: the first tap starts it');
  const shoot = async () => { await page.locator('#touch .shoot').tap(); await page.waitForTimeout(250); };
  await shoot();
  check(await loud() > 0.02, 'a finger: shooting is heard');
  const hide = (hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  await hide(true);
  check(await reaches('suspended'), 'a finger: it stops when the game goes out of sight');
  await hide(false);
  check(await reaches('running'), 'a finger: and starts again on coming back');
  await page.evaluate(() => window.__audio.at(-1).suspend()); // a phone may refuse to until the next tap
  await shoot();
  check(await reaches('running'), 'a finger: or at the next tap');
  await page.locator('#touch .pause').tap();
  const [bar, mute] = await Promise.all(['volume', 'mute'].map((a) => page.locator(`.bb-pause [data-action="${a}"]`).boundingBox()));
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const y = bar.y + bar.height / 2;
  await touch('touchStart', { x: bar.x + bar.width * 0.7, y });
  await touch('touchMove', { x: bar.x + bar.width * 0.4, y });
  await touch('touchMove', { x: bar.x + 12, y });
  await touch('touchEnd');
  await page.waitForTimeout(100);
  check((await kept()).volume <= 0.1, `a finger: drags the volume (${(await kept()).volume})`);
  await page.touchscreen.tap(mute.x + mute.width / 2, mute.y - 6);
  await page.waitForTimeout(100);
  check((await kept()).muted, 'a finger: a tap close to the mute button is close enough');
  await page.screenshot({ path: resolve(outDir, 'phone.png') });
  check(errors.length === 0, `a finger: no errors ${errors[0] || ''}`);
}

try {
  await Promise.all([numbers(), mouse(), finger()]);
} catch (e) {
  failures.push(e.message);
  console.error(e);
} finally {
  await browser.close();
  server.kill();
}
console.log(failures.length ? `sound: ${failures.length} failed` : 'sound: ok');
process.exitCode = failures.length ? 1 : 0;
