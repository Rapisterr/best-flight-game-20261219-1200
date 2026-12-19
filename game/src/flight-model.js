// flight-model.js — arcade-but-honest aerodynamics: throttle against drag,
// lift against gravity, stall buffet, banked turns, fuel burn and damage.
// The pilot who manages throttle and turn discipline flies further, faster.

import { terrainHeight, isOnRunway, runwaySurfaceY } from './terrain-world.js';

export const STALL_SPEED = 26;      // m/s, below this the wing gives up
export const MAX_SPEED = 118;
export const CEILING = 950;

export function newAircraft() {
  return {
    x: -240, y: runwaySurfaceY() + 2.2, z: 0,
    heading: Math.PI / 2, pitch: 0, roll: 0,
    speed: 0, throttle: 0, verticalSpeed: 0,
    fuel: 100, damage: 0, airborne: false, crashed: false,
    landed: false, gearDown: true, propAngle: 0, buffet: 0,
  };
}

export function stepFlight(plane, controls, dt) {
  if (plane.crashed) return;
  // Throttle lever moves, engine spools toward it.
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  const enginePower = plane.fuel > 0 ? plane.throttle : 0;
  plane.fuel = Math.max(0, plane.fuel - enginePower * dt * 0.32);

  // Pitch and roll answer slower at low speed — controls need airflow.
  const authority = clamp(plane.speed / 55, 0.25, 1.15);
  plane.pitch = clamp(plane.pitch + controls.pitch * dt * 0.85 * authority, -0.62, 0.55);
  plane.roll += (controls.roll * 0.95 - plane.roll) * Math.min(1, dt * 3.2 * authority);
  if (!controls.roll) plane.roll *= Math.max(0, 1 - dt * 1.6);

  // Banked turn: heading rate grows with bank, shrinks with speed.
  plane.heading += Math.tan(plane.roll) * 9.81 / Math.max(plane.speed, 18) * dt * 2.1;
  plane.heading += controls.rudder * dt * 0.35 * authority;

  // Energy: thrust - drag - gravity along the flight path.
  const thrust = enginePower * 26;
  const drag = 0.0016 * plane.speed * plane.speed + Math.abs(plane.roll) * 2.4;
  const gravityAlongPath = Math.sin(plane.pitch) * 9.81;
  plane.speed = clamp(plane.speed + (thrust - drag - gravityAlongPath) * dt, 0, MAX_SPEED);

  // Stall: below flying speed the nose drops and the airframe buffets.
  plane.buffet = plane.airborne && plane.speed < STALL_SPEED + 6
    ? clamp((STALL_SPEED + 6 - plane.speed) / 6, 0, 1) : 0;
  if (plane.buffet > 0) plane.pitch -= plane.buffet * dt * 0.55;

  const liftFactor = clamp(plane.speed / 52, 0, 1.25);
  const climb = Math.sin(plane.pitch) * plane.speed * liftFactor
    - (plane.airborne ? Math.max(0, (STALL_SPEED - plane.speed)) * 0.55 : 0)
    - (1 - liftFactor) * (plane.airborne ? 7 : 0);
  plane.verticalSpeed += (climb - plane.verticalSpeed) * Math.min(1, dt * 2.4);

  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.y = Math.min(plane.y, CEILING);
  plane.propAngle += dt * (4 + enginePower * 55);

  // Ground contact: runway landing, rough-field scrape, or a crash.
  const groundY = terrainHeight(plane.x, plane.z);
  const floorY = (isOnRunway(plane.x, plane.z) ? runwaySurfaceY() : groundY) + 2.2;
  if (plane.y <= floorY) {
    const sinkRate = -plane.verticalSpeed;
    const onStrip = isOnRunway(plane.x, plane.z);
    if (plane.airborne && (sinkRate > 11 || Math.abs(plane.roll) > 0.75 || plane.speed > 82)) {
      plane.crashed = true; plane.y = floorY;
    } else {
      if (plane.airborne && sinkRate > 5.5) plane.damage = Math.min(100, plane.damage + (sinkRate - 5.5) * 9);
      if (plane.airborne && !onStrip && plane.speed > 34) plane.damage = Math.min(100, plane.damage + 14);
      plane.y = floorY;
      plane.verticalSpeed = 0;
      plane.pitch *= 0.6; plane.roll *= 0.5;
      plane.landed = onStrip && plane.speed < 16;
      plane.airborne = false;
      // Rolling friction; full throttle past rotation speed lifts off again.
      plane.speed = Math.max(0, plane.speed - dt * (onStrip ? 3.2 : 9));
      if (plane.speed > 44 && plane.pitch > 0.04) { plane.airborne = true; plane.landed = false; }
      if (onStrip && plane.speed < 4) { // refuel and patch up at the strip
        plane.fuel = Math.min(100, plane.fuel + dt * 14);
        plane.damage = Math.max(0, plane.damage - dt * 7);
      }
    }
  } else if (plane.y > floorY + 3) {
    plane.airborne = true; plane.landed = false;
  }
  if (plane.damage >= 100) plane.crashed = true;
}

export function headingDegrees(plane) {
  let deg = (plane.heading * 180 / Math.PI) % 360;
  if (deg < 0) deg += 360;
  return deg;
}
export function altitudeFeet(plane) { return Math.max(0, Math.round(plane.y * 3.281)); }
export function speedKnots(plane) { return Math.round(plane.speed * 1.944); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
