// Pixel Press • mono PCM for both Web Audio and the video encoder.
// The same timing and seed produce the same take on every playback.
;(function (host) {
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

host.pressAudio = function pressAudio(seconds, count, sampleRate = 44100, strength = .75) {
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
};

host.pinAudio = function pinAudio(seconds, count, sampleRate = 44100, strength = .75) {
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
};
})(typeof window === 'undefined' ? globalThis : window);
