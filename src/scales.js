/* Guitar scale formulas and position diagrams. No network or DOM dependencies. */
(() => {
  'use strict';
  const pitchClass = n => (n % 12 + 12) % 12;
  const majorSteps = [0, 2, 4, 5, 7, 9, 11];
  const types = [];

  // Keep the diatonic spelling (e.g. Lydian ♯4 vs. Locrian ♭5) together with
  // its chromatic step. The offset is the relative minor for five linked shapes.
  function register(group, rows) {
    for (const [id, name, en, formula, relativeMinor] of rows) {
      const degrees = formula.split(' ').map(d => d.replaceAll('b', '♭').replaceAll('#', '♯'));
      const intervals = degrees.map(d => majorSteps[Number(d.at(-1)) - 1]
        + (d.startsWith('♭') ? -1 : 1) * (d.length - 1));
      types.push({id, name, en, group, degrees, intervals, relativeMinor});
    }
  }
  register('自然大小调与七种调式', [
    ['major', '自然大调 · 伊奥尼亚', 'Major / Ionian', '1 2 3 4 5 6 7', 9],
    ['minor', '自然小调 · 爱奥利亚', 'Natural Minor / Aeolian', '1 2 b3 4 5 b6 b7', 0],
    ['dorian', '多利亚', 'Dorian', '1 2 b3 4 5 6 b7', 7],
    ['phrygian', '弗里几亚', 'Phrygian', '1 b2 b3 4 5 b6 b7', 5],
    ['lydian', '利底亚', 'Lydian', '1 2 3 #4 5 6 7', 4],
    ['mixolydian', '混合利底亚', 'Mixolydian', '1 2 3 4 5 6 b7', 2],
    ['locrian', '洛克里亚', 'Locrian', '1 b2 b3 4 b5 b6 b7', 10],
  ]);
  register('五声与布鲁斯', [
    ['majorPent', '大调五声 · 宫', 'Major Pentatonic / Gong', '1 2 3 5 6', 9],
    ['minorPent', '小调五声 · 羽', 'Minor Pentatonic / Yu', '1 b3 4 5 b7', 0],
    ['majorBlues', '大调布鲁斯', 'Major Blues', '1 2 b3 3 5 6', 9],
    ['blues', '小调布鲁斯', 'Minor Blues', '1 b3 4 b5 5 b7', 0],
    ['shang', '商调式', 'Shang Pentatonic', '1 2 4 5 b7', 7],
    ['jue', '角调式', 'Jue Pentatonic', '1 b3 4 b6 b7', 5],
    ['zhi', '徵调式', 'Zhi Pentatonic', '1 2 4 5 6', 2],
  ]);
  register('和声小调及其调式', [
    ['harmonicMinor', '和声小调', 'Harmonic Minor', '1 2 b3 4 5 b6 7'],
    ['locrian6', '洛克里亚 ♮6', 'Locrian ♮6', '1 b2 b3 4 b5 6 b7'],
    ['ionianAug', '伊奥尼亚 ♯5', 'Ionian Augmented', '1 2 3 4 #5 6 7'],
    ['dorianSharp4', '多利亚 ♯4', 'Dorian ♯4', '1 2 b3 #4 5 6 b7'],
    ['phrygianDominant', '弗里几亚属调式', 'Phrygian Dominant', '1 b2 3 4 5 b6 b7'],
    ['lydianSharp2', '利底亚 ♯2', 'Lydian ♯2', '1 #2 3 #4 5 6 7'],
    ['ultraLocrian', '超洛克里亚 ♭♭7', 'Ultra Locrian', '1 b2 b3 b4 b5 b6 bb7'],
  ]);
  register('旋律小调及其调式', [
    ['melodicMinor', '旋律小调 · 爵士', 'Melodic Minor / Jazz Minor', '1 2 b3 4 5 6 7'],
    ['dorianFlat2', '多利亚 ♭2', 'Dorian ♭2', '1 b2 b3 4 5 6 b7'],
    ['lydianAug', '增利底亚', 'Lydian Augmented', '1 2 3 #4 #5 6 7'],
    ['lydianDominant', '利底亚属调式', 'Lydian Dominant', '1 2 3 #4 5 6 b7'],
    ['mixolydianFlat6', '混合利底亚 ♭6', 'Mixolydian ♭6', '1 2 3 4 5 b6 b7'],
    ['locrian2', '洛克里亚 ♮2', 'Locrian ♮2 / Half-Diminished', '1 2 b3 4 b5 b6 b7'],
    ['altered', '变化音阶 · 超洛克里亚', 'Altered / Super Locrian', '1 b2 b3 b4 b5 b6 b7'],
  ]);
  register('爵士与扩展五声', [
    ['bebopDominant', '比博普属音阶', 'Dominant Bebop', '1 2 3 4 5 6 b7 7'],
    ['bebopMajor', '比博普大调', 'Major Bebop', '1 2 3 4 5 #5 6 7'],
    ['bebopDorian', '比博普多利亚', 'Dorian Bebop', '1 2 b3 3 4 5 6 b7'],
    ['dominantPent', '属七五声', 'Dominant Pentatonic', '1 2 3 5 b7'],
    ['dorianPent', '多利亚五声', 'Dorian Pentatonic / Kumoi', '1 2 b3 5 6'],
  ]);
  register('对称音阶', [
    ['wholeTone', '全音音阶', 'Whole Tone', '1 2 3 #4 #5 b7'],
    ['wholeHalf', '减音阶 · 全半', 'Whole–Half Diminished', '1 2 b3 4 b5 b6 6 7'],
    ['halfWhole', '减音阶 · 半全', 'Half–Whole Diminished', '1 b2 #2 3 #4 5 6 b7'],
    ['augmented', '增音阶', 'Augmented', '1 b3 3 5 #5 7'],
    ['chromatic', '半音音阶', 'Chromatic', '1 b2 2 b3 3 4 #4 5 b6 6 b7 7'],
  ]);
  register('和声大调与其他音阶', [
    ['harmonicMajor', '和声大调', 'Harmonic Major', '1 2 3 4 5 b6 7'],
    ['doubleHarmonic', '双和声大调', 'Double Harmonic Major', '1 b2 3 4 5 b6 7'],
    ['hungarianMinor', '匈牙利小调', 'Hungarian Minor', '1 2 b3 #4 5 b6 7'],
    ['neapolitanMajor', '那不勒斯大调', 'Neapolitan Major', '1 b2 b3 4 5 6 7'],
    ['neapolitanMinor', '那不勒斯小调', 'Neapolitan Minor', '1 b2 b3 4 5 b6 7'],
    ['majorLocrian', '大洛克里亚', 'Major Locrian', '1 2 3 4 b5 b6 b7'],
    ['persian', '波斯音阶', 'Persian', '1 b2 3 4 b5 b6 7'],
    ['hirajoshi', '平调子', 'Hirajoshi', '1 2 b3 5 b6'],
    ['iwato', '岩户音阶', 'Iwato', '1 b2 4 b5 b7'],
    ['insen', '阴旋音阶', 'Insen', '1 b2 4 5 b7'],
    ['inScale', '都节音阶', 'In / Miyako-bushi', '1 b2 4 5 b6'],
    ['japanesePent', '日本五声 · 降六级', 'Japanese Pentatonic ♭6', '1 2 4 5 b6'],
  ]);

  // For each string, move the hand up by one fret only if needed to reach
  // the top. For a five-fret stretch (e.g. 5, 7, 9) use fingers 1, 2, 4.
  function assignFingers(row, start) {
    if (!row.length) return;
    const max = row[row.length - 1].fret;
    const min = row[0].fret;
    const indexFret = Math.max(1, start, max - 3);
    for (const p of row) {
      if (p.fret === 0) p.finger = 0;
      else if (max - min === 4 && min > 0) {
        // A scale may have four of five chromatic pitches within reach.
        const gap = [1, 2, 3].find(d => !row.some(pt => pt.fret === min + d));
        p.finger = p.fret - min + (p.fret > min + gap ? 0 : 1);
      } else p.finger = p.fret - indexFret + 1;
    }
  }

  function boxes(open, root, id, maxFret = 24) {
    const scale = types.find(t => t.id === id);
    if (!scale || !Array.isArray(open) || open.length !== 6 || !open.every(Number.isInteger)
      || !Number.isInteger(root) || !Number.isInteger(maxFret) || maxFret < 0 || maxFret > 127) return [];
    const allowed = new Set(scale.intervals.map(n => pitchClass(n + root)));
    const standardShape = open.slice(1).every((n, i) => n - open[i] === (i === 3 ? 4 : 5));
    const linked = scale.relativeMinor !== undefined;
    const anchor = pitchClass(root + (scale.relativeMinor || 0) - open[0]);
    const starts = linked ? [0, 2, 4, 7, 9] : [0, 3, 6, 9];
    const results = [];
    const used = new Set();

    function add(start, end, shape = 0) {
      if (start < 0 || end > maxFret) return;
      const points = [];
      const pitches = new Set();
      for (const [string, midi] of open.entries()) {
        const row = [];
        for (let fret = start; fret <= end; fret++) {
          const pitch = pitchClass(midi + fret);
          if (!allowed.has(pitch)) continue;
          // In a five-fret diagram, the top note of G can duplicate B's
          // lowest note. Choose the shorter reach in standard tuning.
          if (standardShape && string === 3 && fret === start + 4 && end < maxFret) continue;
          if (standardShape && string === 4 && fret === start && end === maxFret
            && end === start + 4 && used.has('4/' + start)) continue;
          row.push({string, fret});
          pitches.add(pitch);
        }
        assignFingers(row, start);
        points.push(...row);
      }
      if (!points.length || points.every(p => used.has(p.string + '/' + p.fret))) return;
      const frets = points.map(p => p.fret);
      const low = Math.min(...frets);
      const high = Math.max(...frets);
      const name = (high === low ? low : low + '–' + high) + ' 品';
      results.push({name, start: low, end: high, points, shape, complete: pitches.size === allowed.size});
      for (const p of points) used.add(p.string + '/' + p.fret);
    }

    // Linked pentatonic shapes overlap by one note per string. Their major,
    // minor, blues and modal relatives use the same anchors with extra tones.
    for (let octave = anchor - 12; octave <= maxFret; octave += 12) {
      for (let i = 0; i < starts.length; i++) {
        const first = octave + starts[i];
        const pent = linked && scale.intervals.length === 5 && standardShape;
        const start = linked && !pent && (i === 0 || i === 3) ? first - 1 : first;
        const width = (pent && i !== 2) || id === 'chromatic' ? 4 : 5;
        add(start, start + width - 1, linked && standardShape ? i + 1 : 0);
      }
    }
    // Complete the partial positions at the nut and the end of the neck.
    const reach = Math.min(id === 'chromatic' ? 3 : 4, maxFret);
    add(0, reach);
    add(maxFret - reach, maxFret);
    return results.sort((a, b) => a.start - b.start || a.end - b.end);
  }
  globalThis.Scales = {types, boxes};
})();
