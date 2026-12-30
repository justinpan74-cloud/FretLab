'use strict';
(() => {
  const T = Theory,
    A = GuitarAudio,
    $ = (q) => document.querySelector(q),
    $$ = (q) => Array.from(document.querySelectorAll(q));
  const views = {
    board: '指板探索',
    scale: '音阶图谱',
    chord: '和弦图谱',
    interval: '音程查询',
    rhythm: '节奏练习',
  };
  const pages = Object.keys(views);
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const escape = (v) =>
    String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll(
      '"',
      '&quot;',
    );
  const attr = (name, v) => v ? ' ' + name : '';
  const clamp = (v, a, b) => Math.max(a, Math.min(Math.round(Number(v) || 0), b));
  const settingKey = 'fretlab.local.1';
  function load() {
    try {
      return JSON.parse(localStorage.getItem(settingKey)) || {};
    } catch {
      return {};
    }
  }
  function save() {
    try {
      localStorage.setItem(
        settingKey,
        JSON.stringify({
          tuning,
          capo,
          preset,
          flat,
          oct,
          vol,
          rhythm,
          custom,
          scale,
          scaleRoot,
          chord,
          chordRoot,
        }),
      );
    } catch {}
  }
  const prev = load(),
    validTuning = (a) =>
      Array.isArray(a) && a.length === 6 && a.every((v) => Number.isInteger(v) && v >= 24 && v <= 88);
  let tuning = validTuning(prev.tuning) ? prev.tuning : T.standard.slice(),
    custom = validTuning(prev.custom) ? prev.custom : null,
    capo = clamp(prev.capo, 0, 12),
    preset = A.presets.find((x) => x.id === prev.preset)?.id || 'steel',
    flat = !!prev.flat,
    oct = !!prev.oct,
    vol = clamp(prev.vol ?? 72, 0, 100),
    beforeMute = 72,
    page = 'board',
    mode = 'note',
    fretView = 0,
    focus = false,
    preview = false,
    byShape = false,
    scale = Scales.types.find((x) => x.id === prev.scale)?.id || 'major',
    scaleRoot = clamp(prev.scaleRoot, 0, 11),
    boxIdx = -1,
    chord = Chords.types.find((x) => x.id === prev.chord)?.id || 'maj',
    chordRoot = clamp(prev.chordRoot, 0, 11),
    shapeIdx = 0,
    selected = { string: 4, fret: 1 },
    queries = [T.note('C')],
    multi = false,
    detail = false,
    iv = {
      kind: 'melody',
      input: 'intervals',
      root: 60,
      raw: 'M3 P5',
      pitches: 'C4 E4 G4',
      delta: 'root',
      showPath: false,
    },
    boxes = [],
    shapes = [],
    cCache = '',
    sCache = '',
    path = [],
    midis = [],
    ivError = '',
    focusedNote = null,
    timer = 0,
    running = false;
  const patterns = {
    down: ['↓', '下扫'],
    up: ['↑', '上扫'],
    mute: ['×', '切音'],
    rest: ['–', '休止'],
    accent: ['●', '重拍'],
    click: ['•', '轻拍'],
  };
  const rhythm = {
    bpm: 96,
    beats: 4,
    unit: 4,
    subdivision: 2,
    pattern: ['down', 'rest', 'down', 'up', 'rest', 'up', 'down', 'up'],
    metronome: true,
  };
  if (
    prev.rhythm && [2, 4, 8, 16].includes(prev.rhythm.unit) &&
    [1, 2, 3, 4].includes(prev.rhythm.subdivision) &&
    Number.isInteger(prev.rhythm.beats) && prev.rhythm.beats > 0 && prev.rhythm.beats <= 16 &&
    prev.rhythm.pattern?.length === prev.rhythm.beats * prev.rhythm.subdivision &&
    prev.rhythm.pattern.every((p) => Object.keys(patterns).includes(p))
  ) {
    Object.assign(rhythm, prev.rhythm);
    rhythm.bpm = clamp(rhythm.bpm, 30, 280);
  }
  let brush = 'down', taps = [];
  const open = () => tuning.map((m) => m + capo), max = () => 24 - capo;
  const short = (m) => T.name(m, flat), long = (m) => T.name(m, flat, true);
  const notesLabel = (q) => q.midi == null ? short(q.pc) : long(q.midi);
  const match = (m, q) => q.midi == null ? T.pc(m) === q.pc : q.midi === m;
  const fretText = (p) => !p.fret ? (capo ? '夹后空弦' : '空弦') : p.fret + ' 品';
  const locationText = (p) => (6 - p.string) + ' 弦 · ' + fretText(p);
  const label = (p) => locationText(p) + (capo ? '（实际 ' + (p.fret + capo) + ' 品）' : '');
  const scaleType = () => Scales.types.find((x) => x.id === scale),
    chordType = () => Chords.types.find((x) => x.id === chord);
  const chordName = () => short(chordRoot) + chordType().symbol;
  const queryRoot = () => T.pc(chordRoot - (byShape && page === 'chord' ? capo : 0));
  const chordFrets = (s) => s.frets.map((f) => f === -1 ? '×' : f).join(' ');
  const shape = () => shapes[shapeIdx];
  const currentRoot = () =>
    page === 'scale'
      ? scaleRoot
      : page === 'chord' || page === 'rhythm'
      ? chordRoot
      : page === 'interval'
      ? (midis[0] ?? iv.root)
      : queries[0]?.pc ?? 0;
  function opt(value, label, selected) {
    return '<option value="' + escape(value) + '"' + attr('selected', selected === value) + '>' +
      escape(label) + '</option>';
  }
  function select(id, options, title, cls = '') {
    return '<label class="select ' + cls + '"><select aria-label="' + title + '" id="' + id + '">' + options +
      '</select>' + icon('down', 15) + '</label>';
  }
  function action(cmd, label, cls = 'btn', extra = '') {
    return '<button type="button" data-do="' + cmd + '" class="' + cls + '" ' + extra + '>' + label +
      '</button>';
  }
  function ib(cmd, id, title, cls = 'icon', sz = 18) {
    return action(cmd, icon(id, sz), cls, 'aria-label="' + title + '" title="' + title + '"');
  }
  function segments(key, opts, value) {
    return '<div class="segments">' +
      opts.map(([v, label]) =>
        action(key + ':' + v, label, v === value ? 'active' : '', 'aria-pressed="' + (v === value) + '"')
      ).join('') + '</div>';
  }
  function toggle(id, label, on) {
    return '<label class="toggle"><input type="checkbox" id="' + id + '"' + attr('checked', on) + '><i></i>' +
      label + '</label>';
  }
  function toast(msg) {
    $('#toast').textContent = msg;
    $('#toast').classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => $('#toast').classList.remove('show'), 2450);
  }
  function modal(title, html, cls = '') {
    const d = $('#dialog');
    d.className = cls;
    d.innerHTML = '<div class="modalTitle"><h2>' + title + '</h2>' + ib('close', 'close', '关闭') +
      '</div><div class="body">' + html + '</div>';
    if (!d.open) d.showModal();
  }
  function getView() {
    if (max() <= 12 || fretView === 0) return [0, 12];
    if (fretView === 1) return [12, max()];
    return [0, max()];
  }
  function viewFor(a) {
    if (fretView === 2 && max() > 12) return;
    if (!a.length || max() <= 12) {
      fretView = 0;
      return;
    }
    const vals = a.map((p) => p.fret);
    fretView = Math.max(...vals) <= 12 ? 0 : Math.min(...vals) >= 12 ? 1 : 2;
  }
  function ensureVisible(points) {
    if (!points.length) return;
    let [lo, hi] = getView();
    if (points.some((p) => p.fret < lo || p.fret > hi)) viewFor(points);
  }
  function centerBoard(p) {
    if (!p) return;
    const wrap = $('#wrap'), cell = $('[data-cell="' + p.string + '-' + p.fret + '"]');
    if (!cell) return;
    const c = cell.getBoundingClientRect(), b = wrap.getBoundingClientRect();
    if (c.left < b.left || c.right > b.right) wrap.scrollLeft += c.left - b.left - (b.width - c.width) / 2;
  }
  function updateData() {
    if (page === 'scale') {
      let hash = [...tuning, capo, scale, scaleRoot].join();
      if (hash !== sCache) {
        sCache = hash;
        boxes = Scales.boxes(open(), scaleRoot, scale, max());
        boxIdx = -1;
      }
    } else if (page === 'chord' || page === 'rhythm') {
      let hash = [...tuning, capo, chord, chordRoot].join();
      if (hash !== cCache) {
        cCache = hash;
        shapes = Chords.find(open(), chordRoot, chord, { maxFret: max(), limit: 24 });
        shapeIdx = 0;
      }
    } else if (page === 'interval') computeInterval();
  }
  function shapePoints() {
    return (shape()?.frets || []).flatMap((fret, string) =>
      fret < 0 ? [] : [{ string, fret, midi: open()[string] + fret, finger: shape().fingers[string] }]
    );
  }
  function positions() {
    return queries.flatMap((q) => T.positions(open(), max(), q)).filter((p, i, a) =>
      a.findIndex((k) => k.string === p.string && k.fret === p.fret) === i
    ).sort((a, b) => a.fret - b.fret || b.string - a.string);
  }
  function nav() {
    $('#nav').innerHTML = pages.map((k) =>
      '<a href="#' + k + '" ' + (page === k ? 'aria-current="page"' : '') + '>' + icon(k, 19) + views[k] +
      '</a>'
    ).join('');
    $('#utility').innerHTML = ib('mute', vol ? 'sound' : 'silent', vol ? '静音' : '恢复音量', 'icon', 20) +
      '<input type="range" id="volume" min="0" max="100" value="' + vol +
      '" aria-label="音量" style="--percent:' + vol + '%"><span class="sep"></span>' +
      ib('help', 'help', '使用说明', 'icon', 21);
    $('#title').textContent = views[page];
    document.title = views[page] + ' · FretLab';
    const name = T.tunings.find((x) => String(x[1]) === String(tuning))?.[0] || '自定义调弦';
    $('#setup').innerHTML = action(
      'tune',
      icon('tune') + name + '<span class="tune-notes">' + tuning.map(short).join(' ') + '</span>' +
        icon('down', 15),
      'btn setup-btn',
      'title="调整六根弦的音高"',
    ) +
      '<label class="btn setup-btn ' + (capo ? 'tinted' : '') + '">' + icon('capo') + '变调夹 <strong>' +
      (capo ? capo + ' 品' : '无') + '</strong>' + icon('down', 15) +
      '<select aria-label="变调夹" id="capo">' +
      range(13).map((i) => opt(i, i ? '夹 ' + i + ' 品' : '无变调夹', capo)).join('') + '</select></label>' +
      '<label class="btn setup-btn">' + icon('guitar') + A.presets.find((x) => x.id === preset).name +
      icon('down', 15) + '<select id="tone" aria-label="音色">' +
      A.presets.map((x) => opt(x.id, x.name, preset)).join('') + '</select></label>';
  }
  function renderBoard() {
    const [lo, hi] = getView(),
      isChord = page === 'chord',
      isScale = page === 'scale',
      isBoard = page === 'board';
    const canFinger = isChord || (isScale && boxIdx >= 0);
    if (!canFinger && mode === 'finger') mode = 'note';
    const seg = [['note', '音名'], ['sol', '唱名'], ['degree', '级数']];
    if (canFinger) seg.push(['finger', '指法']);
    $('#bar').innerHTML = segments('mode', seg, mode) + '<div class="tools">' +
      (mode === 'note'
        ? toggle('oct', '显示八度', oct)
        : mode === 'degree'
        ? '<span>1 = ' + short(currentRoot()) + '</span>'
        : '') +
      '<span class="acc">' + segments('acc', [['sharp', '♯'], ['flat', '♭']], flat ? 'flat' : 'sharp') +
      '</span><span class="sep"></span>' +
      ib('expand', focus ? 'shrink' : 'expand', focus ? '退出专注模式' : '放大指板', 'icon', 19) + '</div>';
    const type = isScale ? scaleType() : isChord ? chordType() : null;
    const points = isChord ? shapePoints() : isScale ? boxes[boxIdx]?.points : iv.showPath ? path : null;
    const marking = (s, f, m) => {
      let d = T.pc(m - currentRoot()),
        nat = short(m).length === 1,
        cls = '',
        text = short(m),
        p = points?.find((x) => x.string === s && x.fret === f);
      if (isBoard) cls = queries.some((q) => match(m, q)) ? 'gold' : nat ? 'natural' : 'altered';
      else if (isScale) cls = (points ? p : type.intervals.includes(d)) ? (d ? 'mint' : 'gold') : '';
      else if (isChord) {
        cls = p ? (d ? 'mint' : 'gold') : f === 0 && shape()?.frets[s] === -1 ? 'mutedString' : '';
      } else cls = (points?.length ? p : midis.includes(m)) ? (m === midis[0] ? 'gold' : 'mint') : '';
      if (mode === 'degree') {
        text = (isScale
          ? type.degrees[type.intervals.indexOf(d)]
          : isChord
          ? chordDegree(type.intervals.find((n) =>
            T.pc(n) === d
          ))
          : null) || T.deg[d];
      }
      if (mode === 'sol') text = (flat ? T.solfegeFlat : T.solfege)[T.pc(m)];
      if (mode === 'finger') text = p ? p.finger || '0' : short(m);
      return { text: cls === 'mutedString' ? '×' : text, cls };
    };
    Neck.draw($('#board'), {
      lo,
      hi,
      open: open(),
      capo,
      mark: marking,
      clickLabel: (string, fret, m) => long(m) + ' · ' + label({ string, fret }),
      selected: isBoard ? selected : focusedNote,
      oct,
      showAll: isBoard,
      mode,
    });
    const legend = (cls, t) => '<span><i class="dot ' + cls + '"></i>' + t + '</span>';
    let legendText = isBoard
      ? legend('gold', '选中音') + legend('natural', '自然音') + legend('altered', '变化音')
      : legend('gold', page === 'interval' ? '起始音' : '根音') +
        legend('mint', isScale ? '音阶内音' : isChord ? '和弦内音' : '目标音');
    const info = capo
      ? '相对品位 · 夹 ' + capo + ' 品' +
        (isChord ? ' · ' + short(chordRoot - capo) + chordType().symbol + ' 指型 → 实音 ' + chordName() : '')
      : '';
    $('#legend').innerHTML = '<div class="keys">' + legendText + '</div><div class="readout">' +
      (focusedNote
        ? long(open()[focusedNote.string] + focusedNote.fret) + ' · ' + label(focusedNote)
        : info) +
      '</div>' +
      '<div class="fretctl">' +
      ib('back', 'prev', '前一段品位', 'icon', 16).replace(
        'type="button"',
        lo === 0 ? 'type="button" disabled' : 'type="button"',
      ) +
      select(
        'window',
        [[0, '0 – 12 品'], ...(max() > 12 ? [[1, '12 – ' + max() + ' 品'], [2, '全部品位']] : [])].map((
          [v, t],
        ) => opt(v, t, fretView)).join(''),
        '显示品位',
      ) +
      ib('ahead', 'next', '后一段品位', 'icon', 16).replace(
        'type="button"',
        hi === max() ? 'type="button" disabled' : 'type="button"',
      ) + '</div>';
  }
  function wave() {
    let bars = range(69).map((i) => {
      let h = 1.5 +
        Math.sin(i / 68 * Math.PI) ** 2 * (12 + 9 * Math.cos(i * .25) + 9 * Math.cos(i * .42)) *
          (.32 + .67 * Math.abs(Math.cos(i * 3.86)));
      return '<path d="M' + (1.5 + 3 * i) + ' ' + (33 - h) + 'v' + (2 * h) + '"/>';
    });
    return '<svg class="waveform" viewBox="0 0 208 66" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
      bars.join('') + '</svg>';
  }
  function boardPanel() {
    let m = selected ? open()[selected.string] + selected.fret : null;
    let ps = positions();
    const active = (i) => queries.some((q) => q.pc === i);
    return '<div class="lookup"><section class="card pad searchCard"><div class="row spread"><h2>' +
      icon('search', 20) + '音名速查</h2><div class="row small">' + toggle('multi', '多选', multi) +
      action('clear', icon('reset', 15) + '清空', 'quiet') + '</div></div>' +
      '<div class="pitchrow">' +
      range(12).map((i) =>
        action(
          'pitch:' + i,
          short(i),
          'pitch ' + (active(i) ? 'active' : short(i).length > 1 ? 'alt' : ''),
          'aria-pressed="' + active(i) + '"',
        )
      ).join('') + '</div>' +
      '<div class="queryline"><form id="query" class="inputgroup">' + icon('note', 17) +
      '<input id="names" autocomplete="off" aria-label="自定义音名" placeholder="输入音名，如 C4 或 C E G" value="' +
      queries.map(notesLabel).join(' ') + '">' + ib('search', 'arrow', '查询音名', 'icon', 18) + '</form>' +
      action(
        'positions',
        '<span>' + ps.length + ' 个位置</span>' + icon(detail ? 'up' : 'down', 15),
        'quiet results',
      ) + '</div>' +
      (detail
        ? '<div class="chips">' + (ps.map((p) =>
          action('cell:' + p.string + '-' + p.fret, long(p.midi) + ' · ' + locationText(p), 'chip')
        ).join('') || '当前指板内没有匹配的位置') + '</div>'
        : '') +
      '</section><section class="card pad current"><div class="row spread"><h2>' + icon('wave', 20) +
      '当前音符</h2>' + action('pluck', icon('play', 13) + '试听', 'listen', m == null ? 'disabled' : '') +
      '</div>' +
      (m == null
        ? '<p class="empty">点击指板上的音符试听</p>'
        : '<div class="noteinfo"><strong>' + short(m) + '<sub>' + T.octave(m) + '</sub></strong>' + wave() +
          '</div><div class="metrics"><span>' + label(selected) + '</span><span>' + T.freq(m).toFixed(2) +
          ' Hz</span></div>') +
      '</section></div>';
  }

  function rootSelect(root) {
    return select('root', range(12).map((i) => opt(i, short(i), root)).join(''), '根音', 'root');
  }
  function typeSelect(isScale) {
    let list = '';
    if (isScale) {
      for (const g of new Set(Scales.types.map((x) => x.group))) {
        list += '<optgroup label="' + g + '">' + Scales.types.filter((x) =>
          x.group === g
        ).map((x) => opt(x.id, x.name + '  ' + x.en, scale)).join('') + '</optgroup>';
      }
    } else list = Chords.types.map((x) => opt(x.id, x.name + '  ' + (x.symbol || 'Major'), chord)).join('');
    return select('type', list, isScale ? '音阶与调式' : '和弦类型', 'type');
  }
  function playButton(txt = '试听') {
    return action(
      'play',
      icon(preview ? 'stop' : 'play', 14) + (preview ? '停止' : txt),
      'btn primary preview',
      'data-text="' + txt + '"',
    );
  }
  function chordInput() {
    return '<form id="chordSearch" class="inputgroup">' + icon('search', 16) +
      '<input id="chordName" aria-label="和弦名" placeholder="Cm7 / F♯" autocomplete="off" value="' +
      short(queryRoot()) + chordType().symbol + '">' + ib('findChord', 'arrow', '查询和弦', 'icon', 17) +
      '</form>';
  }
  function libraryPanel() {
    let isScale = page === 'scale', root = isScale ? scaleRoot : queryRoot();
    const queryMode = !isScale && capo
      ? segments('byShape', [['sound', '实音'], ['shape', '指型']], byShape ? 'shape' : 'sound')
      : '';
    const buttons = isScale
      ? select(
        'box',
        opt(-1, '全部把位', boxIdx) +
          boxes.map((b, i) => opt(i, b.name + (b.shape ? ' · 指型 ' + b.shape : ''), boxIdx)).join(''),
        '音阶把位',
      ) + playButton('试听音阶')
      : (shapes.length
        ? select(
          'shape',
          shapes.map((s, i) => opt(i, '按法 ' + (i + 1) + ' · ' + chordFrets(s), shapeIdx)).join(''),
          '选择和弦按法',
          'shapeList',
        )
        : '') + action('arpeggio', icon('scale', 16) + '分解', 'btn') + playButton('扫弦');
    return '<section class="card filters"><div class="row">' + queryMode + rootSelect(root) +
      typeSelect(isScale) + (isScale ? '' : chordInput()) + '</div><div class="row">' + buttons +
      '</div></section>';
  }
  function chordDegree(d) {
    if (chord === 'dim7' && d === 9) return '♭♭7';
    return ({ 6: '♭5', 8: '♯5', 13: '♭9', 14: '9', 15: '♯9', 17: '11', 18: '♯11', 20: '♭13', 21: '13' })[d] ||
      T.deg[d];
  }
  function formula() {
    const isScale = page === 'scale',
      type = isScale ? scaleType() : chordType(),
      root = isScale ? scaleRoot : chordRoot;
    const omitted = shape()?.omitted || [];
    return '<div class="formula">' + type.intervals.map((d, i) => {
      const label = isScale ? type.degrees[i] : chordDegree(d);
      return '<span class="' + (i === 0 ? 'rootNote' : !isScale && omitted.includes(d) ? 'omitted' : '') +
        '">' + short(root + d) + ' <small>' + label + '</small></span>';
    }).join('') + '</div>';
  }
  function miniChord(s) {
    const fretted = s.frets.filter((f) => f > 0),
      start = Math.max(...fretted) <= 5 ? 1 : Math.min(...fretted);
    let svg = '<svg viewBox="0 0 154 160" class="diagram">';
    const x = (i) => 27 + i * 21, y = (f) => 32 + (f - start) * 21;
    const line = (x1, y1, x2, y2, w = 1, col = '#9ba8a4') =>
      '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="' + col + '" stroke-width="' + w +
      '" stroke-linecap="round"/>';
    const txt = (xx, yy, t, size = 12, col = '#4b5c56') =>
      '<text x="' + xx + '" y="' + yy + '" font-size="' + size + '" fill="' + col +
      '" text-anchor="middle" dominant-baseline="central">' + t + '</text>';
    for (let j = 0; j <= 5; j++) {
      svg += line(x(j), 21, x(j), 126, 1.3 - j * .09);
      svg += line(x(0), 21 + j * 21, x(5), 21 + j * 21, !j && start === 1 ? 3 : 1);
    }
    if (start > 1) svg += txt(11, 32, start);
    for (let finger = 1; finger <= 4; finger++) {
      let indices = range(6).filter((i) => s.fingers[i] === finger);
      if (indices.length > 1) {
        svg += line(
          x(indices[0]),
          y(s.frets[indices[0]]),
          x(indices.at(-1)),
          y(s.frets[indices[0]]),
          15,
          '#4d8677',
        );
      }
    }
    for (let i = 0; i < 6; i++) {
      const f = s.frets[i];
      if (f <= 0) svg += txt(x(i), 9, f === 0 ? '○' : '×', 15);
      else {svg += '<circle cx="' + x(i) + '" cy="' + y(f) + '" r="8.8" fill="#08775d"/>' +
          txt(x(i), y(f), s.fingers[i], 11, '#fff');}
      if (f >= 0) {
        svg += txt(
          x(i),
          143,
          short(open()[i] + f),
          11,
          T.pc(open()[i] + f) === chordRoot ? '#08775d' : '#65716d',
        );
      }
    }
    return svg + '</svg>';
  }
  function miniBox(b) {
    const w = Math.max(4, b.end - b.start + 1),
      x = (i) => 17 + (i - b.start) * 36,
      y = (i) => 15 + (5 - i) * 18;
    let a = '<svg viewBox="-2 0 ' + (36 * w + 4) + ' 126" class="boxart">';
    for (let j = 0; j < 6; j++) {
      a += '<path d="M0 ' + y(j) + 'h' + w * 36 + '" stroke="#98a9a3" stroke-width="' + (1.55 - j * .15) +
        '"/>';
    }
    for (let j = 0; j <= w; j++) {
      a += '<path d="M' + 36 * j + ' 7v106" stroke="#a6b1af" stroke-width="' + (b.start + j === 1 ? 3 : 1) +
        '"/>';
    }
    for (const p of b.points) {
      let gold = T.pc(open()[p.string] + p.fret) === scaleRoot;
      a += '<g transform="translate(' + x(p.fret) + ' ' + y(p.string) + ')"><circle r="8.4" fill="' +
        (gold ? '#ffc263' : '#08775d') + '"/><text y=".6" font-size="11" fill="' +
        (gold ? '#4f3102' : 'white') + '" text-anchor="middle" dominant-baseline="central">' + p.finger +
        '</text></g>';
    }
    return a + '</svg>';
  }
  function libraryLower() {
    const isScale = page === 'scale', type = isScale ? scaleType() : chordType();
    const title = isScale ? short(scaleRoot) + ' ' + type.name : chordName();
    let annotation = isScale ? type.en : '', descs = [];
    if (!isScale && shape()) {
      const b = shape().bass;
      if (b !== chordRoot) descs.push(short(b) + ' 低音');
      if (shape().omitted?.length) {
        descs.push('省略 ' + shape().omitted.map((n) => short(n + chordRoot)).join('、'));
      }
      descs.push(
        shape().verified && !capo && String(tuning) === String(T.standard) ? '标准按法已核对' : '按实音推算',
      );
      if (capo) descs.push('去夹后为 ' + short(chordRoot - capo) + type.symbol + ' 指型');
      annotation = descs.join(' · ');
    }
    let list = isScale
      ? boxes.map((b, i) =>
        action(
          'box:' + i,
          '<b>' + b.name + '</b>' + miniBox(b) + '<small>' +
            (b.shape ? '指型 ' + b.shape : '把位 ' + (i + 1)) + (b.complete ? '' : ' · 局部') + '</small>',
          'tile ' + (i === boxIdx ? 'picked' : ''),
        )
      )
      : shapes.map((s, i) =>
        action(
          'shape:' + i,
          '<b>' + chordName() + (s.bass !== chordRoot ? '/' + short(s.bass) : '') + '</b>' + miniChord(s) +
            '<small>' + s.frets.map((x) => x < 0 ? '×' : x).join(' ') + '</small>',
          'tile ' + (i === shapeIdx ? 'picked' : ''),
        )
      );
    const titleAction = isScale
      ? action('box:-1', '全指板', 'btn')
      : action('practice', icon('rhythm', 16) + '练习此和弦', 'btn');
    return '<section class="card pad library"><div class="row spread flexible"><div><h2>' + title +
      '</h2><p>' + annotation + '</p></div>' + formula() + titleAction + '</div>' +
      '<div class="divider row spread"><h3>' + (isScale ? '把位指法' : '和弦按法') + ' <small>' +
      list.length + '</small></h3><div class="row">' + ib('left', 'prev', '上一组') +
      ib('right', 'next', '下一组') + '</div></div><div class="gallery ' + (isScale ? 'scalegrid' : '') +
      '">' +
      (list.join('') || '<p>当前调弦和品位范围内没有找到合适的按法，请调整调弦、变调夹或和弦类型。</p>') +
      '</div><p class="explain">' +
      (isScale
        ? '数字代表左手指序，0 为空弦。点击指型可在上方指板查看。'
        : '从左到右为 6 至 1 弦。× 不弹，○ 空弦，数字 1 至 4 表示食指至小指，横条表示横按。') +
      '</p></section>';
  }
  function computeInterval() {
    ivError = '';
    midis = [];
    path = [];
    if (iv.input === 'notes') {
      let list = T.notes(iv.pitches);
      if (!list?.length) {
        ivError = '请用空格隔开音名，例如 C4 E4 G4。';
        return;
      }
      list.forEach((q, i) => {
        let m = q.midi;
        if (m == null) m = i ? midis[i - 1] + T.pc(q.pc - midis[i - 1]) : 60 + q.pc;
        midis.push(m);
      });
    } else {
      const ds = T.tokens(iv.raw).map(T.distance);
      if (!ds.length || ds.some((n) => n == null) || ds.length > 47) {
        ivError = '可输入大三度、P5 或 -3 等音程，用空格分隔。';
        return;
      }
      midis = [iv.root];
      for (const d of ds) {
        midis.push((iv.kind === 'melody' && iv.delta === 'last' ? midis.at(-1) : iv.root) + d);
      }
    }
    if (midis.some((n) => n < 12 || n > 119)) {
      midis = [];
      ivError = '音高超出范围，请调整起始音或音程。';
      return;
    }
    path = T.route(open(), max(), midis, iv.kind === 'harmony');
  }
  function intervalPanel() {
    let byNote = iv.input === 'notes';
    const pick = select(
      'quickIv',
      opt('', '常用音程', '') + T.steps.map((t, i) => opt(i, t + ' · ' + T.codes[i])).join(''),
      '选择音程',
    );
    return '<section class="card pad ivpanel"><div class="row spread flexible">' +
      segments('kind', [['melody', '旋律音程'], ['harmony', '和声音程']], iv.kind) +
      segments('input', [['intervals', '输入音程'], ['notes', '输入音名']], iv.input) + '</div>' +
      '<form id="ival" class="row flexible">' +
      (byNote
        ? ''
        : '<label class="inputgroup compact">起始音<input id="baseNote" aria-label="起始音" value="' +
          long(iv.root) + '" autocomplete="off"></label>' + pick) +
      '<label class="inputgroup grow"><input id="ivRaw" aria-label="音名或音程" autocomplete="off" placeholder="' +
      (byNote ? 'C4 E4 G4' : 'M3 P5 或 4 7') + '" value="' + escape(byNote ? iv.pitches : iv.raw) +
      '"></label>' +
      (!byNote && iv.kind === 'melody'
        ? select(
          'delta',
          opt('root', '相对起点', iv.delta) + opt('last', '逐音累加', iv.delta),
          '音程起算方式',
        )
        : '') +
      '<button class="btn" type="submit">查询</button>' +
      playButton(iv.kind === 'melody' ? '顺序试听' : '同时试听') + '</form>' +
      '<p>' +
      (byNote
        ? '音名用空格分隔。省略八度时，从第 4 组开始向上找音。'
        : '音程用空格分隔，可混用中文、音程代号或半音数。负号表示下行，例如 -m3。') +
      '</p>' +
      (ivError
        ? '<div class="error">' + ivError + '</div>'
        : '<div class="row spread flexible"><div class="melody">' + midis.map((n, i) =>
          action(
            'hear:' + n,
            long(n) + (i
              ? '<small>' +
                T.interval(
                  n - (iv.kind === 'harmony' || (!byNote && iv.delta === 'root') ? midis[0] : midis[i - 1]),
                ) + '</small>'
              : ''),
            'chip',
          )
        ).join('') + '</div>' + (path.length ? toggle('route', '仅看推荐指法', iv.showPath) : '') +
          '</div>') +
      '</section>';
  }
  function intervalLower() {
    let missing = midis.filter((midi) => !T.positions(open(), max(), { midi }).length);
    return '<section class="card pad"><h2>' + icon('pin') + '推荐位置</h2>' +
      (path.length
        ? '<div class="chips">' + path.map((p) =>
          action('cell:' + p.string + '-' + p.fret, long(p.midi) + ' · ' + locationText(p), 'chip')
        ).join('') + '</div>'
        : '<p>' +
          (ivError ||
            (missing.length
              ? missing.map(long).join('、') + ' 不在当前指板音域内。'
              : '未找到可同时按响的紧凑指法。指板显示各音的所有位置。')) +
          '</p>') +
      '</section>';
  }

  function rhythmPanel() {
    let r = rhythm;
    let beats = select('beats', range(16).map((i) => opt(i + 1, i + 1, r.beats)).join(''), '每小节拍数');
    let unit = select('unit', [2, 4, 8, 16].map((i) => opt(i, i, r.unit)).join(''), '一拍的音符时值');
    let sub = select(
      'subdivision',
      [1, 2, 3, 4].map((i) => opt(i, '每拍 ' + i + ' 格', r.subdivision)).join(''),
      '每拍细分',
    );
    let grid = range(r.beats).map((i) =>
      '<div class="beat"><b>' + (i + 1) + '</b><div>' + range(r.subdivision).map((k) => {
        let idx = i * r.subdivision + k, p = r.pattern[idx];
        return action(
          'step:' + idx,
          patterns[p][0],
          'beatStep ' + p,
          'title="第 ' + (i + 1) + ' 拍 · ' + patterns[p][1] + '" aria-label="第 ' + (i + 1) + ' 拍第 ' +
            (k + 1) + ' 格 ' + patterns[p][1] + '"',
        );
      }).join('') + '</div></div>'
    ).join('');
    return '<section class="card pad practice"><div class="row spread flexible"><div class="tempo">' +
      ib('slower', 'minus', '减速') + '<input id="bpm" type="number" min="30" max="280" value="' + r.bpm +
      '" aria-label="BPM">BPM' + ib('faster', 'plus', '加速') +
      '<input id="bpmRange" type="range" min="30" max="280" value="' + r.bpm +
      '" aria-label="速度" style="--percent:' + ((r.bpm - 30) / 2.5) + '%">' +
      action('tap', '点按测速', 'btn') + '</div>' +
      '<div class="row meter">' + beats + ' / ' + unit + sub + '</div>' +
      action(
        'run',
        icon(running ? 'stop' : 'play', 15) + (running ? '停止循环' : '开始循环'),
        'btn primary',
      ) + '</div>' +
      '<div class="divider row spread flexible"><div class="row"><h2>节奏型</h2>' +
      select(
        'rhythmPreset',
        opt('', '加载预设', '') +
          ['节拍器', '每拍下扫', '交替扫弦', '八分流行 · 4/4', '切音律动 · 4/4', '三拍摇摆 · 3/4', '清空']
            .map((n, i) => opt(i, n)).join(''),
        '载入节奏型',
      ) + '</div>' +
      toggle('metronome', '叠加节拍器', r.metronome) + '</div>' +
      '<div class="gridSteps">' + grid + '</div><div class="brushes">' +
      Object.entries(patterns).map(([id, [symbol, title]]) =>
        action('brush:' + id, '<b>' + symbol + '</b>' + title, 'brush ' + (id === brush ? 'picked' : ''))
      ).join('') + '</div>' +
      '<p>选好扫弦或节拍符号后点击格子，再点一次可清空。每个 ' + r.unit + ' 分音符算一拍。</p></section>';
  }
  function rhythmLower() {
    return '<section class="card pad rhythmchord"><div class="row spread flexible"><h2>扫弦和弦</h2><div class="row flexible">' +
      rootSelect(chordRoot) + typeSelect(false) +
      select('shape', shapes.map((s, i) => opt(i, '按法 ' + (i + 1), shapeIdx)).join(''), '和弦按法') +
      playButton('试听') + '</div></div>' +
      (shape()
        ? '<div class="row flexible">' + miniChord(shape()) + '<div><h2>' + chordName() + '</h2><p>' +
          shapePoints().map((p) => long(p.midi)).join(' · ') + '</p>' +
          action('toChord', '查看指板 ' + icon('arrow', 15), 'quiet') + '</div></div>'
        : '<p>当前调弦未找到合适的按法，可以使用节拍器。</p>') +
      '</section>';
  }
  function loadPattern(i) {
    const r = rhythm;
    if (i <= 2 || i === 6) {
      if (i < 2) r.subdivision = 1;
      if (i === 2) r.subdivision = 2;
      r.pattern = range(r.beats * r.subdivision).map((k) =>
        i === 0 ? k ? 'click' : 'accent' : i === 1 ? 'down' : i === 6 ? 'rest' : k % 2 ? 'up' : 'down'
      );
    } else {
      r.beats = i === 5 ? 3 : 4;
      r.unit = 4;
      r.subdivision = 2;
      r.pattern = ({ 3: 'd-du-udu', 4: 'd-xuduxu', 5: 'd-dudu' })[i].split('').map((x) =>
        ({ d: 'down', u: 'up', x: 'mute', '-': 'rest' })[x]
      );
    }
  }
  function startLoop() {
    if (!shape() && rhythm.pattern.some((x) => ['up', 'down'].includes(x))) {
      toast('请先选择有可用按法的和弦');
      return false;
    }
    running = A.startRhythm({
      ...rhythm,
      midis: shapePoints().map((p) => p.midi),
      onStep: (i) => {
        $('.beatStep.live')?.classList.remove('live');
        $$('.beatStep')[i]?.classList.add('live');
      },
    });
    if (!running) toast('请在支持 Web Audio 的浏览器打开');
    return running;
  }
  function restart() {
    if (running) {
      A.stopRhythm();
      running = false;
      startLoop();
    }
    save();
  }
  function stop() {
    A.stop();
    running = false;
    preview = false;
    endPreview();
  }
  function pulse(midi, point) {
    const q = point ? '[data-cell="' + point.string + '-' + point.fret + '"]' : '[data-midi="' + midi + '"]';
    $$(q).forEach((x) => {
      x.classList.remove('playing');
      void x.offsetWidth;
      x.classList.add('playing');
      setTimeout(() => x.classList.remove('playing'), 410);
    });
  }
  function pluck(m, p) {
    if (!A.pluck(m)) toast('浏览器不支持音频');
    pulse(m, p);
  }
  function endPreview() {
    preview = false;
    $$('.preview').forEach((b) => b.innerHTML = icon('play', 14) + b.dataset.text);
  }
  function listen(arp = false) {
    if (preview && !arp) {
      stop();
      if (page === 'rhythm') render();
      return;
    }
    let ms = [], playMode = 'sequence', pts = null, step = 30 / rhythm.bpm;
    if (page === 'scale') {
      if (boxIdx >= 0) {
        pts = boxes[boxIdx].points.map((p) => ({ ...p, midi: open()[p.string] + p.fret })).sort((a, b) =>
          a.midi - b.midi
        );
        pts = pts.filter((p, i) => i === 0 || p.midi !== pts[i - 1].midi);
        ms = pts.map((p) => p.midi);
      } else {
        let available = T.positions(open(), max(), { pc: scaleRoot }).map((p) => p.midi).filter((m) =>
          m + 12 <= Math.max(...open()) + max()
        );
        let root = available.sort((a, b) => Math.abs(a - 48) - Math.abs(b - 48))[0] ?? 48 + scaleRoot;
        ms = [...scaleType().intervals, 12].map((d) => root + d);
      }
    } else if (page === 'interval') {
      if (!readIv()) return;
      ms = midis;
      playMode = iv.kind === 'harmony' ? 'together' : 'sequence';
      pts = path.length ? path : null;
      step = 60 / rhythm.bpm;
    } else {
      pts = shapePoints();
      ms = pts.map((p) => p.midi);
      playMode = arp ? 'sequence' : 'down';
    }
    if (!ms.length) {
      toast('当前没有可试听的音');
      return;
    }
    preview = A.play(ms, {
      mode: playMode,
      step: playMode === 'down' ? .024 : step,
      onNote: (m, i) => pulse(m, pts?.[i]),
      onEnd: endPreview,
    });
    if (preview) $$('.preview').forEach((b) => b.innerHTML = icon('stop', 14) + '停止');
    else toast('浏览器不支持音频');
  }
  function render() {
    updateData();
    nav();
    $('#instrument').hidden = page === 'rhythm';
    $('#topTools').innerHTML = page === 'board'
      ? ''
      : page === 'interval'
      ? intervalPanel()
      : page === 'rhythm'
      ? rhythmPanel()
      : libraryPanel();
    if (page !== 'rhythm') renderBoard();
    $('#lower').innerHTML = page === 'board'
      ? boardPanel()
      : page === 'interval'
      ? intervalLower()
      : page === 'rhythm'
      ? rhythmLower()
      : libraryLower();
    if ($('.tile.picked')) {
      let a = $('.tile.picked'), g = $('.gallery');
      g.scrollLeft = Math.max(0, a.offsetLeft - (g.clientWidth - a.offsetWidth) / 2);
    }
    save();
  }
  function renderChange(keepRhythm = false) {
    if (!keepRhythm) stop();
    focusedNote = null;
    updateData();
    let pts = page === 'chord'
      ? shapePoints()
      : page === 'scale'
      ? boxes[boxIdx]?.points || []
      : page === 'interval'
      ? path
      : positions().slice(0, 1);
    if (page === 'board') {
      selected = pts[0] || null;
      if (queries.length && !selected) toast('当前调弦下未找到匹配音高');
    }
    if (page === 'scale' && boxIdx < 0 || page === 'rhythm') fretView = 0;
    viewFor(pts);
    if (keepRhythm) restart();
    render();
    centerBoard(pts[0]);
  }
  function switchPage() {
    if ($('#dialog').open) $('#dialog').close();
    fretView = 0;
    let hash = location.hash.slice(1);
    page = pages.includes(hash) ? hash : 'board';
    if (focus) toggleFocus();
    mode = 'note';
    renderChange();
    window.scrollTo(0, 0);
  }
  function toggleFocus() {
    focus = !focus;
    $('#instrument').classList.toggle('full', focus);
    document.body.classList.toggle('focusing', focus);
    renderBoard();
  }
  function changePitch(i) {
    let ps = queries.filter((q) => q.pc !== i);
    if (!multi) queries = [{ pc: i, midi: null }];
    else queries = ps.length === queries.length ? [...queries, { pc: i, midi: null }] : ps;
    const [lo, hi] = getView(),
      pp = positions(),
      p = pp.find((p) => T.pc(p.midi) === i && p.fret >= lo && p.fret <= hi) ||
        pp.find((p) => T.pc(p.midi) === i) || pp[0];
    selected = p || null;
    focusedNote = null;
    if (p) ensureVisible([p]);
    render();
    centerBoard(p);
    if (p && T.pc(p.midi) === i) pluck(p.midi, p);
  }
  function pick(string, fret, fromList = false) {
    let point = { string, fret }, m = open()[string] + fret;
    if (page === 'board') {
      if (!fromList) {
        if (multi) { if (!queries.some((q) => match(m, q))) queries.push({ pc: T.pc(m), midi: null }); }
        else queries = [{ pc: T.pc(m), midi: null }];
      }
      selected = point;
      $('#lower').innerHTML = boardPanel();
    } else focusedNote = point;
    ensureVisible([point]);
    renderBoard();
    centerBoard(point);
    pluck(m, point);
  }
  function search() {
    const a = T.notes($('#names').value);
    if (!a) {
      toast('请输入音名，用空格分隔，例如 C、F#3、Bb4');
      return;
    }
    if (/[a-gA-G][b♭]/.test($('#names').value)) flat = true;
    else if (/[#♯]/.test($('#names').value)) flat = false;
    queries = a;
    multi = a.length > 1;
    const ps = positions();
    let miss = a.filter((q) => !ps.some((p) => match(p.midi, q)));
    if (miss.length) toast(miss.map(notesLabel).join('、') + ' 超出当前指板音域');
    let singles = a.map((q) => ps.find((p) => match(p.midi, q))).filter(Boolean);
    selected = singles[0] || null;
    viewFor(singles);
    render();
    centerBoard(selected);
    if (selected) pluck(selected.midi, selected);
  }
  function findChord() {
    let v = $('#chordName').value.trim().replaceAll('♯', '#').replaceAll('♭', 'b').replace(/\s+/g, '');
    const m = /^([a-gA-G][#b]?)(.*)$/.exec(v);
    if (!m) {
      toast('请输入和弦名，例如 Am、Cmaj7 或 F#7');
      return;
    }
    const suffix =
      ({ M: 'maj', M7: 'maj7', M9: 'maj9', m: 'min', minor: 'min', major: 'maj', sus: 'sus4' })[m[2]] || m[2];
    const t = Chords.types.find((x) =>
      [x.id, x.symbol].some((k) => k.toLowerCase() === String(suffix).toLowerCase())
    );
    if (!t) {
      toast('未收录这个类型，请在和弦类型中选择');
      return;
    }
    if (m[1].length > 1) flat = m[1].includes('b');
    chordRoot = T.pc(T.note(m[1]).pc + (byShape ? capo : 0));
    chord = t.id;
    renderChange();
  }
  function syncIv() {
    if (!$('#ivRaw')) return;
    if (iv.input === 'notes') iv.pitches = $('#ivRaw').value;
    else iv.raw = $('#ivRaw').value;
    let base = T.note($('#baseNote')?.value || '');
    if (base) iv.root = base.midi ?? (60 + base.pc);
  }
  function readIv() {
    if ($('#baseNote') && !T.note($('#baseNote').value)) {
      toast('请输入起始音，例如 C4');
      return false;
    }
    syncIv();
    renderChange();
    if (ivError) {
      toast(ivError);
      return false;
    }
    return true;
  }

  let draft;
  function tuneModal() {
    let list = T.tunings.concat(custom ? [['已保存的调弦', custom]] : []);
    let i = list.findIndex((t) => String(t[1]) === String(draft));
    modal(
      '调弦设置',
      '<div class="row spread flexible"><h3>调弦预设</h3>' +
        select(
          'tuningList',
          opt(-1, '自定义', i) +
            list.map(([name, ms], k) => opt(k, name + ' · ' + ms.map(short).join(' '), i)).join(''),
          '调弦预设',
        ) + '</div>' +
        '<div class="tuningGrid">' +
        draft.map((m, j) =>
          '<div><b>' + (6 - j) + ' 弦</b>' + ib('raise:' + j, 'plus', '升半音') +
          select(
            'string' + j,
            range(65).map((n) => opt(n + 24, long(n + 24), m)).join(''),
            '第 ' + (6 - j) + ' 弦',
          ) + ib('lower:' + j, 'minus', '降半音') + ib('sound:' + j, 'sound', '试听第 ' + (6 - j) + ' 弦') +
          '</div>'
        ).join('') +
        '</div><p>按 6 弦到 1 弦设置空弦音高。可点音名选择八度，或用加减键调整半音。</p>' +
        (capo
          ? '<p>夹 ' + capo + ' 品后的实音为 ' + draft.map((m) => long(m + capo)).join('　') + '</p>'
          : '') +
        '<div class="divider row spread">' + action('standard', '恢复标准', 'quiet') + '<div class="row">' +
        action('saveTune', '保存自定义', 'btn') + action('apply', '应用调弦', 'btn primary') + '</div></div>',
      'tuner',
    );
  }
  function help() {
    modal(
      '使用说明',
      '<h3>指板与实音</h3><p>最上方是 1 弦，最下方是 6 弦。可左右滑动指板，或在右下角切换品位范围。变调夹所在品为第 0 品，下方小字标出实际品位。和弦可按实音或去夹后的指型查找。例如夹 2 品时，C 指型发出 D 和弦。</p>' +
        '<h3>找音与试听</h3><p>点指板即可试听。按 / 聚焦速查，输入 C、F#、Bb3 或多个音后回车。点击位置数展开结果。唱名采用固定唱名，级数以首个查询音或当前根音为 1。♯ 和 ♭ 控制等音拼写。采用十二平均律，A4 = 440 Hz。</p>' +
        '<h3>指型与指法</h3><p>音阶可选全部把位或局部指型。和弦图从左到右是 6 弦到 1 弦。指法数字 1–4 对应食指至小指，0 表示空弦。点击下方小图可更换按法，指板随之更新。手型因人而异，指序供参考。</p>' +
        '<h3>音程与节拍</h3><p>旋律可输入音名或音程序列。和声音程按起始音计算，尽量分配到不同的弦。节奏页先选符号再点格子，空格键开始或停止循环。BPM 也会影响音阶、分解和音程序列试听。Esc 可停止播放或退出放大。</p>' +
        '<p>设置保存在当前浏览器。程序可离线使用，打开参考资料需要联网。</p>' +
        '<p>开发者 Justin Pan · AI 辅助开发 ChatGPT（OpenAI）</p>' +
        action('sources', '查看资料来源 ' + icon('next', 15), 'quiet'),
    );
  }
  function sources() {
    const links = (a) =>
      '<div class="sourceLinks">' + a.map(({ name, url }) =>
        '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + name + icon('link', 14) + '</a>'
      ).join('') + '</div>';
    modal(
      '资料来源与核对范围',
      '<h3>音阶与调式</h3><p>内置 ' + Scales.types.length +
        ' 种音阶，支持 12 个根音。按音程公式计算指板，覆盖 FaChords 总表中的 37 组音阶公式。A 小调五声的五种封闭指型已与公开图示逐点比对。</p>' +
        links([
          { name: 'FaChords 音阶公式', url: 'https://www.fachords.com/guitar-scale/' },
          { name: 'GuitarScale 指板图', url: 'https://www.guitarscale.org/' },
          { name: 'Guitar.ch 图谱', url: 'https://www.guitar.ch/en/guitars/scales/scales.html' },
          {
            name: '五声指型 PDF',
            url: 'https://www.robertobarlocci.com/assets/pdf/pentatonic-scale-guitar-patterns.pdf',
          },
        ]) +
        '<h3>和弦与按法</h3><p>内置 ' + Chords.types.length + ' 种和弦类型。' + Chords.verifiedCount +
        ' 个标准调弦品位组合经至少两份资料核对。核对对象为各弦的品位和静音，不包括指序。部分扩展和弦会省略可选音。</p>' +
        links(Chords.sources) +
        '<h3>改调与变调夹</h3><p>指板以实际调弦逐品计算。其他把位、变调夹和非标准调弦均为程序推算，未逐一核对。图形在本地生成。</p>',
    );
  }
  function setBPM(n) {
    rhythm.bpm = clamp(n, 30, 280);
    restart();
    $('#bpm').value = rhythm.bpm;
    $('#bpmRange').value = rhythm.bpm;
    $('#bpmRange').style.setProperty('--percent', (rhythm.bpm - 30) / 2.5 + '%');
  }
  function setVolume(v) {
    vol = clamp(v, 0, 100);
    A.setVolume(vol / 100);
    save();
    $('#volume').style.setProperty('--percent', vol + '%');
    $('#volume').value = vol;
    let btn = $('[data-do="mute"]');
    btn.innerHTML = icon(vol ? 'sound' : 'silent', 20);
    btn.title = vol ? '静音' : '恢复音量';
    btn.setAttribute('aria-label', btn.title);
  }
  function handle(cmd, v) {
    const i = Number(v);
    switch (cmd) {
      case 'help':
        help();
        break;
      case 'sources':
        sources();
        break;
      case 'close':
        $('#dialog').close();
        break;
      case 'tune':
        draft = tuning.slice();
        tuneModal();
        break;
      case 'standard':
        draft = T.standard.slice();
        tuneModal();
        break;
      case 'raise':
      case 'lower':
        draft[i] = clamp(draft[i] + (cmd === 'raise' ? 1 : -1), 24, 88);
        tuneModal();
        break;
      case 'sound':
        pluck(draft[i]);
        break;
      case 'saveTune':
        custom = draft.slice();
        save();
        tuneModal();
        $('#dialog .body p').textContent = '已保存，可在预设中重新选择。点击应用调弦即可使用。';
        break;
      case 'apply':
        tuning = draft.slice();
        $('#dialog').close();
        renderChange(page === 'rhythm');
        break;
      case 'mute':
        if (vol) {
          beforeMute = vol;
          setVolume(0);
        } else setVolume(beforeMute);
        break;
      case 'expand':
        toggleFocus();
        break;
      case 'mode':
        mode = v;
        renderBoard();
        break;
      case 'acc':
        flat = v === 'flat';
        render();
        break;
      case 'back':
      case 'ahead':
        fretView = cmd === 'back' ? 0 : 1;
        renderBoard();
        $('#wrap').scrollLeft = 0;
        break;
      case 'clear':
        queries = [];
        selected = null;
        detail = false;
        render();
        break;
      case 'pitch':
        changePitch(i);
        break;
      case 'positions':
        detail = !detail;
        $('#lower').innerHTML = boardPanel();
        break;
      case 'search':
        search();
        break;
      case 'pluck':
        if (selected) pluck(open()[selected.string] + selected.fret, selected);
        break;
      case 'cell': {
        let [s, f] = v.split('-').map(Number);
        pick(s, f, true);
        break;
      }
      case 'findChord':
        findChord();
        break;
      case 'box':
        boxIdx = i;
        fretView = 0;
        renderChange();
        if (i < 0 && max() > 12) {
          fretView = 2;
          renderBoard();
          $('#wrap').scrollLeft = 0;
        }
        break;
      case 'byShape':
        byShape = v === 'shape';
        render();
        break;
      case 'shape':
        shapeIdx = i;
        renderChange();
        break;
      case 'left':
      case 'right':
        $('.gallery').scrollBy({
          left: $('.gallery').clientWidth * .8 * (cmd === 'left' ? -1 : 1),
          behavior: 'smooth',
        });
        break;
      case 'practice':
        location.hash = 'rhythm';
        break;
      case 'toChord':
        location.hash = 'chord';
        break;
      case 'play':
      case 'arpeggio':
        listen(cmd === 'arpeggio');
        break;
      case 'kind':
      case 'input':
        syncIv();
        iv[cmd] = v;
        renderChange();
        break;
      case 'hear':
        pluck(i);
        break;
      case 'slower':
      case 'faster':
        setBPM(rhythm.bpm + (cmd === 'slower' ? -1 : 1));
        break;
      case 'tap': {
        const t = performance.now();
        if (t - taps.at(-1) > 2100) taps = [];
        taps.push(t);
        taps = taps.slice(-6);
        if (taps.length > 1) setBPM((taps.length - 1) * 60000 / (t - taps[0]));
        else toast('跟随速度继续点按');
        break;
      }
      case 'brush':
        brush = v;
        $$('.brush').forEach((b) => b.classList.toggle('picked', b.dataset.do === 'brush:' + v));
        break;
      case 'step': {
        let kind = rhythm.pattern[i] = rhythm.pattern[i] === brush ? 'rest' : brush;
        let cell = $$('.beatStep')[i];
        cell.className = 'beatStep ' + kind + (cell.classList.contains('live') ? ' live' : '');
        cell.textContent = patterns[kind][0];
        cell.title = '第 ' + (Math.floor(i / rhythm.subdivision) + 1) + ' 拍 · ' + patterns[kind][1];
        cell.setAttribute('aria-label', cell.title + ' · 第 ' + (i % rhythm.subdivision + 1) + ' 格');
        save();
        break;
      }
      case 'run':
        if (running) stop();
        else startLoop();
        render();
        break;
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-do],[data-cell]');
    if (!el) return;
    if (el.dataset.cell) {
      let [s, f] = el.dataset.cell.split('-').map(Number);
      pick(s, f);
      return;
    }
    handle(...el.dataset.do.split(':'));
  });
  $('#dialog').addEventListener('click', (e) => {
    let b = $('#dialog').getBoundingClientRect();
    if (
      e.target === $('#dialog') &&
      (e.clientX < b.x || e.clientX > b.right || e.clientY < b.y || e.clientY > b.bottom)
    ) $('#dialog').close();
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'query') search();
    if (e.target.id === 'chordSearch') findChord();
    if (e.target.id === 'ival') readIv();
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'volume') setVolume(el.value);
    if (el.id === 'bpmRange') setBPM(+el.value);
    if (el.id === 'ivRaw' || el.id === 'baseNote') syncIv();
  });
  document.addEventListener('change', (e) => {
    const el = e.target, id = el.id, v = el.value, i = Number(v);
    if (id.startsWith('string')) {
      draft[Number(id.slice(6))] = i;
      tuneModal();
      return;
    }
    switch (id) {
      case 'tuningList':
        if (i >= 0) draft = (T.tunings[i]?.[1] || custom).slice();
        tuneModal();
        break;
      case 'tone':
        preset = v;
        A.setPreset(preset);
        nav();
        save();
        if (!running) pluck(open()[2]);
        else restart();
        break;
      case 'capo':
        if (byShape && page === 'chord') chordRoot = T.pc(chordRoot + i - capo);
        if (!i) byShape = false;
        capo = i;
        renderChange(page === 'rhythm');
        break;
      case 'window':
        fretView = i;
        renderBoard();
        $('#wrap').scrollLeft = 0;
        break;
      case 'multi':
        multi = el.checked;
        if (!multi && queries.length > 1) {
          queries = queries.slice(0, 1);
          renderChange();
        }
        break;
      case 'oct':
        oct = el.checked;
        renderBoard();
        save();
        break;
      case 'root':
        if (page === 'scale') scaleRoot = i;
        else chordRoot = T.pc(i + (byShape && page === 'chord' ? capo : 0));
        renderChange(page === 'rhythm');
        break;
      case 'type':
        if (page === 'scale') scale = v;
        else chord = v;
        renderChange(page === 'rhythm');
        break;
      case 'box':
        boxIdx = i;
        fretView = 0;
        renderChange();
        break;
      case 'shape':
        shapeIdx = i;
        fretView = 0;
        renderChange(page === 'rhythm');
        break;
      case 'quickIv':
        if (v !== '') {
          iv.raw = T.codes[i];
          renderChange();
        }
        break;
      case 'route':
        iv.showPath = el.checked;
        renderChange();
        break;
      case 'delta':
        iv.delta = v;
        readIv();
        break;
      case 'bpm':
        setBPM(i);
        break;
      case 'beats':
      case 'unit':
      case 'subdivision': {
        let old = rhythm.subdivision, a = rhythm.pattern;
        rhythm[id] = i;
        let div = rhythm.subdivision;
        rhythm.pattern = range(div * rhythm.beats).map((k) => {
          let pos = (k % div) * old / div;
          return Number.isInteger(pos) ? a[Math.floor(k / div) * old + pos] || 'rest' : 'rest';
        });
        restart();
        render();
        break;
      }
      case 'metronome':
        rhythm.metronome = el.checked;
        restart();
        break;
      case 'rhythmPreset':
        if (v !== '') {
          loadPattern(i);
          restart();
          render();
        }
        break;
    }
  });
  window.addEventListener('keydown', (e) => {
    if ($('#dialog').open) return;
    if (e.key === 'Escape') {
      if (focus) toggleFocus();
      else {
        stop();
        if (page === 'rhythm') render();
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,select,textarea')) return;
    if (e.key === '/' && page === 'board' && !focus) {
      e.preventDefault();
      $('#names').focus();
      $('#names').select();
    }
    if (e.code === 'Space' && page === 'rhythm' && !e.repeat) {
      e.preventDefault();
      handle('run');
    }
  });
  window.addEventListener('hashchange', switchPage);
  window.addEventListener('pagehide', stop);
  A.setPreset(preset);
  A.setVolume(vol / 100);
  switchPage();
})();
