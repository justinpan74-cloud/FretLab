// Self-contained Web Audio instrument. No network, AudioWorklet or sample downloads.
(function (root) {
  'use strict';

  const tones = {
    steel: { name: '钢弦木吉他', life: 3.9, pick: .147, slope: 1.09, damping: .32, stiffness: .000063, noise: .54, body: 1 },
    nylon: { name: '尼龙古典吉他', life: 3.3, pick: .248, slope: 1.46, damping: .72, stiffness: .000017, noise: .16, body: .85 },
    clean: { name: '清音电吉他', life: 4.3, pick: .165, slope: 1.29, damping: .34, stiffness: .00004, noise: .042, body: 0 },
    muted: { name: '闷音电吉他', life: .47, pick: .116, slope: 1.65, damping: .54, stiffness: .000032, noise: .1, body: 0 }
  };
  const presets = Object.entries(tones).map(([id, tone]) => ({ id, name: tone.name }));
  let ctx, master, mix, preset = 'steel', volume = .75;
  const samples = new Map();
  const rate = 44100;
  const valid = midi => Number.isInteger(midi) && midi >= 0 && midi <= 127;
  const bounded = (value, min, max, fallback) =>
    Number.isFinite(+value) ? Math.min(max, Math.max(min, +value)) : fallback;

  function noise(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return seed / 2147483648;
    };
  }

  // A damped sinusoid via the second-order recurrence. Each string mode
  // has its own tuning, phase and decay time. "life" is the time to -60 dB.
  function mode(data, hz, gain, life, phase) {
    const w = 2 * Math.PI * hz / rate;
    const r = Math.exp(-Math.log(1000) / (life * rate));
    const a = 2 * r * Math.cos(w), b = r * r;
    let prev = gain * Math.sin(phase - w) / r, y = gain * Math.sin(phase);
    const end = Math.min(data.length, Math.ceil(life * rate * 1.35));
    for (let i = 0; i < end; i++) {
      data[i] += y;
      const next = a * y - b * prev;
      prev = y;
      y = next;
    }
  }

  function stringSample(midi, tone) {
    const pitch = 440 * 2 ** ((midi - 69) / 12);
    const life = Math.min(5, tone.life * (165 / pitch) ** .14);
    const sample = ctx.createBuffer(1, Math.ceil(rate * life), rate);
    const data = sample.getChannelData(0);
    const random = noise(midi + 623);
    const position = Math.PI * (tone.pick + random() * .009);
    for (let h = 1; h <= 60; h++) {
      // A stiff string's overtones are slightly sharp. Keep the fundamental exact.
      const hz = pitch * h * Math.sqrt(1 + tone.stiffness * (h * h - 1));
      if (hz > Math.min(15800, ctx.sampleRate * .46)) break;
      let gain = Math.sin(h * position) / (Math.sin(position) * h ** tone.slope);
      if (tone.body) {
        const resonance = (center, width) => 1 / (1 + ((hz - center) / width) ** 2);
        gain *= .84 + .37 * resonance(103, 25) + .29 * resonance(207, 32) + .19 * resonance(385, 55);
      } else {
        // Partial cancellation at the pickup, followed by cabinet rolloff.
        gain *= (.35 + .85 * Math.abs(Math.sin(.53 * h))) / (1 + (hz / 3950) ** 2);
      }
      const duration = life / (1 + tone.damping * (h - 1) ** .96);
      const phase = random() * Math.min(2.6, h * .39);
      mode(data, hz, gain, duration, phase);
      if (h <= 3) mode(data, hz * 1.0016, .12 * gain, duration * .77, phase + 1.2);
    }
    // Pick noise and the short resonant knock of the soundboard.
    if (tone.body) {
      mode(data, 99, .38 * tone.body, .18, 0);
      mode(data, 202, .27 * tone.body, .14, 1.4);
      mode(data, 317, .16 * tone.body, .09, 2.4);
    }
    let pick = tone.noise, filter = 0;
    for (let i = 0; i < Math.min(data.length, 2205); i++) {
      filter += .68 * (random() - filter);
      data[i] += pick * filter;
      pick *= .9982;
    }
    const attack = tone === tones.nylon ? 195 : 84;
    let peak = .00001;
    for (let i = 0; i < attack; i++) data[i] *= i / attack;
    for (let i = 0; i < 3500; i++) data[data.length - 1 - i] *= i / 3500;
    for (let i = 0; i < data.length; i++) {
      if (data[i] > peak) peak = data[i];
      else if (-data[i] > peak) peak = -data[i];
    }
    const level = .91 / peak;
    for (let i = 0; i < data.length; i++) data[i] *= level;
    return sample;
  }

  function percussion(kind) {
    const slap = kind === 'mute';
    const buffer = ctx.createBuffer(1, slap ? 5600 : 2900, rate);
    const data = buffer.getChannelData(0);
    if (slap) {
      const random = noise(139);
      let x = 0, gain = .56;
      for (let i = 0; i < data.length; i++) {
        x += .42 * (random() - x);
        data[i] = gain * x;
        gain *= .9985;
      }
      mode(data, 138, .34, .12, 0);
      mode(data, 255, .22, .08, 0);
    } else {
      const hz = kind === 'accent' ? 1510 : 987;
      mode(data, hz, .66, .06, 0);
      mode(data, hz * 1.78, .27, .029, 0);
    }
    for (let i = 0; i < 30; i++) data[i] *= i / 30;
    return buffer;
  }

  function sampleFor(key) {
    const isNote = valid(key), id = isNote ? preset + key : key;
    let buffer = samples.get(id);
    if (buffer) samples.delete(id);
    else buffer = isNote ? stringSample(key, tones[preset]) : percussion(key);
    samples.set(id, buffer);
    if (samples.size > 36) samples.delete(samples.keys().next().value);
    return buffer;
  }

  function setVolume(value) {
    volume = bounded(value, 0, 1, volume);
    if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, .008);
  }

  function setPreset(id) {
    if (Object.prototype.hasOwnProperty.call(tones, id)) preset = id;
  }

  // Create and unlock the context in the caller's user gesture, including on iOS.
  function ready() {
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = root.AudioContext || root.webkitAudioContext;
        if (!Audio) return false;
        ctx = new Audio({ latencyHint: 'interactive' });
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.knee.value = 8;
        limiter.ratio.value = 10;
        limiter.attack.value = .003;
        limiter.release.value = .16;
        mix = ctx.createGain();
        mix.connect(limiter);
        master = ctx.createGain();
        master.gain.value = volume;
        limiter.connect(master);
        master.connect(ctx.destination);
        // Short stereo reflections add space without obscuring fast exercises.
        const room = ctx.createConvolver(), wet = ctx.createGain();
        const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * .36), ctx.sampleRate);
        const random = noise(1928);
        for (let channel = 0; channel < 2; channel++) {
          const data = impulse.getChannelData(channel);
          for (let i = Math.floor(ctx.sampleRate * .012); i < data.length; i++) {
            data[i] = random() * (1 - i / data.length) ** 5;
          }
        }
        room.buffer = impulse;
        wet.gain.value = .14;
        mix.connect(room);
        room.connect(wet);
        wet.connect(limiter);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      return true;
    } catch (_) {
      ctx = master = null;
      return false;
    }
  }

  const channel = () => ({ voices: new Set(), slots: new Map(), timer: null, generation: 0 });
  const preview = channel(), rhythm = channel(), manual = channel();

  function damp(voice, at) {
    if (!voice || at >= voice.release) return;
    voice.release = at;
    const level = voice.amp.gain;
    level.cancelScheduledValues(at);
    level.setValueAtTime(at < voice.start ? 0 : voice.level, at);
    level.linearRampToValueAtTime(0, at + .016);
    voice.source.stop(at + .018);
  }

  function strike(bus, slot, key, at, level) {
    const sample = sampleFor(key);
    if (slot != null) damp(bus.slots.get(slot), at);
    const source = ctx.createBufferSource(), amp = ctx.createGain();
    source.buffer = sample;
    amp.gain.value = level;
    source.connect(amp);
    amp.connect(mix);
    const voice = { source, amp, start: at, level, release: Infinity };
    bus.voices.add(voice);
    if (slot != null) bus.slots.set(slot, voice);
    source.onended = () => {
      bus.voices.delete(voice);
      if (bus.slots.get(slot) === voice) bus.slots.delete(slot);
      source.disconnect();
      amp.disconnect();
    };
    source.start(at);
  }

  function cancel(bus) {
    bus.generation++;
    clearTimeout(bus.timer);
    bus.timer = null;
    if (ctx) for (const voice of bus.voices) damp(voice, ctx.currentTime);
    bus.slots.clear();
  }

  function stopRhythm() { cancel(rhythm); }
  function stop() { stopRhythm(); cancel(manual); cancel(preview); }

  function pluck(midi) {
    if (!valid(midi) || !ready()) return false;
    sampleFor(midi);
    if (manual.slots.size >= 16 && !manual.slots.has(midi)) {
      const oldest = manual.slots.keys().next().value;
      damp(manual.slots.get(oldest), ctx.currentTime);
      manual.slots.delete(oldest);
    }
    strike(manual, midi, midi, ctx.currentTime, .86);
    return true;
  }

  // Schedule sound ahead on the audio clock, then update visuals at onset.
  // Derive every event from one epoch so setTimeout jitter cannot accumulate.
  function timeline(bus, interval, count, schedule, notify, tail, finish) {
    const generation = bus.generation;
    const start = ctx.currentTime + .018;
    const end = start + (count - 1) * interval + tail;
    let scheduled = 0, shown = 0;
    function tick() {
      if (generation !== bus.generation) return;
      const now = ctx.currentTime;
      // Skip stale events after a background-tab stall rather than playing a burst.
      const current = Math.max(0, Math.floor((now - start) / interval));
      scheduled = Math.max(scheduled, current);
      shown = Math.max(shown, current - 1);
      while (scheduled < count && start + scheduled * interval < now + .115) {
        schedule(scheduled, Math.max(now, start + scheduled * interval));
        scheduled++;
      }
      while (shown < count && start + shown * interval <= now) {
        notify(shown++);
        if (generation !== bus.generation) return;
      }
      if (now >= end) {
        bus.timer = null;
        finish?.();
      } else bus.timer = setTimeout(tick, 14);
    }
    tick();
  }

  function notesFor(midis) {
    return Array.from(midis || [], (midi, index) => ({ midi, index })).filter(n => valid(n.midi));
  }

  function play(midis, { mode = 'sequence', step, onNote, onEnd } = {}) {
    const notes = notesFor(midis);
    if (!notes.length || !ready()) return false;
    cancel(preview);
    if (mode === 'up') notes.reverse();
    const chord = mode === 'together', sequence = mode === 'sequence';
    const interval = bounded(step, .01, 30, sequence ? .4 : .015);
    const level = sequence ? .86 : .89 / notes.length ** .34;
    const group = i => chord ? notes : [notes[i]];
    for (const n of notes.slice(0, chord ? notes.length : 8)) sampleFor(n.midi);
    timeline(preview, interval, chord ? 1 : notes.length, (i, at) => {
      for (const n of group(i)) strike(preview, sequence ? 0 : n.index, n.midi, at, level);
    }, i => {
      for (const n of group(i)) onNote?.(n.midi, n.index);
    }, sequence ? interval : .9, onEnd);
    return true;
  }

  function startRhythm({ bpm, beats, subdivision, pattern = [], midis, metronome = false, onStep } = {}) {
    if (!ready()) return false;
    stopRhythm();
    const notes = notesFor(midis);
    const up = notes.slice().reverse();
    const div = Math.round(bounded(subdivision, 1, 16, 1));
    const count = Math.round(bounded(beats, 1, 64, 4)) * div;
    // BPM counts denominator beats (one eighth in 6/8, one quarter in 4/4).
    const interval = 60 / bounded(bpm, 10, 600, 100) / div;
    const gap = Math.min(.013, interval * .57 / Math.max(1, notes.length - 1));
    const level = .84 / Math.max(1, notes.length) ** .34;
    for (const n of notes) sampleFor(n.midi);
    timeline(rhythm, interval, Infinity, (i, at) => {
      const step = i % count, action = pattern[step];
      if (action === 'click' || action === 'accent') {
        strike(rhythm, null, action, at, action === 'accent' ? .88 : .67);
      } else if (metronome && step % div === 0) {
        strike(rhythm, null, step === 0 ? 'accent' : 'click', at, step === 0 ? .68 : .49);
      }
      if (action === 'mute') {
        for (const voice of rhythm.slots.values()) damp(voice, at);
        strike(rhythm, null, 'mute', at, .92);
      } else if (action === 'up' || action === 'down') {
        const reverse = action === 'up';
        (reverse ? up : notes).forEach((n, k) => {
          strike(rhythm, n.index, n.midi, at + k * gap, level * (reverse ? .84 : 1));
        });
      }
    }, i => onStep?.(i % count), 0);
    return true;
  }

  root.GuitarAudio = Object.freeze({ presets, setPreset, setVolume, pluck, play, stop, startRhythm, stopRhythm });
})(globalThis);
