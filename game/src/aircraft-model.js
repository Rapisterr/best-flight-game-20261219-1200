// aircraft-model.js — the courier plane herself, drawn big in chase view:
// cream-and-teal low-wing monoplane with striped wings, glass canopy,
// spinning prop blur, nav lights, flaps that answer the stick, and a
// cockpit view with nose, cowling and glareshield for instrument flying.

export function drawChaseAircraft(ctx, W, H, plane, time) {
  const cx = W / 2, cy = H * 0.60;
  const bank = plane.roll * 0.85;
  const buffetShake = plane.buffet ? Math.sin(time * 47) * plane.buffet * 5 : 0;
  ctx.save();
  ctx.translate(cx, cy + buffetShake);
  ctx.rotate(bank);
  const s = H / 720;

  // Main wing (behind fuselage), slight dihedral, teal with cream stripes.
  wing(ctx, s, -1, plane);
  wing(ctx, s, 1, plane);
  // Tailplane and fin.
  ctx.fillStyle = '#14707e';
  poly(ctx, s, [[-86, 66], [-16, 52], [16, 52], [86, 66], [70, 84], [-70, 84]]);
  ctx.fillStyle = '#f2e3c6';
  poly(ctx, s, [[-70, 76], [70, 76], [66, 84], [-66, 84]]);
  const finGrad = ctx.createLinearGradient(0, -30 * s, 0, 80 * s);
  finGrad.addColorStop(0, '#f2762e'); finGrad.addColorStop(1, '#c8433a');
  ctx.fillStyle = finGrad;
  poly(ctx, s, [[-7, 78], [-6, -6], [0, -34], [7, -4], [8, 78]]);
  ctx.fillStyle = '#fff7e6';
  ctx.font = `bold ${17 * s}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('SKY', 0, 34 * s);

  // Fuselage: tapered body with cheatline stripe and rivet shading.
  const bodyGrad = ctx.createLinearGradient(-46 * s, 0, 46 * s, 0);
  bodyGrad.addColorStop(0, '#d8c9a8');
  bodyGrad.addColorStop(0.32, '#f7ecd2'); bodyGrad.addColorStop(0.55, '#fffaf0');
  bodyGrad.addColorStop(0.8, '#e9dcc0'); bodyGrad.addColorStop(1, '#c4b28e');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -118 * s);
  ctx.bezierCurveTo(34 * s, -104 * s, 44 * s, -52 * s, 40 * s, 4 * s);
  ctx.bezierCurveTo(36 * s, 52 * s, 20 * s, 84 * s, 0, 92 * s);
  ctx.bezierCurveTo(-20 * s, 84 * s, -36 * s, 52 * s, -40 * s, 4 * s);
  ctx.bezierCurveTo(-44 * s, -52 * s, -34 * s, -104 * s, 0, -118 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,.35)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
  // Teal cheatline sweeping to the tail.
  ctx.fillStyle = '#14707e';
  poly(ctx, s, [[-41, -6], [-14, 2], [-8, 78], [-20, 80], [-34, 26]]);
  poly(ctx, s, [[41, -6], [14, 2], [8, 78], [20, 80], [34, 26]]);
  ctx.fillStyle = '#f2762e';
  poly(ctx, s, [[-41, 4], [-16, 10], [-15, 18], [-38, 14]]);
  poly(ctx, s, [[41, 4], [16, 10], [15, 18], [38, 14]]);

  // Glass canopy with pilot silhouette and sun glint.
  const glass = ctx.createLinearGradient(-26 * s, -86 * s, 26 * s, -20 * s);
  glass.addColorStop(0, '#bfe9f7'); glass.addColorStop(0.45, '#4d94b8'); glass.addColorStop(1, '#1d4e68');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -92 * s);
  ctx.bezierCurveTo(25 * s, -84 * s, 29 * s, -44 * s, 20 * s, -16 * s);
  ctx.bezierCurveTo(10 * s, -6 * s, -10 * s, -6 * s, -20 * s, -16 * s);
  ctx.bezierCurveTo(-29 * s, -44 * s, -25 * s, -84 * s, 0, -92 * s);
  ctx.fill();
  ctx.strokeStyle = '#0f3a4a'; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.fillStyle = 'rgba(30,40,55,.85)'; // pilot head + headset
  ctx.beginPath(); ctx.arc(0, -44 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-13 * s, -48 * s, 26 * s, 5 * s);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(-11 * s, -70 * s, 6 * s, 15 * s, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(15,58,74,.8)'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(0, -92 * s); ctx.lineTo(0, -14 * s); ctx.stroke();

  // Cowling, exhausts and the spinning prop disc.
  ctx.fillStyle = '#0f5a68';
  ctx.beginPath(); ctx.ellipse(0, -112 * s, 27 * s, 17 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath(); ctx.ellipse(0, -118 * s, 12 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  const propAlpha = 0.10 + plane.throttle * 0.16;
  ctx.fillStyle = `rgba(40,45,55,${propAlpha})`;
  ctx.beginPath(); ctx.ellipse(0, -120 * s, 96 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(40,45,55,${propAlpha + 0.12})`; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.ellipse(0, -120 * s, 96 * s, 15 * s, 0, 0, Math.PI * 2); ctx.stroke();
  for (let blade = 0; blade < 3; blade++) {
    const a = plane.propAngle + blade * Math.PI * 2 / 3;
    ctx.strokeStyle = 'rgba(35,38,48,.55)'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10 * s, -120 * s + Math.sin(a) * 3 * s);
    ctx.lineTo(Math.cos(a) * 92 * s, -120 * s + Math.sin(a) * 14 * s);
    ctx.stroke();
  }
  // Nav lights: port red, starboard green, tail white strobe.
  navLight(ctx, -238 * s, 30 * s, '#ff4444', s);
  navLight(ctx, 238 * s, 30 * s, '#39e07a', s);
  if (Math.floor(time * 1.6) % 2 === 0) navLight(ctx, 0, 90 * s, '#ffffff', s);
  ctx.restore();
}

function wing(ctx, s, side, plane) {
  const flap = plane.pitch * 14;
  const grad = ctx.createLinearGradient(0, -10 * s, 0, 60 * s);
  grad.addColorStop(0, '#1b8a99'); grad.addColorStop(1, '#0e5566');
  ctx.fillStyle = grad;
  poly(ctx, s, [
    [side * 26, -26], [side * 240, 16], [side * 248, 34],
    [side * 120, 52 + flap * 0.4], [side * 30, 44 + flap],
  ]);
  ctx.fillStyle = '#f7ecd2'; // cream tip + stripe
  poly(ctx, s, [[side * 196, 6], [side * 240, 16], [side * 248, 34], [side * 204, 42]]);
  ctx.fillStyle = '#f2762e';
  poly(ctx, s, [[side * 150, -2], [side * 168, 2], [side * 166, 46], [side * 148, 48]]);
  ctx.strokeStyle = 'rgba(8,45,58,.5)'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(side * 26 * s, -26 * s); ctx.lineTo(side * 240 * s, 16 * s);
  ctx.lineTo(side * 248 * s, 34 * s); ctx.lineTo(side * 30 * s, (44 + flap) * s);
  ctx.closePath(); ctx.stroke();
  // Aileron hinge line answers the roll input.
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath();
  ctx.moveTo(side * 130 * s, (30 + plane.roll * side * 8) * s);
  ctx.lineTo(side * 232 * s, (26 + plane.roll * side * 12) * s);
  ctx.stroke();
}
function poly(ctx, s, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x * s, y * s) : ctx.lineTo(x * s, y * s));
  ctx.closePath(); ctx.fill();
}
function navLight(ctx, x, y, colour, s) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 16 * s);
  glow.addColorStop(0, colour); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 16 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, 4.5 * s, 0, Math.PI * 2); ctx.fill();
}

export function drawCockpitFrame(ctx, W, H, plane, time) {
  const s = H / 720;
  // Nose and cowling low in frame, prop arc sweeping past.
  ctx.fillStyle = '#0f5a68';
  ctx.beginPath();
  ctx.moveTo(W * 0.34, H); ctx.quadraticCurveTo(W * 0.40, H * 0.70, W * 0.5, H * 0.685);
  ctx.quadraticCurveTo(W * 0.60, H * 0.70, W * 0.66, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.70, 44 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(35,38,48,${0.16 + plane.throttle * 0.2})`; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
  for (let blade = 0; blade < 3; blade++) {
    const a = plane.propAngle + blade * Math.PI * 2 / 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * 26 * s, H * 0.70 + Math.sin(a) * 9 * s);
    ctx.lineTo(W / 2 + Math.cos(a) * 330 * s, H * 0.70 + Math.sin(a) * 120 * s);
    ctx.stroke();
  }
  // Wing roots either side.
  ctx.fillStyle = '#14707e';
  poly2(ctx, [[0, H * 0.94], [W * 0.30, H * 0.82], [W * 0.34, H], [0, H]]);
  poly2(ctx, [[W, H * 0.94], [W * 0.70, H * 0.82], [W * 0.66, H], [W, H]]);
  ctx.fillStyle = '#f7ecd2';
  poly2(ctx, [[0, H * 0.94], [W * 0.07, H * 0.915], [W * 0.07, H], [0, H]]);
  poly2(ctx, [[W, H * 0.94], [W * 0.93, H * 0.915], [W * 0.93, H], [W, H]]);
  // Canopy frame pillars and top arch.
  ctx.strokeStyle = '#12303e'; ctx.lineWidth = 20 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(W * 0.015, H); ctx.quadraticCurveTo(W * 0.05, H * 0.3, W * 0.16, -10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.985, H); ctx.quadraticCurveTo(W * 0.95, H * 0.3, W * 0.84, -10); ctx.stroke();
  ctx.lineWidth = 14 * s;
  ctx.beginPath(); ctx.moveTo(W * 0.16, -6); ctx.quadraticCurveTo(W / 2, H * 0.055, W * 0.84, -6); ctx.stroke();
  // Glareshield lip over the panel (gauges live in hud-instruments).
  ctx.fillStyle = '#1a2b36';
  ctx.beginPath();
  ctx.moveTo(W * 0.06, H); ctx.lineTo(W * 0.10, H * 0.815);
  ctx.quadraticCurveTo(W / 2, H * 0.775, W * 0.90, H * 0.815);
  ctx.lineTo(W * 0.94, H); ctx.closePath(); ctx.fill();
}
function poly2(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.closePath(); ctx.fill();
}
