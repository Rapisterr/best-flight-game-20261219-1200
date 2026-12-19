// particles-weather.js — speed streaks past the canopy, wingtip vortices
// in hard turns, ring-burst confetti, damage smoke and the crash fireball.
// All screen-space, spawned from flight state, cheap and cheerful.

export function newParticleField() {
  return { streaks: [], puffs: [], sparks: [] };
}

export function stepParticles(field, plane, W, H, dt, time) {
  // Speed streaks scale with airspeed.
  if (plane.speed > 42 && Math.random() < plane.speed / 130) {
    const side = Math.random() > 0.5 ? 1 : -1;
    field.streaks.push({
      x: W / 2 + side * (W * 0.16 + Math.random() * W * 0.34),
      y: H * (0.12 + Math.random() * 0.62),
      vx: side * (260 + plane.speed * 5), life: 0.55,
    });
  }
  field.streaks = field.streaks.filter((p) => (p.life -= dt) > 0);
  for (const p of field.streaks) p.x += p.vx * dt;

  // Wingtip vortices when pulling hard, smoke when hurt.
  if (Math.abs(plane.roll) > 0.55 && plane.airborne) {
    for (const side of [-1, 1]) field.puffs.push({
      x: W / 2 + side * W * 0.185, y: H * 0.63, r: 5, life: 0.9, colour: '255,255,255', alpha: 0.35,
    });
  }
  if (plane.damage > 25 && !plane.crashed && Math.random() < 0.5) {
    field.puffs.push({ x: W / 2 + (Math.random() - 0.5) * 30, y: H * 0.52, r: 8 + Math.random() * 10,
                       life: 1.4, colour: '70,70,78', alpha: 0.4 });
  }
  field.puffs = field.puffs.filter((p) => (p.life -= dt) > 0);
  for (const p of field.puffs) { p.y -= 26 * dt; p.r += 20 * dt; }

  field.sparks = field.sparks.filter((p) => (p.life -= dt) > 0);
  for (const p of field.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; }
}

export function burstConfetti(field, W, H) {
  const colours = ['#ffc456', '#5fe3c0', '#f2762e', '#fff7e6', '#7ec8f7'];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2, v = 130 + Math.random() * 380;
    field.sparks.push({ x: W / 2, y: H * 0.42, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
                        life: 0.9 + Math.random() * 0.7, colour: colours[i % colours.length], size: 3 + Math.random() * 5 });
  }
}
export function crashFireball(field, W, H) {
  for (let i = 0; i < 130; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 420;
    field.sparks.push({ x: W / 2, y: H * 0.62, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190,
                        life: 1 + Math.random(), colour: ['#ff7a3c', '#ffc456', '#5a5a62'][i % 3], size: 4 + Math.random() * 8 });
  }
}

export function drawParticles(ctx, field) {
  ctx.lineCap = 'round';
  for (const p of field.streaks) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.5, p.life)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.045, p.y); ctx.stroke();
  }
  for (const p of field.puffs) {
    ctx.fillStyle = `rgba(${p.colour},${p.alpha * Math.min(1, p.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of field.sparks) {
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.62);
  }
  ctx.globalAlpha = 1;
}
