// 六弦吉他按法搜索。open[0] 是第六弦已计入变调夹的 MIDI 音高。
(() => {
  'use strict';

  // 复音程保留真实半音距离。最后一项只列出该和弦可以省略的音。
  const types = [
    ['maj', '', '大三', [0, 4, 7]],
    ['min', 'm', '小三', [0, 3, 7]],
    ['7', '7', '属七', [0, 4, 7, 10], [7]],
    ['maj7', 'maj7', '大七', [0, 4, 7, 11], [7]],
    ['m7', 'm7', '小七', [0, 3, 7, 10], [7]],
    ['5', '5', '强力和弦', [0, 7]],
    ['sus2', 'sus2', '挂二', [0, 2, 7]],
    ['sus4', 'sus4', '挂四', [0, 5, 7]],
    ['dim', 'dim', '减三', [0, 3, 6]],
    ['aug', 'aug', '增三', [0, 4, 8]],
    ['6', '6', '大六', [0, 4, 7, 9], [7]],
    ['m6', 'm6', '小六', [0, 3, 7, 9], [7]],
    ['add9', 'add9', '加九', [0, 4, 7, 14], [7]],
    ['madd9', 'madd9', '小加九', [0, 3, 7, 14], [7]],
    ['add11', 'add11', '加十一', [0, 4, 7, 17], [7]],
    ['madd11', 'madd11', '小加十一', [0, 3, 7, 17], [7]],
    ['6/9', '6/9', '大六加九', [0, 4, 7, 9, 14], [7]],
    ['m6/9', 'm6/9', '小六加九', [0, 3, 7, 9, 14], [7]],
    ['m7b5', 'm7♭5', '半减七', [0, 3, 6, 10]],
    ['dim7', 'dim7', '减七', [0, 3, 6, 9]],
    ['mMaj7', 'mMaj7', '小大七', [0, 3, 7, 11], [7]],
    ['7sus4', '7sus4', '属七挂四', [0, 5, 7, 10], [7]],
    ['7sus2', '7sus2', '属七挂二', [0, 2, 7, 10], [7]],
    ['9', '9', '属九', [0, 4, 7, 10, 14], [7]],
    ['maj9', 'maj9', '大九', [0, 4, 7, 11, 14], [7]],
    ['m9', 'm9', '小九', [0, 3, 7, 10, 14], [7]],
    ['mMaj9', 'mMaj9', '小大九', [0, 3, 7, 11, 14], [7]],
    ['9sus4', '9sus4', '属九挂四', [0, 5, 7, 10, 14], [7]],
    ['11', '11', '属十一', [0, 4, 7, 10, 14, 17], [7, 14]],
    ['maj11', 'maj11', '大十一', [0, 4, 7, 11, 14, 17], [7, 14]],
    ['m11', 'm11', '小十一', [0, 3, 7, 10, 14, 17], [7, 14]],
    ['13', '13', '属十三', [0, 4, 7, 10, 14, 21], [7, 14]],
    ['maj13', 'maj13', '大十三', [0, 4, 7, 11, 14, 21], [7, 14]],
    ['m13', 'm13', '小十三', [0, 3, 7, 10, 14, 17, 21], [7, 14, 17]],
    ['13sus4', '13sus4', '属十三挂四', [0, 5, 7, 10, 14, 21], [7, 14]],
    ['7b5', '7♭5', '属七降五', [0, 4, 6, 10]],
    ['7#5', '7♯5', '属七升五', [0, 4, 8, 10]],
    ['7b9', '7♭9', '属七降九', [0, 4, 7, 10, 13], [7]],
    ['7#9', '7♯9', '属七升九', [0, 4, 7, 10, 15], [7]],
    ['7#11', '7♯11', '属七升十一', [0, 4, 7, 10, 18], [7]],
    ['maj7#11', 'maj7♯11', '大七升十一', [0, 4, 7, 11, 18], [7]],
    ['7b13', '7♭13', '属七降十三', [0, 4, 7, 10, 20], [7]]
  ].map(([id, symbol, name, intervals, optional = []]) => ({id, symbol, name, intervals, optional}));

  const sources = [
    {name: 'GOONS', url: 'https://djgoons.com/guitar-chords/?from=learn-guitar'},
    {name: 'Chord Transposer Online', url: 'https://chordtransposeronline.com/chords/guitar/'},
    {name: 'Guitar Upscale', url: 'https://guitar-upscale.com/chords'},
    {name: 'Chord Fingering', url: 'https://chordfingering.com/guitar/chart/'},
    {name: 'Roberto Barlocci', url: 'https://www.robertobarlocci.com/assets/pdf/open-chords-guitar-chart.pdf'},
    {name: 'FaChords', url: 'https://www.fachords.com/guitar-chords-chart-pdf/'}
  ];
  const standard = [40, 45, 50, 55, 59, 64];
  const pc = n => (n % 12 + 12) % 12;
  const bit = n => 1 << pc(n);

  // 见 chord-sources.md。仅在标准调弦的原品位标“核对”，其他位置一律按实音计算。
  const checked = new Set([
    'x32010 x46664 xx0232 x68886 022100 133211 244322 320003 466544 x02220 x13331 x24442',
    'x35543 x46654 xx0231 x68876 022000 133111 244222 355333 466444 x02210 x13321 x24432',
    'x32310 xx0212 020100 131211 242322 320001 x02020 x13131 x21202',
    'x32000 x46564 xx0222 xx1333 x68786 021100 xx3210 243322 320002 465544 x02120 x13231 x24342',
    'x3134x x46454 xx0211 022030 131111 242222 353333 464444 x02010 x13121',
    'x33011 xx0233 022200 133311 244422 330013 x02230 x13341 x24452',
    'x30013 x46644 xx0230 xx1341 x02200 x13311 x24422',
    'xx0131 x0121x x1232x 032110 x03221 x2100x x02420 x32030'
  ].join(' ').split(' '));

  // 品位与指号均由第六弦起记。可移动的封闭指型统一折回到第一把位。
  const shapes = {
    maj: 'x32010:032010 xx0232:000132 022100:023100 320003:210003 x02220:001230 133211:134211 x13331:012341 xx3211:003211',
    min: 'xx0231:000231 022000:023000 x02210:002310 133111:134111 x13321:013421',
    '7': 'x32310:032410 xx0212:000213 020100:020100 320001:320001 x02020:001030 x21202:021304 131211:131211 x13131:013141',
    maj7: 'x32000:032000 xx0222:000123 021100:031200 xx3210:003210 320002:320001 x02120:002130 x13231:013241 xx1333:001234 132211:142311',
    m7: 'x3134x:021340 xx0211:000211 022030:012030 x02010:002010 131111:131111 x13121:013121',
    sus4: 'x33011:034011 xx0233:000134 022200:012300 330013:230014 x02230:001230 133311:123411 x13341:012341',
    sus2: 'x30013:030014 xx0230:000130 x02200:001200 x13311:013411 xx1341:001341',
    dim: 'xx0131:000132 x0121x:001320 x1232x:012430',
    aug: '032110:043120 x03221:004231 x2100x:021000 x3211x:032110',
    add9: 'x02420:001420 x32030:032040',
    '6': '2x1322:201433',
    m6: '2x1222:201333',
    '6/9': 'x21122:021134',
    m7b5: 'x1212x:012130',
    dim7: 'x2313x:023140',
    mMaj7: 'x13221:014231 132111:132111',
    '7sus4': 'x13141:013141 131311:131411',
    '9': 'x21222:021333',
    maj9: 'x21322:021433',
    m9: 'x31333:021333',
    '13': '1x1233:102344',
    maj13: '1x2233:102344',
    m13: '1x1133:102344',
    '7b9': 'x21212:021314',
    '7#9': 'x2123x:021340',
    '5': '022xxx:012000 x022xx:001200 xx023x:000130 133xxx:134000 x133xx:013400 xx134x:001340'
  };

  function familiarShapes(id, open, root, maxFret) {
    const shapesByFret = new Map();
    if (!shapes[id]) return shapesByFret;
    const inStandard = standard.every((v, i) => open[i] === v);
    for (const pair of shapes[id].split(' ')) {
      const [pattern, digits] = pair.split(':');
      const frets = Array.from(pattern, c => c === 'x' ? -1 : Number(c));
      const lowest = frets.findIndex(f => f >= 0);
      const shift = open[lowest] - standard[lowest];
      if (frets.some((f, i) => f >= 0 && pc(open[i] - standard[i] - shift) !== 0)) continue;
      const offset = pc(root - open[lowest] - frets[lowest]);
      const maxShift = frets.includes(0) ? 0 : maxFret - Math.max(...frets);
      for (let step = offset; step <= maxShift; step += 12) {
        const absolute = frets.map(f => f === -1 ? -1 : f + step);
        const key = absolute.map(f => f === -1 ? 'x' : f).join('');
        shapesByFret.set(absolute.join(','), {
          verified: inStandard && checked.has(key),
          reference: checked.has(key),
          fingers: Array.from(digits, Number)
        });
      }
    }
    return shapesByFret;
  }

  // 对候选把位分配四根手指。仅允许食指在最低品横按，不能跨过空弦或消音弦。
  function assignFingers(frets, low) {
    let positions = [];
    for (let s = 0; s < 6; s++) if (frets[s] > 0) positions.push(s);
    if (positions.length === 0) return [0, 0, 0, 0, 0, 0];
    const first = frets.indexOf(low);
    const last = frets.lastIndexOf(low);
    const barre = last > first && frets.slice(first, last + 1).every(f => f >= low)
      && (positions.length > 4 || frets.filter(f => f === low).length > 2);
    if (barre) positions = positions.filter(s => s === first || frets[s] !== low);
    if (positions.length > 4) return null;
    positions.sort((a, b) => frets[a] - frets[b] || a - b);
    const fingers = [0, 0, 0, 0, 0, 0];
    let finger = 0;
    positions.forEach((s, index) => {
      const gap = frets[s] - low;
      finger = Math.min(5 - positions.length + index, Math.max(finger + 1, gap + 1));
      fingers[s] = finger;
    });
    if (barre) for (let s = first; s <= last; s++) if (frets[s] === low) fingers[s] = 1;
    return fingers;
  }

  function find(open, root, id, {maxFret = 20, limit = 24} = {}) {
    const type = types.find(t => t.id === id);
    if (!type || !Array.isArray(open) || open.length !== 6 || !open.every(Number.isInteger)
      || !Number.isInteger(root) || !Number.isInteger(maxFret) || maxFret < 0 || limit < 1) return [];
    root = pc(root);
    maxFret = Math.min(36, maxFret);
    const allowed = type.intervals.reduce((mask, i) => mask | bit(root + i), 0);
    const required = type.optional.reduce((mask, i) => mask & ~bit(root + i), allowed);
    const familiar = familiarShapes(id, open, root, maxFret);
    const uniform = standard.every((m, i) => open[i] - m === open[0] - standard[0]);
    const candidates = [];
    const frets = [-1, -1, -1, -1, -1, -1];

    function evaluate(low, high, mask, bass, count) {
      const shape = familiar.get(frets.join(','));
      const fingers = shape?.fingers || assignFingers(frets, low);
      if (!fingers) return;
      const omitted = type.optional.filter(i => !(mask & bit(root + i)));
      const first = frets.findIndex(f => f >= 0);
      const last = frets.findLastIndex(f => f >= 0);
      const holes = last - first + 1 - count;
      const stretch = high - low;
      const barre = fingers.indexOf(1) !== fingers.lastIndexOf(1);
      // 按实音的最低音判断转位。倾向完整、低把位、便于扫弦的按法。
      let cost = (bass === root ? 0 : 14) + holes * 5 + (6 - count) * 1.7
        + omitted.length * (type.intervals.length >= 5 ? 6 : 10)
        + low * 0.65 + Math.max(0, low - 12) * 1.5 + stretch * stretch * 0.5
        + Math.max(...fingers) * 0.5 + (barre ? 1.6 : 0);
      if (high === 0) cost -= 4;
      if (low > 5 && frets.includes(0)) cost += 3;
      if (shape && bass === root) {
        cost -= uniform ? (shape.reference ? 60 : 9) : 1;
        if (uniform && frets.includes(0)) cost -= 6;
      }
      candidates.push({frets: frets.slice(), fingers, bass, omitted,
        verified: !!shape?.verified, low, cost});
    }

    // 以最低实按品为窗口起点，每个组合只访问一次。位掩码剪去无法凑齐必需音的分支。
    for (let low = 1; low <= Math.max(1, maxFret); low++) {
      const choices = open.map(midi => {
        const list = [];
        if (allowed & bit(midi)) list.push(0);
        for (let f = low; f <= Math.min(maxFret, low + 3); f++) {
          if (allowed & bit(midi + f)) list.push(f);
        }
        return list;
      });
      const possible = Array(7).fill(0);
      for (let i = 5; i >= 0; i--) {
        possible[i] = choices[i].reduce((mask, f) => mask | bit(open[i] + f), possible[i + 1]);
      }
      function visit(s, mask, bass, count, hitLow, high) {
        if (((mask | possible[s]) & required) !== required) return;
        if (s === 6) {
          if (hitLow || (low === 1 && !high)) evaluate(high ? low : 0, high, mask, pc(bass), count);
          return;
        }
        if (id !== '5' || count < 3) {
          for (const f of choices[s]) {
            const midi = open[s] + f;
            frets[s] = f;
            visit(s + 1, mask | bit(midi), Math.min(midi, bass), count + 1, hitLow || f === low, Math.max(high, f));
          }
        }
        frets[s] = -1;
        visit(s + 1, mask, bass, count, hitLow, high);
      }
      visit(0, 0, Infinity, 0, false, 0);
    }

    candidates.sort((a, b) => a.cost - b.cost);
    // 相同把位的近似指法放后面，让前几张图包含不同把位。
    const positions = new Set();
    for (const c of candidates) {
      if (positions.has(c.low)) c.cost += 5;
      positions.add(c.low);
    }
    candidates.sort((a, b) => a.cost - b.cost);
    return candidates.slice(0, limit).map(({cost, low, ...shape}) => shape);
  }

  globalThis.Chords = {types, find, sources, verifiedCount: checked.size};
})();
