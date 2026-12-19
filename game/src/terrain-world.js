// terrain-world.js — the island of Ember Cay: heightfield, coast, river,
// harbour town, pine forest and Runway 09. Pure functions of (x, z), so the
// world is identical every sortie and the renderer can sample it anywhere.

export const RUNWAY = { x: 0, z: 0, heading: Math.PI / 2, length: 620, width: 46 };
export const HARBOUR = { x: 1150, z: -620 };
export const TOWN = { x: 880, z: -430 };

function hashNoise(ix, iz) {
  let n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hashNoise(ix, iz), b = hashNoise(ix + 1, iz);
  const c = hashNoise(ix, iz + 1), d = hashNoise(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
export function fbm(x, z, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * smoothNoise(x * freq, z * freq);
    amp *= 0.5; freq *= 2.1;
  }
  return sum;
}

// River centreline: a lazy S from the highlands down to the harbour.
export function riverCentreX(z) { return 420 + Math.sin(z * 0.0016) * 340; }

export function terrainHeight(x, z) {
  const dx = x + 250, dz = z + 450;
  const dist = Math.hypot(dx * 0.82, dz) / 2100;          // island falloff
  const island = Math.max(0, 1 - dist * dist);
  let h = Math.pow(island, 1.35) * 128;                    // main massif
  h += (fbm(x * 0.0011 + 7, z * 0.0011 + 3) - 0.5) * 66 * island;
  h += (fbm(x * 0.006, z * 0.006) - 0.5) * 26 * island;    // detail
  // Highland ridge in the north-west, snow-capped in the renderer.
  const ridge = Math.exp(-(((x + 780) ** 2) / 520000 + ((z + 980) ** 2) / 380000));
  h += ridge * 265;
  // Carve the river valley.
  const riverDist = Math.abs(x - riverCentreX(z));
  if (z > -1500 && z < 900) h -= Math.exp(-(riverDist * riverDist) / 9000) * Math.min(h, 120) * 0.92;
  // Flatten the airfield plateau around the runway.
  const fieldDist = Math.hypot((x - RUNWAY.x) * 0.52, (z - RUNWAY.z) * 1.5);
  const flat = Math.max(0, 1 - fieldDist / 920);
  const flatMix = Math.pow(flat, 1.15);
  h = h * (1 - flatMix) + 14 * flatMix;
  // Flatten the harbour shelf so the town sits level.
  const townDist = Math.hypot(x - TOWN.x, z - TOWN.z);
  const townFlat = Math.max(0, 1 - townDist / 520);
  h = h * (1 - townFlat * townFlat * 0.9) + 9 * townFlat * townFlat * 0.9;
  const harbourDist = Math.hypot(x - HARBOUR.x, z - HARBOUR.z);
  const harbourFlat = Math.max(0, 1 - harbourDist / 460);
  h = h * (1 - harbourFlat * harbourFlat * 0.94) + 2 * harbourFlat * harbourFlat * 0.94;
  return h - 6; // sea level is y = 0
}

export function isOnRunway(x, z) {
  const along = (x - RUNWAY.x) * Math.sin(RUNWAY.heading) + (z - RUNWAY.z) * Math.cos(RUNWAY.heading);
  const across = (x - RUNWAY.x) * Math.cos(RUNWAY.heading) - (z - RUNWAY.z) * Math.sin(RUNWAY.heading);
  return Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width / 2;
}
export function runwaySurfaceY() { return terrainHeight(RUNWAY.x, RUNWAY.z) + 0.4; }

// Deterministic scatter: pines on green slopes, houses in town, boats in harbour.
function scatter(seed, count, place) {
  const out = [];
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < count; i++) { const item = place(rand); if (item) out.push(item); }
  return out;
}
export const PINE_FOREST = scatter(1234567, 900, (rand) => {
  const x = (rand() - 0.5) * 3800, z = (rand() - 0.5) * 3800;
  const h = terrainHeight(x, z);
  if (h < 16 || h > 210 || isOnRunway(x, z)) return null;
  if (Math.hypot(x - TOWN.x, z - TOWN.z) < 300) return null;
  return { x, z, y: h, size: 13 + rand() * 15, tint: rand() };
});
const HOUSE_COLOURS = ['#f2e3c6', '#e8b4a0', '#a8c8d8', '#f5d78e', '#cfe0b8', '#e6c9d8'];
export const TOWN_HOUSES = scatter(7654321, 130, (rand) => {
  const x = TOWN.x + (rand() - 0.5) * 430, z = TOWN.z + (rand() - 0.5) * 350;
  const h = terrainHeight(x, z);
  if (h < 3) return null;
  return { x, z, y: h, w: 13 + rand() * 14, d: 12 + rand() * 13, tall: 9 + rand() * 16,
           colour: HOUSE_COLOURS[Math.floor(rand() * HOUSE_COLOURS.length)], roof: rand() };
});
export const HARBOUR_BOATS = scatter(24681357, 26, (rand) => {
  const x = HARBOUR.x + (rand() - 0.5) * 700, z = HARBOUR.z + (rand() - 0.5) * 520;
  if (terrainHeight(x, z) > -2) return null;
  return { x, z, angle: rand() * Math.PI * 2, size: 16 + rand() * 22, sail: rand() > 0.35 };
});
export const LIGHTHOUSE = { x: 1420, z: -820 };
