'use strict';
// Run with node tests/audio.cjs. Fake only the Web Audio host, not synthesis.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/audio.js'), 'utf8');

const browser = { clearTimeout };
vm.runInNewContext(source, browser);
const audio = browser.GuitarAudio;
assert.equal(audio.pluck(64), false, 'Gracefully handle no AudioContext');
assert.equal(audio.play([]), false);
assert.equal(audio.pluck(-1), false);
assert.equal(audio.pluck(NaN), false);
audio.stop();

let ms = 0, timerId = 0;
const callbacks = new Map();
browser.setTimeout = (fn, delay) => {
  callbacks.set(++timerId, { fn, at: ms + delay });
  return timerId;
};
browser.clearTimeout = id => callbacks.delete(id);
function advance(duration) {
  const until = ms + duration;
  while (callbacks.size) {
    const [id, next] = [...callbacks.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (next.at > until) break;
    ms = next.at;
    callbacks.delete(id);
    next.fn();
  }
  ms = until;
}

const voices = [], gains = [];
const node = { connect() {}, disconnect() {} };
class Param {
  setTargetAtTime(value) { this.value = value; }
  cancelScheduledValues() {}
  setValueAtTime() {}
  linearRampToValueAtTime() {}
}
class FakeContext {
  state = 'suspended';
  sampleRate = 48000;
  destination = node;
  get currentTime() { return ms / 1000; }
  async resume() { this.state = 'running'; }
  createGain() {
    const gain = new Param();
    gains.push(gain);
    return { ...node, gain };
  }
  createDynamicsCompressor() {
    return { ...node, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} };
  }
  createConvolver() { return { ...node }; }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { length, sampleRate, getChannelData: i => data[i] };
  }
  createBufferSource() {
    return {
      ...node,
      start(at) { this.startAt = at; voices.push(this); },
      stop(at) { this.stopAt = at; }
    };
  }
}
browser.AudioContext = FakeContext;

const close = (x, y, error = 1e-9) => assert.ok(Math.abs(x - y) < error, x + ' vs ' + y);
const started = performance.now();
const chord = [40, 47, 52, 56, 59, 64];
for (const midi of chord) assert.equal(audio.pluck(midi), true);
const cold = performance.now() - started;
const strings = voices.map(voice => voice.buffer);
const lastBuffer = () => voices.at(-1).buffer;
audio.pluck(40);
assert.equal(lastBuffer(), strings[0], 'Replay cached note');
assert.ok(voices[0].stopAt < .02, 'Damp repeated manual note');
assert.equal(gains[1].value, .75);
audio.setVolume(-1);
assert.equal(gains[1].value, 0);
audio.setVolume(2);
assert.equal(gains[1].value, 1);

function checkPitch(buffer, midi) {
  const signal = buffer.getChannelData(0);
  const frequency = 440 * 2 ** ((midi - 69) / 12);
  close(signal[0], 0);
  close(signal.at(-1), 0);
  let peak = 0;
  for (const y of signal) peak = Math.max(peak, Math.abs(y));
  assert.ok(peak > .7 && peak < 1);
  // Scan around the target frequency on the actual rendered PCM.
  const offset = Math.round(.012 * buffer.sampleRate);
  const end = Math.min(signal.length, Math.round(.6 * buffer.sampleRate));
  let best = -1, cents = Infinity;
  for (let c = -30; c <= 30; c++) {
    const omega = 2 * Math.PI * frequency * 2 ** (c / 1200) / buffer.sampleRate;
    let re = 0, im = 0;
    for (let i = offset; i < end; i++) {
      re += signal[i] * Math.cos(omega * i);
      im += signal[i] * Math.sin(omega * i);
    }
    const power = re * re + im * im;
    if (power > best) { best = power; cents = c; }
  }
  assert.ok(Math.abs(cents) <= 4, midi + ' off by ' + cents + ' cents');
}
const variants = new Set();
for (const { id } of audio.presets) {
  audio.setPreset(id);
  for (const midi of [40, 69, 88]) {
    audio.pluck(midi);
    checkPitch(lastBuffer(), midi);
    if (midi === 69) variants.add(lastBuffer().getChannelData(0)[2205]);
  }
}
assert.equal(variants.size, audio.presets.length);
audio.stop();
audio.setPreset('steel');
voices.length = 0;

const onsets = [];
let ended = 0;
assert.ok(audio.play(chord, {
  mode: 'up',
  onNote: (m, ix) => onsets.push([m, ix]),
  onEnd: () => ended++
}));
assert.equal(onsets.length, 0, 'Visual markers must wait for audible playback');
assert.deepEqual(voices.map(v => v.buffer), [...strings].reverse());
advance(120);
assert.deepEqual(onsets, chord.map((m, i) => [m, i]).reverse());
advance(900);
assert.equal(ended, 1);
voices.length = 0;
audio.play([-1, null, 40, 47], { mode: 'together' });
assert.equal(voices.length, 2);
close(voices[0].startAt, voices[1].startAt);
audio.play([40, 47, 52], { step: .23, onEnd: () => ended++ });
advance(500);
close(voices.at(-1).startAt - voices.at(-3).startAt, .46);
audio.stop();
advance(500);
assert.equal(ended, 1, 'Cancelled preview must not signal natural end');
assert.equal(callbacks.size, 0);

voices.length = 0;
const markers = [];
audio.startRhythm({
  bpm: 120, beats: 3, unit: 8, subdivision: 2,
  pattern: ['down', 'up', 'rest', 'mute', 'click', 'accent'],
  midis: chord, onStep: n => markers.push(n)
});
advance(1600);
assert.deepEqual(markers, [0, 1, 2, 3, 4, 5, 0]);
assert.deepEqual(voices.slice(0, 6).map(v => v.buffer), strings);
assert.deepEqual(voices.slice(6, 12).map(v => v.buffer), [...strings].reverse());
const epoch = voices[0].startAt;
[.25, .75, 1, 1.25, 1.5].forEach((t, i) => close(voices[[6,12,13,14,15][i]].startAt, epoch + t));
audio.stopRhythm();
advance(2000);
assert.equal(markers.length, 7);
assert.equal(callbacks.size, 0);

voices.length = 0;
audio.startRhythm({ bpm: 137, beats: 6, unit: 8, subdivision: 4, metronome: true });
advance(60000);
assert.equal(voices.length, 138, 'Includes lookahead beat at minute boundary');
voices.forEach((voice, i) => close(voice.startAt - voices[0].startAt, i * 60 / 137));
audio.pluck(64);
audio.stopRhythm();
assert.equal(voices.at(-1).stopAt, undefined);
audio.stop();
assert.ok(voices.at(-1).stopAt > 0);
assert.equal(callbacks.size, 0);
console.log('Audio tests passed. Cold six-string synthesis on this host: ' + Math.round(cold) + ' ms.');
