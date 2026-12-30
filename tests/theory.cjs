'use strict';
const assert = require('node:assert/strict');
require('../src/theory.js');
const T = globalThis.Theory;
assert.equal(T.tunings.length, 14);
assert.equal(T.freq(69), 440);
assert.equal(T.freq(60).toFixed(2), '261.63');
for (let m = 0; m <= 127; m++) {
  assert.equal(T.note(T.name(m, false, true)).midi, m);
  assert.equal(T.note(T.name(m, true, true)).midi, m);
}
assert.deepEqual(T.notes('B#3, Db4，Gb3 Ab'), [
  { pc: 0, midi: 60 },
  { pc: 1, midi: 61 },
  { pc: 6, midi: 54 },
  { pc: 8, midi: null },
]);
assert.equal(T.notes('H2'), null);
assert.equal(T.positions(T.standard, 24, T.note('C4')).length, 5);
assert.equal(T.positions(T.standard, 24, T.note('C')).length, 12);
for (const [i, name] of T.steps.entries()) {
  assert.equal(T.distance(name), i);
  assert.equal(T.distance(T.codes[i]), i);
  assert.equal(T.distance('下行' + name), -i);
  assert.equal(T.distance('-' + i), -i);
}
for (const bad of ['constructor', 'M4', 'NaN', '-', '-99', '', 'toString']) {
  assert.equal(T.distance(bad), null);
}
let cases = 0;
for (const [, tuning] of T.tunings) {
  for (let capo = 0; capo <= 12; capo++) {
    const open = tuning.map((m) => m + capo);
    const max = 24 - capo;
    for (let i = 0; i < 12; i++) {
      const hits = T.positions(open, max, { pc: i });
      assert.ok(hits.length >= 6);
      for (const p of hits) {
        assert.ok(p.fret >= 0 && p.fret <= max);
        assert.equal(tuning[p.string] + capo + p.fret, p.midi);
        assert.equal(T.pc(p.midi), i);
      }
    }
    const midis = [open[0] + 3, open[1] + 4, open[2] + 1];
    for (const harmonic of [true, false]) {
      const path = T.route(open, max, midis, harmonic);
      assert.deepEqual(path.map((p) => p.midi), midis);
      if (harmonic) assert.equal(new Set(path.map((p) => p.string)).size, 3);
    }
    cases++;
  }
}
assert.equal(T.route(T.standard, 24, [40, 41], true).length, 0);
assert.equal(T.route(T.standard, 24, [40, 41], false).length, 2);
console.log('Theory OK:', cases, 'tuning/capo combinations, MIDI round trips, interval and fingering checks');
