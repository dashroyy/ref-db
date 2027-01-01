import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doubt, pointed } from '../src/lib/decimals.ts';

test('one comma is a decimal point, typed or pasted; thousands with a point or with two commas stay with the browser', () => {
  assert.equal(pointed(','), '.'); assert.equal(pointed('12,5'), '12.5'); assert.equal(pointed('-0,25'), '-0.25');
  for (const t of ['5', '12.5', '1,234.5', '1,234,567', '']) assert.equal(pointed(t), null, t);
});

test('a comma that looks like thousands gets a note with both readings, and any other comma gets none', () => {
  assert.equal(doubt('1.000'), 'The comma is read as the decimal point: 1. For thousands, type 1000.');
  assert.match(doubt('12.500'), /: 12\.5\. For thousands, type 12500\.$/);
  for (const v of ['12.5', '0.25', '1000', '', '1234.567', '0.125']) assert.equal(doubt(v), '', v);
});
