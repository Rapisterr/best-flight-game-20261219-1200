// hud-instruments.js — everything the pilot reads: compass tape across the
// top, big speed and altitude tapes, a six-pack of round gauges (airspeed,
// artificial horizon, altimeter, heading, vertical speed, fuel), throttle
// quadrant, mission banner, objective arrow and island minimap. Lit amber
// on dark glass so it reads at a glance, even shrunk to a contact sheet.

import { headingDegrees, altitudeFeet, speedKnots, clamp, STALL_SPEED } from './flight-model.js';
import { activeObjective, formatClock } from './missions.js';
import { RUNWAY, HARBOUR, TOWN } from './terrain-world.js';

const AMBER = '#ffc456', TEAL = '#5fe3c0', PAPER = '#fff7e6', RED = '#ff5a4e';

export function drawHud(ctx, W, H, plane, mission, viewMode, time) {
  drawCompassTape(ctx, W, plane);
  drawSpeedTape(ctx, H, plane);
  drawAltitudeTape(ctx, W, H, plane);
  drawMissionBanner(ctx, W, plane, mission);
  drawMinimap(ctx, W, plane, mission, time);
  drawObjectiveArrow(ctx, W, H, plane, mission);
  if (viewMode === 'cockpit') drawSixPack(ctx, W, H, plane, time);
  else drawChasePanel(ctx, W, H, plane, mission, time);
  if (plane.buffet > 0.25 && Math.floor(time * 3) % 2 === 0) {
    ctx.fillStyle = RED; ctx.font = `bold ${Math.round(H * 0.045)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — NOSE DOWN, POWER ON', W / 2, H * 0.20);
  }
  if (plane.fuel < 18 && Math.floor(time * 2) % 2 === 0) {
    ctx.fillStyle = AMBER; ctx.font = `bold ${Math.round(H * 0.032)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — LAND AT RUNWAY 09 TO REFUEL', W / 2, H * 0.255);
  }
}

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,28,42,.78)';
  ctx.strokeStyle = 'rgba(255,196,86,.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function drawCompassTape(ctx, W, plane) {
  const w = Math.min(560, W * 0.46), x = W / 2 - w / 2, y = 14, h = 46;
  panelBox(ctx, x, y, w, h);
  const heading = headingDegrees(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 9); ctx.clip();
  ctx.textAlign = 'center';
  for (let deg = Math.floor((heading - 70) / 10) * 10; deg <= heading + 70; deg += 10) {
    const norm = ((deg % 360) + 360) % 360;
    const px = W / 2 + (deg - heading) * (w / 140);
    const cardinal = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[norm];
    ctx.fillStyle = cardinal ? AMBER : 'rgba(255,247,230,.75)';
    ctx.font = `bold ${cardinal ? 21 : 15}px Trebuchet MS, sans-serif`;
    ctx.fillText(cardinal || String(norm / 10).padStart(2, '0'), px, y + 30);
    ctx.fillRect(px - 1, y + 36, 2, 7);
  }
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, y + h + 2); ctx.lineTo(W / 2 + 9, y + h + 2); ctx.lineTo(W / 2, y + h - 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAPER; ctx.font = 'bold 17px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, W / 2, y + h + 24);
}

function tape(ctx, x, y, h, value, step, unit, label, dangerBelow = null) {
  panelBox(ctx, x, y, 92, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 86, h - 6, 9); ctx.clip();
  ctx.textAlign = 'center';
  const pxPerUnit = h / (step * 6);
  for (let v = Math.floor((value - step * 3.4) / step) * step; v <= value + step * 3.4; v += step) {
    if (v < 0) continue;
    const py = y + h / 2 - (v - value) * pxPerUnit;
    ctx.fillStyle = dangerBelow !== null && v < dangerBelow ? RED : 'rgba(255,247,230,.8)';
    ctx.font = 'bold 16px Trebuchet MS, sans-serif';
    ctx.fillText(String(v), x + 46, py + 5);
    ctx.fillRect(x + 8, py - 1, 14, 2); ctx.fillRect(x + 70, py - 1, 14, 2);
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 10, y + h / 2 - 19, 72, 38, 8); ctx.fill();
  ctx.fillStyle = '#2a1602'; ctx.font = 'bold 24px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(value), x + 46, y + h / 2 + 8);
  ctx.fillStyle = TEAL; ctx.font = 'bold 14px Trebuchet MS, sans-serif';
  ctx.fillText(`${label} ${unit}`, x + 46, y - 8);
}
function drawSpeedTape(ctx, H, plane) {
  tape(ctx, 18, H * 0.30, H * 0.36, speedKnots(plane), 20, 'KT', 'SPEED', Math.round(STALL_SPEED * 1.944));
}
function drawAltitudeTape(ctx, W, H, plane) {
  tape(ctx, W - 110, H * 0.30, H * 0.36, altitudeFeet(plane), 200, 'FT', 'ALTITUDE');
}

function drawMissionBanner(ctx, W, plane, mission) {
  const stageLabel = { rings: `RING RUN · ${mission.ringsHit}/8`, cargo: 'CARGO DROP · HARBOUR',
                       landing: 'GOLDEN LANDING · RUNWAY 09', done: 'SORTIE COMPLETE' }[mission.stage];
  panelBox(ctx, 18, 14, 330, 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAL; ctx.font = 'bold 19px Trebuchet MS, sans-serif';
  ctx.fillText(stageLabel, 34, 42);
  ctx.fillStyle = PAPER; ctx.font = 'bold 17px Trebuchet MS, sans-serif';
  ctx.fillText(`SCORE ${mission.score}   ⏱ ${formatClock(mission.elapsed)}`, 34, 70);
  if (mission.elapsed < mission.messageUntil) {
    ctx.font = 'bold 20px Trebuchet MS, sans-serif';
    const tw = ctx.measureText(mission.message).width + 44;
    panelBox(ctx, W / 2 - tw / 2, 112, tw, 42);
    ctx.fillStyle = AMBER; ctx.textAlign = 'center';
    ctx.fillText(mission.message, W / 2, 140);
  }
}

function drawMinimap(ctx, W, plane, mission, time) {
  const size = 168, x = W - size - 18, y = 14;
  panelBox(ctx, x, y, size, size);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 9); ctx.clip();
  ctx.fillStyle = '#1d6f96'; ctx.fillRect(x, y, size, size);
  const toMap = (wx, wz) => [x + size / 2 + wx / 26, y + size / 2 + wz / 26];
  ctx.fillStyle = '#4d9a52';
  ctx.beginPath(); ctx.ellipse(...toMap(150, -100), size * 0.40, size * 0.44, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e6b3e';
  ctx.beginPath(); ctx.ellipse(...toMap(-780, -980), size * 0.16, size * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eed9a4';
  ctx.beginPath(); ctx.ellipse(...toMap(TOWN.x, TOWN.z), 13, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(...toMap(RUNWAY.x - 310, RUNWAY.z)); ctx.lineTo(...toMap(RUNWAY.x + 310, RUNWAY.z)); ctx.stroke();
  const objective = activeObjective(mission);
  const [ox, oy] = toMap(objective.x, objective.z);
  ctx.fillStyle = Math.floor(time * 2.5) % 2 ? AMBER : '#ffe1a3';
  ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a1602'; ctx.lineWidth = 2; ctx.stroke();
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = TEAL; ctx.font = 'bold 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('EMBER CAY', x + size / 2, y + size - 8);
}

function drawObjectiveArrow(ctx, W, H, plane, mission) {
  const objective = activeObjective(mission);
  const bearing = Math.atan2(objective.x - plane.x, objective.z - plane.z);
  let relative = bearing - plane.heading;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  const distance = Math.round(Math.hypot(objective.x - plane.x, objective.z - plane.z));
  const cx = W / 2, cy = H * 0.245;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(relative);
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PAPER; ctx.font = 'bold 16px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${distance} m`, cx, cy + 38);
}

function roundGauge(ctx, cx, cy, r, label, drawFace) {
  ctx.fillStyle = '#0d1f2c';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,196,86,.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, Math.PI * 2); ctx.stroke();
  drawFace(cx, cy, r);
  ctx.fillStyle = TEAL; ctx.font = `bold ${Math.max(11, r * 0.24)}px Trebuchet MS, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r * 0.72);
  ctx.fillStyle = 'rgba(255,255,255,.13)';
  ctx.beginPath(); ctx.ellipse(cx - r * 0.34, cy - r * 0.42, r * 0.4, r * 0.2, -0.6, 0, Math.PI * 2); ctx.fill();
}
function needle(ctx, cx, cy, r, angle, colour = AMBER) {
  ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(angle) * r * 0.18, cy + Math.cos(angle) * r * 0.18);
  ctx.lineTo(cx + Math.sin(angle) * r * 0.78, cy - Math.cos(angle) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2); ctx.fill();
}
function gaugeTicks(ctx, cx, cy, r, count, labels) {
  ctx.fillStyle = PAPER; ctx.textAlign = 'center';
  for (let i = 0; i <= count; i++) {
    const a = -Math.PI * 0.75 + (i / count) * Math.PI * 1.5;
    const x1 = cx + Math.sin(a) * r * 0.82, y1 = cy - Math.cos(a) * r * 0.82;
    const x2 = cx + Math.sin(a) * r * 0.94, y2 = cy - Math.cos(a) * r * 0.94;
    ctx.strokeStyle = 'rgba(255,247,230,.85)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (labels && labels[i] !== undefined) {
      ctx.font = `bold ${Math.max(11, r * 0.26)}px Trebuchet MS, sans-serif`;
      ctx.fillText(labels[i], cx + Math.sin(a) * r * 0.62, cy - Math.cos(a) * r * 0.62 + 5);
    }
  }
}
const gaugeAngle = (frac) => -Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;

function drawSixPack(ctx, W, H, plane, time) {
  const r = H * 0.078, cy = H * 0.898;
  const xs = [0.20, 0.32, 0.44, 0.56, 0.68, 0.80].map((f) => W * f);
  roundGauge(ctx, xs[0], cy, r, 'AIRSPEED KT', (cx, cyy, rr) => {
    gaugeTicks(ctx, cx, cyy, rr, 8, ['0', '', '60', '', '120', '', '180', '', '240']);
    ctx.strokeStyle = RED; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cyy, rr * 0.88, Math.PI * 0.75, Math.PI * 0.75 + 0.42); ctx.stroke();
    needle(ctx, cx, cyy, rr, gaugeAngle(speedKnots(plane) / 240));
  });
  roundGauge(ctx, xs[1], cy, r, 'HORIZON', (cx, cyy, rr) => {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cyy, rr - 6, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cyy); ctx.rotate(-plane.roll);
    const pitchPx = plane.pitch * rr * 1.1;
    ctx.fillStyle = '#3d8fc4'; ctx.fillRect(-rr, -rr + pitchPx, rr * 2, rr);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(-rr, pitchPx, rr * 2, rr);
    ctx.fillStyle = PAPER; ctx.fillRect(-rr, pitchPx - 1.5, rr * 2, 3);
    ctx.restore();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rr * 0.55, cyy); ctx.lineTo(cx - rr * 0.18, cyy);
    ctx.moveTo(cx + rr * 0.18, cyy); ctx.lineTo(cx + rr * 0.55, cyy);
    ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(cx, cyy, 4, 0, Math.PI * 2); ctx.fill();
  });
  roundGauge(ctx, xs[2], cy, r, 'ALTIMETER FT', (cx, cyy, rr) => {
    gaugeTicks(ctx, cx, cyy, rr, 10, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '']);
    const alt = altitudeFeet(plane);
    needle(ctx, cx, cyy, rr, gaugeAngle((alt % 1000) / 1000));
    needle(ctx, cx, cyy, rr * 0.62, gaugeAngle((alt % 10000) / 10000), TEAL);
    ctx.fillStyle = PAPER; ctx.font = `bold ${rr * 0.3}px Trebuchet MS, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(String(alt), cx, cyy - rr * 0.34);
  });
  roundGauge(ctx, xs[3], cy, r, 'HEADING', (cx, cyy, rr) => {
    const heading = headingDegrees(plane);
    ctx.fillStyle = PAPER; ctx.textAlign = 'center';
    for (const [deg, label] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) {
      const a = (deg - heading) * Math.PI / 180;
      ctx.font = `bold ${rr * 0.34}px Trebuchet MS, sans-serif`;
      ctx.fillStyle = label === 'N' ? RED : PAPER;
      ctx.fillText(label, cx + Math.sin(a) * rr * 0.66, cyy - Math.cos(a) * rr * 0.66 + 6);
    }
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.moveTo(cx - 7, cyy - rr + 8); ctx.lineTo(cx + 7, cyy - rr + 8); ctx.lineTo(cx, cyy - rr + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAPER; ctx.font = `bold ${rr * 0.3}px Trebuchet MS, sans-serif`;
    ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, cx, cyy + 7);
  });
  roundGauge(ctx, xs[4], cy, r, 'VERT SPEED', (cx, cyy, rr) => {
    gaugeTicks(ctx, cx, cyy, rr, 6, ['-2', '', '-1', '0', '1', '', '2']);
    needle(ctx, cx, cyy, rr, clamp(plane.verticalSpeed / 16, -1, 1) * Math.PI * 0.75);
  });
  roundGauge(ctx, xs[5], cy, r, 'FUEL', (cx, cyy, rr) => {
    gaugeTicks(ctx, cx, cyy, rr, 4, ['E', '¼', '½', '¾', 'F']);
    needle(ctx, cx, cyy, rr, gaugeAngle(plane.fuel / 100), plane.fuel < 18 ? RED : AMBER);
  });
  drawThrottleQuadrant(ctx, W * 0.905, cy, r, plane);
}

function drawThrottleQuadrant(ctx, cx, cy, r, plane) {
  panelBox(ctx, cx - 34, cy - r, 68, r * 2);
  ctx.fillStyle = TEAL; ctx.font = 'bold 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THR', cx, cy - r + 20);
  const trackY = cy - r + 34, trackH = r * 2 - 58;
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath(); ctx.roundRect(cx - 7, trackY, 14, trackH, 7); ctx.fill();
  ctx.fillStyle = AMBER;
  const fillH = trackH * plane.throttle;
  ctx.beginPath(); ctx.roundRect(cx - 7, trackY + trackH - fillH, 14, fillH, 7); ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath(); ctx.roundRect(cx - 20, trackY + trackH - fillH - 9, 40, 18, 8); ctx.fill();
  ctx.fillStyle = PAPER; ctx.font = 'bold 15px Trebuchet MS, sans-serif';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, cx, cy + r - 8);
}

function drawChasePanel(ctx, W, H, plane, mission, time) {
  const w = 560, h = 112, x = W / 2 - w / 2, y = H - h - 12;
  panelBox(ctx, x, y, w, h);
  const items = [
    ['SPEED', `${speedKnots(plane)} KT`],
    ['ALTITUDE', `${altitudeFeet(plane)} FT`],
    ['HEADING', `${String(Math.round(headingDegrees(plane))).padStart(3, '0')}°`],
    ['VERT', `${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * 197)} FPM`],
  ];
  items.forEach(([label, value], i) => {
    const cx = x + 78 + i * 132;
    ctx.fillStyle = TEAL; ctx.font = 'bold 14px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, cx, y + 28);
    ctx.fillStyle = PAPER; ctx.font = 'bold 27px Trebuchet MS, sans-serif';
    ctx.fillText(value, cx, y + 60);
  });
  // Fuel and hull bars along the panel foot.
  bar(ctx, x + 24, y + h - 16, 240, 11, plane.fuel / 100, plane.fuel < 18 ? RED : AMBER, 'FUEL');
  bar(ctx, x + w - 264, y + h - 16, 240, 11, 1 - plane.damage / 100, plane.damage > 55 ? RED : TEAL, 'HULL');
  drawThrottleQuadrant(ctx, x + w + 52, y + h / 2, 48, plane);
}
function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = TEAL; ctx.font = 'bold 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath(); ctx.roundRect(x + 44, y - 11, w - 44, h, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 44, y - 11, (w - 44) * clamp(frac, 0, 1), h, 5); ctx.fill();
}
