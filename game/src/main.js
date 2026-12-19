// main.js — Skyforge Courier boot, game loop and screen flow. Wires the
// flight model, island renderer, aircraft, HUD, missions, input, audio
// and particles into one sortie; ?shot= poses stage deterministic scenes
// for the entry screenshots (real renders of this same code).

import { newAircraft, stepFlight } from './flight-model.js';
import { PALETTES, makeCamera, projectPoint, drawSky, drawTerrain, drawSetDressing, drawRunway, drawMissionMarkers } from './renderer-3d.js';
import { drawChaseAircraft, drawCockpitFrame } from './aircraft-model.js';
import { drawHud } from './hud-instruments.js';
import { newMissionState, stepMissions, dropCargo, medalFor, formatClock } from './missions.js';
import { newControls, attachInput } from './input-controls.js';
import { newAudioEngine } from './audio-engine.js';
import { newParticleField, stepParticles, drawParticles, burstConfetti, crashFireball } from './particles-weather.js';
import { terrainHeight } from './terrain-world.js';

const canvas = document.getElementById('sky-canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const titleCard = document.getElementById('title-card');
const pauseCard = document.getElementById('pause-card');
const endCard = document.getElementById('end-card');

let plane = newAircraft();
let mission = newMissionState();
let controls = newControls();
const pollControls = attachInput(canvas, controls);
const audio = newAudioEngine();
const particles = newParticleField();
let viewMode = 'chase';
let palette = PALETTES.day;
let playing = false, paused = false, ended = false;
let time = 0, lastStamp = performance.now(), stallHornAt = 0;

function resetSortie() {
  plane = newAircraft();
  mission = newMissionState();
  viewMode = 'chase'; palette = PALETTES.day;
  ended = false; paused = false;
  endCard.hidden = true; pauseCard.hidden = true;
}
function startSortie() {
  resetSortie();
  titleCard.hidden = true;
  playing = true;
  audio.unlock();
}
document.getElementById('takeoff-button').addEventListener('click', startSortie);
document.getElementById('again-button').addEventListener('click', startSortie);

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'ring') { audio.ringChime(); burstConfetti(particles, W, H); }
    if (event.type === 'cargo-landed') audio.cargoThud();
    if (event.type === 'crashed') { audio.crashCrunch(); crashFireball(particles, W, H); showEnd(); }
    if (event.type === 'finished') { audio.fanfare(); burstConfetti(particles, W, H); showEnd(); }
  }
}
function showEnd() {
  if (ended) return;
  ended = true;
  document.getElementById('end-title').textContent =
    plane.crashed ? 'DOWN IN THE DIRT' : `${mission.landingGrade} · ${medalFor(mission.score)}`;
  document.getElementById('end-detail').textContent = plane.crashed
    ? `The courier plane is bent but the pilot walks away. Score ${mission.score} in ${formatClock(mission.elapsed)}.`
    : `Rings ${mission.ringsHit}/8 · cargo ${mission.cargoScore} pts · fuel left ${Math.round(plane.fuel)}% · hull ${100 - Math.round(plane.damage)}% · time ${formatClock(mission.elapsed)} · SCORE ${mission.score}`;
  setTimeout(() => { endCard.hidden = false; }, plane.crashed ? 1400 : 700);
}

function drawScene() {
  const cam = makeCamera(plane, viewMode);
  drawSky(ctx, W, H, cam, palette, time);
  drawTerrain(ctx, W, H, cam, palette, time);
  drawRunway(ctx, W, H, cam, palette, time);
  drawSetDressing(ctx, W, H, cam, palette, time);
  drawMissionMarkers(ctx, W, H, cam, mission, time);
  // Aircraft shadow on the ground below — the landing aid every pilot uses.
  const groundY = Math.max(0, terrainHeight(plane.x, plane.z));
  const shadow = projectPoint(cam, W, H, plane.x, groundY + 0.6, plane.z);
  if (shadow && plane.y - groundY < 260) {
    const fade = 1 - (plane.y - groundY) / 260;
    ctx.fillStyle = `rgba(10,30,20,${0.34 * fade})`;
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, 30 * shadow.scale * 2.2, 8 * shadow.scale * 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (viewMode === 'cockpit') drawCockpitFrame(ctx, W, H, plane, time);
  else drawChaseAircraft(ctx, W, H, plane, time);
  drawParticles(ctx, particles);
  drawHud(ctx, W, H, plane, mission, viewMode, time);
}

function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  time += dt;
  pollControls();
  if (controls.pausePressed) { paused = !paused; pauseCard.hidden = !paused; controls.pausePressed = false; }
  if (controls.resetPressed) { controls.resetPressed = false; if (playing) resetSortie(); }
  if (controls.cameraPressed) {
    controls.cameraPressed = false;
    viewMode = viewMode === 'chase' ? 'cockpit' : 'chase';
  }
  if (playing && !paused) {
    if (controls.dropPressed) { controls.dropPressed = false; dropCargo(mission, plane); }
    if (!shotPose) {
      stepFlight(plane, controls, dt);
      const events = [];
      stepMissions(mission, plane, events, dt);
      handleEvents(events);
    }
    stepParticles(particles, plane, W, H, dt, time);
    audio.update(plane);
    if (plane.buffet > 0.4 && time - stallHornAt > 0.9) { stallHornAt = time; audio.stallHorn(); }
  }
  drawScene();
  requestAnimationFrame(frame);
}

// ---- Screenshot staging: ?shot=cover|cockpit|dusk|landing ----------------
// Poses the real game mid-sortie so screenshots show a complete flight:
// chase view over the coast with ring and runway ahead, lit cockpit gauges,
// dusk cargo run over the harbour, and a golden-hour final approach.
const shotPose = new URLSearchParams(location.search).get('shot');
function stageShot(name) {
  titleCard.hidden = true;
  playing = true;
  mission.elapsed = 96;
  if (name === 'cover') {
    Object.assign(plane, { x: -270, y: 112, z: 95, heading: 1.66, pitch: 0.05, roll: -0.16,
      speed: 68, throttle: 0.78, verticalSpeed: 3.6, fuel: 82, airborne: true });
    mission.ringIndex = 0; mission.ringsHit = 0; mission.score = 0;
    mission.message = 'Thread ring 1 of 8 — follow the gold beacon!';
    mission.messageUntil = 999;
  } else if (name === 'cockpit') {
    viewMode = 'cockpit';
    Object.assign(plane, { x: 500, y: 185, z: -415, heading: 2.08, pitch: 0.02, roll: 0.12,
      speed: 66, throttle: 0.72, verticalSpeed: 2.4, fuel: 74, airborne: true });
    mission.ringIndex = 2; mission.ringsHit = 2; mission.score = 800;
    mission.message = 'Ring 2 threaded! Next beacon lit.';
    mission.messageUntil = 999;
  } else if (name === 'dusk') {
    palette = PALETTES.dusk;
    Object.assign(plane, { x: 560, y: 168, z: -325, heading: 2.03, pitch: -0.01, roll: 0.16,
      speed: 58, throttle: 0.62, verticalSpeed: -1.8, fuel: 63, airborne: true });
    mission.stage = 'cargo'; mission.ringsHit = 8; mission.ringIndex = 8; mission.score = 3200;
    mission.cargoLoaded = false; mission.cargoDropped = true;
    mission.crate = { x: 875, y: 108, z: -475, vx: 0, vz: 0, vy: -6, spin: 0.4, landed: false };
    mission.message = 'Cargo away! Watch it fall…';
    mission.messageUntil = 999;
  } else if (name === 'landing') {
    palette = PALETTES.dusk;
    Object.assign(plane, { x: -470, y: 70, z: 4, heading: Math.PI / 2, pitch: -0.04, roll: 0.04,
      speed: 41, throttle: 0.34, verticalSpeed: -3.1, fuel: 58, airborne: true });
    mission.stage = 'landing'; mission.ringsHit = 8; mission.ringIndex = 8; mission.score = 4150;
    mission.message = 'Bullseye drop! Now bring her home to Runway 09.';
    mission.messageUntil = 999;
  }
}
if (shotPose) stageShot(shotPose);
requestAnimationFrame(frame);
