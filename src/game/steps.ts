// Long work in short steps, so that the page answers in between. A maker is written as a generator that yields wherever it may be interrupted.
export type Steps<T> = Generator<void, T, void>;
/** All steps in one go, for whoever cannot wait. */
export function atOnce<T>(steps: Steps<T>): T { for (;;) { const r = steps.next(); if (r.done) return r.value; } }
