// The HUD: class and level, health with a heart, five Fervor studs, second winds, the objective on its cream tag with
// the encounters along the road, the Toll countdown, gold, the next star and kills, the ability ring and the heavy weapon. Banners
// carry the narrator's voice; numbers and controls stay plain. Names (class, ability, heavy weapon, champion) come from
// the game's data through names.js; what things look like is in art/ui.js.
//
// Everything is drawn in view coordinates (0..VIEW_W, 0..VIEW_H), over a sky that may be bright or dark: words are
// either ink on cream paper or cream with a dark edge.

import { BLESSING, ENEMY, FX, MISSION_STATE, PICKUP, VIEW_H, VIEW_W } from '../shared/contracts.js';
import { CLASSES } from '../data/classes.js';
import { FACTIONS } from '../data/enemies.js';
import { glow } from './art/paint.js';
import { rgba } from './art/color.js';
import { BLOOD, BODY, CREAM, GILT, GREEN, HEAD, INK, SHOUT, banner as paintBanner, bell, blankTag, capsule, crown, halo, heart, live, liveBar, put, sign, stud } from './art/ui.js';
import { BLESSING_COLOR, key, offering } from './art/shrine.js';
import { TUNING } from '../data/tuning.js';
import { padMode } from '../pad/pad.js';
import { touchMode } from '../touch/touch.js';
import { SEEN_W, ZOOM } from './camera.js';
import { DOWN_LINES, FRIEND_LINES, RAISE, drawCompany, markFallen, othersIn, warmCompany } from './company.js';
import { textStyle } from './gfx.js';
import { BLESSING_WORDS, abilityName, championName, className, holdoutSigns, itemName } from './names.js';
import { TAU } from './shapes.js';
import { clamp, clamp01, commas, easeOut, easeOutBack, list, num, table } from './util.js';

const LEFT = 30;
const RIGHT = VIEW_W - 30;
const MID = VIEW_W / 2;
const BANNER_Y = 111; // centre of a banner
const BANNER_LOW_Y = 143; // ... when the champion's health bar is showing above it
const BANNER_HOLD = 3.2; // seconds
const URGENT = 10; // the last seconds of a hold-out
const TOLL_URGENT = 5;

const MAX_PIPS = 12; // encounters shown as studs beside the objective; no mission has this many
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The narrator. Dry, unimpressed, specific.
/** The first Toll of a mission, by how that faction turns up for one (FACTIONS.toll). */
const FIRST_TOLL = table({
  risen: ['BONG! Here they come!', 'From both sides, and from underneath. Rude.'],
  warren: ['BONG! Here they come!', 'Look up. Hardly any of them use the door.'],
  clockwork: ['BONG! Here they come!', 'One after another, all from the one side. There is an order to things.'],
  army: ['BONG! Here they come!', 'In ranks, with the doors in front. Somebody has drilled them.'],
});
const TOLL_LINES = [
  ['BONG! More of them.', 'They do not seem to be getting tired.'],
  ['BONG! That bell again.', 'Somebody ought to break it. Possibly you.'],
  ['BONG! Company.', 'Nobody remembers inviting them.'],
];
const GATE_LINES = table({
  graves: ['The gate gives up.', 'Every grave closed. Nobody left to hold it shut.'],
  holdout: ['The gate gives up.', 'You are still here. It did not expect that.'],
  slay: ['The gate gives up.', 'Its champion is down. It has reconsidered.'],
  tunnels: ['The gate gives up.', 'Every tunnel closed. They will dig another. They always do.'],
  forges: ['The gate gives up.', 'Every forge closed. That is the staff let go.'],
  tents: ['The gate gives up.', 'Every tent closed. They may consider themselves on leave.'],
});
/** The same in a tower, where the way on is up. The last champion there keeps no gate, only a bell. */
const HATCH_LINES = table({
  graves: ['The hatch gives up.', 'Every grave closed. Mind your head.'],
  holdout: ['The hatch gives up.', 'It was only ever stuck.'],
  slay: ['The hatch gives up.', 'One fewer on the stairs.'],
  tunnels: ['The hatch gives up.', 'Every tunnel closed. Mind your head.'],
  forges: ['The hatch gives up.', 'Every forge closed. It has gone rather quiet.'],
  tents: ['The hatch gives up.', 'Every tent closed. Nobody could say who let them camp in here.'],
  sexton: ['That is the Sexton seen to.', 'Now the bell. It has had a good run.'],
  pitboss: ['That is the Pit Boss clocked off.', 'Now the bell. The shift ends when you say so.'],
  escapement: ['Time, please.', 'It has stopped. Now the bell, while nobody knows how late it is.'],
  bellfounder: ['That is the Bellfounder retired.', 'Now the last bell. He did say it was his best one.'],
});
/** What this mission's horde comes out of: 'graves', 'tunnels', 'forges'. */
const holesOf = (mission) => (FACTIONS[mission && mission.faction] || FACTIONS.risen).spawners;
/** What is said when a boss has lost a third of his health, and then another. */
const BOSS_LINES = table({
  sexton: [['He rings for help.', 'Two graves open. He dug them himself, he is quite proud of them.'], ['He rings again.', 'Two more. He has run out of patience, not graves.']],
  pitboss: [['He blows the whistle.', 'Two tunnels open, and all of it is overtime.'], ['He blows it again.', 'Two more. Nobody down here has ever seen the end of a shift.']],
  escapement: [['It strikes the hour.', 'Two forges open. More staff have been sent for.'], ['It strikes thirteen.', 'Two more forges, and it has stopped being polite.']],
  bellfounder: [['He hangs a few small ones.', 'They ring until they are hit, and then they come down. He never looks up.'], ['He is casting the floor.', 'Mind the step. There was one.']],
});
/** What is said as each of a boss's parts goes: what it can no longer do, and that this has a price. */
const PART_LINES = table({
  pendulum: ['It has lost its swing.', 'Everything else it does, it now does sooner.'],
  weights: ['That is a weight off.', 'Two, in fact. It was keeping those for visitors, and is in more of a hurry without.'],
  key: ['Nobody can wind it up any more.', 'It was wound up already, and is not going to slow down on your account.'],
  prop: ['He needs another prop.', 'The roof was using it.'],
  ladle: ['He has dropped the ladle.', 'The other chain is holding, and he is in more of a hurry on it.'],
  bells: ['He has lost his bells.', 'Not his temper, so far. The ladle comes round sooner.'],
});
/** The same, of the one there is no replacing. */
const LAST_PROP = ['He leaves the last one.', 'Even he has read the regulations.'];
/** What held the gate that has just opened. The objective may already be the next encounter's, so the gate's place says which it was. */
function lockOf(ev, view) {
  const won = view.mission && list(view.mission.zones)[ev.zone];
  if (won) return won.lock ? won.lock.type : 'graves';
  const zone = list(view.mission && view.mission.zones).find((z) => z && z.x1 === ev.x);
  if (zone) return zone.lock ? zone.lock.type : 'graves';
  return view.hud && view.hud.objective && view.hud.objective.lock;
}
const COMPLETE_LINES = table({
  march: ['CRACK! That is the bell done.', 'It will not be missed.'],
  belfry: ['CRACK! That was the bell.', 'The quiet takes some getting used to.'],
  vigil: ['Good morning.', 'They have all gone back to bed. You may not.'],
});
const completeLines = (view) => COMPLETE_LINES[view.mission && view.mission.type] || COMPLETE_LINES.march;
/** What is said as each watch of a Vigil after the first begins. */
const WATCH_LINES = [
  ['The second watch.', 'The first lot have told their friends.'],
  ['The small hours.', 'Nothing good has ever happened in them.'],
  ['Nearly dawn.', 'They have noticed too.'],
];
const FAILED_LINES = ['And down you go.', 'The bell, meanwhile, is fine.'];
const CHAMPION_LINES = ['Here it comes.', 'It does not look reasonable.'];
/** What a shrine has to say about what it has just given. What it does is on the shrine, and under the health bar. */
const SHRINE_LINES = table({
  [BLESSING.SPLITSHOT]: ['Splitshot.', 'Three for the price of one. Nobody has asked what the price is.'],
  [BLESSING.FRENZY]: ['Frenzy.', 'Twice as fast. Where it goes is still up to you.'],
  [BLESSING.STONESKIN]: ['Stoneskin.', 'Nothing hurts. Do not get used to it.'],
  [BLESSING.GALE]: ['Gale.', 'Somebody has left a door open.'],
  [BLESSING.MIDAS]: ['Midas.', 'Double gold. It ended badly for him.'],
});
/** Said once a mission, when there is nothing else to say: what has just turned up, and what to do about it. */
const FIRSTS = table({
  thief: ['Stop, thief!', 'He has your gold. Catch him and it comes back double.'],
  key: ['A key.', 'It fits a chest somewhere about here.'],
  chest: ['Finders keepers.', 'The owner is past minding.'],
  hands: ['Somebody has you by the ankles.', 'They only want company. A dodge tears you loose. Next time, jump over.'],
  ghost: ['She is not here to be hit.', 'Not until she has something to say. Wait for it, and then answer back.'],
  cart: ['A lamp is lit.', 'That means a cart, and carts do not stop for anybody. Be up, or over, or elsewhere.'],
  press: ['It has been inspected.', 'It comes down where the floor goes red. Once is enough, for anybody.'],
  barrage: ['Something is coming over the wall.', 'Nobody has told them who is standing where. Mind the marks, or lend one to somebody.'],
  rope: ['He has gone for the bell rope.', 'There is a bell on the other end of it. Hit the rope while he is under it.'],
  wound: ['That one is wound right up.', 'The longer they are about, the faster they go. Do not leave any for later.'],
});
/** The same, of a boss: what has got hold of him, and whose doing that is. */
const CAUGHT_LINES = table({
  muster: ['He heard that one.', 'It is the first thing he has heard since he was nineteen.'],
  bell: ['His bell has come down.', 'It is still ringing, and so is he.'],
  earth: ['The ground has got hold of him.', 'It was never particular.'],
  roof: ['The roof has come down on him.', 'He did take away the thing that was holding it up.'],
  cart: ['His cart has come back.', 'He sent it, so it is only right that he should sign for it.'],
  hole: ['He has run out of roof.', 'He was warned about that, by a notice that he took down.'],
});
/** The first good word of a mission, by faction: who it is that looks after the others, and that he should not be let. */
const CHEER_LINES = table({
  risen: ['The clerk is reading out names.', 'Whoever he calls gets up and hurries. Start with him.'],
  warren: ['The tea has come round.', 'Whoever gets a cup gets better, and gets a move on. Start with the urn.'],
  clockwork: ['A Tinker is putting them right.', 'Twice as good as new, and in more of a hurry. Start with the oil can.'],
  army: ['The drummer has started.', 'It is a marching tune, and they are marching. Start with the drum.'],
});
/** A boss is introduced in his own words. */
const ARRIVAL_LINES = table({
  sexton: ['The Sexton is in.', 'He would like to know who is responsible for the noise.'],
  pitboss: ['The Pit Boss is on site.', 'You are late, you have no hat, and he is docking you for both.'],
  escapement: ['The Great Escapement will see you now.', 'You were expected at eight. It has been counting.'],
  bellfounder: ['The Bellfounder is in.', 'He made every one you have broken. He cannot hear a word you say about it.'],
});

function clock(seconds) {
  const s = Math.max(0, Math.ceil(num(seconds)));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const PILL = textStyle(`800 14px ${HEAD}`, INK);
const PILL_HOT = textStyle(`800 14px ${HEAD}`, CREAM);
const SUB = `800 18px ${BODY}`;
const STEEL = '#9fb4c4';
const TILT = -0.035; // how a banner hangs

// ---- the pieces, baked on first use ----------------------------------------------------------------------------

const heartOf = (g, s, col) => g.sprite(`hud|heart|${s}|${col}`, -s * 1.4, -s * 1.4, s * 1.4, s * 1.5, (c) => heart(c, g.kit.K, 0, 0, s, col));
/** A stud: gold, a colour, or (col null) an empty socket. */
const studOf = (g, r, col) => g.sprite(`hud|stud|${r}|${col}`, -r - 3, -r - 3, r + 4, r + 5, (c) => stud(c, g.kit.K, 0, 0, r, col !== null, col || undefined));
const bellOf = (g) => g.sprite('hud|bell', -10, -3, 10, 20, (c) => bell(c, g.kit.K, 0, 0, 7));
const keyOf = (g) => g.sprite('hud|key', -14, -22, 11, 3, (c) => { c.scale(0.74, 0.74); key(c, g.kit.K); });
const giftOf = (g, gives) => g.sprite(`hud|gift|${gives}`, -19, -19, 19, 19, (c) => { stud(c, g.kit.K, 0, 0, 15, false); glow(c, 0, 0, 15, BLESSING_COLOR[gives] || GILT, 0.75, 'source-over'); c.translate(0, 0.6); c.scale(0.86, 0.86); offering(c, g.kit.K, gives); });
const crownOf = (g) => g.sprite('hud|crown', -17, -22, 17, 6, (c) => crown(c, g.kit.K, 0, 0, 13));
const pointerOf = (g, side) => g.sprite(`hud|pointer${side}`, -32, -24, 32, 26, (c) => {
  const K = g.kit.K;
  c.fillStyle = BLOOD; c.strokeStyle = INK; c.lineWidth = 1.6; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(side * 15, -10); c.lineTo(side * 28, 0); c.lineTo(side * 15, 10); c.closePath(); c.fill(); c.stroke();
  stud(c, K, 0, 0, 18, false);
  c.strokeStyle = rgba(CREAM, 0.95); c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.stroke();
  crown(c, K, 0, 7, 10.5);
});
/** A charge of the heavy weapon: a gold capsule, or the place where one was. */
const chargeOf = (g, lit) => g.sprite(`hud|charge${lit}`, -8, -11, 8, 13, (c) => capsule(c, g.kit.K, 0, 0, 8, 15, lit));
const ringOf = (g) => g.sprite('hud|ring', -30, -30, 30, 32, (c) => {
  glow(c, 0, 3, 29, '#0a0610', 0.5, 'source-over');
  c.fillStyle = rgba(INK, 0.9); c.strokeStyle = rgba(CREAM, 0.95); c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = rgba(CREAM, 0.14); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 17.5, 0, TAU); c.stroke(); // the groove the charge runs in
});
/** What the ability does, as a mark inside its ring. */
const markOf = (g, id) => g.sprite(`hud|mark|${id}`, -16, -16, 16, 16, (c) => {
  c.strokeStyle = CREAM; c.fillStyle = CREAM; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 1.7;
  if (id === 'volley') { // three arrows going up together
    for (const [x, a] of [[-6.5, -0.32], [0, 0], [6.5, 0.32]]) {
      c.save(); c.translate(x, 1); c.rotate(a);
      c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -5); c.stroke();
      c.beginPath(); c.moveTo(0, -10.5); c.lineTo(-3, -4.6); c.lineTo(3, -4.6); c.closePath(); c.fill();
      c.restore();
    }
    return;
  }
  if (id === 'bulwark') { // a banner on its pole
    c.lineWidth = 2; c.beginPath(); c.moveTo(-6, 11.5); c.lineTo(-6, -11); c.stroke();
    c.beginPath(); c.moveTo(-5, -10); c.quadraticCurveTo(1, -12.6, 5, -9.6); c.quadraticCurveTo(8, -7.8, 10.6, -9.4); c.lineTo(8, -3.6); c.lineTo(10.6, 2); c.quadraticCurveTo(7, 3.4, 4, 1.6); c.quadraticCurveTo(0, -0.8, -5, 1.6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-10, 11.5); c.lineTo(-2, 11.5); c.stroke();
    return;
  }
  if (id === 'cataclysm') { // a cloud, and what is coming out of it
    c.beginPath(); c.moveTo(-9, -1); c.arc(-5.6, -3.4, 4, 2.4, 5); c.arc(0.4, -6, 4.6, 3.6, 6); c.arc(6.4, -2.8, 3.8, 4.6, 7.8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(1.6, 0.6); c.lineTo(-2.6, 6); c.lineTo(1, 5.6); c.lineTo(-1.4, 11.6); c.lineTo(5, 3.8); c.lineTo(1.4, 4.2); c.lineTo(4, 0.6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-6, 2.4); c.lineTo(-8, 7); c.moveTo(8, 2.4); c.lineTo(6.4, 6.6); c.stroke();
    return;
  }
  const n = id === 'whirl' ? 2 : 4; // blades chasing each other round; anything without a mark of its own gets a star
  for (let i = 0; i < n; i++) {
    c.save(); c.rotate((i / n) * TAU);
    c.beginPath();
    if (n === 2) { c.moveTo(-10, 2); c.quadraticCurveTo(-9, -10, 5, -10.5); c.quadraticCurveTo(-3, -7, -4.5, 1); c.closePath(); } else { c.moveTo(0, -11); c.lineTo(2.4, -2.4); c.lineTo(-2.4, -2.4); c.closePath(); }
    c.fill();
    c.restore();
  }
});

export function createHud() {
  let lastStep = -1;
  const pipPop = [0, 0, 0, 0, 0]; // seconds left of a "gained" pop per pip
  const pipLoss = [0, 0, 0, 0, 0]; // seconds left of a "lost" flash per pip
  let shownHp = -1; // health fraction the pale "just lost" chunk has drained down to
  let hpHold = 0;
  let hurtJolt = 0;
  let lastGold = -1;
  let goldPop = 0;
  let lastObjective = '';
  let objPop = 0;
  let windsMax = 0;
  let banner = null; // { kind, title, sub, age, hold }
  let ribbon = ''; // sprite key of the last banner drawn: only one is kept
  let tolls = 0;
  let lastState = MISSION_STATE.PLAYING;
  let watch = 0; // how many watches of a Vigil have been announced
  let phase = 0; // how many of a boss's thirds have been remarked on
  let championHere = false; // the slay target has appeared (its health is known)
  const said = new Set(); // which FIRSTS this mission has had
  let lastMission = null;
  let lastT = 0;

  function show(kind, lines, hold = BANNER_HOLD) {
    if (banner && (banner.kind === 'complete' || banner.kind === 'failed')) return; // the end has the last word
    banner = { kind, title: lines[0], sub: lines[1], age: 0, hold };
  }

  /** Something worth a word the first time, if nobody is speaking. */
  function first(what, lines) {
    if (said.has(what) || !lines || banner) return;
    said.add(what);
    show(what, lines);
  }

  /** React to one FxEvent. */
  function on(ev, view) {
    if (!ev) return;
    if (ev.type === FX.TOLL) { show('toll', (tolls === 0 && FIRST_TOLL[view.mission && view.mission.faction]) || TOLL_LINES[(tolls + TOLL_LINES.length - 1) % TOLL_LINES.length]); tolls += 1; }
    else if (ev.type === FX.GATE_OPEN) {
      const zone = view.mission && list(view.mission.zones)[ev.zone];
      const lock = lockOf(ev, view);
      const how = lock === 'graves' ? holesOf(view.mission) : lock;
      if (!zone || zone.floor === undefined) show('gate', GATE_LINES[how] || GATE_LINES.graves);
      else if (lock !== 'bell') show('gate', HATCH_LINES[zone.hatch === undefined ? zone.lock.enemy : how]);
    }
    else if (ev.type === FX.PART) { if (PART_LINES[ev.kind]) show('part', ev.kind === 'prop' && list(view.props).filter((p) => p.left === null).length < 2 ? LAST_PROP : PART_LINES[ev.kind]); }
    else if (ev.type === FX.SHRINE) { if (SHRINE_LINES[ev.kind]) show('shrine', SHRINE_LINES[ev.kind]); }
    else if (ev.type === FX.CAUGHT) {
      if (banner && (banner.kind === 'rope' || (banner.kind === 'part' && ev.kind === 'roof'))) banner = null; // that has been seen to
      first(`caught-${ev.kind}`, CAUGHT_LINES[ev.kind]);
    }
    else if (ev.type === FX.CHEER) first('cheer', CHEER_LINES[view.mission && view.mission.faction]);
    else if (ev.type === FX.SNATCH) first('thief', FIRSTS.thief);
    else if (ev.type === FX.CHEST) first('chest', FIRSTS.chest);
    else if (ev.type === FX.PICKUP && ev.kind === PICKUP.KEY) first('key', FIRSTS.key);
    else if (ev.type === FX.HERO_DOWN && ev.hero !== view.me) first('friend', FRIEND_LINES);
    else if (ev.type === FX.HERO_DOWN && othersIn(view).length > 0) first('down', DOWN_LINES);
    else if (ev.type === FX.MISSION_END) {
      if (ev.kind === MISSION_STATE.FAILED) show('failed', FAILED_LINES, Infinity);
      else show('complete', completeLines(view), Infinity);
    }
  }

  /** A tag centred on (cx, cy) with a few words on it. `text` may change every second: the tag under it does not. */
  function pill(g, cx, cy, text, hot, k = 1) {
    const s = g.label(hot ? PILL_HOT : PILL, text);
    const t = blankTag(g, s.tw + 32, 29, hot ? SHOUT : null);
    if (k === 1) { g.blit(t, cx, cy); g.blit(s, cx - s.tw / 2, cy + 5); return; }
    g.blitK(t, cx, cy, k);
    g.blitK(s, cx - (s.tw / 2) * k, cy + 5 * k, k);
  }

  /** The narrator's ribbon, baked with its lettering and its tilt. */
  function ribbonOf(g, title) {
    const key = `@hud|banner|${title}`; // "@": it holds text
    if (key !== ribbon) { g.cache.delete(ribbon); ribbon = key; }
    let s = g.cache.get(key);
    if (s) return s;
    g.ctx.font = `900 36px ${HEAD}`;
    const fit = Math.min(1, 640 / (g.ctx.measureText(title).width + 74));
    const px = Math.floor(36 * fit);
    g.ctx.font = `900 ${px}px ${HEAD}`;
    const w = g.ctx.measureText(title).width + 74;
    const hw = w / 2 + 34;
    const hh = 46 + hw * Math.abs(Math.sin(TILT));
    s = g.sprite(key, -hw, -hh, hw, hh + 6, (c) => { c.rotate(TILT); paintBanner(c, g.kit.K, w, 63, title, px); });
    return s;
  }

  function drawBanner(g, b, cy) {
    const tin = clamp01(b.age / 0.28);
    const tout = b.hold === Infinity ? 0 : clamp01((b.age - b.hold) / 0.22);
    const k = (0.5 + 0.5 * easeOutBack(tin)) * (1 - tout);
    if (k <= 0.02) return;
    const s = ribbonOf(g, b.title);
    if (k === 1) g.blit(s, MID, cy); else g.blitRot(s, MID, cy, -0.05 * (1 - easeOut(tin)), k); // swings in, then hangs still
    if (b.sub && tin >= 1 && tout <= 0) put(g, sign(g, b.sub, 18, CREAM, SUB), MID + 3, cy + 61, 0.5);
  }

  /** At the edge of the view, on the side the champion is: a crown and an arrow, for as long as it is out of sight. */
  function pointer(g, side, y) {
    g.blit(pointerOf(g, side), (side < 0 ? 38 : VIEW_W - 38) + side * (2 + 3 * Math.sin(g.t * 7)), y);
  }

  /**
   * Draw the HUD. Call with the origin at the view's top-left corner.
   * @param {number} [camX] world x of the view's left edge, to point at a champion that is out of sight; camY its top
   */
  function draw(g, view, dt, camX, camY = 0) {
    const ctx = g.ctx;
    const hud = view.hud && typeof view.hud === 'object' ? view.hud : null;
    const mission = view.mission || {};
    const vt = num(view.t, lastT);
    if (view.mission !== lastMission || vt < lastT - 0.25) { // a new mission, or the same one started again: start clean
      lastMission = view.mission; banner = null; tolls = 0; lastStep = -1; shownHp = -1; lastGold = -1; windsMax = 0;
      lastObjective = ''; championHere = false; watch = 0; phase = 0; lastState = MISSION_STATE.PLAYING; said.clear();
    }
    lastT = vt;
    if (banner) { banner.age += dt; if (banner.age > banner.hold + 0.25) banner = null; }
    if (!hud) { if (banner) drawBanner(g, banner, BANNER_Y); return; }

    let me = null;
    for (const h of list(view.heroes)) if (h && h.id === view.me) me = h;
    const t = g.t;

    // the end of the mission, in case its event was missed; an end banner lasts only as long as the end does
    const state = hud.state || MISSION_STATE.PLAYING;
    const over = state === MISSION_STATE.COMPLETE || state === MISSION_STATE.FAILED;
    if (!over && banner && banner.hold === Infinity) banner = null;
    if (state !== lastState) {
      if (state === MISSION_STATE.COMPLETE) show('complete', completeLines(view), Infinity);
      else if (state === MISSION_STATE.FAILED) show('failed', FAILED_LINES, Infinity);
      lastState = state;
    }
    if (!over) {
      const here = (o) => o && o.x > camX + 60 && o.x < camX + SEEN_W - 60 && o.y > camY && o.y < camY + VIEW_H / ZOOM;
      if (!said.has('wound') && list(view.enemies).some((e) => here(e) && e.wound >= 1)) first('wound', FIRSTS.wound);
      if (!said.has('ghost') && list(view.enemies).some((e) => here(e) && e.type === ENEMY.GHOST)) first('ghost', FIRSTS.ghost);
      if (me && num(me.held) > 0.3) first('hands', FIRSTS.hands);
      if (me && list(view.carts).some((c) => { const rail = list(mission.rails)[c.id]; return rail && me.x > rail.x0 - 100 && me.x < rail.x1 + 100 && Math.abs(rail.y - me.y) < 200; })) first('cart', FIRSTS.cart);
      if (!said.has('rope') && list(view.traps).some((p) => here(p) && p.state === 'taut')) first('rope', FIRSTS.rope);
      if (!said.has('press') && list(view.presses).some((p) => here(p) && p.warn > 0)) first('press', FIRSTS.press);
      if (!said.has('barrage') && list(view.areas).some((a) => here(a) && a.by === 'boulder')) first('barrage', FIRSTS.barrage);
    }

    // ---- top left: who you are, health, Fervor, second winds --------------------------------------------------
    if (me) {
      const level = num(hud.level, 0);
      const who = className(me.classId);
      put(g, sign(g, level >= 1 ? `${who} \u00b7 Level ${Math.floor(level)}` : who, 17), LEFT, 36);
    }

    const maxHp = Math.max(1, num(hud.maxHp, 1));
    const hp = Math.max(0, num(hud.hp));
    const f = Math.min(1, hp / maxHp);
    if (shownHp < 0 || f >= shownHp) shownHp = f;
    else {
      if (f < shownHp - 0.001 && hpHold <= 0 && hurtJolt <= 0) { hpHold = 0.3; hurtJolt = 0.25; }
      hpHold -= dt;
      if (hpHold <= 0) shownHp = Math.max(f, shownHp - dt * 0.9);
    }
    hurtJolt = Math.max(0, hurtJolt - dt);
    const low = f > 0 && f <= 0.25;
    const beat = low ? Math.max(0, Math.sin(t * 9)) * 0.16 : 0;
    const jolt = hurtJolt > 0 ? Math.sin(hurtJolt * 70) * 2 : 0;
    if (low) { // a warm light behind the bar, in time with the heart
      ctx.globalAlpha = 0.25 + 2.6 * beat;
      g.blitXY(halo(g, '#e0492f', 40), LEFT + 124, 59, 4.2, 0.85);
      ctx.globalAlpha = 1;
    }
    g.blitK(heartOf(g, 12.5, f > 0 ? undefined : null), LEFT + 13, 59.5 + jolt, 1 + beat + hurtJolt);
    // gilt: fed past full. The pale end is what has just gone, and what is still to be paid (the owes power)
    liveBar(g, 64, 49, 220, 20, Math.min(1, Math.max(0, hp - num(hud.owed)) / maxHp), shownHp, hp > maxHp ? GILT : low && beat > 0.08 ? '#e5573d' : BLOOD);
    live(g, `${Math.ceil(hp)} / ${Math.round(maxHp)}`, 294, 64, 14);

    const step = Math.max(0, Math.min(5, num(hud.fervorStep) | 0));
    if (lastStep >= 0 && step !== lastStep) {
      if (step > lastStep) for (let i = lastStep; i < step; i++) pipPop[i] = 0.35;
      else for (let i = step; i < lastStep; i++) pipLoss[i] = 0.4;
    }
    lastStep = step;
    const fill = clamp01(num(hud.fervorFill));
    for (let i = 0; i < 5; i++) {
      pipPop[i] = Math.max(0, pipPop[i] - dt);
      pipLoss[i] = Math.max(0, pipLoss[i] - dt);
      const cx = LEFT + 8 + i * 22 + (pipLoss[i] > 0 ? Math.sin(pipLoss[i] * 60) * 2 : 0);
      const pop = pipPop[i] / 0.35; // 1 the moment it is gained
      if (pop > 0) { ctx.globalAlpha = pop; g.blit(halo(g, '#ffd873', 26), cx, 87); ctx.globalAlpha = 1; }
      const s = studOf(g, 8, pipLoss[i] > 0.2 ? BLOOD : pop > 0.63 ? '#fff6d8' : i < step ? '' : null);
      if (pop > 0) g.blitK(s, cx, 87, 1 + 0.8 * easeOut(pop)); else g.blit(s, cx, 87);
      if (i === step && fill > 0.02 && pipLoss[i] <= 0) { // the next one fills from the bottom
        const gold = studOf(g, 8, '');
        const top = Math.round(gold.oy + (8 - 16 * fill) * g.S);
        g.dev();
        ctx.drawImage(gold.img, 0, top, gold.w, gold.h - top, Math.round(cx * g.S) + g.ox - gold.ox, Math.round(87 * g.S) + g.oy - gold.oy + top, gold.w, gold.h - top);
      }
    }
    put(g, sign(g, step > 0 ? `Fervor +${step * 25}%` : 'Fervor', 14), 144, 92);

    const others = othersIn(view);
    const lower = drawCompany(g, others, LEFT, 117.5, camX); // instead of second winds, which do not count in company
    const winds = Math.max(0, num(hud.secondWinds) | 0);
    windsMax = Math.max(windsMax, winds);
    if (windsMax > 0 && others.length === 0) {
      const n = Math.min(windsMax, 5);
      for (let i = 0; i < n; i++) g.blit(heartOf(g, 7.5, i < winds ? '#e9b541' : null), LEFT + 8 + i * 20, 112.5);
      put(g, sign(g, `Second winds: ${winds}`, 14), LEFT + n * 20 + 6, 117.5);
    }
    const keys = Math.min(5, Math.max(0, num(hud.keys) | 0));
    if (keys > 0) {
      const kx = LEFT + (others.length > 0 ? 252 : 192);
      g.blit(keyOf(g), kx, 122);
      put(g, sign(g, `Keys: ${keys}`, 14, GILT), kx + 12, 117.5);
    }

    const { blessing } = hud;
    const words = blessing && BLESSING_WORDS[blessing.kind];
    if (words) { // what is on you, and for how much longer
      const left = clamp01(num(blessing.left) / TUNING.shrine.time);
      const fading = num(blessing.left) < 3 && Math.sin(t * 16) < 0;
      if (fading) ctx.globalAlpha = 0.5;
      g.blit(giftOf(g, blessing.kind), LEFT + 14, 147 + lower);
      ctx.globalAlpha = 1;
      put(g, sign(g, words.name, 15, GILT), LEFT + 38, 145 + lower); // (what it does was on the shrine; more than this would run into a banner)
      g.world();
      ctx.fillStyle = rgba(INK, 0.75); ctx.beginPath(); ctx.roundRect(LEFT + 38, 152 + lower, 150, 7, 3.5); ctx.fill();
      ctx.fillStyle = BLESSING_COLOR[blessing.kind]; ctx.beginPath(); ctx.roundRect(LEFT + 39.5, 153.5 + lower, Math.max(4, 147 * left), 4, 2); ctx.fill();
    }

    // ---- top centre: what opens the gate, and when the bell rings next ------------------------------------------
    const o = hud.objective && typeof hud.objective === 'object' ? hud.objective : {};
    const lock = o.lock === 'holdout' || o.lock === 'slay' || o.lock === 'bell' ? o.lock : 'graves';
    const storey = list(mission.zones)[o.zone];
    let text;
    let urgent = false;
    let here = false; // a slay target that is up and has to come down
    let due = hud.tollIn == null ? null : { what: 'Toll in', next: num(hud.tollIn) };
    if (o.gateOpen) text = 'Gate open. Onward.';
    else if (me && storey && storey.floor !== undefined && num(me.y) > storey.floor + 60) text = 'Hatch open. Up you go.';
    else if (lock === 'bell') text = 'Break the bell';
    else if (lock === 'holdout') {
      const left = num(o.timeLeft, 0);
      const vigil = mission.type === 'vigil';
      if (vigil) {
        const zone = list(mission.zones)[0] || {};
        const begun = list(zone.phases).filter((p) => p && zone.lock.seconds - left >= p.from).length;
        if (begun > watch && WATCH_LINES[begun - 1]) show('watch', WATCH_LINES[begun - 1]);
        watch = begun;
      }
      urgent = left > 0 && left <= URGENT;
      if (storey && storey.lock && storey.lock.type === 'holdout') {
        const signs = holdoutSigns(storey, left, vigil);
        text = signs.text;
        if (signs.what) due = signs;
      } else text = `Hold out: ${clock(left)}`;
    } else if (lock === 'slay') {
      // the target is known from the start; its health is null until it has appeared
      here = !over && !!o.target && o.targetHp != null;
      text = here ? `Bring down ${championName(mission, o)}` : 'Something big is coming';
    } else {
      const total = Math.max(0, num(o.spawnersTotal) | 0);
      text = `${capital(holesOf(mission))} closed: ${clamp(total - (num(o.spawnersLeft) | 0), 0, total)} of ${total}`;
    }
    if (text !== lastObjective) { if (lastObjective && !urgent) objPop = 0.25; lastObjective = text; }
    objPop = Math.max(0, objPop - dt);
    // in the last seconds of a hold-out the pill turns red and thumps once a second
    const thump = urgent ? 0.16 * Math.pow(1 - (num(o.timeLeft) - Math.floor(num(o.timeLeft))), 3) : 0;
    const pop = 1 + 0.18 * easeOut(objPop / 0.25) + thump;
    if (!over) pill(g, MID, 36.5, text, urgent, pop);
    const half = over ? 0 : (g.textWidth(urgent ? PILL_HOT : PILL, text) + 32) / 2; // at rest: its neighbours do not move when it pops

    // the encounters along the road, left of the pill: done, this one, still to come
    const zones = Math.min(MAX_PIPS, Math.max(0, num(o.zones) | 0));
    if (!over && zones > 1) {
      const zone = clamp(num(o.zone) | 0, 0, zones - 1);
      const gap = 22;
      const end = MID - half - 26; // the last stud
      g.world();
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(end - (zones - 1) * gap, 36.5); ctx.lineTo(end, 36.5);
      ctx.strokeStyle = rgba(INK, 0.8); ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = rgba(CREAM, 0.7); ctx.lineWidth = 1.4; ctx.stroke();
      for (let i = 0; i < zones; i++) {
        const now = i === zone && !o.gateOpen;
        const s = studOf(g, 7, now ? BLOOD : i <= zone ? GREEN : null);
        const cx = end - (zones - 1 - i) * gap;
        if (now) g.blitK(s, cx, 36.5, 1.12 + 0.1 * Math.sin(t * 5)); else g.blit(s, cx, 36.5);
      }
    }

    const champion = here;
    if (here && !championHere) show('champion', ARRIVAL_LINES[o.target] || [CHAMPION_LINES[0], `${capital(championName(mission, o))}. ${CHAMPION_LINES[1]}`]);
    championHere = here;
    const remarks = here && BOSS_LINES[o.target];
    if (remarks && storey && storey.phases) {
      const begun = storey.phases.filter((p) => num(o.targetHp) <= p.below).length;
      if (begun > phase && begun <= remarks.length) show('boss', remarks[begun - 1]);
      phase = begun;
    }
    if (champion) { // a wide health bar for the one that matters
      const boss = list(view.enemies).find((e) => e && e.champion === true && e.safe === true); // between two of his phases: steel, and nothing takes any of it off
      liveBar(g, MID - 210, 62, 420, 17, clamp01(num(o.targetHp)), 0, boss ? STEEL : BLOOD);
      if (remarks && storey && storey.phases) { // where a blow stops, and what he does next begins
        g.world();
        ctx.fillStyle = rgba(CREAM, 0.85);
        for (const { below } of storey.phases) if (below < 1) ctx.fillRect(MID - 210 + 420 * below - 1, 64, 2, 13);
      }
      g.blit(crownOf(g), MID - 214, 79); // his crown, at the head of it
      if (camX != null && num(o.targetHp) > 0) { // out of sight: say which way it is
        for (const e of list(view.enemies)) {
          if (!e || e.champion !== true) continue;
          const sx = (num(e.x) - num(camX)) * ZOOM;
          if (sx < 20 || sx > VIEW_W - 20) pointer(g, sx < 20 ? -1 : 1, clamp((num(e.y) - camY) * ZOOM - 70, 190, 540));
          break;
        }
      }
    }

    if (due && !over) {
      const hot = due.next <= TOLL_URGENT;
      const label = g.label(hot ? PILL_HOT : PILL, `${due.what} ${clock(due.next)}`);
      const x = MID + half + 14;
      const w = label.tw + 52;
      g.blit(blankTag(g, w, 29, hot ? SHOUT : null), x + w / 2, 36.5);
      g.blitRot(bellOf(g), x + 19, 27.5, hot ? Math.sin(t * 16) * 0.38 : Math.sin(t * 2.4) * 0.12);
      g.blit(label, x + 34, 41.5);
    }

    // ---- top right: gold, the next star, kills, the clock -------------------------------------------------------
    const gold = Math.max(0, Math.round(num(hud.gold)));
    if (lastGold >= 0 && gold > lastGold) goldPop = 0.16;
    lastGold = gold;
    goldPop = Math.max(0, goldPop - dt);
    // these change many times a second in a fight, so they are drawn as live text, not cached sprites
    const goldText = `${commas(gold)} gold`;
    const lift = 3 * easeOut(goldPop / 0.16);
    live(g, goldText, RIGHT, 37 - lift, 16, 1);
    g.blitK(studOf(g, 8, ''), RIGHT - ctx.measureText(goldText).width - 13, 30.5 - lift, 1 + 0.02 * lift);
    const next = hud.nextStar;
    live(g, next ? `${commas(next.gold)} more for ${next.star} ${next.star === 1 ? 'star' : 'stars'}` : 'Enough for 3 stars', RIGHT, 58, 14, 1);
    live(g, `${commas(hud.kills)} bonked`, RIGHT, 79, 14, 1);
    live(g, `${clock(Math.floor(num(hud.time)))} \u00b7 ${commas(hud.xp)} XP`, RIGHT, 98, 13, 1);

    // ---- over a chest or a shrine that is in reach: what it is, and what to press -------------------------------
    if (camX != null && !over) markFallen(g, others, hud.use, camX, camY);
    if (hud.use && camX != null && !over) {
      const { use } = hud;
      const say = use.kind === 'ally' ? RAISE : use.kind === 'shrine' ? BLESSING_WORDS[use.gives] : use.ready ? { name: 'Open the chest', does: 'It takes a key' } : { name: 'Locked', does: 'An elite may have the key' };
      const sx = clamp((num(use.x) - num(camX)) * ZOOM, 150, VIEW_W - 150);
      const sy = Math.max(190, (num(use.y) - camY - (use.kind === 'shrine' ? 108 : 88)) * ZOOM); // clear of the head of whoever is standing at it
      if (say) {
        pill(g, sx, sy - 26, use.ready && !touchMode.on ? `${padMode.on ? 'B' : 'F'}: ${say.name}` : say.name, false, 1 + 0.03 * Math.sin(t * 5));
        put(g, sign(g, use.kind === 'shrine' ? `${say.does}, ${TUNING.shrine.time} s` : say.does, 14), sx, sy + 6, 0.5);
      }
    }

    // ---- bottom left: the class ability and the heavy weapon -----------------------------------------------------
    if (banner) drawBanner(g, banner, champion ? BANNER_LOW_Y : BANNER_Y);
    if (touchMode.on) return; // on a phone these two are on the buttons themselves
    const charge = clamp01(num(hud.ability));
    const ready = Boolean(hud.abilityReady);
    const def = me && CLASSES[me.classId] && CLASSES[me.classId].ability;
    if (ready) { ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 7); g.blit(halo(g, '#ffd873', 44), 52, 678); ctx.globalAlpha = 1; }
    const pulse = ready ? 1 + 0.05 * Math.sin(t * 7) : 1;
    g.blitK(ringOf(g), 52, 678, pulse);
    if (charge > 0.01) {
      g.world();
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(52, 678, 17.5 * pulse, -Math.PI / 2, -Math.PI / 2 + TAU * charge);
      ctx.strokeStyle = ready ? GILT : '#eabb3e'; ctx.lineWidth = 3; ctx.stroke();
    }
    g.blitK(markOf(g, def ? def.id : ''), 52, 678, pulse);
    const ability = abilityName(me && me.classId);
    const heavyMax = Math.max(0, num(hud.heavyMax) | 0);
    const line = heavyMax > 0 ? 673 : 683; // one line sits level with the ring, two sit round its middle
    const press = padMode.on ? 'Y' : 'Q';
    put(g, ready ? sign(g, `${press}: ${ability}, ready`, 15, GILT) : sign(g, `${press}: ${ability}`, 15), 86, line);
    if (heavyMax > 0) {
      const left = Math.max(0, num(hud.heavyLeft) | 0);
      const name = itemName(me && me.look && me.look.heavy) || 'Heavy';
      const n = Math.min(heavyMax, 6);
      for (let i = 0; i < n; i++) g.blit(chargeOf(g, i < num(hud.heavyCharges)), 91 + i * 12, 689);
      put(g, sign(g, `${padMode.on ? 'LT' : 'Right click'}: ${name}, ${left} left`, 15), 91 + n * 12, 694);
    }
  }

  /** Small jobs that bake what the HUD will want in this mission, for the renderer's prepare(). */
  function warm(g, mission) {
    const jobs = [
      () => { for (const c of ['', BLOOD, GREEN, '#fff6d8', null]) { studOf(g, 8, c); studOf(g, 7, c); } },
      () => { heartOf(g, 12.5); heartOf(g, 7.5, '#e9b541'); heartOf(g, 7.5, null); chargeOf(g, true); chargeOf(g, false); ringOf(g); bellOf(g); crownOf(g); },
      () => { for (const c of ['#ffd873', '#e0492f']) for (const r of [26, 40, 44]) halo(g, c, r); },
      () => { for (const id of ['volley', 'whirl', 'cataclysm', 'bulwark']) markOf(g, id); pointerOf(g, -1); pointerOf(g, 1); },
      () => { for (let w = 120; w <= 184; w += 8) blankTag(g, w, 29); },
      () => { keyOf(g); for (const gives in BLESSING_WORDS) giftOf(g, gives); },
      () => ribbonOf(g, FIRST_TOLL.risen[0]),
      ...warmCompany(g),
    ];
    for (let n = 0; n <= 5; n++) jobs.push(() => sign(g, n ? `Fervor +${n * 25}%` : 'Fervor', 14));
    return jobs;
  }

  return { on, draw, warm };
}
