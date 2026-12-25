// Boot, main loop and scene switching. With src/render, src/ui and src/input.js, the only code that touches the DOM.
import { DT, MISSION_STATE } from './shared/contracts.js';
import { createSession, testHeroStats } from './sim/session.js';
import { botInput } from './sim/bot.js';
import { missions } from './data/missions/index.js';
import { createRenderer } from './render/renderer.js';
import { createInput } from './input.js';

const HERO = 'hero-1';
const params = new URLSearchParams(location.search);
const speed = Math.max(1, Math.min(16, Number(params.get('speed')) || 1)); // sim steps multiplier, for automated runs
const useBot = params.has('bot');
const seed = Number(params.get('seed')) || 1;

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.screenToWorld(x, y));

/** @type {null | {missionId:string, session:any, hero:any, view:any, ended:boolean, endTimer:number, result:any}} */
let run = null;
let paused = false;
const perf = { step: [], draw: [], frame: [] };

function startMission(missionId, classId = 'fletcher') {
  const mission = missions[missionId];
  const session = createSession({ mission, heroes: [{ id: HERO, stats: testHeroStats(classId) }], seed });
  run = { missionId, session, hero: session.hero(HERO), view: null, ended: false, endTimer: 0, result: null };
  paused = false;
  clearUi();
  canvas.focus();
}

// ---- minimal overlays (replaced by src/ui once the camp exists) ----

function clearUi() { uiRoot.replaceChildren(); }

function card(title, lines, buttonText, onClick) {
  clearUi();
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:520px;padding:24px 32px;'
    + 'background:#fff6e0;border:4px solid #2b2233;border-radius:20px;box-shadow:0 8px 0 #2b2233;text-align:center;';
  const h = document.createElement('h1');
  h.textContent = title;
  h.style.cssText = "margin:0 0 8px;font-family:'Grandstander','Trebuchet MS',sans-serif;font-weight:900;font-size:34px;";
  box.append(h);
  for (const line of lines) {
    const p = document.createElement('p');
    p.textContent = line;
    p.style.cssText = 'margin:6px 0;font-size:17px;line-height:1.4;';
    box.append(p);
  }
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = buttonText;
  b.style.cssText = "margin-top:14px;height:46px;padding:0 28px;border:3px solid #2b2233;border-radius:14px;background:#ffc857;"
    + "box-shadow:0 4px 0 #2b2233;font-family:'Grandstander','Trebuchet MS',sans-serif;font-weight:900;font-size:18px;color:#2b2233;cursor:pointer;";
  b.addEventListener('click', onClick);
  box.append(b);
  uiRoot.append(box);
  b.focus();
}

function showTitle() {
  const mission = missions[params.get('mission')] || Object.values(missions)[0];
  card('Bellbreakers', [mission.name, mission.intro,
    'Move: A and D. Jump: Space. Aim and shoot: mouse. Dodge: Shift. Shove: E. Ability: Q.'],
  "Let's go!", () => startMission(mission.id));
}

function showEnd(result) {
  const won = result.state === MISSION_STATE.COMPLETE;
  const mins = Math.floor(result.time / 60);
  const secs = String(Math.floor(result.time % 60)).padStart(2, '0');
  card(won ? 'Bell broken. Everyone back to bed.' : 'That could have gone better.', [
    won ? `${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}` : 'The bell rings on.',
    `Time ${mins}:${secs} · ${result.kills} bonked · ${result.gold} gold`,
  ], won ? 'Again!' : 'Try again', () => startMission(run.missionId));
}

// ---- loop ----

input.setPauseHandler(() => {
  if (!run || run.ended) return;
  paused = !paused;
  if (paused) card('Paused', ['Press Escape or the button to carry on.'], 'Carry on', () => { paused = false; clearUi(); canvas.focus(); });
  else clearUi();
});
window.addEventListener('blur', () => { /* keys are cleared by input.js; the game keeps running so a glance away is not fatal */ });
window.addEventListener('resize', () => renderer.resize());

const push = (arr, v) => { arr.push(v); if (arr.length > 600) arr.shift(); };
let last = performance.now();
let acc = 0;

function frame(now) {
  const frameDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (run) {
    const t0 = performance.now();
    if (!paused) {
      acc += frameDt * speed;
      let steps = 0;
      let events = null;
      while (acc >= DT && steps < 6 * speed) {
        const me = run.view ? run.view.heroes.find((h) => h.id === HERO) : null;
        const inp = useBot && run.view ? botInput(run.view) : input.read(me);
        run.session.step({ [HERO]: inp }, DT);
        acc -= DT;
        steps++;
        if (useBot && speed > 1) { // the bot decides every step, so it needs a fresh view; keep the events for the renderer
          run.view = run.hero.view();
          events = events ? events.concat(run.view.events) : run.view.events;
        }
      }
      if (acc > DT * 6) acc = 0; // fell behind (tab was hidden): drop the backlog
      if (!(useBot && speed > 1) || !run.view) run.view = run.hero.view();
      else if (events) run.view.events = events.slice(-200);
    }
    const t1 = performance.now();
    if (run.view) renderer.draw(run.view, paused ? 0 : frameDt);
    const t2 = performance.now();
    push(perf.step, t1 - t0);
    push(perf.draw, t2 - t1);
    push(perf.frame, frameDt * 1000);

    if (run.view && !run.ended && run.view.hud.state !== MISSION_STATE.PLAYING) {
      run.ended = true;
      run.endTimer = 2.2; // let the moment land before the card
    }
    if (run.ended && run.endTimer > 0 && !paused) {
      run.endTimer -= frameDt;
      if (run.endTimer <= 0) {
        run.result = run.hero.result();
        showEnd(run.result);
      }
    }
  }
  requestAnimationFrame(frame);
}

// ---- boot ----

const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
window.__bb = {
  get run() { return run; },
  get view() { return run && run.view; },
  get result() { return run && run.result; },
  perf: () => ({
    frames: perf.frame.length,
    avgStepMs: avg(perf.step), avgDrawMs: avg(perf.draw), avgFrameMs: avg(perf.frame),
    maxDrawMs: Math.max(0, ...perf.draw), enemies: run && run.view ? run.view.enemies.length : 0,
  }),
  startMission,
};

renderer.resize();
if (useBot) startMission(params.get('mission') || Object.keys(missions)[0]);
else showTitle();
requestAnimationFrame(frame);
