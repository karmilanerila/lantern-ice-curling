// Stone physics: sliding friction, handle curl, sweeping, collisions,
// hog-line and out-of-play rules, and end scoring.
"use strict";

function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, live: true, hitSomething: false, trail: [] };
}
function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
function allResting(stones) { return stones.every(s => !s.live || stoneSpeed(s) === 0); }

// Advance every live stone by dt seconds. `sweeping` applies to the stone
// currently being delivered: less friction, straighter line, brush trail.
function stepPhysics(stones, active, sweeping, dt, events) {
  for (const s of stones) {
    if (!s.live) continue;
    const sp = stoneSpeed(s);
    if (sp === 0) continue;
    const swept = sweeping && s === active;
    const decel = PHYS.friction * (swept ? PHYS.sweepFrictionMul : 1);
    // Curl: lateral acceleration from the handle, strongest as speed falls.
    const curlAcc = s.spin * PHYS.curl * clamp(320 / (sp + 90), 0.35, 1.6) *
      (swept ? PHYS.sweepCurlMul : 1);
    const px = -s.vy / sp, py = s.vx / sp;
    s.vx += px * curlAcc * dt;
    s.vy += py * curlAcc * dt;
    const ns = Math.max(0, sp - decel * dt);
    if (ns < PHYS.stopSpeed && sp < 40) { s.vx = 0; s.vy = 0; }
    else { s.vx *= ns / sp; s.vy *= ns / sp; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.4 + sp * dt * 0.004;
    if (swept) {
      s.trail.push({ x: s.x + s.vx * 0.05, y: s.y + s.vy * 0.05, life: 1 });
      if (s.trail.length > 90) s.trail.shift();
    }
    // Side boards: soft bounce so a wide stone stays readable, then dies.
    const r = SHEET.stoneR;
    if (s.y < SHEET.top + r) { s.y = SHEET.top + r; s.vy = Math.abs(s.vy) * 0.35; }
    if (s.y > SHEET.bottom - r) { s.y = SHEET.bottom - r; s.vy = -Math.abs(s.vy) * 0.35; }
    if (s.x > SHEET.right - r) { s.x = SHEET.right - r; s.vx = -Math.abs(s.vx) * 0.2; }
    if (s.x < SHEET.left + r) { s.x = SHEET.left + r; s.vx = Math.abs(s.vx) * 0.2; }
  }
  collideStones(stones, events);
  for (const s of stones) for (const t of s.trail) t.life -= dt * 0.16;
}

function collideStones(stones, events) {
  const r = SHEET.stoneR, min = r * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn >= 0) continue;
      const impulse = -(1 + PHYS.restitution) * vn / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.hitSomething = b.hitSomething = true;
      if (events) events.push({ type: "clack", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, -vn / 260) });
    }
  }
}

// After everything rests: hogged stones (never crossed the far hog line and
// touched nothing) and stones past the back line leave play.
function applyRestRules(stones) {
  const removed = [];
  for (const s of stones) {
    if (!s.live) continue;
    const hogged = s.x + SHEET.stoneR < SHEET.farHogX && !s.hitSomething && s.delivered;
    const through = s.x - SHEET.stoneR > SHEET.backX;
    if (hogged || through) { s.live = false; removed.push(s); }
  }
  return removed;
}

function inHouse(s) {
  return dist2(s.x, s.y, SHEET.teeX, SHEET.teeY) <= Math.pow(SHEET.rings[0] + SHEET.stoneR, 2);
}
// Standard scoring: only the team owning the closest stone scores, one point
// per stone closer than the opponent's best.
function scoreEnd(stones) {
  const live = stones.filter(s => s.live && inHouse(s))
    .map(s => ({ s, d: Math.sqrt(dist2(s.x, s.y, SHEET.teeX, SHEET.teeY)) }))
    .sort((a, b) => a.d - b.d);
  if (!live.length) return { team: -1, points: 0, shot: null };
  const winner = live[0].s.team;
  const oppBest = live.find(e => e.s.team !== winner);
  const limit = oppBest ? oppBest.d : Infinity;
  const points = live.filter(e => e.s.team === winner && e.d < limit).length;
  return { team: winner, points, shot: live[0].s };
}
function shotRock(stones) {
  const live = stones.filter(s => s.live && inHouse(s))
    .sort((a, b) => dist2(a.x, a.y, SHEET.teeX, SHEET.teeY) - dist2(b.x, b.y, SHEET.teeX, SHEET.teeY));
  return live[0] || null;
}
// Power that carries a stone from the hack to a target x on clean ice.
function weightForX(targetX) {
  const d = Math.max(60, targetX - SHEET.hackX);
  return Math.sqrt(2 * PHYS.friction * d) * 0.995;
}
