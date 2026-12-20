// Loop Studio • mono PCM for both Web Audio and the video encoder.
// The same timing and seed produce the same take on every playback.
import {marbleTiming} from './src/marble-timing.js';

const {sin, exp, min, max} = Math;
const tau = 2 * Math.PI;

function soundStage(seconds, count, sampleRate) {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const cycle = (seconds - 2) / count;
  let seed = 0x54fda359;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }

  function mix(at, duration, sound) {
    const start = Math.round(at * sampleRate);
    const size = Math.round(duration * sampleRate);
    const stop = min(size, out.length - start);
    for (let i = 0; i < stop; i++) {
      out[start + i] += sound(i / sampleRate, i / size);
    }
  }

  // Difference of two low passes, for air escaping a valve or a soft click.
  function noiseBand(low, high) {
    const fast = 1 - exp(-tau * high / sampleRate);
    const slow = 1 - exp(-tau * low / sampleRate);
    let a = 0, b = 0;
    return () => {
      const n = random() * 2 - 1;
      a += fast * (n - a);
      b += slow * (n - b);
      return a - b;
    };
  }

  // Short room reflections, soft limiting, and a clean tail for looping.
  function finish() {
    const d1 = Math.round(0.019 * sampleRate);
    const d2 = Math.round(0.037 * sampleRate);
    const d3 = Math.round(0.061 * sampleRate);
    for (let i = 0; i < out.length; i++) {
      if (i >= d3) out[i] += 0.10 * out[i - d1] - 0.09 * out[i - d2] + 0.06 * out[i - d3];
      out[i] = 0.78 * Math.tanh(1.47 * out[i]) * min(1, (out.length - 1 - i) / (0.04 * sampleRate));
    }
    return out;
  }
  return {cycle, random, mix, noiseBand, finish};
}

export function sandAudio(seconds, count, sampleRate = 44100, strength = .65) {
  const {random, mix, noiseBand, finish} = soundStage(seconds, 1, sampleRate);
  const cycle = seconds / count;
  for (let i = 0; i < count; i++) {
    const at = u => (i + u) * cycle;
    const cut = cycle * .56;
    const friction = noiseBand(230, 2450);
    const grit = noiseBand(1050, 4450);
    const roll = noiseBand(80, 660);
    const turns = 2.4 + 3.2 * strength + .25 * random();

    // The curl grows as the blade advances, slowing its soft rolling pulses.
    mix(at(.10), cut, (t, u) => {
      const edge = min(1, u * 13, (1 - u) * 11);
      const pressure = edge * (.55 + .45 * sin(Math.PI * u));
      const pulse = .76 + .24 * sin(tau * turns * u * (1.45 - .45 * u));
      return pressure * (.32 * friction() + .13 * grit() +
        (.38 + .47 * u) * pulse * roll());
    });

    // Short, independently damped clusters of grains coming loose.
    const grains = Math.round(28 + cut * 38);
    for (let j = 0; j < grains; j++) {
      const u = (j + random()) / grains;
      const crunch = noiseBand(480, 1900 + random() * 2000);
      const gain = (.09 + .24 * random()) * (.42 + .58 * sin(Math.PI * u));
      mix(at(.10) + cut * u, .012 + .032 * random(), (t, v) =>
        gain * crunch() * sin(Math.PI * v) * exp(-2.8 * v));
    }

    const crumble = noiseBand(120, 1460);
    const settle = noiseBand(60, 440);
    const pitch = 57 + 10 * random();
    mix(at(.79), min(.32, cycle * .20), (t, u) => {
      const thud = sin(tau * (pitch * t + .82 * (1 - exp(-53 * t))));
      return (1 - exp(-280 * t)) * (1 - u) *
        (.24 * thud * exp(-27 * t) + 1.24 * settle() * exp(-17 * t) +
         .46 * crumble() * exp(-12 * t));
    });
    const slide = noiseBand(260, 1550);
    mix(at(.77), cycle * .22, (t, u) => .14 * slide() * sin(Math.PI * u));
  }
  return finish();
}

export function pressAudio(seconds, count, sampleRate = 44100, strength = .75) {
  const {cycle, random, mix, noiseBand, finish} = soundStage(seconds, count, sampleRate);
  const pressure = min(1, max(0, (strength - .9) * 10));
  const steel = pressure * pressure * (3 - 2 * pressure);

  function piston(at, duration, up) {
    const air = noiseBand(530, up ? 2700 : 2100);
    const rumble = noiseBand(70, 510);
    let phase = 0;
    mix(at, duration, (t, u) => {
      const speed = sin(Math.PI * u);
      phase += tau * (91 + 32 * speed + 28 * (up ? u : 1 - u)) / sampleRate;
      const motor = sin(phase) + 0.45 * sin(2 * phase) + 0.22 * sin(4 * phase);
      const gain = speed * (up ? 1.1 - u : 0.55 + u);
      return gain * (0.051 * motor + 0.12 * air() + 0.61 * rumble());
    });
  }

  function hit(at, volume, pitch) {
    const snap = noiseBand(320, 2100);
    mix(at, 0.4 / pitch, t => {
      t *= pitch;
      const p = tau * (69 * t + 3.2 * (1 - exp(-38 * t)));
      const thud = sin(p) + 0.52 * sin(2 * p) + 0.23 * sin(3 * p);
      const click = 0.40 * snap() + 0.09 * sin(tau * 455 * t);
      return volume * (1 - exp(-480 * t)) *
        (0.49 * thud * exp(-17 * t) + click * exp(-79 * t));
    });
  }

  // The head meets the anvil at the bottom of the stroke. A short contact
  // transient excites the plate's inharmonic modes, then the frame rings out.
  function metalStrike(at) {
    if (!steel) return;
    const snap = noiseBand(950, 5900);
    mix(at, .32, (t, u) => {
      const p = tau * t;
      const body = .68 * sin(122 * p + 1.6 * (1 - exp(-108 * t))) * exp(-23 * t);
      const ring = .34 * sin(386 * p) * exp(-16 * t)
                 + .22 * sin(921 * p) * exp(-21 * t)
                 + .14 * sin(1664 * p) * exp(-28 * t)
                 + .08 * sin(2731 * p) * exp(-51 * t)
                 + .05 * sin(3652 * p) * exp(-70 * t);
      return steel * (1 - exp(-3500 * t)) * (1 - u * u) *
        (body + ring + .88 * snap() * exp(-142 * t));
    });
  }

  // A bubble gets higher as it shrinks. Small bubbles pop more quickly.
  function bubble(at, hz, volume) {
    const duration = min(0.17, 66 / hz);
    mix(at, duration, (t, u) => {
      const p = tau * hz * t * (0.76 + 0.87 * u);
      return volume * (1 - exp(-47 * u)) * exp(-5.6 * u) *
        (sin(p) + 0.12 * sin(2 * p));
    });
  }

  for (let level = 0; level < count; level++) {
    const at = u => (level + u) * cycle;
    const amount = level / max(count - 1, 1);
    hit(at(0.115), 0.16, 3.3);
    piston(at(0.12), 0.28 * cycle, false);
    hit(at(0.4), 1 - .38 * steel, 1.08 - amount * 0.12);
    bubble(at(0.4) + 0.021, 245 + 75 * amount, 0.29);

    const foam = noiseBand(280, 2200);
    mix(at(0.4), 0.16 * cycle, (t, u) =>
      foam() * sin(Math.PI * u) * (0.18 + 0.06 * sin(104 * t)));
    const pops = 2 + level * 3;
    for (let i = 0; i < pops; i++) {
      const u = (i + random()) / pops;
      bubble(at(0.415 + 0.13 * u), 310 + 460 * random() + 110 * u,
        (0.11 + 0.08 * random()) / (1 + amount));
    }

    piston(at(0.56), 0.25 * cycle, true);
    bubble(at(0.58), 325 + 60 * random(), 0.21);
    bubble(at(0.61), 520 + 100 * random(), 0.14);
    hit(at(0.81), 0.25, 1.95);
    bubble(at(0.834), 430 + 180 * amount, 0.17);
    bubble(at(0.881), 710 + 200 * amount, 0.09);
  }

  // Add after all bubble sounds to preserve the same seeded take at any force.
  for (let level = 0; level < count; level++) metalStrike((level + .53) * cycle);

  // A glassy arpeggio as the camera moves overhead.
  [523.25, 659.26, 783.99, 1174.66, 1567.98, 2093].forEach((hz, i) => {
    mix(seconds - 2 + i * 0.1, 1.43, (t, u) => {
      const p = tau * hz * t;
      const tone = sin(p) + 0.36 * sin(p * 1.006) + 0.2 * sin(p * 2.71) * exp(-17 * t);
      return 0.092 * (1 - i * 0.096) * (1 - exp(-160 * t)) *
        exp(-4.3 * t) * (1 - u) * tone;
    });
  });

  return finish();
}

export function pinAudio(seconds, count, sampleRate = 44100, strength = .75) {
  const {cycle, random, mix, noiseBand, finish} = soundStage(seconds, count, sampleRate);
  const lift = .74 + .26 * strength;

  // A wooden tap on release, followed by the pin's higher metallic stop.
  function pin(at, hz, gain, sheen) {
    const tick = noiseBand(660, 3650);
    mix(at, .135, (t, u) => {
      const p = tau * hz * t;
      const body = sin(p + .48 * (1 - exp(-200 * t))) * exp(-49 * t);
      const ring = sin(2.51 * p) * exp(-35 * t) + .37 * sin(3.91 * p) * exp(-64 * t);
      return gain * (1 - exp(-1350 * t)) * (1 - u * u) *
        (body + sheen * ring + .88 * tick() * exp(-250 * t));
    });
  }

  function slide(at, duration, gain) {
    const track = noiseBand(110, 570);
    const felt = noiseBand(470, 1900);
    mix(at, duration, (t, u) =>
      gain * sin(Math.PI * u) * (track() + .3 * felt() + .09 * sin(tau * (91 + 18 * u) * t)));
  }

  for (let level = 0; level < count; level++) {
    const at = u => (level + u) * cycle;
    const fine = level / max(1, count - 1);
    // Group very dense rows into audible clusters, with a rising pitch
    // tracing the sweep even on a mono phone speaker.
    const taps = max(3, Math.round(cycle * (5 + 13 * fine)));
    const gain = lift * .36 / Math.sqrt(1 + 1.75 * fine);
    slide(at(.04), cycle * .76, .25 * lift);
    for (let i = 0; i < taps; i++) {
      const x = i / (taps - 1);
      const jitter = (random() - .5) * .44 / taps;
      const onset = .05 + .57 * min(1, max(0, x + jitter));
      const hz = (235 + 142 * fine) * (1 + .9 * x) * (.96 + .08 * random());
      const volume = gain * (.76 + .24 * random());
      pin(at(onset), hz, volume, .13 + .14 * fine);
      pin(at(onset + .16 + .014 * random()), hz * 1.42, .44 * volume, .37);
    }
    pin(at(.815), 171, .24 * lift, .11);
    if (level + 1 < count) {
      slide(at(.87), .13 * cycle, .32);
      pin(at(.945), 133, .17, .13);
    }
  }

  // Let the last note ring through the light sweep and image reveal.
  [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((hz, i) => {
    mix(seconds - 2 + i * .15, 1.24, (t, u) => {
      const p = tau * hz * t;
      const tone = sin(p) + .33 * sin(1.004 * p) + .2 * sin(2.68 * p) * exp(-11 * t);
      return .098 * (1 - .085 * i) * (1 - exp(-132 * t)) * exp(-3.65 * t) * (1 - u) * tone;
    });
  });
  return finish();
}

export function orbitAudio(seconds, events, sampleRate = 44100) {
  const {mix, noiseBand, finish} = soundStage(seconds, 1, sampleRate);
  const scale = [293.66, 329.63, 369.99, 440, 493.88];
  const pitch = step => scale[step % 5] * 2 ** Math.floor(step / 5);
  const rings = (events.at(-1)?.index ?? 0) + 1;

  function chime(at, hz, gain, duration) {
    mix(at, duration, (t, u) => {
      const p = tau * hz * t;
      const tone = sin(p) + .25 * sin(p * 1.004) + .18 * sin(2 * p) * exp(-9 * t);
      return gain * (1 - exp(-480 * t)) * exp(-4.3 * u) * (1 - u) * tone;
    });
  }

  // Keep the melody in a comfortable register even with many rings.
  let previous = -1;
  for (const {time, type, index, last} of events) {
    const step = Math.floor(index * 9 / max(9, rings));
    const gain = Math.sqrt(min(1, (time - previous) / .12));
    previous = time;
    if (type === 'bounce') {
      const hz = pitch(step);
      mix(time, .23, (t, u) => {
        const p = tau * hz * t + 1.2 * (1 - exp(-100 * t));
        return gain * (1 - exp(-1100 * t)) * exp(-19 * t) * (1 - u) *
          (.23 * sin(p) + .12 * sin(p / 2) + .06 * sin(2 * p) * exp(-34 * t));
      });
      continue;
    }

    const air = noiseBand(900, 4100);
    mix(time, .32, (t, u) => .13 * gain * air() * (1 - exp(-160 * t)) * exp(-5 * u) * (1 - u));
    if (last) {
      // D major, resolving the last run on a high D.
      [0, 3, 5, 7, 8, 10].forEach((note, i) => {
        chime(time + i * .084, pitch(note), .20 - i * .019, 1.5);
      });
    } else {
      [0, 2, 5].forEach((offset, i) => {
        chime(time + i * .048, pitch(step + offset), gain * (.19 - i * .047), .56);
      });
    }
  }
  return finish();
}

export function marbleAudio(seconds, count, sampleRate = 44100, strength = .75, pattern = 'wave') {
  const {cycle, random, mix, noiseBand, finish} = soundStage(seconds, count, sampleRate);

  // A soft stretch, then a short upward pitch bend as the ball separates.
  function split(at, hz, gain) {
    const air = noiseBand(230, 1600);
    mix(at - .08, .08, (t, u) => gain * .58 * air() * sin(Math.PI * u));
    mix(at, .32, (t, u) => {
      const p = tau * hz * (1.42 * t - .034 * (1 - exp(-24 * t)));
      return gain * (1 - exp(-550 * t)) * exp(-16 * t) * (1 - u) *
        (sin(p) + .25 * sin(p * .5) + .16 * sin(2 * p));
    });
  }

  function tap(at, hz, gain, decay) {
    const contact = noiseBand(620, 4200);
    mix(at, 6 / decay, (t, u) => {
      const p = tau * hz * t;
      const body = sin(p) + .22 * sin(2.01 * p) + .12 * sin(3.92 * p) * exp(-31 * t);
      return gain * (1 - exp(-1040 * t)) * (1 - u * u) *
        (body * exp(-decay * t) + .65 * contact() * exp(-195 * t));
    });
  }

  const notes = [261.63, 329.63, 392, 523.25, 659.26, 783.99];
  for (let level = 0; level < count; level++) {
    const n = 2 ** level, events = [];
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      events.push(marbleTiming(n, x, z, strength, pattern));
    }
    // Sample one actual trajectory per audible cluster. This bounds the
    // work for 64×64 and keeps simultaneous rows from adding in phase.
    events.sort((a, b) => a.split - b.split);
    const hits = [];
    for (let i = 0; i < events.length;) {
      let end = i + 1;
      while (end < events.length && (events[end].split - events[i].split) * cycle < .044) end++;
      hits.push(events[i + Math.floor(random() * (end - i))]);
      i = end;
    }
    const gain = (.8 + .2 * strength) / Math.sqrt(hits.length);
    const at = phase => (level + phase) * cycle;
    for (const hit of hits) {
      const hz = notes[level] * (.98 + .04 * random());
      split(at(hit.split), hz * .64, .54 * gain);
      tap(at(hit.land), hz, .38 * gain, 15 + level * 2);
      tap(at(hit.land) + .014, hz * 1.5, .21 * gain, 19 + level * 2);
      tap(at(hit.rebound), hz * 2, .17 * gain * strength, 27);
    }
  }

  // Resolve the rising pattern as the original image comes into focus.
  notes.forEach((hz, i) => tap(seconds - 2 + i * .14, hz * 1.5, .095 - .008 * i, 4.7));
  return finish();
}
