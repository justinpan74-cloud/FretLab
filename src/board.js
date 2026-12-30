'use strict';
// The wood, strings, inlays and fret wires are drawn locally. No image assets.
const Neck = (() => {
  let texture;
  function walnut() {
    if (texture) return texture;
    const c = document.createElement('canvas'),
      w = c.width = 1840,
      h = c.height = 448,
      ctx = c.getContext('2d');
    let seed = 12;
    const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    let noise = Array.from({ length: 4096 }, () => rand() - .5);
    const n = (t) => {
      let i = Math.floor(t);
      return noise[i & 4095] * (1 - t + i) + noise[(i + 1) & 4095] * (t - i);
    };
    let img = ctx.createImageData(w, h), data = img.data;
    for (let x = 0; x < w; x++) {
      let t = x / w;
      for (let y = 0; y < h; y++) {
        let v = y / h,
          r = y + 4.5 * Math.sin(v * 6 + t * 10) + 3 * Math.sin(v * 12 - t * 5) + 1.4 * n(x / 280 + v * 4);
        let grain = 14 * n(r * .035) + 10 * n(r * .12) + 8 * n(r * .5 + t * .6) + 9 * n(r * 1.12 + t) +
          5 * n(3 * r) + 6 * (rand() - .5);
        grain += 6 * Math.sin(t * 5 + v * 4) - 12 * (v - .45) ** 2 -
          27 * Math.max(0, Math.abs(v - .5) * 2 - .8) * 5;
        let i = 4 * (y * w + x);
        data[i] = 77 + grain * 1.28;
        data[i + 1] = 52 + grain;
        data[i + 2] = 39 + grain * .72;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < 2500; i++) {
      let x = rand() * w, y = rand() * h;
      ctx.strokeStyle = rand() < .7 ? 'rgba(20,6,3,.19)' : 'rgba(232,196,154,.09)';
      ctx.lineWidth = rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + rand() * 50, y + rand() * 1.3, x + rand() ** 2 * 130, y + rand() * 2 - 1);
      ctx.stroke();
    }
    texture = c.toDataURL('image/jpeg', .87);
    return texture;
  }
  function draw(host, { lo, hi, open, capo, mark, clickLabel, selected, oct, showAll, mode }) {
    const width = hi - lo + 1, full = width > 15;
    let sizes = Array.from({ length: width }, (_, i) => lo + i === 0 ? .73 : 1.08 - .16 * i / width);
    const grid = sizes.map((s) => s.toFixed(3) + 'fr').join(' ');
    const order = [5, 4, 3, 2, 1, 0];
    let frets = '', ticks = '', strings = '', notes = '';
    for (let i = lo; i <= hi; i++) {
      const physical = i + capo;
      const isDot = i > 0 && [3, 5, 7, 9].includes(physical % 12), double = physical % 12 === 0 && i;
      frets += '<div class="wire ' + (!i ? 'nut ' : '') + (!i && capo ? 'clamped' : '') + '">' +
        (isDot ? '<i></i>' : double ? '<i></i><i></i>' : '') + '</div>';
      ticks += '<span class="' + (isDot || double ? 'inlay' : '') + '">' +
        (i === 0 ? (capo ? '夹 ' + capo : '0') : i) +
        (capo && i ? '<small>实际 ' + physical + '</small>' : '') + '</span>';
    }
    order.forEach((s, j) => {
      strings += '<div class="string s' + s + '"></div>';
      for (let f = lo; f <= hi; f++) {
        const midi = open[s] + f, item = mark(s, f, midi);
        const label = clickLabel(s, f, midi);
        const active = selected && selected.string === s && selected.fret === f;
        notes += '<button type="button" class="space ' + (active ? 'selected ' : '') + (item.cls || '') +
          (!item.cls && !showAll ? ' blank' : '') + '" aria-label="' + label + '" title="' + label +
          '" data-cell="' + s + '-' + f + '" data-midi="' + midi + '"><span>' + item.text +
          (oct && mode === 'note' ? '<sub>' + Theory.octave(midi) + '</sub>' : '') + '</span></button>';
      }
    });
    const scroll = host.parentElement.scrollLeft;
    host.style.setProperty('--cols', grid);
    host.style.setProperty('--w', Math.max(300, width * (full ? 47 : 58)) + 'px');
    host.className = (full ? 'wide ' : '') + (oct ? 'oct ' : '') + (capo ? 'withCapo ' : '') +
      (lo ? 'offset' : '');
    host.innerHTML = '<div class="wood"><div class="frets">' + frets + '</div><div class="strings">' +
      strings + '</div><div class="cells">' + notes + '</div></div><div class="ticks">' + ticks + '</div>';
    host.querySelector('.wood').style.backgroundImage = 'url(' + walnut() + ')';
    host.parentElement.scrollLeft = scroll;
  }
  return { draw };
})();
