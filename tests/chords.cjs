'use strict';
const assert = require('node:assert/strict');
require('../src/chords.js');
const {types, find, verifiedCount} = globalThis.Chords;
const standard = [40, 45, 50, 55, 59, 64];
const standardCapo = standard.map(m => m + 3);
const dropD = [38, 45, 50, 55, 59, 64];
const dadgad = [38, 45, 50, 55, 57, 62];
const pitch = n => ((n % 12) + 12) % 12;
const code = s => s.frets.map(f => f === -1 ? 'x' : f).join('');

assert.equal(new Set(types.map(t => t.id)).size, 42);
assert.equal(verifiedCount, 80);
const checked = new Set();
let verifiedNames = 0, total = 0;

function check(open, root, type, maxFret, isStandard = false) {
  const shapes = find(open, root, type.id, {maxFret});
  if (isStandard) assert.ok(shapes.length > 0, 'Missing standard chord ' + root + type.id);
  assert.ok(shapes.length <= 24);
  assert.equal(new Set(shapes.map(s => s.frets.join(','))).size, shapes.length);
  if (shapes.some(s => s.verified)) {
    assert.equal(shapes[0].verified, true);
    verifiedNames++;
  }
  for (const s of shapes) {
    total++;
    assert.equal(s.frets.length, 6);
    assert.equal(s.fingers.length, 6);
    if (s.verified) {
      assert.equal(isStandard, true);
      checked.add(code(s));
      const shifted = find(standardCapo, pitch(root + 3), type.id, {maxFret});
      assert.ok(shifted.some(other => code(other) === code(s) && !other.verified));
    }
    const actual = [];
    for (let i = 0; i < 6; i++) {
      const f = s.frets[i], digit = s.fingers[i];
      assert.ok(Number.isInteger(f) && f >= -1 && f <= maxFret);
      if (f !== -1) actual.push(open[i] + f);
      assert.ok(Number.isInteger(digit) && digit >= 0 && digit <= 4);
      assert.equal(f > 0, digit !== 0);
      if (!digit) continue;
      const start = s.fingers.indexOf(digit);
      assert.equal(s.frets[start], f);
      // A barre must not press through an open, muted or lower-fretted string.
      for (let k = start + 1; k < i; k++) assert.ok(s.frets[k] >= f);
    }
    const held = s.frets.filter(f => f > 0);
    if (held.length) assert.ok(Math.max(...held) - Math.min(...held) <= 3);
    assert.equal(s.bass, pitch(Math.min(...actual)));
    const relative = new Set(actual.map(n => pitch(n - root)));
    const expected = new Set(type.intervals.map(pitch));
    for (const n of relative) assert.ok(expected.has(n));
    const missing = type.intervals.filter(i => !relative.has(pitch(i)));
    assert.deepEqual(s.omitted, missing);
    for (const i of missing) assert.ok(type.optional.includes(i));
  }
}

for (const type of types) {
  for (let r = 0; r < 12; r++) {
    check(standard, r, type, 20, true);
    check(dropD, r, type, 12);
    check(dadgad, r, type, 15);
    check([47, 40, 56, 51, 61, 59], r, type, 7);
  }
}
assert.equal(checked.size, 80);
assert.equal(verifiedNames, 79);

// 常用原位和弦与有分歧的省音按法。
for (const [r, id, chart] of [
  [0, 'maj', 'x32010'], [2, 'maj', 'xx0232'], [4, 'maj', '022100'],
  [5, 'maj', '133211'], [7, 'maj', '320003'], [9, 'maj', 'x02220'],
  [9, 'min', 'x02210'], [2, 'min', 'xx0231'], [4, 'min', '022000'],
  [11, 'min', 'x24432'], [0, '7', 'x32310'], [4, '7', '020100'],
  [0, 'm7', 'x3134x'], [5, 'maj7', 'xx3210'], [4, 'maj7', '021100']
]) {
  const first = find(standard, r, id, {limit: 1})[0];
  assert.equal(code(first), chart);
  assert.ok(first.verified);
}
assert.deepEqual(find(standard, 0, '7')[0].omitted, [7]);
assert.deepEqual(find(standard, 0, 'm7')[0].omitted, [7]);
assert.ok(find(standard, 0, '7').some(s => s.omitted.length === 0));
assert.equal(code(find(standardCapo, 3, 'maj')[0]), 'x32010');
assert.equal(code(find(dropD, 2, 'maj')[0]), '000232');
assert.equal(code(find(dropD, 2, '5')[0]), '000xxx');
assert.equal(code(find(dadgad, 2, 'sus4', {maxFret: 0})[0]), '000000');
assert.deepEqual(find(standard, 0, 'maj', {maxFret: 0}), []);
assert.deepEqual(find(standard, 0, 'bad'), []);
assert.deepEqual(find(standard.slice(1), 0, 'maj'), []);
console.log('Chords OK · 42 types × 12 roots × 4 tunings · ' + total + ' fingerings · 80 cross-checked shapes');
