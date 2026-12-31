// The rival skip: reads the house, calls draw / guard / takeout, and throws
// with human error. Also plans its sweeping while its stone slides.
"use strict";

function planAiShot(state, rng) {
  const stones = state.stones;
  const shot = shotRock(stones);
  const stonesLeft = MATCH.stonesPerEnd - state.thrown[1];
  const guard = stones.find(s => s.live && s.team === 0 &&
    s.x > SHEET.farHogX && s.x < SHEET.teeX - SHEET.rings[0] && Math.abs(s.y - SHEET.teeY) < 70);
  let call = "draw", targetX = SHEET.teeX, targetY = SHEET.teeY, powerMul = 1;
  if (shot && shot.team === 0) {
    // Player owns shot rock: take it out, unless a guard blocks the line.
    call = guard && rng() < 0.55 ? "draw" : "takeout";
    if (call === "takeout") {
      targetX = shot.x; targetY = shot.y; powerMul = 1.32;
    } else {
      targetY = SHEET.teeY + (shot.y < SHEET.teeY ? 74 : -74);
    }
  } else if (shot && shot.team === 1 && stonesLeft > 1 && rng() < 0.6) {
    call = "guard";
    targetX = SHEET.teeX - SHEET.rings[0] - 64;
    targetY = SHEET.teeY + (rng() - 0.5) * 60;
  } else if (shot && shot.team === 1) {
    targetY = SHEET.teeY + (rng() - 0.5) * 90;
  }
  const spin = rng() < 0.5 ? -1 : 1;
  // Aim off for the curl: start the stone wide, let the handle bring it in.
  const aimY = targetY - spin * 46;
  const angle = Math.atan2(aimY - SHEET.teeY, targetX - SHEET.hackX);
  const err = () => (rng() + rng() - 1); // triangular, -1..1
  const power = weightForX(targetX) * powerMul * (1 + err() * 0.045);
  return {
    call, spin,
    angle: angle + err() * 0.011,
    power: clamp(power, PHYS.minPower, PHYS.maxPower),
    targetX, targetY,
  };
}

// AI sweepers work when the stone is light or curling off line.
function aiWantsSweep(state) {
  const s = state.active;
  if (!s || stoneSpeed(s) === 0) return false;
  const projected = s.x + (stoneSpeed(s) * stoneSpeed(s)) / (2 * PHYS.friction);
  const wantX = state.aiPlan ? state.aiPlan.targetX : SHEET.teeX;
  if (projected < wantX - 26) return true;
  return Math.abs(s.y - SHEET.teeY) > 118 && s.x > SHEET.farHogX;
}
