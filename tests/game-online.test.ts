import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

// a browser of cardboard: a page that can be hidden, lines that the test answers, and a clock that the test turns
class Line { static all: Line[] = []; url: string; readyState = 0; said: string[] = []; onmessage: ((e: { data: string }) => void) | null = null; onclose: (() => void) | null = null; constructor(url: string) { this.url = url; Line.all.push(this); } send(s: string) { this.said.push(s); } close() { this.readyState = 3; } /** the service answers */ open(n?: number) { this.readyState = 1; if (n) this.onmessage?.({ data: String(n) }); } /** the network or the service hangs up */ cut() { this.readyState = 3; this.onclose?.(); } }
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
