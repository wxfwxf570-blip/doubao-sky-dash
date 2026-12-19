// world.js — the valley 豆包 flies over: terrain height, the ring course,
// clouds, trees and the home runway. Pure data + maths, no drawing here,
// so the renderer and the flight model agree on where the ground is.

export const WORLD = {
  valleyHalfWidth: 260,   // metres from centre line to the mountain walls
  ringCount: 14,          // golden rings on the course before the runway
  ringRadius: 16,         // metres; generous, this is a joyride not an exam
  courseLength: 5200,     // metres from take-off to the runway threshold
};

// Deterministic pseudo-random from an integer seed, so every flight (and
// every screenshot) sees the same valley.
export function seededRandom(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Rolling green hills in the middle, rising to rocky walls at the edges,
// with a river carved along a lazy S-curve. Returns metres above sea level.
export function terrainHeight(x, z) {
  const hills =
    14 * Math.sin(z * 0.004 + 1.7) +
    9 * Math.sin(x * 0.011 + z * 0.0021) +
    5 * Math.cos((x - z) * 0.006);
  const edge = Math.max(0, Math.abs(x) - 185) / 175;
  const mountains = edge * edge * 78;
  const riverCentre = 55 * Math.sin(z * 0.0016);
  const riverDip = -7 * Math.exp(-((x - riverCentre) ** 2) / 900);
  return 26 + hills + mountains + riverDip;
}

export function riverCentreX(z) {
  return 55 * Math.sin(z * 0.0016);
}

// The course: rings weave left/right and climb/dive so the pilot has to
// actually fly, finishing lined up with the runway for the landing.
export function buildRingCourse() {
  const rand = seededRandom(20261219);
  const rings = [];
  for (let i = 0; i < WORLD.ringCount; i++) {
    const t = i / (WORLD.ringCount - 1);
    const z = 420 + t * (WORLD.courseLength - 900);
    const sway = Math.sin(i * 1.35) * 95 * (1 - t * 0.55);
    const x = sway + (rand() - 0.5) * 36;
    const y = 95 + Math.sin(i * 0.9 + 0.6) * 42 + rand() * 18;
    rings.push({ x, y, z, radius: WORLD.ringRadius, passed: false, missed: false });
  }
  return rings;
}

export const RUNWAY = {
  x: 0,
  zStart: WORLD.courseLength,
  length: 620,
  width: 34,
  elevation: 30,
};

export function buildClouds() {
  const rand = seededRandom(777);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (rand() - 0.5) * 900,
      y: 150 + rand() * 130,
      z: rand() * (WORLD.courseLength + 1600) - 300,
      scale: 0.7 + rand() * 1.5,
      drift: 0.6 + rand() * 1.4,
    });
  }
  return clouds;
}

export function buildTrees() {
  const rand = seededRandom(4242);
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const z = rand() * (WORLD.courseLength + 900);
    let x = (rand() - 0.5) * 430;
    if (Math.abs(x - riverCentreX(z)) < 26) x += x < 0 ? -34 : 34;
    trees.push({ x, z, size: 0.75 + rand() * 0.9, hue: rand() });
  }
  return trees.sort((a, b) => b.z - a.z);
}

export function buildVillage() {
  const rand = seededRandom(99);
  const houses = [];
  for (let i = 0; i < 26; i++) {
    const z = 1500 + rand() * 900;
    const side = i % 2 === 0 ? -1 : 1;
    houses.push({
      x: riverCentreX(z) + side * (52 + rand() * 46),
      z,
      w: 12 + rand() * 8,
      h: 7 + rand() * 5,
      roof: rand(),
    });
  }
  return houses;
}
