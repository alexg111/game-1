// Talents: the three branches of the hero being played. Ranks as pips, what the next rank gives, why a
// talent cannot be raised, and a reset that costs gold.

import { CLASSES } from '../../data/classes.js';
import { rankUpTalent, respecTalents } from '../../game/save.js';
import { h, fill } from '../dom.js';
import { count, whole } from '../format.js';
import { icon } from '../icons.js';
import { talentView } from '../model.js';
import { button } from '../widgets.js';
import { className, refusal } from '../words.js';

export function talentsTab(camp) {
  const { ctx } = camp;
  const top = h('div', { class: 'bb-talents-top' });
  const branches = h('div', { class: 'bb-branches bb-scroll' });
  const el = h('div', { class: 'bb-talents' }, top, branches);

  function pips(rank, most) {
    const row = h('span', { class: 'bb-pips', role: 'img', 'aria-label': `Rank ${rank} of ${most}` });
    for (let i = 0; i < most; i++) row.append(h('span', { class: `bb-pip${i < rank ? ' bb-is-on' : ''}` }));
    return row;
  }

  function talentRow(talent) {
    const full = talent.rank >= talent.maxRank;
    const shut = !full && talent.blocker && talent.blocker !== 'no-points';
    const why = talent.blocker && !full ? refusal(talent.blocker, { before: talent.before }) : '';
    const effect = (when, lines) => (lines.length === 0 ? null : h('div', { class: `bb-talent-fx${when ? '' : ' bb-is-bare'}` },
      when ? h('span', { class: 'bb-talent-when', text: when }) : null,
      h('span', null, lines.map((line) => h('span', { class: 'bb-talent-line', text: line })))));
    const next = talent.rank + 1;
    return h('li', { class: `bb-talent${full ? ' bb-is-full' : ''}${shut ? ' bb-is-shut' : ''}${talent.capstone ? ' bb-is-capstone' : ''}`, 'data-talent-row': talent.id, 'data-rank': talent.rank },
      h('div', { class: 'bb-talent-main' },
        h('div', { class: 'bb-talent-head' },
          h('h3', { class: 'bb-talent-name', text: talent.name }),
          pips(talent.rank, talent.maxRank)),
        talent.rank > 0 ? effect(full ? '' : 'Now', talent.now) : null,
        !full ? effect(talent.rank > 0 ? 'Next' : talent.maxRank > 1 ? 'Rank 1' : '', talent.next) : null,
        shut ? null : h('p', { class: 'bb-talent-flavor', text: talent.flavor }),
        why && talent.blocker !== 'no-points' ? h('p', { class: 'bb-reason', text: why }) : null),
      full
        ? h('span', { class: 'bb-btn bb-btn-round', 'aria-hidden': 'true', title: 'As far as it goes' }, icon('check'))
        : button(icon('plus'), {
          action: 'rank-up', size: 'round', kind: talent.blocker ? undefined : 'main', off: Boolean(talent.blocker), data: { talent: talent.id },
          ariaLabel: talent.blocker ? `${talent.name}: ${why}` : `Raise ${talent.name} to rank ${next}`,
          title: talent.blocker ? why : `Raise to rank ${next}`,
          onClick: (event) => raise(talent, event.currentTarget),
        }));
  }

  function raise(talent, node) {
    const result = rankUpTalent(camp.save(), talent.id);
    if (!result.ok) {
      camp.refuse(refusal(result.error, { before: talent.before }), node);
      return;
    }
    const rank = talent.rank + 1;
    camp.commit(result.save, {
      say: talent.maxRank > 1 ? `${talent.name}: rank ${rank} of ${talent.maxRank}.` : `${talent.name}: learned.`,
      focus: `[data-action="rank-up"][data-talent="${talent.id}"]`,
    });
    // a talent that has just reached its top rank has no button any more: move on to the next one that can be raised
    if (!el.contains(document.activeElement) || document.activeElement === document.body) {
      const nextUp = el.querySelector('[data-action="rank-up"]:not([aria-disabled="true"])') || el.querySelector('[data-action="reset-talents"]');
      if (nextUp) nextUp.focus();
    }
  }

  async function reset(node) {
    const before = talentView(camp.save());
    if (!before.reset.ok) {
      camp.refuse(refusal(before.reset.error, { doing: 'respec', cost: before.reset.cost, gold: before.reset.gold }), node);
      return;
    }
    const who = className(before.classId);
    const yes = await ctx.confirm({
      title: `Reset the ${who}'s talents?`,
      lines: [
        `Every rank comes off and ${count(before.points.spent, 'point')} ${before.points.spent === 1 ? 'goes' : 'go'} back in hand. It costs ${whole(before.reset.cost)} gold.`,
        'The gold does not come back.',
      ],
      yes: `Reset for ${whole(before.reset.cost)} gold`,
      no: 'Leave them',
    });
    if (!yes) return;
    const result = respecTalents(camp.save());
    if (!result.ok) {
      camp.refuse(refusal(result.error, { doing: 'respec', cost: before.reset.cost, gold: camp.save().gold }), node);
      return;
    }
    camp.commit(result.save, { say: `Talents reset for ${whole(result.cost)} gold. ${count(before.points.spent, 'point')} back in hand.`, focus: '[data-action="reset-talents"]' });
  }

  function update() {
    const view = talentView(camp.save());
    const cls = CLASSES[view.classId];
    const who = cls ? cls.name : className(view.classId);
    const free = Math.max(0, view.points.free);
    fill(top,
      h('div', { class: 'bb-points', 'data-free': free, 'data-spent': view.points.spent },
        h('span', { class: 'bb-points-n', 'data-none': free === 0 ? '1' : null, text: free }),
        h('span', null,
          h('strong', { text: free === 1 ? 'talent point to spend' : 'talent points to spend' }),
          h('span', { class: 'bb-muted', text: `  ·  ${view.points.spent} spent  ·  one more with every level` }))),
      h('div', { class: 'bb-talents-reset' },
        !view.reset.ok && view.reset.error === 'no-gold'
          ? h('p', { class: 'bb-reason', text: refusal('no-gold', { doing: 'respec', cost: view.reset.cost, gold: view.reset.gold }) }) : null,
        button(view.points.spent > 0 ? `Reset talents: ${whole(view.reset.cost)} gold` : 'Reset talents', {
          action: 'reset-talents', size: 'small', off: !view.reset.ok, onClick: (event) => reset(event.currentTarget),
        })));

    if (view.branches.length === 0) {
      fill(branches, h('p', { class: 'bb-empty', text: `The ${who} has no talents to learn yet. They are being written down as we speak.` }));
      branches.style.display = 'block';
      return;
    }
    branches.style.display = '';
    fill(branches, view.branches.map((branch) => h('section', { class: 'bb-card bb-branch', 'data-branch': branch.id },
      h('div', { class: 'bb-branch-top' },
        h('h2', { class: 'bb-card-title', text: branch.name }),
        h('span', { class: 'bb-branch-count', text: `${branch.spent} / ${branch.most}` }),
        h('p', { class: 'bb-branch-theme', text: branch.theme })),
      h('ol', { class: 'bb-talent-list' }, branch.talents.map(talentRow)))));
  }

  update();
  return { el, update, first: () => el.querySelector('[data-action="rank-up"]:not([aria-disabled="true"])') };
}
