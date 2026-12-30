'use strict';
// Usage: node tests/ui.cjs [index.html | FretLab.html]
// Requires Playwright on NODE_PATH or in node_modules and local Google Chrome.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

// Observe the actual Web Audio mix. Headless Chrome is muted at the device.
function meter() {
  const connect = AudioNode.prototype.connect;
  let analyser;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] === this.context.destination && !analyser) {
      analyser = this.context.createAnalyser();
      connect.call(this, analyser);
    }
    return connect.apply(this, args);
  };
  window.testPeak = () => {
    if (!analyser || analyser.context.state !== 'running') return 0;
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    return data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0);
  };
}

async function test(browser, file) {
  const context = await browser.newContext({ offline: true, viewport: {width: 1440, height: 940} });
  const page = await context.newPage();
  const errors = [], network = [];
  page.setDefaultTimeout(4000);
  page.on('pageerror', err => errors.push(err.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) network.push(req.url()); });
  await page.addInitScript(meter);
  const element = selector => page.locator(selector);
  const action = id => element('[data-do="' + id + '"]').first().click();
  const cell = id => element('[data-cell="' + id + '"]');
  const choose = (id, value) => element('#' + id).selectOption(String(value), { force: true });
  const value = id => element('#' + id).inputValue();
  const text = selector => element(selector).textContent();
  const fill = async (id, s) => {
    const input = element('#' + id);
    await input.fill(s);
    await input.press('Enter');
  };
  const tab = async name => {
    const link = '#nav a[href="#' + name + '"]';
    await element(link).click();
    await element(link + '[aria-current="page"]').waitFor();
  };
  const marked = '#board .space:is(.gold,.mint)';
  const pitches = () => element(marked).evaluateAll(nodes => nodes.map(n => Number(n.dataset.midi)));
  const checkNotes = async expected => {
    const actual = [...new Set((await pitches()).map(n => n % 12))].sort((a,b) => a - b);
    assert.deepEqual(actual, expected);
  };
  const checkBoard = async (tuning, capo, lo, hi) => {
    const cells = await element('#board .space').evaluateAll(nodes => nodes.map(n => ({
      cell: n.dataset.cell, midi: Number(n.dataset.midi), label: n.getAttribute('aria-label')
    })));
    assert.equal(cells.length, 6 * (hi - lo + 1));
    const names = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
    let i = 0;
    for (let s = 5; s >= 0; s--) for (let f = lo; f <= hi; f++) {
      const {cell, midi, label} = cells[i++];
      assert.equal(cell, s + '-' + f);
      assert.equal(midi, tuning[s] + capo + f);
      assert.ok(label.startsWith(names[midi % 12] + (Math.floor(midi / 12) - 1)), label);
      if (capo) assert.ok(label.includes('实际 ' + (f + capo) + ' 品'), label);
    }
  };
  const checkMelody = async expected => {
    const actual = await element('.melody .chip').evaluateAll(items => items.map(x => +x.dataset.do.split(':')[1]));
    assert.deepEqual(actual, expected);
  };
  const expectAudio = () => page.waitForFunction(() => window.testPeak() > .001);
  const checkCatalog = async () => {
    // Exercise every option through the application's change handler, without
    // depending on any of the internal library data to choose the expected IDs.
    const failures = await page.evaluate(() => {
      const type = () => document.querySelector('#type');
      const initial = type().value;
      const select = id => {
        const el = type();
        el.value = id;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const invalid = Array.from(type().options, option => option.value).filter(id => {
        select(id);
        const formula = document.querySelector('.formula');
        return !formula || formula.children.length < 2 || /undefined|NaN/.test(formula.textContent)
          || !document.querySelector('.tile svg') || !document.querySelector('#board .space.gold');
      });
      select(initial);
      return invalid;
    });
    if (failures.length) errors.push('Missing chord or scale details for ' + failures.join(', '));
  };
  const standard = [40,45,50,55,59,64], custom = [36,45,50,55,59,62];
  try {
    await page.goto(pathToFileURL(path.resolve(__dirname, '..', file)).href);
    assert.deepEqual(errors, []);
    assert.equal(await element('#nav a').count(), 5);
    await checkBoard(standard, 0, 0, 12);
    await cell('5-5').click();
    await expectAudio();
    assert.match(await text('.metrics'), /440\.00 Hz/);
    await choose('tone', 'nylon');
    await action('mute');
    assert.equal(await value('volume'), '0');
    await page.waitForFunction(() => window.testPeak() < .0001);
    await action('mute');
    await action('pluck');
    await expectAudio();
    await choose('window', 2);
    await checkBoard(standard, 0, 0, 24);
    await action('mode:sol');
    assert.equal(await cell('4-1').textContent(), 'Do');
    await action('mode:note');
    await element('label:has(#oct)').click();
    await fill('names', 'C4');
    await choose('window', 2);
    assert.deepEqual(await pitches(), [60,60,60,60,60]);
    await action('positions');
    assert.equal(await element('.chips .chip').count(), 5);
    await action('cell:0-20');
    assert.match(await text('.metrics'), /6 弦 · 20 品/);
    await fill('names', 'Bb3 E4');
    assert.ok((await pitches()).every(n => n === 58 || n === 64));
    assert.equal(await value('names'), 'B♭3 E4');
    await fill('names', 'H9');
    assert.match(await text('#toast'), /音名/);
    await action('acc:sharp');
    await action('clear');
    await action('pitch:0');
    await action('pitch:7');
    await checkNotes([0,7]);
    await action('expand');
    assert.ok(await element('#instrument.full').count());
    await page.keyboard.press('Escape');
    assert.equal(await element('#instrument.full').count(), 0);
    console.log(file, '· sound, volume, all 150 board cells and note lookup OK');

    await choose('capo', 12);
    await checkBoard(standard, 12, 0, 12);
    await choose('capo', 2);
    await action('tune');
    await choose('tuningList', 1);
    assert.equal(await value('string0'), '38');
    await action('lower:0');
    await action('lower:0');
    await choose('string5', 62);
    await action('saveTune');
    await action('apply');
    await choose('window', 2);
    await checkBoard(custom, 2, 0, 22);
    await fill('names', 'D2');
    assert.equal(await cell('0-0').textContent(), 'D2');
    assert.deepEqual(await pitches(), [38]);
    await tab('scale');
    assert.ok(await element('#type option').count() >= 50);
    await choose('root', 2);
    await choose('type', 'dorian');
    await checkNotes([0,2,4,5,7,9,11]);
    await checkBoard(custom, 2, 0, 12);
    await action('box:0');
    await action('mode:finger');
    const fingers = await element(marked).allTextContents();
    assert.ok(fingers.length >= 6 && fingers.every(f => /^[0-4]$/.test(f)));
    await action('play');
    await expectAudio();
    await page.keyboard.press('Escape');
    await action('box:-1');
    await choose('type', 'minorPent');
    await choose('root', 9);
    await checkNotes([0,2,4,7,9]);
    await tab('chord');
    await checkNotes([0,4,7]);
    await checkBoard(custom, 2, 0, 12);
    console.log(file, '· capo, alternate tuning and scale diagrams OK');

    await action('tune');
    await action('standard');
    await action('apply');
    await fill('chordName', 'D');
    assert.equal(await text('.tile.picked small'), '× 3 2 0 1 0');
    await checkNotes([2,6,9]);
    await action('byShape:shape');
    assert.equal(await value('chordName'), 'C');
    await fill('chordName','G');
    assert.match(await text('.readout'), /G 指型 → 实音 A/);
    await checkNotes([1,4,9]);
    await choose('shape',1);
    assert.equal(await element('.tile.picked').getAttribute('data-do'), 'shape:1');
    await action('byShape:sound');
    assert.equal(await value('chordName'), 'A');
    await choose('capo', 0);
    await choose('root', 0);
    await checkCatalog();
    await fill('chordName', 'Am');
    assert.equal(await text('.tile.picked small'), '× 0 2 2 1 0');
    assert.match(await text('.library .row p'), /已核对/);
    await action('shape:1');
    await checkNotes([0,4,9]);
    await action('arpeggio');
    await expectAudio();
    await page.keyboard.press('Escape');
    await fill('chordName', 'F#m7');
    assert.equal(await value('root'), '6');
    assert.equal(await value('type'), 'm7');
    await fill('chordName', 'D');
    await action('tune');
    await choose('tuningList', 1);
    await action('apply');
    assert.equal(await text('.tile.picked small'), '0 0 0 2 3 2');
    await action('play');
    await expectAudio();
    await page.keyboard.press('Escape');
    console.log(file, '· standard, capo and drop-D chord diagrams OK');

    await action('tune');
    await action('standard');
    await action('apply');
    await tab('scale');
    await choose('root', 0);
    await checkCatalog();
    await tab('interval');
    await action('tune');
    await choose('tuningList', await element('#tuningList option:last-child').getAttribute('value'));
    await action('apply');
    await choose('capo', 2);
    await checkBoard(custom, 2, 0, 12);
    await element('#baseNote').fill('D2');
    await fill('ivRaw', '纯五度 P8');
    await checkMelody([38,45,50]);
    await choose('delta', 'last');
    await fill('ivRaw', 'P5 5 -m3');
    await checkMelody([38,45,50,47]);
    await fill('ivRaw', 'constructor');
    if (!await element('.ivpanel .error').count()) errors.push('Invalid interval token accepted');
    await fill('ivRaw', 'P5');
    await action('kind:harmony');
    await action('input:notes');
    await fill('ivRaw', 'C4 E4 G4');
    await checkMelody([60,64,67]);
    await element('label:has(#route)').click();
    assert.deepEqual((await pitches()).sort((a,b) => a - b), [60,64,67]);
    const strings = await element(marked).evaluateAll(nodes => nodes.map(n => n.dataset.cell.split('-')[0]));
    assert.equal(new Set(strings).size, 3);
    await action('play');
    await expectAudio();
    await page.keyboard.press('Escape');
    await fill('ivRaw', 'Q9');
    assert.equal(await element('.ivpanel .error').count(), 1);
    await fill('ivRaw', 'C1');
    assert.match(await text('#lower'), /不在当前指板音域/);
    console.log(file, '· relative, cumulative and harmonic intervals OK');

    await tab('rhythm');
    await choose('rhythmPreset', 5);
    assert.equal(await element('.beatStep').count(), 6);
    await element('#bpm').fill('137');
    await element('#bpm').press('Tab');
    await choose('beats', 6);
    await choose('unit', 8);
    await choose('subdivision', 3);
    await choose('rhythmPreset', 6);
    assert.equal(await element('.beatStep.rest').count(), 18);
    for (const [i, kind] of ['down','up','mute','accent','click'].entries()) {
      await action('brush:' + kind);
      await action('step:' + i);
      assert.equal(await element('.beatStep.' + kind).count(), 1);
    }
    await action('run');
    await element('.beatStep.live').waitFor();
    await expectAudio();
    await action('faster');
    await element('.beatStep.live').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await element('.beatStep.live').count(), 0);
    await page.reload();
    assert.equal(await value('capo'), '2');
    assert.equal(await value('tone'), 'nylon');
    assert.equal(await value('bpm'), '138');
    assert.equal(await value('unit'), '8');
    assert.equal(await element('.beatStep.rest').count(), 13);
    await action('toChord');
    await element('#chordName').waitFor();
    await action('practice');
    await element('#bpm').waitFor();
    await action('sources');
    assert.ok(await element('#dialog[open] a[href^="https://"]').count() >= 6);
    await action('close');
    await page.setViewportSize({width: 390, height: 844});
    await tab('board');
    await cell('0-0').click();
    assert.match(await text('.metrics'), /实际 2 品/);
    await checkBoard(custom, 2, 0, 12);
    assert.deepEqual(network, []);
    assert.deepEqual(errors, []);
    console.log(file, '· full catalog, validation, rhythm, saved settings, narrow-screen interaction and offline operation OK');
  } catch (err) {
    console.error('Failed at', page.url(), errors);
    throw err;
  } finally {
    await context.close();
  }
}

(async () => {
  const files = process.argv.length > 2 ? process.argv.slice(2) : ['index.html', 'FretLab.html'];
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  try {
    for (const file of files) await test(browser, file);
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
