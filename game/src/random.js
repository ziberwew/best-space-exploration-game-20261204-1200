// random.js — small seeded RNG (mulberry32) + helpers. The sector layout is
// deterministic per seed so screenshots and playthroughs are reproducible;
// particles and cosmetic jitter may use Math.random freely.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // float in [min, max)
    range(min, max) { return min + next() * (max - min); },
    // integer in [min, max] inclusive
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    // pick one element of an array
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    // weighted pick from [{value, weight}]
    weighted(items) {
      let total = 0;
      for (const it of items) total += it.weight;
      let roll = next() * total;
      for (const it of items) { roll -= it.weight; if (roll <= 0) return it.value; }
      return items[items.length - 1].value;
    },
    // Fisher–Yates shuffle, in place, driven by this RNG (not by a sort
    // comparator — sort with a random comparator is biased and unstable).
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    // true with probability p (0..1)
    chance(p) { return next() < p; },
  };
}
