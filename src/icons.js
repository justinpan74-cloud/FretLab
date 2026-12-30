'use strict';
const icons = {
  board: 'M2 5h20v14H2Z M2 10h20M2 14h20M8 5v14m8-14v14',
  scale:
    'M9 17V5l12-3v12M9 9l12-3 M9 17a3.5 2.8 -16 1 1 -7 1.8 3.5 2.8 -16 1 1 7-1.8 M21 14a3.5 2.8 -16 1 1 -7 1.8 3.5 2.8 -16 1 1 7-1.8',
  chord: 'M4 3h16v18H4ZM4 9h16M4 15h16M9.4 3v18M14.6 3v18 M8 12h2.7m2.6-6H16m-3 12h3',
  interval: 'M3 12h3l3-9 5 18 3-12 2 3h2',
  rhythm: 'M10 3h4l6 18H4L10 3Zm-2 12h8m-6 2L20 5m-3 2 2 2',
  sound: 'M11 4 5 9H2v6h3l6 5ZM15 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14',
  silent: 'M11 4 5 9H2v6h3l6 5ZM16 9l6 6m0-6-6 6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14M12 17h.01',
  guitar:
    'm11.6 12.4 7-7M4 16l4 4M14 6.5c-2.8-1-4.5.9-5 2.4C8 12 4.5 9.5 2.6 14c-1.9 4.8 2.6 9.2 7.4 7.4C14.5 19.6 12 16 15.1 15c1.5-.5 3.4-2.2 2.4-5L22 5l-3-3ZM12 14a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  tune: 'M4 5h16M4 12h16M4 19h16M8 3v4M16 10v4M10 17v4',
  capo: 'M3 5h18v4H3a2 2 0 0 1 0-4ZM5 9v3a3 3 0 0 0 3 3h8M8 15l10 6m-3-6 5-4',
  down: 'm6 9 6 6 6-6',
  prev: 'm15 6-6 6 6 6',
  next: 'm9 6 6 6-6 6',
  up: 'm6 15 6-6 6 6',
  expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  shrink: 'M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
  reset: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  check: 'm4 12 5 5L20 6',
  close: 'M6 6l12 12M6 18 18 6',
  wave: 'M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4',
  play: 'M6 4q0-2 1.8-.8l13 7.6q1.8 1.2 0 2.4l-13 7.6Q6 22 6 20Z',
  stop: 'M5 5H19V19H5Z',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  link: 'M14 3h7v7M21 3 10 14M10 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-5',
  target:
    'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 2v4m0 12v4M2 12h4m12 0h4M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  layers: 'm2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  piano: 'M2 5h20v14H2ZM7 5v8m4-8v8m6-8v8M7 13v6m4-6v6m6-6v6',
  pin: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  note: 'M10 17V4l9-2v5l-9 2m0 8a4 3 0 1 1-8 1 4 3 0 1 1 8-1',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7h.01',
  edit: 'm4 15 13-13 5 5-13 13-6 1zm10-10 5 5',
};
function icon(id, size = 18) {
  return `<svg aria-hidden="true" class="ico i-${id}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${
    ['play', 'stop'].includes(id) ? 'currentColor' : 'none'
  }" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${
    icons[id]
  }"/></svg>`;
}
