'use strict';
const assert = require('node:assert/strict');
require('../src/scales.js');
const {types, boxes} = globalThis.Scales;
const standard = [40, 45, 50, 55, 59, 64];
const byID = id => types.find(t => t.id === id);
const pc = n => (12 + n % 12) % 12;
assert.equal(types.length, 50);
assert.equal(new Set(types.map(t => t.id)).size, types.length);
assert.equal(new Set(types.map(t => t.intervals.join(','))).size, types.length);
for (const {intervals, degrees} of types) {
  assert.equal(intervals[0], 0);
  assert.equal(intervals.length, degrees.length);
  assert.ok(intervals.every((n, i) => Number.isInteger(n) && n < 12 && (i === 0 || n > intervals[i - 1])));
}

// Compare the interval sets with independent rotations of the four parent scales.
function checkModes(steps, ids) {
  for (const [i, id] of ids.entries()) {
    const expected = steps.map(n => pc(n - steps[i])).sort((a, b) => a - b);
    assert.deepEqual(byID(id).intervals, expected, id);
  }
}
checkModes([0, 2, 4, 5, 7, 9, 11], ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'minor', 'locrian']);
checkModes([0, 2, 3, 5, 7, 8, 11], ['harmonicMinor', 'locrian6', 'ionianAug', 'dorianSharp4',
  'phrygianDominant', 'lydianSharp2', 'ultraLocrian']);
checkModes([0, 2, 3, 5, 7, 9, 11], ['melodicMinor', 'dorianFlat2', 'lydianAug',
  'lydianDominant', 'mixolydianFlat6', 'locrian2', 'altered']);
checkModes([0, 2, 4, 7, 9], ['majorPent', 'shang', 'jue', 'zhi', 'minorPent']);
assert.deepEqual(byID('blues').intervals, [0, 3, 5, 6, 7, 10]);
assert.deepEqual(byID('majorBlues').intervals, [0, 2, 3, 4, 7, 9]);

// A minor pentatonic, standard tuning. Check all 60 positions from the
// five-position diagrams documented in src/scale-sources.md, low E first.
const reference = [
  [[5,8],[5,7],[5,7],[5,7],[5,8],[5,8]],
  [[8,10],[7,10],[7,10],[7,9],[8,10],[8,10]],
  [[10,12],[10,12],[10,12],[9,12],[10,13],[10,12]],
  [[12,15],[12,15],[12,14],[12,14],[13,15],[12,15]],
  [[15,17],[15,17],[14,17],[14,17],[15,17],[15,17]]
];
const am = boxes(standard, 9, 'minorPent');
assert.deepEqual(am, boxes(standard, 0, 'majorPent'));
assert.deepEqual(am, boxes(standard.map(m => m + 2), 11, 'minorPent'));
for (const [i, shape] of reference.entries()) {
  const b = am.find(b => b.shape === i + 1 && b.start === Math.min(...shape.flat()));
  const rows = standard.map((_, s) => b.points.filter(p => p.string === s).map(p => p.fret));
  assert.deepEqual(rows, shape);
  if (i === 0) assert.deepEqual(b.points.map(p => p.finger), [1,4,1,3,1,3,1,3,1,4,1,4]);
}

// Every choice should stay within the neck, use only scale notes and cover all
// valid positions across the collection of boxes. Include re-entrant tuning.
let cases = 0;
function check(open, root, type, max) {
  const allowed = new Set(type.intervals.map(n => pc(n + root)));
  const expected = new Set();
  for (const [s, midi] of open.entries()) {
    for (let f = 0; f <= max; f++) if (allowed.has(pc(midi + f))) expected.add(s + '/' + f);
  }
  const result = boxes(open, root, type.id, max);
  const seen = new Set();
  for (const {points, start, end, complete} of result) {
    const pitches = new Set();
    assert.ok(points.length && start >= 0 && end <= max && end - start <= 4);
    let prev;
    for (const p of points) {
      const {string, fret, finger} = p;
      assert.ok(fret >= start && fret <= end);
      assert.ok(Number.isInteger(finger) && (fret === 0 ? finger === 0 : finger > 0 && finger <= 4));
      if (prev && prev.string === string) assert.ok(prev.finger < finger && prev.fret < fret);
      const note = pc(open[string] + fret);
      assert.ok(allowed.has(note));
      seen.add(string + '/' + fret);
      pitches.add(note);
      prev = p;
    }
    assert.equal(complete, pitches.size === allowed.size);
    if (open === standard && max >= 12) assert.equal(complete, true);
  }
  assert.deepEqual(seen, expected, [open, root, type.id, max].join(' / '));
  cases++;
}
for (const type of types) {
  for (let root = 0; root < 12; root++) {
    for (const max of [12, 18, 20, 21, 22, 23, 24]) check(standard, root, type, max);
    check([38, 45, 50, 55, 59, 64], root, type, 22);
    check([38, 45, 50, 55, 57, 62], root, type, 20);
    check([40, 48, 52, 60, 55, 65], root, type, 17);
    check([40, 40, 40, 40, 40, 40], root, type, 12);
    check(standard.map(m => m + root), root, type, 24 - root);
  }
}
assert.deepEqual(boxes(standard, 0, 'bad-id'), []);
assert.deepEqual(boxes(standard, 0, 'major', -1), []);
console.log('Scales passed:', types.length, 'types, 5 reference diagrams,', cases, 'neck checks.');
