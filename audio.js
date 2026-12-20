// Pixel Press • mono PCM for both Web Audio and the video encoder.
// The same timing and seed produce the same take on every playback.
(typeof window === 'undefined' ? globalThis : window).pressAudio =
function pressAudio(seconds, count, sampleRate = 44100) {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const cycle = (seconds - 2) / count;
  const tau = 2 * Math.PI;
  const {sin, exp, min, max} = Math;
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

  function piston(at, duration, up) {
    const air = noiseBand(750, up ? 4200 : 2800);
    const rumble = noiseBand(70, 510);
    let phase = 0;
    mix(at, duration, (t, u) => {
      const speed = sin(Math.PI * u);
      phase += tau * (91 + 32 * speed + 28 * (up ? u : 1 - u)) / sampleRate;
      const motor = sin(phase) + 0.45 * sin(2 * phase) + 0.22 * sin(4 * phase);
      const gain = speed * (up ? 1.1 - u : 0.55 + u);
      return gain * (0.055 * motor + 0.15 * air() + 0.68 * rumble());
    });
  }

  function hit(at, volume, pitch) {
    const snap = noiseBand(430, 3900);
    mix(at, 0.4 / pitch, t => {
      t *= pitch;
      const p = tau * (69 * t + 3.2 * (1 - exp(-38 * t)));
      const thud = sin(p) + 0.52 * sin(2 * p) + 0.23 * sin(3 * p);
      const click = 0.8 * snap() + 0.16 * sin(tau * 525 * t);
      return volume * (1 - exp(-1300 * t)) *
        (0.61 * thud * exp(-17 * t) + click * exp(-79 * t));
    });
  }

  // A bubble gets higher as it shrinks. Small bubbles pop more quickly.
  function bubble(at, hz, volume) {
    const duration = min(0.17, 66 / hz);
    mix(at, duration, (t, u) => {
      const p = tau * hz * t * (0.76 + 0.87 * u);
      return volume * (1 - exp(-65 * u)) * exp(-5.6 * u) *
        (sin(p) + 0.21 * sin(2 * p));
    });
  }

  for (let level = 0; level < count; level++) {
    const at = u => (level + u) * cycle;
    const amount = level / max(count - 1, 1);
    hit(at(0.115), 0.16, 3.3);
    piston(at(0.12), 0.28 * cycle, false);
    hit(at(0.4), 1, 1.08 - amount * 0.12);
    bubble(at(0.4) + 0.021, 245 + 75 * amount, 0.29);

    const foam = noiseBand(280, 2200);
    mix(at(0.4), 0.16 * cycle, (t, u) =>
      foam() * sin(Math.PI * u) * (0.18 + 0.06 * sin(104 * t)));
    const pops = 2 + level * 3;
    for (let i = 0; i < pops; i++) {
      const u = (i + random()) / pops;
      bubble(at(0.415 + 0.13 * u), 345 + 600 * random() + 130 * u,
        (0.11 + 0.08 * random()) / (1 + amount));
    }

    piston(at(0.56), 0.25 * cycle, true);
    bubble(at(0.58), 325 + 60 * random(), 0.21);
    bubble(at(0.61), 520 + 100 * random(), 0.14);
    hit(at(0.81), 0.25, 1.95);
    bubble(at(0.834), 430 + 180 * amount, 0.17);
    bubble(at(0.881), 710 + 200 * amount, 0.09);
  }

  // A glassy arpeggio as the camera moves overhead.
  [523.25, 659.26, 783.99, 1174.66, 1567.98, 2093].forEach((hz, i) => {
    mix(seconds - 2 + i * 0.1, 1.43, (t, u) => {
      const p = tau * hz * t;
      const tone = sin(p) + 0.36 * sin(p * 1.006) + 0.2 * sin(p * 2.71) * exp(-17 * t);
      return 0.113 * (1 - i * 0.086) * (1 - exp(-280 * t)) *
        exp(-4.3 * t) * (1 - u) * tone;
    });
  });

  // Short room reflections, soft limiting, and a clean tail for looping.
  const d1 = Math.round(0.019 * sampleRate);
  const d2 = Math.round(0.037 * sampleRate);
  const d3 = Math.round(0.061 * sampleRate);
  for (let i = 0; i < out.length; i++) {
    if (i >= d3) out[i] += 0.10 * out[i - d1] - 0.09 * out[i - d2] + 0.06 * out[i - d3];
    out[i] = 0.84 * Math.tanh(2.42 * out[i]) * min(1, (out.length - 1 - i) / (0.04 * sampleRate));
  }
  return out;
};
