// Everybody has a picture for whatever they may be doing. One that is missing stops the game (headless).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENEMY } from '../src/shared/contracts.js';
import { FACTIONS } from '../src/data/enemies.js';
import { ARTS, ENEMY_ART } from '../src/render/enemy-art.js';
import { frameOf } from '../src/render/enemies.js';

const STATES = readFileSync(new URL('../src/shared/contracts.js', import.meta.url), 'utf8').match(/@property \{('spawn'[^}]*)\} state/)[1].split('|').map((s) => s.slice(1, -1));
const ROOF = ['cling', 'hang']; // along the roof goes the mob, and nobody else but the Pit Boss

test('enemies: every kind of every faction has a picture for every state', () => {
  assert.ok(STATES.length > 25 && STATES.includes('climb'), `the states of EnemyView: ${STATES}`);
  let looked = 0;
  for (const faction of Object.keys(FACTIONS)) {
    for (const type of Object.values(ENEMY)) {
      for (const k of ARTS[faction][type] || []) {
        const art = ENEMY_ART[k];
        for (const state of STATES) {
          if (ROOF.includes(state) && type !== ENEMY.RUSHER) continue;
          for (let stateT = 0; stateT < 6; stateT += 0.07) for (const vx of [0, 200]) {
            const f = frameOf({ t: stateT * 1.3 }, k, { type, state, stateT, vx, x: 400 + stateT * vx, facing: 1 }, 3, 1);
            assert.ok(Number.isInteger(f) && f >= 0 && f < art.frames, `${faction} ${art.name}, ${state} after ${stateT.toFixed(2)} s: frame ${f} of ${art.frames}`);
            looked++;
          }
        }
      }
    }
  }
  assert.ok(looked > 50000);
});
