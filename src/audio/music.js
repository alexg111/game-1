// The music, as data: a tune for the camp and one for each of the factions, all of them written for this game. band.js has the
// instruments and plays it; nothing here needs a browser.
//
//   step      seconds to a step, the shortest note there is; swing: how much of a step every second one comes late
//   bar       steps to a bar
//   loud      on average, 0..1: under the fight it goes with, and more of it in the camp, where it is alone
//   form      the sections in the order they are played, then round again
//   voices    who plays: level, side (-1 left, 1 right), on (whose instrument it is, if not its own), low (see below)
//   sections  chords, one to a bar, and a line for each voice that plays in it. A line shorter than the chords is repeated.
//
// A line has a word for each step:  c4 f#4 bb3  that note;  -  the last one is held;  .  nothing;  x  a beat, for what has no
// pitch;  1 3 5 135  those notes of the bar's chord, each the first of its kind from the voice's `low` up.
import { createRng } from '../shared/rng.js';

const PITCH = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const pitchOf = (letter, sign) => PITCH[letter.toLowerCase()] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
/** 'c4' -> 60, as keys are numbered on a keyboard. */
function keyOf(note) {
  const [, letter, sign, octave] = /^([a-g])([#b]?)(\d)$/.exec(note);
  return 12 * (Number(octave) + 1) + pitchOf(letter, sign);
}
/** 'Dm' -> { 1, 3, 5 }: which keys of an octave it is made of. */
function chordOf(name) {
  const [, letter, sign, kind] = /^([A-G])([#b]?)(m?)7?$/.exec(name);
  const root = pitchOf(letter, sign);
  return { 1: root, 3: root + (kind ? 3 : 4), 5: root + 7 };
}

export const TUNES = {
  // Evening, and nobody has to be anywhere: a waltz, for a lute that has been left out in the rain and a squeezebox.
  camp: {
    step: 0.285, bar: 6, loud: 0.038, form: 'A B C D',
    voices: { lute: { level: 1, side: -0.15 }, squeeze: { level: 0.2, side: 0.3, low: 'b3' }, bass: { level: 0.95, low: 'e2' }, chime: { level: 0.4, side: 0.5 } },
    sections: {
      A: {
        chords: 'G C G D Em C Am D',
        lute: 'g4 - b4 a4 g4 - | e5 - - d5 c5 - | b4 - d5 b4 g4 - | a4 - - - . . | g4 - b4 a4 g4 - | c5 - - b4 a4 - | e4 - a4 b4 c5 - | a4 - - f#4 d4 -',
        squeeze: '. . 135 . 135 .', bass: '1 - - . . . | 1 - - - 5 -',
      },
      B: {
        chords: 'G C G Bm Em C D G',
        lute: 'g4 - b4 a4 g4 - | e5 - - d5 c5 - | b4 - d5 b4 g4 - | f#4 - b4 - d5 - | e5 - b4 d5 b4 - | c5 - e5 d5 c5 - | b4 a4 f#4 - a4 - | g4 - - - . .',
        squeeze: '. . 135 . 135 .', bass: '1 - - . . . | 1 - - - 5 -',
        chime: '. . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . d6 . g6 -',
      },
      C: {
        chords: 'F C G G F C Am D',
        lute: 'f4 - a4 c5 f5 - | e5 - - d5 c5 - | d5 - b4 c5 d5 - | b4 - - - - . | c5 - a4 g4 f4 - | g4 - - a4 c5 - | b4 c5 e5 - c5 - | d5 - - - . .',
        squeeze: '135 - - - - -', bass: '1 - - - - . | 1 - - 5 1 -',
        chime: '. . . . . . | . . . . . . | . . . . . . | . . g5 . d6 - | . . . . . . | . . . . . . | . . . . . . | . . a5 . f#6 -',
      },
      D: {
        chords: 'G C Em D C G D G',
        lute: 'g4 - b4 a4 g4 - | e5 - - d5 c5 - | b4 - g4 a4 b4 - | a4 - - b4 d5 - | c5 b4 a4 - e4 - | d4 - g4 a4 b4 - | a4 - c5 b4 a4 f#4 | g4 - - - . .',
        squeeze: '. . 135 . 135 .', bass: '1 - - . . . | 1 - - - 5 -',
      },
    },
  },

  // The Barrowfields: the dead are up, and keeping time on each other.
  risen: {
    step: 0.226, bar: 8, loud: 0.028, form: 'A B C B',
    voices: { bones: { level: 1, side: -0.2 }, reed: { level: 0.6, side: 0.15 }, squeeze: { level: 0.16, side: 0.35, low: 'a3' }, bass: { level: 1, low: 'e2' }, drum: { level: 0.7 }, brush: { level: 0.28, side: 0.3 }, bell: { level: 0.45, side: -0.4 } },
    sections: {
      A: {
        chords: 'Dm Dm Bb A Dm Gm A Dm',
        bones: 'd5 . a4 d5 f5 . e5 d5 | a4 . f4 a4 d5 - . . | d5 . bb4 d5 f5 . g5 f5 | e5 . c#5 e5 a4 - . . | d5 . a4 d5 f5 . a5 f5 | g5 . d5 bb4 g4 . a4 bb4 | a4 c#5 e5 g5 f5 e5 d5 c#5 | d5 - a4 . d4 - . .',
        squeeze: '. . 135 . . . 135 .', bass: '1 - . . 5 - . .', drum: 'x . . . x . . .', brush: '. . x . . . x .',
      },
      B: {
        chords: 'Dm Dm Bb A Dm Gm A Dm',
        bones: 'd5 . a4 d5 f5 . e5 d5 | a5 . f5 d5 a4 - . . | bb4 . d5 f5 bb5 . a5 f5 | g5 . e5 c#5 a4 - . . | f5 . e5 d5 a4 . f4 a4 | bb4 . d5 g5 f5 . d5 bb4 | c#5 . e5 . a5 g5 e5 c#5 | d5 - . d5 d5 - . .',
        squeeze: '. . 135 . . . 135 .', bass: '1 - . . 5 - . . | 1 - . 1 5 - 3 -', drum: 'x . . . x . . . | x . . x x . . .', brush: '. . x . . . x .',
        bell: 'd4 - - - - - - - | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . d4 - - -',
      },
      C: {
        chords: 'F C Gm Dm Bb F Gm A',
        reed: 'a3 - - g3 f3 - c4 - | e4 - - f4 g4 - - - | bb3 - - a3 g3 - d4 - | f4 - - e4 d4 - - - | d4 - f4 - bb4 - - a4 | a4 - c5 - f4 - - - | g4 - bb4 - d5 - bb4 - | a4 - - - c#4 - e4 -',
        bones: '. . . . . . . . | . . . . . c5 g5 c5 | . . . . . . . . | . . . . . d5 a5 d5 | . . . . . . . . | . . . . . c5 f5 a5 | . . . . . . . . | . . . . a4 c#5 e5 a5',
        squeeze: '135 - - - 135 - - -', bass: '1 - . . 5 - . .', drum: 'x . . . . . . . | x . . . x . x .', brush: '. . . . x . . .',
      },
    },
  },

  // Deepwarren: a working song from a long way down, by people who would rather be having their tea.
  warren: {
    step: 0.236, swing: 0.28, bar: 8, loud: 0.028, form: 'A B C B',
    voices: { horn: { level: 0.6, side: -0.1 }, lute: { level: 0.95, side: 0.3, low: 'c5' }, squeeze: { level: 0.17, side: 0.35, low: 'bb3' }, bass: { level: 1, low: 'f2' }, drum: { level: 0.95 }, clink: { level: 0.34, side: -0.45 } },
    sections: {
      A: {
        chords: 'Cm Cm F Cm Cm Bb F Cm',
        horn: 'c4 - eb4 f4 g4 - eb4 c4 | g3 - c4 d4 eb4 - - . | f4 - a4 g4 f4 - c4 a3 | c4 - g3 bb3 c4 - - . | c4 - eb4 f4 g4 - bb4 g4 | f4 - d4 bb3 d4 - f4 - | a4 - g4 f4 eb4 - d4 - | c4 - - . g3 - c4 .',
        bass: '1 - . . 5 - . .', drum: 'x . . . x . . .', clink: '. . x . . . x . | . . x . . . x x',
      },
      B: {
        chords: 'Cm Cm F Cm Cm Bb F Cm',
        horn: 'c4 - eb4 f4 g4 - eb4 c4 | g3 - c4 d4 eb4 - - . | f4 - a4 g4 f4 - c4 a3 | c4 - g3 bb3 c4 - - . | c4 - eb4 f4 g4 - bb4 g4 | f4 - d4 bb3 d4 - f4 - | a4 - g4 f4 eb4 - d4 - | c4 - - . g3 - c4 .',
        lute: '. . 5 . 3 . 5 . | . 1 3 5 1 . . .', squeeze: '. . 135 . . . 135 .',
        bass: '1 - . . 5 - . . | 1 - 1 . 5 - 5 .', drum: 'x . . . x . . x', clink: '. . x . . . x . | . . x . . . x x',
      },
      C: {
        chords: 'Eb Bb Cm Gm Eb Bb F G',
        lute: 'g4 bb4 eb5 - d5 eb5 bb4 g4 | f4 bb4 d5 - c5 d5 bb4 f4 | eb4 g4 c5 - bb4 c5 g4 eb4 | d4 g4 bb4 - a4 bb4 g4 - | g4 bb4 eb5 - f5 eb5 d5 eb5 | d5 - bb4 f4 bb4 - d5 - | c5 a4 f4 a4 c5 - eb5 - | d5 - b4 - g4 - - .',
        squeeze: '135 - - - - - - -', bass: '1 - - - 5 - - - | 1 - - - 5 - 1 -', drum: 'x . . . . . . . | x . . . . . x .', clink: '. . . . x . . .',
      },
    },
  },

  // The Foundry: everything ticks, nothing agrees about what time it is, and it is all exactly on the beat.
  clockwork: {
    step: 0.207, bar: 8, loud: 0.028, form: 'A B C B',
    voices: { comb: { level: 0.6, side: 0.25, low: 'e5' }, lute: { level: 0.36, side: -0.3, low: 'a3' }, reed: { level: 0.5 }, bass: { level: 1, low: 'e2' }, tick: { level: 0.42, side: -0.4 }, tock: { level: 0.46, side: 0.4 }, drum: { level: 0.7 }, clink: { level: 0.24, side: 0.2 } },
    sections: {
      A: {
        chords: 'Am Am F E Am Dm E Am',
        comb: 'e5 - a5 - e5 - c5 - | d5 c5 b4 c5 a4 - - . | c5 - f5 - c5 - a4 - | b4 a4 g#4 b4 e5 - - . | e5 - a5 - b5 - c6 - | a5 g5 f5 e5 d5 - f5 - | e5 d5 b4 d5 g#4 - b4 - | a4 - - . a5 - . .',
        lute: '1 5 3 5 1 5 3 5', bass: '1 - . . 5 - . .', tick: 'x . . . x . . .', tock: '. . x . . . x .',
      },
      B: {
        chords: 'Am Am F E Am Dm E Am',
        comb: 'e5 - a5 - e5 - c5 - | d5 c5 b4 c5 a4 - - . | c5 - f5 - c5 - a4 - | b4 a4 g#4 b4 e5 - - . | e5 - a5 - b5 - c6 - | a5 g5 f5 e5 d5 - f5 - | e5 d5 b4 d5 g#4 - b4 - | a4 - - . a5 - . .',
        lute: '1 5 3 5 1 5 3 5', bass: '1 - . 1 5 - . 5 | 1 - . 1 5 - 3 -', tick: 'x x . x x x . x', tock: '. . x . . . x .', drum: 'x . . . x . . .', clink: '. . . . . . . . | . . . . . . x x',
      },
      C: {
        chords: 'C G Am Em F C Dm E',
        reed: 'g4 - - - e4 - g4 - | d4 - - - b3 - d4 - | c4 - - - e4 - a4 - | g4 - - - e4 - - - | a4 - - - c5 - a4 - | g4 - - - e4 - c4 - | f4 - e4 - d4 - f4 - | e4 - - - g#4 - b4 -',
        comb: '. . 5 . . . 3 .', lute: '1 . 3 . 5 . 3 .', bass: '1 - - - 5 - - -', tick: 'x . . . x . . .', tock: '. . x . . . x .',
      },
    },
  },

  // The Long Siege: a march, for an army that has been standing in the same field for so long that the band has got good.
  army: {
    step: 0.246, bar: 8, loud: 0.028, form: 'A B C D A B',
    voices: { fife: { level: 0.55, side: 0.2 }, horn: { level: 0.5, side: -0.25, low: 'a3' }, tuba: { on: 'horn', level: 0.75, low: 'f2' }, snare: { level: 0.5, side: 0.1 }, drum: { level: 0.95 } },
    sections: {
      A: {
        chords: 'F F Bb F',
        fife: 'c5 - f5 f5 a5 - f5 c5 | a4 - c5 a4 f4 - - . | bb4 - d5 f5 bb5 - a5 g5 | f5 - a5 f5 c5 - - .',
        horn: '. . 135 . . . 135 .', tuba: '1 . . . 5 . . .', drum: 'x . . . x . . .', snare: 'x . x x x . x . | x . x x x x x .',
      },
      B: { // the third bar is a wrong turning, taken with complete confidence
        chords: 'F F Db C7 F Bb C7 F',
        fife: 'c5 - f5 f5 a5 - g5 f5 | a5 - f5 c5 a4 - c5 f5 | ab5 - f5 db5 ab4 - db5 f5 | e5 - g5 e5 c5 - - . | c5 - f5 f5 a5 - f5 c5 | d5 - bb4 d5 f5 - g5 f5 | e5 - g5 e5 c5 - d5 e5 | f5 - - . f5 - . .',
        horn: '. . 135 . . . 135 .', tuba: '1 . . . 5 . . . | 1 . . . 5 . 3 .', drum: 'x . . . x . . .', snare: 'x . x x x . x . | x . x x x x x .',
      },
      C: { // and the slow part is about home
        chords: 'Dm Gm C F Dm Gm C C7',
        horn: 'a3 - d4 - f4 - e4 d4 | g4 - - - d4 - bb3 - | c4 - e4 - g4 - f4 e4 | a4 - - - f4 - c4 - | d4 - f4 - a4 - g4 f4 | bb4 - - - g4 - d4 - | c4 - e4 - g4 - bb4 - | g4 - - - c4 - - .',
        tuba: '1 - - - 5 - - -', drum: 'x . . . . . . .', snare: 'x . . . x . x x | x . . . x . . .',
      },
      D: {
        chords: 'C7 C7',
        horn: '135 - - . 135 . 135 .', tuba: '1 . . . 1 . . . | 1 . 3 . 5 . . .', drum: 'x . . . x . . .', snare: 'x . x . x . x . | x x x x x x x x',
      },
    },
  },
};

/**
 * Everything there is to play in a tune, once through.
 * @returns {{seconds:number, notes:{voice:string, key:number|null, at:number, length:number, loud:number}[]}}  key: null for what has no pitch
 */
export function notesOf({ step, swing = 0, bar, form, voices, sections }) {
  const rng = createRng(1); // nobody plays like a machine
  const notes = [];
  let start = 0; // of the section, in steps
  for (const { chords, ...lines } of form.split(' ').map((s) => sections[s])) {
    const under = chords.split(' ').map(chordOf);
    for (const [voice, line] of Object.entries(lines)) {
      const words = line.split('|').flatMap((b) => b.trim().split(/\s+/));
      let held = [];
      for (let i = 0; i < under.length * bar; i++) {
        const word = words[i % words.length];
        if (word === '-') { for (const n of held) n.length += step; continue; }
        const low = voices[voice].low && keyOf(voices[voice].low);
        const keys = word === '.' ? [] : word === 'x' ? [null] : /^\d+$/.test(word) ? [...word].map((d) => low + ((((under[Math.floor(i / bar)][d] - low) % 12) + 12) % 12)) : [keyOf(word)];
        const at = (start + i + (i % 2) * swing) * step;
        held = keys.map((key) => ({ voice, key, at: Math.max(0, at + rng.range(-0.006, 0.006)), length: step, loud: (i % bar ? 1 : 1.15) * rng.range(0.84, 1) }));
        notes.push(...held);
      }
    }
    start += under.length * bar;
  }
  return { seconds: start * step, notes };
}
