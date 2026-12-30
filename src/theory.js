'use strict';
globalThis.Theory = (() => {
  const standard = [40, 45, 50, 55, 59, 64];
  const tunings = [
    ['标准调弦', standard],
    ['Drop D', [38, 45, 50, 55, 59, 64]],
    ['Drop C♯', [37, 44, 49, 54, 58, 63]],
    ['Drop C', [36, 43, 48, 53, 57, 62]],
    ['Drop B', [35, 42, 47, 52, 56, 61]],
    ['降半音', standard.map((x) => x - 1)],
    ['降全音', standard.map((x) => x - 2)],
    ['DADGAD', [38, 45, 50, 55, 57, 62]],
    ['双降 D', [38, 45, 50, 55, 59, 62]],
    ['开放 D', [38, 45, 50, 54, 57, 62]],
    ['开放 G', [38, 43, 50, 55, 59, 62]],
    ['开放 E', [40, 47, 52, 56, 59, 64]],
    ['开放 C', [36, 43, 48, 55, 60, 64]],
    ['全四度', [40, 45, 50, 55, 60, 65]],
  ];
  const sharp = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
  const flat = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ');
  const solfege = 'Do Di Re Ri Mi Fa Fi Sol Si La Li Ti'.split(' ');
  const solfegeFlat = 'Do Ra Re Me Mi Fa Se Sol Le La Te Ti'.split(' ');
  const deg = '1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7'.split(' ');
  const steps = [
    '纯一度',
    '小二度',
    '大二度',
    '小三度',
    '大三度',
    '纯四度',
    '三全音',
    '纯五度',
    '小六度',
    '大六度',
    '小七度',
    '大七度',
    '纯八度',
    '小九度',
    '大九度',
    '小十度',
    '大十度',
    '纯十一度',
    '增十一度',
    '纯十二度',
    '小十三度',
    '大十三度',
    '小十四度',
    '大十四度',
    '纯十五度',
  ];
  const codes = 'P1 m2 M2 m3 M3 P4 A4 P5 m6 M6 m7 M7 P8 m9 M9 m10 M10 P11 A11 P12 m13 M13 m14 M14 P15'.split(
    ' ',
  );
  const pc = (n) => ((n % 12) + 12) % 12;
  const octave = (m) => Math.floor(m / 12) - 1;
  const freq = (m) => 440 * 2 ** ((m - 69) / 12);
  const name = (m, b = false, oct = false) => (b ? flat : sharp)[pc(m)] + (oct ? octave(m) : '');
  const interval = (n) => (n < 0 ? '下行' : '') + (steps[Math.abs(n)] || Math.abs(n) + ' 半音');
  function note(s) {
    let m = /^([a-g])([#♯b♭]?)(-?\d)?$/i.exec(s.trim());
    if (!m) return null;
    let n = sharp.indexOf(m[1].toUpperCase()) +
      (['#', '♯'].includes(m[2]) ? 1 : ['b', 'B', '♭'].includes(m[2]) ? -1 : 0);
    let midi = m[3] === undefined ? null : (1 + Number(m[3])) * 12 + n;
    return midi !== null && (midi < 0 || midi > 127) ? null : { pc: pc(n), midi };
  }
  function tokens(s) {
    return s.trim().split(/[\s,，、;；/|→]+/).filter(Boolean);
  }
  function notes(s) {
    const a = tokens(s).map(note);
    if (a.length > 48 || a.some((x) => !x)) return null;
    return a;
  }
  function distance(token) {
    let sign = /^(-|−|下行)/.test(token) ? -1 : 1;
    const t = token.replace(/^(\+|-|−|上行|下行)/, '').replace(/半音$/, '');
    let d = steps.indexOf(t);
    if (d < 0) d = codes.indexOf(t.replace(/^p/, 'P'));
    if (d < 0) {
      d = ({
        d5: 6,
        '增四度': 6,
        '减五度': 6,
        '八度': 12,
        '同度': 0,
        '增五度': 8,
        '增二度': 3,
        '减七度': 9,
        '五度': 7,
        '四度': 5,
      })[t];
    }
    if (d === undefined && /^\d{1,2}$/.test(t)) d = Number(t);
    return !Number.isInteger(d) || d > 48 ? null : d * sign;
  }
  function positions(open, cap, query) {
    const a = [];
    open.forEach((start, string) => {
      for (let fret = 0; fret <= cap; fret++) {
        let midi = start + fret;
        if (query.midi != null ? query.midi === midi : query.pc === pc(midi)) a.push({ string, fret, midi });
      }
    });
    return a.sort((a, b) => a.fret - b.fret || a.string - b.string);
  }
  // Find a path with small changes of position. Harmonic intervals need distinct strings.
  function route(open, max, midis, together) {
    const candidates = midis.map((midi) => positions(open, max, { midi }));
    if (candidates.some((c) => !c.length) || !candidates.length) return [];
    if (together) {
      if (midis.length > 6) return [];
      let best = Infinity, res = [];
      function visit(path, mask, min, max, penalty) {
        if (penalty >= best) return;
        if (path.length === midis.length) {
          const score = penalty + Math.max(0, max - min) * 3 + max * 0.45;
          if (score < best) {
            best = score;
            res = path;
          }
          return;
        }
        for (const p of candidates[path.length]) {
          if (mask & (1 << p.string)) continue;
          const lo = Math.min(min, p.fret || Infinity), hi = Math.max(max, p.fret);
          if (hi - lo > 4) continue;
          visit([...path, p], mask | (1 << p.string), lo, hi, penalty + p.fret * .05);
        }
      }
      visit([], 0, Infinity, 0, 0);
      return res;
    }
    let prev = [{ cost: 0, path: [] }];
    for (const list of candidates) {
      prev = list.map((p) => {
        let best = { cost: Infinity };
        for (const parent of prev) {
          let a = parent.path.at(-1);
          let cost = parent.cost + p.fret * .11;
          if (a) {
            cost += Math.abs(a.string - p.string) * 1.1 + Math.max(0, Math.abs(a.fret - p.fret) - 2) * 1.45;
          }
          if (cost < best.cost) best = { cost, path: [...parent.path, p] };
        }
        return best;
      });
    }
    return prev.sort((a, b) => a.cost - b.cost)[0].path;
  }
  return {
    standard,
    tunings,
    pc,
    octave,
    freq,
    name,
    interval,
    sharp,
    flat,
    solfege,
    solfegeFlat,
    deg,
    steps,
    codes,
    note,
    notes,
    tokens,
    distance,
    positions,
    route,
  };
})();
