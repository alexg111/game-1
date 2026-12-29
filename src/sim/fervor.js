// Fervor: chained kills raise a five-step meter. A hit costs the progress towards the next step; a few seconds
// without a kill starts to drain it. Each step is worth more gold, XP and ability charge (applied where those are earned).

import { FX } from '../shared/contracts.js';
import { TUNING } from '../data/tuning.js';
import { emit } from './fx.js';

const F = TUNING.fervor;
const TOP = F.steps.length - 1;

/** A fresh meter. */
export function createFervor() {
  return { points: 0, step: 0, sinceKill: 0, peak: 0 };
}

/** The step (0..5) a number of chained kills is worth. */
export function fervorStepFor(points) {
  let step = 0;
  while (step < TOP && points >= F.steps[step + 1]) step++;
  return step;
}

/** Progress from the current step to the next, 0..1 (1 at the top step). */
export function fervorFill(fervor) {
  if (fervor.step >= TOP) return 1;
  const lo = F.steps[fervor.step];
  return (fervor.points - lo) / (F.steps[fervor.step + 1] - lo);
}

function restep(ctx) {
  const f = ctx.fervor;
  const step = fervorStepFor(f.points);
  if (step === f.step) return;
  const up = step > f.step;
  f.step = step;
  const { fervorFrenzy } = ctx.stats.perks;
  if (up && fervorFrenzy) ctx.frenzyTill = ctx.t + fervorFrenzy.time; // read in allies.js, with a shrine's
  if (step > f.peak) f.peak = step;
  const h = ctx.hero;
  emit(ctx, up ? FX.FERVOR_UP : FX.FERVOR_DOWN, h.x, h.y - h.h, { value: step, hero: ctx.heroId });
}

/** One kill by this hero, `worth` so much of an ordinary one. */
export function fervorKill(ctx, worth = 1) {
  const f = ctx.fervor;
  f.points = Math.min(F.steps[TOP], f.points + ctx.stats.fervorGain * worth);
  f.sinceKill = 0;
  restep(ctx);
}

/** The hero took a hit: fall back to the start of this step. Only the drain takes a step away. */
export function fervorHit(ctx) {
  if (ctx.stats.perks.steadyFervor) return;
  const f = ctx.fervor;
  f.points = F.steps[f.step];
}

/** Per-tick drain once the hero has gone too long without a kill. */
export function stepFervor(ctx) {
  const f = ctx.fervor;
  f.sinceKill += ctx.dt;
  if (f.sinceKill > F.drainDelay && f.points > 0) {
    f.points = Math.max(0, f.points - F.drainPerSecond * ctx.dt);
    restep(ctx);
  }
}
