// The quizzes of the nine sections: what a question is. The questions are in src/data/quiz/, one file for each phase (src/data/zones.mjs), the rules
// (which ones are drawn, how an answer is checked) in core.ts, and how they look in src/components/. No DOM here, so that tests can go through all questions.

/** What every question has. HTML that this site writes: <b>, <sub>, <sup>, <i> and entities only. */
interface Ask {
  /** Short and for ever: the reader's results are kept under it. */
  id: string;
  /** The key of the page in ZONE_PLAN whose text answers it, and the heading there (its anchor, without #). */
  page: string; at?: string;
  /** 1: what is it. 2: use it. 3: judge it, the usual mistake of somebody with experience. */
  level: 1 | 2 | 3;
  ask: string;
  /** Why the right answer is right, in one to three sentences, as somebody at the next desk would say it. */
  why: string;
}
/** One right answer. `no`: what to say to a reader who took this one: the idea behind the mistake, not "wrong". */
export interface One extends Ask { kind: 'one'; options: { t: string; right?: true; no?: string }[] }
/** All that are right, at least one and not all. */
export interface Many extends Ask { kind: 'many'; options: { t: string; right?: true; no?: string }[] }
/** Put them in order: written in the right order, shown in another. `ends`: the names of the two ends of the list. */
export interface Row extends Ask { kind: 'order'; ends: [first: string, last: string]; items: string[] }
/** What belongs together. `extra`: right-hand sides that belong to nothing. */
export interface Pair extends Ask { kind: 'match'; pairs: [left: string, right: string][]; extra?: string[] }
/** A guess on a scale, before the reader reckons: how large is it? Right within a factor (`by`, for a scale in powers of ten) or an amount (`within`). */
export interface Guess extends Ask { kind: 'guess'; from: number; to: number; log?: true; unit: string; answer: number; by?: number; within?: number }
/** A place on a drawing: `art` names a drawing in src/components/quizart/, `spots` its places in percent of its width and height. */
export interface Spot extends Ask { kind: 'spot'; art: string; alt: string; spots: { x: number; y: number; name: string; right?: true; no?: string }[] }
export type Question = One | Many | Row | Pair | Guess | Spot;
export interface Quiz { phase: string; questions: Question[] }
