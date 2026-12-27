// Boot, main loop and scene switching. With src/render, src/ui and src/input.js, the only code that touches the DOM.
// Flow: title -> camp -> mission -> results -> camp. The save lives here; the camp changes it through host.setSave.
import { DT, MISSION_STATE } from './shared/contracts.js';
import { createSession } from './sim/session.js';
import { partyBot } from './sim/party-bot.js';
import { missions, MISSION_ORDER } from './data/missions/index.js';
import { createRenderer } from './render/renderer.js';
import { SEEN_W } from './render/camera.js';
import { createInput } from './input.js';
import { createTouch, touchMode } from './touch/touch.js';
import { createPad, padMode } from './pad/pad.js';
import { createUi } from './ui/ui.js';
import { createSound } from './audio/player.js';
import { changed, pressed } from './audio/menu.js';
import { activeCharacter, applyMissionResult, loadSave, soundOf, storeSave, switchClass } from './game/save.js';
import { computeHeroStats } from './game/stats.js';
import { createDropRoller, rollMissionChest } from './game/drops.js';
import { atTier, itemLevelAt } from './game/tiers.js';
import { firstBell } from './game/unlocks.js';
import { createParty } from './party/party.js';
import { dial, memberId, newCode, newWord, reachable, readCode, version } from './party/line.js';
import { PARTY } from './ui/party-words.js';

const HERO = 'hero-1';
const END_PAUSE = 2.2; // seconds between the mission ending and the results, so the moment lands

// Query parameters for automated runs: ?bot=1 lets a bot play, &speed=N runs the simulation N times faster,
// &seed=N fixes the mission's seed, &mission=id, &tier=2 and &class=id pick what the bot starts with, &light=blueHour (or
// afternoon) overrides the hour the mission is drawn at. ?party=CODE is for everybody: it is what an invitation looks like.
const params = new URLSearchParams(location.search);
const speed = Math.max(1, Math.min(16, Number(params.get('speed')) || 1));
const useBot = params.has('bot');
const fixedSeed = params.has('seed') ? Number(params.get('seed')) || 1 : null;

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.screenToWorld(x, y));

// ---- save ----

let storage = null;
try { storage = window.localStorage; } catch { /* storage is blocked: play without saving, the camp says so */ }
const loaded = loadSave(storage);
let save = loaded.save;

function persist() {
  if (!storeSave(storage, save).ok && loaded.status !== 'no-storage') ui.toast('Could not write the save. Progress may not survive closing this page.');
}

// ---- sound ----

const sound = createSound();
sound.set(soundOf(save));
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, sound.tap, true);
document.addEventListener('visibilitychange', () => sound.away(document.hidden));
document.getElementById('ui').addEventListener('click', ({ target }) => { // before the button gets it: by then it may be gone
  const button = target.closest('.bb-app button');
  if (button) sound.menu(pressed(button.dataset, button.getAttribute('aria-disabled') === 'true'));
}, true);

/** The tune for where the player is: the realm's from the moment they set off, the camp's everywhere else. */
function playMusic() {
  const away = ui.screen === 'loading' || (run && !run.result && ui.screen !== 'camp' && ui.screen !== 'title');
  sound.music(away ? bound.faction : 'camp', ui.screen === 'pause' && !run.together);
}

// ---- missions ----

/** @type {null | {mission:any, itemLevel:number, session:any, heroId:string, hero:any, stats:any, seed:number, view:any, ended:boolean, endTimer:number, result:any, together:boolean}} */
let run = null;
let paused = false;
let bound = null; // the mission they set off for last
const perf = { step: [], draw: [], frame: [] };

let starting = 0; // counts starts, so that a second one overtakes the first
const newSeed = () => fixedSeed ?? ((Date.now() ^ (Math.random() * 0x100000000)) >>> 0);

/** Off to a mission at a tier; in a party, with the others, and to wherever they are if they are out already. */
function startMission(missionId, tier = 1) {
  const inParty = party && ['calling', 'up', 'down'].includes(party.state);
  const where = { mission: missionId, tier, level: activeCharacter(save).level }; // a harder tier goes by the hero, and in a party by the one who sets off
  const trip = inParty && missions[missionId] ? party.setOff({ ...where, seed: newSeed() }) : null;
  return begin(trip ? trip.info : where, trip);
}

/**
 * @param {{mission:string, tier:number, level:number}} where
 * @param {Object|null} trip  the party's run (party/party.js), or null to go alone
 */
async function begin({ mission: missionId, tier, level }, trip) {
  going = trip;
  if (!missions[missionId]) return;
  const character = activeCharacter(save);
  const def = atTier(missions[missionId], tier, level);
  const light = params.get('light');
  const mission = light ? { ...def, decor: { ...def.decor, light } } : def;
  const mine = ++starting;
  run = null;
  bound = mission;
  ui.showLoading(mission);
  const stats = computeHeroStats(character, save);
  await renderer.prepare(mission, ui.loadingProgress, { classId: stats.classId, look: stats.look, element: stats.primary.element });
  if (mine !== starting) return;
  const seed = trip ? trip.info.seed : newSeed();
  const itemLevel = itemLevelAt(mission, character.level);
  const dropRoller = createDropRoller({ missionLevel: mission.level, classId: character.classId, tier: mission.tier, itemLevel });
  const session = trip ? party.play({ mission, stats, dropRoller }) : createSession({ mission, seed, heroes: [{ id: HERO, stats }], dropRoller });
  const [heroId] = session.heroIds;
  run = { mission, itemLevel, session, heroId, hero: session.hero(heroId), stats, seed, view: null, ended: false, endTimer: 0, result: null, together: trip !== null };
  run.view = run.hero.view(); // before the first step, so what the first step does never depends on frame timing
  paused = false;
  acc = 0;
  ui.hide();
  input.clear();
  canvas.focus();
}

/** Bank a finished or abandoned mission into the save and show the results. */
function finish(result) {
  going = null;
  if (party) party.comeBack();
  run.ended = true;
  run.endTimer = 0;
  run.result = result;
  paused = false;
  const classId = run.stats.classId;
  const boss = result.state === MISSION_STATE.COMPLETE && firstBell(save, run.mission.id, missions, run.mission.tier);
  const chest = result.state === MISSION_STATE.COMPLETE
    ? rollMissionChest({ stars: result.stars, ilvl: run.itemLevel, classId, seed: run.seed, firstBoss: boss, tier: run.mission.tier })
    : [];
  const banked = applyMissionResult(save, result, chest);
  if (banked.ok) { save = banked.save; persist(); showCard(); }
  ui.showResults({ mission: run.mission, result, chest, banked, clapper: boss });
}

function resume() {
  if (!run || run.ended) return;
  paused = false;
  ui.hide();
  input.clear();
  canvas.focus();
}

const ui = createUi(document.getElementById('ui'), {
  missions,
  missionOrder: MISSION_ORDER,
  saveStatus: loaded.status,
  getSave: () => save,
  setSave(next) { sound.menu(changed(save, next)); save = next; sound.set(soundOf(save)); persist(); showCard(); },
  startMission,
  resume,
  restart() { if (run) startMission(run.mission.id, run.mission.tier); },
  quit() { if (run && !run.ended) finish(run.hero.abandon()); },
  get party() { return party; },
  startParty: () => joinParty(newCode()),
  joinParty,
  leaveParty() { party.leave(); setAddress(null); },
  inviteToParty,
});

// ---- playing together ----

let going = null; // the party's run that this page is on, or is being painted for
const known = new Set(); // the runs the others have been known to be out on: each is news once
let beside = new Map(); // who is out there with us: member id -> class id
let botWaits = false; // the bot sets off as soon as the line is up
const party = reachable ? createParty({ me: memberId(), version, dial, clock: () => performance.now(), word: newWord, changed: partyChanged }) : null;

/** Have this page's address bring whoever opens it to a party, or to none: loaded again, the page comes back to it. */
function setAddress(code) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('party', code);
  else url.searchParams.delete('party');
  try { history.replaceState(null, '', url.href); } catch { /* a page inside another page may not */ }
}

function joinParty(text) {
  const code = readCode(text);
  if (!party || !code) return false;
  setAddress(code);
  party.join(code);
  return true;
}

async function inviteToParty() {
  const url = `${location.href.split(/[?#]/)[0]}?party=${party.code}`;
  try {
    if (navigator.share && touchMode.on) { await navigator.share({ title: 'Bellbreakers', text: PARTY.message, url }); return; }
    await navigator.clipboard.writeText(url);
    ui.toast(PARTY.copied);
  } catch (error) {
    if (error.name !== 'AbortError') ui.toast(PARTY.notCopied);
  }
}

/** What the others see of us in their camp. */
function showCard() {
  if (!party) return;
  const character = activeCharacter(save);
  party.show({ classId: character.classId, level: character.level, look: computeHeroStats(character, save).look });
}

let lineWas = 'off';
let strangerWas = false;
function partyChanged() {
  const { trip, out, state } = party;
  if (trip && trip !== going) begin(trip.info, trip); // somebody else set off a moment before us: with them, then
  const fresh = out !== null && !known.has(out.tag);
  if (out) known.add(out.tag);
  if (fresh && !trip && ui.screen === 'camp') startMission(out.mission);
  if (fresh && !trip && ui.screen === 'results') ui.toast(PARTY.offAgain);
  if (party.stranger && !strangerWas) ui.toast(PARTY.stranger);
  strangerWas = party.stranger;

  if (state === 'up' && lineWas !== 'up') {
    if (botWaits) { botWaits = false; startMission(params.get('mission') || MISSION_ORDER[0], Number(params.get('tier')) || 1); }
    if (ui.screen === 'title') ui.toast(PARTY.invited(party.code));
    if (run && run.together && lineWas === 'down') ui.toast(PARTY.back);
  }
  if (state !== lineWas && PARTY[state] && (state === 'full' || state === 'elsewhere')) { ui.toast(PARTY[state]); setAddress(null); }
  if (state === 'down' && lineWas === 'up' && run && run.together && beside.size > 0) ui.toast(PARTY.cutOff);
  lineWas = state;
  const now = new Map(party.members.filter((m) => trip && m.out && !m.me && m.card).map((m) => [m.id, m.card.classId]));
  if (state === 'up' && run && run.together && !run.ended) {
    for (const [id, classId] of now) if (!beside.has(id)) ui.toast(PARTY.came(classId));
    for (const [id, classId] of beside) if (!now.has(id)) ui.toast(PARTY.went(classId));
  }
  beside = now;
  ui.partyChanged();
}

const togglePause = () => {
  if (!run || run.ended) return; // Escape belongs to the camp outside a mission
  if (paused) resume();
  else { paused = true; ui.showPause(); }
};
input.setPauseHandler(togglePause);
const touch = createTouch(document.getElementById('ui'), togglePause);
const pad = createPad(document.getElementById('ui'), sound.tap);

// An iPhone can leave the page shifted after loading, turning or coming back from the background: drawn in one place,
// touched in another. Scrolling to the top puts it right, but does nothing if the page believes it is there already,
// so scroll away first.
function settle() {
  window.scrollTo(0, 1);
  window.scrollTo(0, 0);
  renderer.resize();
}
const settleTwice = () => { settle(); setTimeout(settle, 500); }; // phones can report the change before they have finished it
window.addEventListener('resize', settleTwice);
window.addEventListener('pageshow', settleTwice);
document.addEventListener('visibilitychange', settleTwice);
document.addEventListener('visibilitychange', () => { if (party) party.awake(!document.hidden); });

// ---- loop ----

const push = (arr, v) => { arr.push(v); if (arr.length > 600) arr.shift(); };
/** Nothing pressed, and looking the way the hero looks already. */
const standStill = (me) => ({ moveX: 0, down: false, jump: false, aimX: me.x + me.facing * 240, aimY: me.y - 40, fire: false, heavy: false, dodge: false, shove: false, ability: false, interact: false });
let last = performance.now();
let acc = 0;

function frame(now) {
  const frameDt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  pad.poll(now, frameDt, ui.screen !== null);
  if (party) party.tick();
  playMusic();
  // The camp and the title cover the whole view: nothing to simulate or draw behind them.
  if (run && ui.screen !== 'camp' && ui.screen !== 'title') {
    const t0 = performance.now();
    const frozen = (paused && !run.together) || run.result !== null; // the others will not wait
    if (!frozen) {
      acc += frameDt * speed;
      let steps = 0;
      let events = null;
      while (acc >= DT && steps < 6 * speed) {
        const me = run.view ? run.view.heroes.find((h) => h.id === run.heroId) : null;
        const inp = paused ? standStill(me) : useBot && run.view ? partyBot(run.view, run.stats) : padMode.on ? pad.read(run.view, run.stats) : touchMode.on ? touch.read(run.view, run.stats) : input.read(me);
        run.session.step({ [run.heroId]: inp }, DT);
        acc -= DT;
        steps++;
        if (useBot && speed > 1) { // the bot decides every step, so it needs a fresh view; keep the events for the renderer
          run.view = run.hero.view();
          events = events ? events.concat(run.view.events) : run.view.events;
        }
      }
      if (acc > DT * 6) acc = 0; // fell behind (the tab was hidden): drop the backlog
      if (!(useBot && speed > 1) || !run.view) run.view = run.hero.view();
      else if (events) run.view.events = events.slice(-200);
    }
    const t1 = performance.now();
    if (run.view) renderer.draw(run.view, frozen ? 0 : frameDt);
    if (run.view) sound.react(run.view.events, (x) => ((x - renderer.camera.x) / SEEN_W) * 2 - 1, run.view.mission.faction, run.heroId);
    const t2 = performance.now();
    touch.update(run.view, !frozen && !paused && touchMode.on);
    push(perf.step, t1 - t0);
    push(perf.draw, t2 - t1);
    push(perf.frame, frameDt * 1000);

    if (run.view && !run.ended && run.view.hud.state !== MISSION_STATE.PLAYING) {
      run.ended = true;
      run.endTimer = END_PAUSE;
    }
    if (run.ended && run.endTimer > 0 && (!paused || run.together)) {
      run.endTimer -= frameDt;
      if (run.endTimer <= 0) finish(run.hero.result());
    }
  }
  requestAnimationFrame(frame);
}

// ---- boot ----

const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
window.__bb = { // a handle for the browser tests and for poking around in the console
  get run() { return run; },
  get view() { return run && run.view; },
  get result() { return run && run.result; },
  get save() { return save; },
  get paused() { return paused; },
  get party() { return party; },
  ui,
  perf: () => ({
    frames: perf.frame.length,
    avgStepMs: avg(perf.step), avgDrawMs: avg(perf.draw), avgFrameMs: avg(perf.frame),
    maxDrawMs: Math.max(0, ...perf.draw), enemies: run && run.view ? run.view.enemies.length : 0,
  }),
  startMission,
};

renderer.resize();
if (useBot) {
  const wanted = switchClass(save, params.get('class') || save.activeClass);
  if (wanted.ok) save = wanted.save;
}
showCard();
const invited = joinParty(params.get('party'));
if (!useBot) ui.showTitle();
else if (invited) botWaits = true;
else startMission(missions[params.get('mission')] ? params.get('mission') : MISSION_ORDER[0], Number(params.get('tier')) || 1);
requestAnimationFrame(frame);
