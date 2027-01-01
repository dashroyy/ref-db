import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

// a browser of cardboard: a page that can be hidden, lines that the test answers, and a clock that the test turns
class Line { static all: Line[] = []; url: string; readyState = 0; said: string[] = []; onmessage: ((e: { data: string }) => void) | null = null; onclose: ((e: { code: number }) => void) | null = null; onopen: (() => void) | null = null; constructor(url: string) { this.url = url; Line.all.push(this); } send(s: string) { this.said.push(s); } close() { this.readyState = 3; } /** the service answers */ open(n?: number) { if (!this.readyState) { this.readyState = 1; this.onopen?.(); } if (n) this.onmessage?.({ data: String(n) }); } /** the network or the service hangs up */ cut(code = 1006) { this.readyState = 3; this.onclose?.({ code }); } }
const heard: Record<string, (() => void)[]> = {}, on = (type: string, f: () => void) => void (heard[type] ??= []).push(f), tell = (type: string) => heard[type].forEach((f) => f()), page = { hidden: false, addEventListener: on };
Object.assign(globalThis, { window: globalThis, document: page, addEventListener: on, WebSocket: Line });
const M = await import('../src/game/online.ts'), last = () => Line.all.at(-1)!, turn = (s: number) => { for (let i = 0; i < s; i++) mock.timers.tick(1000); };

test('the count of the people online: one line for a page that is looked at, no line without a service, and patience when it is lost', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }); let told = 0;
  M.watchOnline('', () => told++); assert.equal(Line.all.length, 0); assert.equal(Object.keys(heard).length, 0, 'without a service the page does nothing at all'); assert.equal(M.sayOnline(), '');
  M.watchOnline('https://table.example.workers.dev', () => told++); assert.equal(Line.all.length, 1); assert.equal(last().url, 'wss://table.example.workers.dev/here'); assert.equal(M.online, null);
  last().open(1); assert.equal(M.online, 1); assert.equal(M.sayOnline(), 'Nobody else has the game open now.'); last().open(1); assert.equal(told, 1, 'the same count is no news');
  for (const junk of ['x', '', '-2', '2.5', '0', '.']) last().onmessage!({ data: junk }); assert.equal(M.online, 1); last().open(1204); assert.equal(M.sayOnline(), '1,204 people have the game open now, you included.'); assert.equal(told, 2);
  // every 50 seconds a dot, and nothing else ever
  for (let i = 0; i < 5; i++) { turn(50); last().onmessage!({ data: '.' }); } assert.deepEqual(last().said, ['.', '.', '.', '.', '.']); assert.equal(Line.all.length, 1);
  // no answer to a dot: the line is dead. The count stays for a moment and goes only when no other line comes
  turn(100); assert.equal(M.online, 1204); turn(5); assert.equal(Line.all.length, 2, 'a new line after some seconds'); assert.equal(Line.all[0].readyState, 3); last().open(7); turn(30); assert.equal(M.online, 7);
  last().cut(); turn(5); last().cut(); turn(15); assert.equal(M.online, null); assert.equal(M.sayOnline(), '');
  // a service that is gone for an hour is not asked all the time
  const before = Line.all.length; for (let i = 0; i < 3600; i++) { if (last().readyState !== 3) last().cut(); turn(1); } const tries = Line.all.length - before; assert.ok(tries >= 6 && tries <= 24, `${tries} tries in an hour`);
  // a page in the background lets go after a minute, and is back at once when somebody looks at it
  page.hidden = true; tell('visibilitychange'); page.hidden = false; tell('visibilitychange'); assert.notEqual(last().readyState, 3); last().open(3); const line = last();
  page.hidden = true; tell('visibilitychange'); turn(59); assert.equal(line.readyState, 1); turn(2); assert.equal(line.readyState, 3); const n = Line.all.length; turn(3600); assert.equal(Line.all.length, n, 'nothing while it is hidden'); page.hidden = false; tell('visibilitychange'); assert.equal(Line.all.length, n + 1); last().open(2); assert.equal(M.online, 2);
  // the page is left, and comes back out of the browser's memory
  tell('pagehide'); assert.equal(last().readyState, 3); tell('pageshow'); assert.equal(Line.all.length, n + 2); tell('pageshow'); assert.equal(Line.all.length, n + 2, 'never two lines'); mock.timers.reset();
});

test('a company of the weekly table says with its key that it is here, and nobody else says anything', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] }); const A = 'a'.repeat(32), B = 'b'.repeat(32); let key = ''; Line.all.length = 0; M.watchOnline('https://table.example', () => {}, () => key);
  last().open(3); assert.deepEqual(last().said, [], 'no company, no word'); M.sayWho(); assert.deepEqual(last().said, []);
  key = A; M.sayWho(); M.sayWho(); assert.deepEqual(last().said, [A], 'once is enough'); key = ''; M.sayWho(); assert.deepEqual(last().said, [A, '-'], 'it has left the table'); key = B; M.sayWho(); assert.deepEqual(last().said, [A, '-', B]);
  // a new line says it anew, and before it is open nothing goes over it
  last().cut(); M.sayWho(); turn(5); const line = last(); assert.deepEqual(line.said, []); line.open(3); assert.deepEqual(line.said, [B]);
  // a service from before the names hangs up on a key. Then the page only counts for ten minutes, instead of being thrown out again and again
  line.cut(1008); turn(5); const next = last(); assert.notEqual(next, line); next.open(3); assert.deepEqual(next.said, []); assert.equal(M.online, 3); for (let i = 0; i < 12; i++) { turn(50); next.onmessage!({ data: '.' }); } assert.deepEqual(next.said.filter((t) => t !== '.'), []); turn(5); M.sayWho(); assert.equal(next.said.at(-1), B, 'and then it tries again'); mock.timers.reset();
});

test('who is here, in words', () => {
  assert.equal(M.sayPresent(1, 1), 'Nobody else has the game open now.'); assert.equal(M.sayPresent(1, 0), 'Nobody else has the game open now.'); assert.equal(M.sayPresent(2, 0), '2 people have the game open now, you included.');
  assert.equal(M.sayPresent(3, 1), '3 people have the game open now, you included. One company of the weekly table is here.'); assert.equal(M.sayPresent(1204, 1001), '1,204 people have the game open now, you included. 1,001 companies of the weekly table are here.');
});

test('the page “Online now” asks soon after a change, seldom in a busy room, and never waits for a quiet one', () => {
  assert.equal(M.askAt(100_000, 0, Infinity), 105_000); assert.equal(M.askAt(100_000, 99_000, Infinity), 109_000); assert.equal(M.askAt(100_000, 99_000, 104_000), 104_000);
  for (const every of [200, 1500, 4000, 9000]) { const asked: number[] = []; let last = 0, due = 20_000; for (let t = 0; t <= 120_000; t += 100) { if (t >= due) { asked.push(t); last = t; due = t + 20_000; } if (t % every === 0) due = M.askAt(t, last, due); } const gaps = asked.slice(1).map((t, i) => t - asked[i]); assert.ok(asked[0] <= 10_000 && Math.min(...gaps) >= 10_000 && Math.max(...gaps) <= 15_000, `${every}: ${asked}`); }
});
test('a list that just stands there is asked for less and less, and a service that drops each line at once is not hammered', () => {
  assert.deepEqual([0, 60_000, 120_000, 360_000, 36e5].map((t) => M.calm(t, 20_000)), [20_000, 20_000, 20_000, 60_000, 120_000]); let t = 0, n = 0; while (t < 36e5) { t += M.calm(t, 10_000); n++; } assert.ok(n < 70, `${n} questions in an hour in a room where people come and go all the time`);
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] }); Line.all.length = 0; M.watchOnline('https://table.example', () => {}); for (let i = 0; i < 3600; i++) { if (last().readyState === 0) { last().open(5); last().cut(); } turn(1); } assert.ok(Line.all.length >= 8 && Line.all.length <= 30, `${Line.all.length} lines in an hour`);
  for (let i = 0; i < 900 && last().readyState !== 0; i++) turn(1); last().open(5); turn(11); const before = Line.all.length; last().cut(); turn(5); assert.equal(Line.all.length, before + 1, 'a line that held for a while comes back at once'); mock.timers.reset();
});
