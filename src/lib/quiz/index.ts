// The sections that have a quiz, in the order of the phases. One file for each in src/data/quiz/, with the key of the phase as its name; a section without a
// file has no quiz, and nothing on the site points to one. Only for the build: a page gets the questions of its own section as data.
import type { Quiz } from './types';
import { PHASES, word } from '../../data/zones.mjs';

const files = import.meta.glob<{ QUIZ: Quiz }>('../../data/quiz/*.ts', { eager: true });
export const QUIZZES = PHASES.flatMap((p) => { const f = files[`../../data/quiz/${p.k}.ts`]; return f ? [{ ...p, name: word(p.n), quiz: f.QUIZ }] : []; });
export const hasQuiz = (phase: string) => QUIZZES.some((q) => q.k === phase);
/** Where the quiz of a section is, below the root of the site. */
export const quizAt = (phase: string) => `start/quiz/${phase}/`;
