// missions.js — the courier's day: eight sky rings, one harbour cargo drop,
// one golden landing. Each mission scores on time, smoothness and fuel left.

import { RUNWAY, HARBOUR, terrainHeight } from './terrain-world.js';

export const RING_COURSE = [
  { x: 310, y: 138, z: 40, r: 52 },
  { x: 760, y: 190, z: -260, r: 42 },
  { x: 900, y: 150, z: -640, r: 44 },
  { x: 560, y: 230, z: -920, r: 42 },
  { x: 60, y: 300, z: -1080, r: 46 },
  { x: -520, y: 340, z: -760, r: 46 },
  { x: -760, y: 260, z: -180, r: 44 },
  { x: -420, y: 170, z: 320, r: 42 },
];
export const CARGO_TARGET = { x: HARBOUR.x, z: HARBOUR.z, r: 95 };

export function newMissionState() {
  return {
    stage: 'rings',            // rings -> cargo -> landing -> done
    ringIndex: 0, ringsHit: 0,
    cargoLoaded: true, cargoDropped: false, cargoScore: 0, crate: null,
    score: 0, elapsed: 0, message: 'Thread ring 1 of 8 — follow the gold beacon!',
    messageUntil: 6, finished: false, landingGrade: '',
  };
}

export function activeObjective(mission) {
  if (mission.stage === 'rings') return RING_COURSE[mission.ringIndex];
  if (mission.stage === 'cargo') return { x: CARGO_TARGET.x, y: 40, z: CARGO_TARGET.z, r: CARGO_TARGET.r };
  return { x: RUNWAY.x + 180, y: terrainHeight(RUNWAY.x, RUNWAY.z) + 8, z: RUNWAY.z, r: 120 };
}

export function stepMissions(mission, plane, events, dt) {
  if (mission.finished) return;
  mission.elapsed += dt;
  if (mission.stage === 'rings') {
    const ring = RING_COURSE[mission.ringIndex];
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < ring.r) {
      mission.ringsHit++; mission.ringIndex++;
      mission.score += 400;
      events.push({ type: 'ring', index: mission.ringsHit });
      if (mission.ringIndex >= RING_COURSE.length) {
        mission.stage = 'cargo';
        say(mission, 'Ring course clear! Cargo aboard — drop it on the harbour target (Space).');
      } else say(mission, `Ring ${mission.ringsHit} threaded! Next beacon lit.`);
    }
  } else if (mission.stage === 'cargo') {
    if (mission.crate && !mission.crate.landed) {
      const crate = mission.crate;
      crate.vy -= 9.81 * dt;
      crate.x += crate.vx * dt; crate.z += crate.vz * dt; crate.y += crate.vy * dt;
      crate.spin += dt * 2.2;
      const ground = Math.max(0, terrainHeight(crate.x, crate.z));
      if (crate.y <= ground + 2) {
        crate.y = ground + 2; crate.landed = true;
        const miss = Math.hypot(crate.x - CARGO_TARGET.x, crate.z - CARGO_TARGET.z);
        mission.cargoScore = Math.max(0, Math.round(1200 - miss * 6));
        mission.score += mission.cargoScore;
        mission.stage = 'landing';
        events.push({ type: 'cargo-landed', miss });
        say(mission, miss < CARGO_TARGET.r
          ? `Bullseye drop, ${Math.round(miss)} m off! Now bring her home to Runway 09.`
          : `Crate down ${Math.round(miss)} m from the target. Home to Runway 09 now.`);
      }
    }
  } else if (mission.stage === 'landing') {
    if (plane.landed && plane.speed < 6) {
      const sink = Math.abs(plane.verticalSpeed);
      mission.landingGrade = plane.damage === 0 ? 'GREASED IT' : plane.damage < 30 ? 'FIRM BUT FINE' : 'ROUGH ARRIVAL';
      mission.score += 1000 + Math.round(plane.fuel * 6) - Math.round(plane.damage * 5);
      mission.stage = 'done'; mission.finished = true;
      events.push({ type: 'finished' });
      say(mission, `${mission.landingGrade} — sortie complete!`);
    }
  }
  if (plane.crashed && !mission.finished) {
    mission.finished = true; mission.landingGrade = 'CRASHED';
    events.push({ type: 'crashed' });
  }
}

export function dropCargo(mission, plane) {
  if (mission.stage !== 'cargo' || !mission.cargoLoaded || !plane.airborne) return false;
  mission.cargoLoaded = false; mission.cargoDropped = true;
  mission.crate = {
    x: plane.x, y: plane.y - 3, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.92,
    vz: Math.cos(plane.heading) * plane.speed * 0.92,
    vy: plane.verticalSpeed, spin: 0, landed: false,
  };
  say(mission, 'Cargo away! Watch it fall…');
  return true;
}

function say(mission, text) { mission.message = text; mission.messageUntil = mission.elapsed + 5; }

export function medalFor(score) {
  if (score >= 5200) return 'GOLD COURIER';
  if (score >= 4200) return 'SILVER COURIER';
  if (score >= 3000) return 'BRONZE COURIER';
  return 'ROOKIE COURIER';
}
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
