// renderer-3d.js — a painter's-algorithm 3D renderer on plain canvas:
// gradient sky with sun and drifting clouds, shaded heightfield island,
// glittering sea, harbour town, pine forest, runway with markings and
// approach lights, glowing mission rings and a cargo target. Day and dusk
// palettes share one style so terrain and sky always belong together.

import { terrainHeight, RUNWAY, PINE_FOREST, TOWN_HOUSES, HARBOUR_BOATS, LIGHTHOUSE, riverCentreX, fbm } from './terrain-world.js';
import { RING_COURSE, CARGO_TARGET } from './missions.js';
import { clamp } from './flight-model.js';

export const PALETTES = {
  day: {
    skyTop: '#2e7fc4', skyMid: '#79bfe8', skyLow: '#dff3fb', sun: '#fff3b0', sunGlow: 'rgba(255,240,170,.55)',
    sea: '#1d7fa8', seaDeep: '#14607f', sand: '#eed9a4', grass: '#58a34c', grassDry: '#93b95a',
    forest: '#2e6b3e', rock: '#8a7f72', snow: '#f4f8fb', haze: 'rgba(210,235,250,',
  },
  dusk: {
    skyTop: '#2c2a5e', skyMid: '#8a4a7d', skyLow: '#ff9e5e', sun: '#ffd27a', sunGlow: 'rgba(255,150,80,.6)',
    sea: '#274b73', seaDeep: '#1a3557', sand: '#d9b285', grass: '#4a7a4a', grassDry: '#7d8f52',
    forest: '#274d38', rock: '#6e5f63', snow: '#f7d9c8', haze: 'rgba(255,180,140,',
  },
};

export function makeCamera(plane, viewMode) {
  const back = viewMode === 'cockpit' ? 0 : 44;
  const up = viewMode === 'cockpit' ? 3.2 : 13;
  const cam = {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * 0.58 + 0.035, roll: plane.roll * 0.5,
  };
  cam.fwd = [Math.sin(cam.heading) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.heading) * Math.cos(cam.pitch)];
  cam.right = [Math.cos(cam.heading), 0, -Math.sin(cam.heading)];
  cam.up = [
    cam.fwd[1] * cam.right[2] - cam.fwd[2] * cam.right[1],
    cam.fwd[2] * cam.right[0] - cam.fwd[0] * cam.right[2],
    cam.fwd[0] * cam.right[1] - cam.fwd[1] * cam.right[0],
  ];
  return cam;
}

export function projectPoint(cam, W, H, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (cz < 2) return null;
  let cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  let cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
  const rx = cx * cr - cy * sr, ry = cx * sr + cy * cr;
  const focal = H * 0.92;
  return { x: W / 2 + (rx / cz) * focal, y: H * 0.46 - (ry / cz) * focal, depth: cz, scale: focal / cz };
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * factor, 0, 255);
  const g = clamp(((n >> 8) & 255) * factor, 0, 255);
  const b = clamp((n & 255) * factor, 0, 255);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function groundColour(pal, h, x, z, slope) {
  if (h < 1.5) return pal.sand;
  if (h > 330) return pal.snow;
  if (h > 245 || slope > 1.9) return pal.rock;
  const patch = fbm(x * 0.004 + 31, z * 0.004 + 17, 2);
  if (h > 130) return patch > 0.52 ? pal.forest : pal.grassDry;
  if (patch > 0.58) return pal.grassDry;
  if (patch < 0.4) return pal.forest;
  return pal.grass;
}

export function drawSky(ctx, W, H, cam, pal, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, pal.skyTop); grad.addColorStop(0.55, pal.skyMid); grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Sun fixed in the west; it slides across the canopy as you turn.
  const sunAngle = -cam.heading - 2.2;
  const sunX = W / 2 + Math.sin(sunAngle) * W * 0.85;
  const sunY = H * (pal === PALETTES.dusk ? 0.42 : 0.16) + cam.pitch * H * 0.5;
  if (Math.cos(sunAngle) > -0.25) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, pal.sunGlow); glow.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  }
  // Puffy billboard clouds drifting over the island.
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  for (let i = 0; i < 26; i++) {
    const cx = ((i * 1733) % 5200) - 2600 + Math.sin(time * 0.01 + i) * 30;
    const cz = ((i * 2917) % 5200) - 2600;
    const cy = 430 + (i % 5) * 55;
    const p = projectPoint(cam, W, H, cx, cy, cz);
    if (!p || p.depth > 4200) continue;
    const s = p.scale * 60;
    if (s < 4) continue;
    ctx.globalAlpha = clamp(1.15 - p.depth / 4200, 0.15, 0.92);
    for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.14, 0.72], [0.85, 0.16, 0.78], [0.2, -0.3, 0.66]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.5, r * s, r * s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawTerrain(ctx, W, H, cam, pal, time) {
  // Sea first: horizon band (roll-tilted) under the sky, then the quad.
  ctx.save();
  ctx.translate(W / 2, H * 0.46 + Math.tan(cam.pitch) * H * 0.92);
  ctx.rotate(cam.roll);
  ctx.fillStyle = pal.sea;
  ctx.fillRect(-W, 0, W * 2, H);
  ctx.restore();
  const seaCorners = [[-5200, -5200], [5200, -5200], [5200, 5200], [-5200, 5200]]
    .map(([x, z]) => projectPoint(cam, W, H, x, 0, z));
  ctx.fillStyle = pal.sea;
  ctx.beginPath();
  let started = false;
  for (const p of seaCorners) { if (!p) continue; if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.seaDeep; ctx.fillRect(0, H * 0.985, W, H * 0.015);

  // Heightfield grid snapped around the camera, drawn far row to near row.
  const CELL = 72, N = 34;
  const baseX = Math.round(cam.x / CELL) * CELL, baseZ = Math.round(cam.z / CELL) * CELL;
  const cells = [];
  for (let iz = -N; iz < N; iz++) for (let ix = -N; ix < N; ix++) {
    const x = baseX + ix * CELL, z = baseZ + iz * CELL;
    const h = terrainHeight(x + CELL / 2, z + CELL / 2);
    if (h < -14) continue;
    const dist = Math.hypot(x - cam.x, z - cam.z);
    if (dist > 2950) continue;
    cells.push({ x, z, h, dist });
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const cell of cells) {
    const corners = [[0, 0], [CELL, 0], [CELL, CELL], [0, CELL]].map(([ox, oz]) => {
      const wx = cell.x + ox, wz = cell.z + oz;
      return projectPoint(cam, W, H, wx, Math.max(terrainHeight(wx, wz), -1.5), wz);
    });
    if (corners.some((p) => !p)) continue;
    const slope = Math.abs(terrainHeight(cell.x + CELL, cell.z) - terrainHeight(cell.x, cell.z)) / CELL
      + Math.abs(terrainHeight(cell.x, cell.z + CELL) - terrainHeight(cell.x, cell.z)) / CELL;
    let colour = groundColour(pal, cell.h, cell.x, cell.z, slope);
    // River water where the valley floor dips near sea level.
    if (Math.abs(cell.x + CELL / 2 - riverCentreX(cell.z)) < 55 && cell.h < 60 && cell.z > -1500 && cell.z < 900) colour = pal.sea;
    const sunFace = clamp(1.12 - slope * 0.35, 0.62, 1.14);
    ctx.fillStyle = shade(colour, sunFace);
    ctx.beginPath();
    corners.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    if (cell.dist > 1500) { // distance haze
      ctx.fillStyle = pal.haze + clamp((cell.dist - 1500) / 2600, 0, 0.55) + ')';
      ctx.fill();
    }
  }
}

function drawBox(ctx, W, H, cam, item, pal) {
  const { x, z, y, w, d, tall } = item;
  const hw = w / 2, hd = d / 2;
  const base = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = base[i], [bx, bz] = base[(i + 1) % 4];
    faces.push({ pts: [[x + ax, y, z + az], [x + bx, y, z + bz], [x + bx, y + tall, z + bz], [x + ax, y + tall, z + az]], shadeF: 0.78 + i * 0.09 });
  }
  faces.push({ pts: base.map(([ax, az]) => [x + ax, y + tall, z + az]), shadeF: 1.12, roof: true });
  for (const face of faces) {
    const pts = face.pts.map(([px, py, pz]) => projectPoint(cam, W, H, px, py, pz));
    if (pts.some((p) => !p)) continue;
    ctx.fillStyle = shade(face.roof ? (item.roof > 0.5 ? '#b5563c' : '#7a4a3a') : item.colour, face.shadeF);
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
  }
  // Lit windows on the tall ones.
  if (tall > 30) {
    ctx.fillStyle = 'rgba(255,220,130,.9)';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const p = projectPoint(cam, W, H, x - hw + (c + 0.5) * w / 3, y + tall * (0.3 + r * 0.24), z - hd - 0.4);
      if (p) ctx.fillRect(p.x - p.scale * 1.6, p.y - p.scale * 2.2, p.scale * 3.2, p.scale * 4.4);
    }
  }
}

export function drawSetDressing(ctx, W, H, cam, pal, time) {
  const items = [];
  for (const tree of PINE_FOREST) items.push({ kind: 'pine', ...tree, dist: Math.hypot(tree.x - cam.x, tree.z - cam.z) });
  for (const house of TOWN_HOUSES) items.push({ kind: 'house', ...house, dist: Math.hypot(house.x - cam.x, house.z - cam.z) });
  for (const boat of HARBOUR_BOATS) items.push({ kind: 'boat', ...boat, dist: Math.hypot(boat.x - cam.x, boat.z - cam.z) });
  items.push({ kind: 'lighthouse', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, y: Math.max(2, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z)), dist: Math.hypot(LIGHTHOUSE.x - cam.x, LIGHTHOUSE.z - cam.z) });
  items.sort((a, b) => b.dist - a.dist);
  for (const item of items) {
    if (item.dist > 2600) continue;
    if (item.kind === 'pine') {
      const base = projectPoint(cam, W, H, item.x, item.y, item.z);
      const top = projectPoint(cam, W, H, item.x, item.y + item.size, item.z);
      if (!base || !top) continue;
      const wdt = Math.max(1.2, item.size * 0.34 * base.scale);
      ctx.fillStyle = item.tint > 0.5 ? '#1f5636' : '#2a6b42';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y); ctx.lineTo(base.x - wdt, base.y); ctx.lineTo(base.x + wdt, base.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y); ctx.lineTo(base.x, base.y); ctx.lineTo(base.x + wdt, base.y);
      ctx.closePath(); ctx.fill();
    } else if (item.kind === 'house') {
      drawBox(ctx, W, H, cam, item, pal);
    } else if (item.kind === 'boat') {
      const p = projectPoint(cam, W, H, item.x, 1.5, item.z);
      if (!p) continue;
      const s = item.size * p.scale;
      ctx.fillStyle = '#5b3a26';
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x + s * 0.6, p.y + s * 0.32); ctx.lineTo(p.x - s * 0.6, p.y + s * 0.32);
      ctx.closePath(); ctx.fill();
      if (item.sail) {
        ctx.fillStyle = 'rgba(255,250,238,.95)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s * 1.7); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + s * 0.85, p.y);
        ctx.closePath(); ctx.fill();
      }
    } else if (item.kind === 'lighthouse') {
      const base = projectPoint(cam, W, H, item.x, item.y, item.z);
      const top = projectPoint(cam, W, H, item.x, item.y + 62, item.z);
      if (!base || !top) continue;
      const wdt = Math.max(2, 7 * base.scale);
      for (let band = 0; band < 5; band++) {
        const y0 = base.y + (top.y - base.y) * band / 5, y1 = base.y + (top.y - base.y) * (band + 1) / 5;
        ctx.fillStyle = band % 2 ? '#f4efe4' : '#c8433a';
        ctx.fillRect(base.x - wdt * (1 - band * 0.09), y1, wdt * 2 * (1 - band * 0.09), y0 - y1);
      }
      const beam = 0.5 + 0.5 * Math.sin(time * 1.4);
      ctx.fillStyle = `rgba(255,240,170,${0.35 + beam * 0.4})`;
      ctx.beginPath(); ctx.arc(top.x, top.y - 4, Math.max(3, 6 * base.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawRunway(ctx, W, H, cam, pal, time) {
  const y = terrainHeight(RUNWAY.x, RUNWAY.z) + 0.7;
  const sin = Math.sin(RUNWAY.heading), cos = Math.cos(RUNWAY.heading);
  const pointAt = (along, across, lift = 0) => projectPoint(cam, W, H,
    RUNWAY.x + sin * along + cos * across, y + lift, RUNWAY.z + cos * along - sin * across);
  const slab = [pointAt(-RUNWAY.length / 2, -RUNWAY.width / 2), pointAt(RUNWAY.length / 2, -RUNWAY.width / 2),
                pointAt(RUNWAY.length / 2, RUNWAY.width / 2), pointAt(-RUNWAY.length / 2, RUNWAY.width / 2)];
  if (slab.some((p) => !p)) return;
  ctx.fillStyle = '#3c4148';
  ctx.beginPath(); slab.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
  // Threshold piano keys, centreline dashes, touchdown markers.
  ctx.fillStyle = '#f5f7fa';
  for (const end of [-1, 1]) for (let k = -2; k <= 2; k++) {
    const a = pointAt(end * (RUNWAY.length / 2 - 26), k * 8 - 2.4), b = pointAt(end * (RUNWAY.length / 2 - 4), k * 8 + 2.4);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (let along = -RUNWAY.length / 2 + 60; along < RUNWAY.length / 2 - 40; along += 56) {
    const a = pointAt(along, -1.6), b = pointAt(along + 30, 1.6);
    if (!a || !b) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(a.x, b.y); ctx.closePath(); ctx.fill();
  }
  // Edge lights twinkle; approach strobes chase toward the threshold.
  for (let along = -RUNWAY.length / 2; along <= RUNWAY.length / 2; along += 52) {
    for (const side of [-1, 1]) {
      const p = pointAt(along, side * (RUNWAY.width / 2 + 4), 1.2);
      if (!p) continue;
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(1.5 * p.scale, 1.2, 5), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 6; i++) {
    const lit = (Math.floor(time * 3) + i) % 6 === 0;
    const p = pointAt(-RUNWAY.length / 2 - 40 - i * 46, 0, 1.5);
    if (!p) continue;
    ctx.fillStyle = lit ? '#ffffff' : 'rgba(255,180,90,.75)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp((lit ? 3.2 : 1.8) * p.scale, 1.4, 8), 0, Math.PI * 2); ctx.fill();
  }
  // Windsock by the apron.
  const sockBase = pointAt(-120, 70, 0), sockTop = pointAt(-120, 70, 22);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = Math.max(1.5, 1.2 * sockBase.scale);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(time * 6) * 0.18;
    ctx.fillStyle = '#f2762e';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 26 * sockBase.scale, sockTop.y + (3 + flap * 10) * sockBase.scale);
    ctx.lineTo(sockTop.x, sockTop.y + 7 * sockBase.scale);
    ctx.closePath(); ctx.fill();
  }
}

export function drawMissionMarkers(ctx, W, H, cam, mission, time) {
  // Rings: gold torus for the active one, teal ghosts for the rest.
  RING_COURSE.forEach((ring, i) => {
    if (mission.stage !== 'rings' || i < mission.ringIndex) return;
    const active = i === mission.ringIndex;
    const centre = projectPoint(cam, W, H, ring.x, ring.y, ring.z);
    if (!centre) return;
    const pulse = active ? 1 + Math.sin(time * 4) * 0.045 : 1;
    const radius = ring.r * centre.scale * pulse;
    if (radius < 3) return;
    ctx.strokeStyle = active ? 'rgba(255,180,40,.28)' : 'rgba(80,220,200,.16)';
    ctx.lineWidth = Math.max(3, radius * 0.16);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = active ? '#ffb428' : 'rgba(110,230,210,.75)';
    ctx.lineWidth = Math.max(2, radius * 0.07);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2); ctx.stroke();
    // Rotating chevrons point the way through.
    if (active) {
      ctx.fillStyle = '#ffe1a3';
      for (let k = 0; k < 4; k++) {
        const a = time * 1.6 + k * Math.PI / 2;
        const cxp = centre.x + Math.cos(a) * radius, cyp = centre.y + Math.sin(a) * radius;
        ctx.beginPath(); ctx.arc(cxp, cyp, Math.max(2.5, radius * 0.07), 0, Math.PI * 2); ctx.fill();
      }
      // Light pillar so the ring reads from across the island.
      const foot = projectPoint(cam, W, H, ring.x, Math.max(0, terrainHeight(ring.x, ring.z)), ring.z);
      if (foot) {
        ctx.strokeStyle = 'rgba(255,190,70,.35)'; ctx.lineWidth = Math.max(2, radius * 0.1);
        ctx.beginPath(); ctx.moveTo(centre.x, centre.y + radius); ctx.lineTo(foot.x, foot.y); ctx.stroke();
      }
    }
  });
  // Cargo target: concentric harbour bullseye with a flag.
  if (mission.stage === 'cargo' || mission.crate) {
    const centre = projectPoint(cam, W, H, CARGO_TARGET.x, 2, CARGO_TARGET.z);
    if (centre) {
      const r = CARGO_TARGET.r * centre.scale;
      for (const [frac, colour] of [[1, 'rgba(200,60,50,.75)'], [0.66, 'rgba(255,245,230,.85)'], [0.33, 'rgba(200,60,50,.9)']]) {
        ctx.fillStyle = colour;
        ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r * frac, r * frac * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (mission.crate) {
    const crate = mission.crate;
    const p = projectPoint(cam, W, H, crate.x, crate.y, crate.z);
    if (p) {
      const s = Math.max(3, 7 * p.scale);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(crate.spin);
      ctx.fillStyle = '#a9743c'; ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 2; ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.beginPath(); ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2); ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2); ctx.stroke();
      ctx.restore();
      if (!crate.landed) { // parachute
        ctx.fillStyle = 'rgba(240,90,70,.92)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 1.5, s * 1.15, s * 0.55, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(60,40,30,.8)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(p.x - s * 1.1, p.y - s * 1.5); ctx.lineTo(p.x, p.y); ctx.moveTo(p.x + s * 1.1, p.y - s * 1.5); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
    }
  }
}
