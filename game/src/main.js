// LANTERN ICE — match flow: turns, hammer, ends, input, sweeping, scoring.
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const rng = mulberry32(parseInt(params.get("seed") || "20261231", 10));

const state = {
  phase: "menu", paused: false, stones: [], active: null,
  end: 1, score: [0, 0], hammer: 0, turn: 0, thrown: [0, 0],
  aimAngle: 0, aimPower: weightForX(SHEET.teeX), spin: 1,
  call: "draw", callPower: weightForX(SHEET.teeX),
  callTarget: { x: SHEET.teeX, y: SHEET.teeY },
  sweeping: false, aiPlan: null, aiTimer: 0, banner: null,
  message: "", hint: "", shotStone: null, endLog: [], drag: null,
  keys: {}, sweepHeld: false, mouseHeld: false, restTimer: 0,
};

function resetMatch() {
  state.score = [0, 0]; state.end = 1; state.hammer = rng() < 0.5 ? 0 : 1;
  state.endLog = [];
  startEnd();
}
function startEnd() {
  state.stones = []; state.active = null; state.thrown = [0, 0];
  state.turn = 1 - state.hammer; // hammer throws last
  state.phase = "aim"; state.shotStone = null;
  setupAim();
  state.message = `End ${state.end} — ${TEAMS[state.hammer].name} has the hammer.`;
  state.hint = state.turn === 0
    ? "Drag back from the stone and release, or use arrow keys + Enter. Q/E handle."
    : "The rival skip steps into the hack…";
  if (state.turn === 1) state.aiTimer = 1.1;
}
function setupAim() {
  const shot = shotRock(state.stones);
  state.call = shot && shot.team !== state.turn ? "takeout" : "draw";
  updateCall();
  state.aimAngle = Math.atan2(state.callTarget.y - SHEET.teeY, state.callTarget.x - SHEET.hackX);
  state.spin = 1;
}
function updateCall() {
  const shot = shotRock(state.stones);
  if (state.call === "takeout" && shot) {
    state.callTarget = { x: shot.x, y: shot.y };
    state.callPower = weightForX(shot.x) * 1.34;
  } else if (state.call === "guard") {
    state.callTarget = { x: SHEET.teeX - SHEET.rings[0] - 58, y: SHEET.teeY };
    state.callPower = weightForX(state.callTarget.x);
  } else {
    state.call = "draw";
    state.callTarget = { x: SHEET.teeX, y: SHEET.teeY };
    state.callPower = weightForX(SHEET.teeX);
  }
  state.aimPower = clamp(state.callPower, PHYS.minPower, PHYS.maxPower);
}
function throwStone(team, angle, power, spin) {
  const s = makeStone(team, SHEET.hackX, SHEET.teeY);
  s.vx = Math.cos(angle) * power;
  s.vy = Math.sin(angle) * power;
  s.spin = spin; s.delivered = true;
  state.stones.push(s);
  state.active = s;
  state.thrown[team]++;
  state.phase = "sliding";
  state.restTimer = 0;
  state.message = team === 0
    ? `Your ${state.call} is away — sweep to bend the line!`
    : `Rival calls the ${state.aiPlan ? state.aiPlan.call : "draw"}…`;
  state.hint = team === 0 ? "Hold SPACE or mouse to sweep. Sweeping = farther + straighter." : "";
  return s;
}
function finishDelivery() {
  const removed = applyRestRules(state.stones);
  state.active = null; state.sweeping = false;
  RinkAudio.swish(false);
  const shot = shotRock(state.stones);
  state.shotStone = shot;
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (removed.length) {
    state.message = removed[0].x > SHEET.backX
      ? "Through the house — stone removed." : "Hogged! Never crossed the hog line.";
  }
  if (totalThrown >= MATCH.stonesPerEnd * 2) return finishEnd();
  state.turn = 1 - state.turn;
  state.phase = "aim";
  setupAim();
  if (state.turn === 1) {
    state.aiTimer = 1.0;
    state.message = shot
      ? `Shot rock: ${TEAMS[shot.team].name}. Rival to throw.`
      : "House is empty. Rival to throw.";
    state.hint = "";
  } else {
    const left = MATCH.stonesPerEnd - state.thrown[0];
    state.message = shot
      ? `Shot rock: ${TEAMS[shot.team].name}. Your stone — ${left} left this end.`
      : `House is open. Your stone — ${left} left this end.`;
    state.hint = "1/2/3 call the shot · Q/E handle · drag or arrows + Enter to throw.";
  }
}
function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    state.hammer = 1 - result.team; // scored-on team gets hammer
    state.endLog.push(`E${state.end}: ${TEAMS[result.team].name} +${result.points}`);
    showBanner(
      result.team === 0 ? `YOU SCORE ${result.points}` : `RIVAL SCORES ${result.points}`,
      `End ${state.end} done · YOU ${state.score[0]} — ${state.score[1]} RIVAL · hammer to ${TEAMS[state.hammer].name}`);
    RinkAudio.chime(result.team === 0 ? [659, 880, 1175] : [392, 330]);
  } else {
    state.endLog.push(`E${state.end}: blank`);
    showBanner("BLANK END", `No score · hammer stays with ${TEAMS[state.hammer].name}`);
    RinkAudio.chime([523, 523]);
  }
  state.phase = "endBanner";
  state.bannerTimer = 2.6;
}
function showBanner(title, sub) { state.banner = { title, sub, life: 1 }; }

function update(dt) {
  if (state.banner && state.phase !== "endBanner") {
    state.banner.life -= dt * 0.4;
    if (state.banner.life <= 0) state.banner = null;
  }
  if (state.phase === "endBanner") {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) {
      state.banner = null;
      if (state.end >= MATCH.ends && state.score[0] !== state.score[1]) {
        state.phase = "matchEnd";
        RinkAudio.chime(state.score[0] > state.score[1] ? [659, 880, 1175, 1568] : [440, 349]);
      } else {
        if (state.end >= MATCH.ends) showBanner("TIED — EXTRA END", "One more end decides the lanterns.");
        state.end++;
        startEnd();
      }
    }
    return;
  }
  if (state.phase === "aim" && state.turn === 1) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      state.aiPlan = planAiShot(state, rng);
      throwStone(1, state.aiPlan.angle, state.aiPlan.power, state.aiPlan.spin);
    }
  }
  if (state.phase === "aim" && state.turn === 0) {
    const k = state.keys;
    if (k.ArrowLeft) state.aimAngle -= dt * 0.16;
    if (k.ArrowRight) state.aimAngle += dt * 0.16;
    if (k.ArrowUp) state.aimPower = clamp(state.aimPower + dt * 190, PHYS.minPower, PHYS.maxPower);
    if (k.ArrowDown) state.aimPower = clamp(state.aimPower - dt * 190, PHYS.minPower, PHYS.maxPower);
    state.aimAngle = clamp(state.aimAngle, -0.24, 0.24);
  }
  if (state.phase === "sliding") {
    state.sweeping = state.turn === 0
      ? (state.sweepHeld || state.mouseHeld) && stoneSpeed(state.active) > 0
      : aiWantsSweep(state);
    RinkAudio.swish(state.sweeping);
    const events = [];
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      stepPhysics(state.stones, state.active, state.sweeping, dt / steps, events);
    }
    for (const e of events) RinkAudio.clack(e.power);
    if (allResting(state.stones)) {
      state.restTimer += dt;
      if (state.restTimer > 0.45) finishDelivery();
    } else state.restTimer = 0;
  }
}

// ---- Input ---------------------------------------------------------------
function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * VIEW.w / rect.width,
    y: (ev.clientY - rect.top) * VIEW.h / rect.height,
  };
}
canvas.addEventListener("pointerdown", ev => {
  RinkAudio.unlock();
  const p = canvasPos(ev);
  if (state.phase === "menu") { resetMatch(); return; }
  if (state.phase === "matchEnd") { resetMatch(); return; }
  state.mouseHeld = true;
  if (state.phase === "aim" && state.turn === 0) {
    // Shot-call chips.
    for (let i = 0; i < SHOT_CALLS.length; i++) {
      const x = 700 + i * 118;
      if (p.x >= x && p.x <= x + 108 && p.y >= 640 && p.y <= 668) {
        state.call = SHOT_CALLS[i].id; updateCall();
        state.aimAngle = Math.atan2(state.callTarget.y - SHEET.teeY, state.callTarget.x - SHEET.hackX);
        state.mouseHeld = false;
        return;
      }
    }
    state.drag = { startX: p.x, startY: p.y };
  }
});
canvas.addEventListener("pointermove", ev => {
  if (!state.drag || state.phase !== "aim" || state.turn !== 0) return;
  const p = canvasPos(ev);
  const pullX = state.drag.startX - p.x, pullY = state.drag.startY - p.y;
  const pull = Math.hypot(pullX, pullY);
  if (pull > 14) {
    state.aimAngle = clamp(Math.atan2(-pullY, Math.max(30, pullX)), -0.24, 0.24);
    state.aimPower = clamp(PHYS.minPower + pull * 1.55, PHYS.minPower, PHYS.maxPower);
  }
});
window.addEventListener("pointerup", () => {
  const wasDrag = state.drag;
  state.mouseHeld = false; state.drag = null;
  if (wasDrag && state.phase === "aim" && state.turn === 0 &&
      state.aimPower > PHYS.minPower + 26) {
    throwStone(0, state.aimAngle, state.aimPower, state.spin);
  }
});
window.addEventListener("keydown", ev => {
  RinkAudio.unlock();
  state.keys[ev.key] = true;
  if (ev.key === " ") { state.sweepHeld = true; ev.preventDefault(); }
  if (ev.key === "p" || ev.key === "P") state.paused = !state.paused;
  if (ev.key === "m" || ev.key === "M") {
    state.hint = RinkAudio.toggleMute() ? "Sound off (M)." : "Sound on (M).";
  }
  if (ev.key === "r" || ev.key === "R") resetMatch();
  if (state.phase === "menu" && (ev.key === "Enter" || ev.key === " ")) resetMatch();
  if (state.phase === "aim" && state.turn === 0) {
    if (ev.key === "q" || ev.key === "Q") state.spin = -1;
    if (ev.key === "e" || ev.key === "E") state.spin = 1;
    if (ev.key >= "1" && ev.key <= "3") {
      state.call = SHOT_CALLS[Number(ev.key) - 1].id; updateCall();
      state.aimAngle = Math.atan2(state.callTarget.y - SHEET.teeY, state.callTarget.x - SHEET.hackX);
    }
    if (ev.key === "Enter") throwStone(0, state.aimAngle, state.aimPower, state.spin);
  }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key)) ev.preventDefault();
});
window.addEventListener("keyup", ev => {
  state.keys[ev.key] = false;
  if (ev.key === " ") state.sweepHeld = false;
});

// ---- Screenshot scenes: real game states, set up deterministically --------
function sceneStone(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle || 0; s.delivered = true; s.hitSomething = true;
  state.stones.push(s);
  return s;
}
function brushTrail(s, fromX, bend) {
  s.trail = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    s.trail.push({
      x: fromX + (s.x - fromX) * t,
      y: s.y + Math.sin(t * Math.PI) * bend * (1 - t) + (SHEET.teeY - s.y) * (1 - t) * 0.35,
      life: 0.35 + t * 0.65,
    });
  }
}
function setupShot(name) {
  state.phase = "aim"; state.end = 3; state.score = [4, 3];
  state.hammer = 0; state.turn = 0; state.thrown = [3, 3];
  state.stones = [];
  if (name === "cover" || name === "play") {
    sceneStone(1, SHEET.teeX - 12, SHEET.teeY - 34, 0.6);       // rival near button
    sceneStone(0, SHEET.teeX + 44, SHEET.teeY + 52, -0.4);      // yours counting
    sceneStone(1, SHEET.teeX - 196, SHEET.teeY + 18, 1.1);      // rival guard
    sceneStone(0, SHEET.teeX - 88, SHEET.teeY - 96, 0.2);
    sceneStone(1, SHEET.teeX + 96, SHEET.teeY - 58, -0.9);
    const hero = sceneStone(0, 706, SHEET.teeY + 66, 0.8);      // sliding in
    hero.vx = 210; hero.vy = -26; hero.spin = 1;
    brushTrail(hero, 330, 42);
    state.active = hero; state.phase = "sliding"; state.sweeping = true;
    state.shotStone = state.stones[0];
    state.message = "End 3 — your draw is curling in. SWEEP!";
    state.hint = "Sweeping bends the line and carries the stone farther.";
  } else if (name === "aim") {
    sceneStone(1, SHEET.teeX - 8, SHEET.teeY + 10, 0.4);
    sceneStone(0, SHEET.teeX + 58, SHEET.teeY - 64, -0.7);
    sceneStone(1, SHEET.teeX - 188, SHEET.teeY - 26, 1.3);
    sceneStone(0, SHEET.teeX - 70, SHEET.teeY + 88, 0.1);
    const last = sceneStone(1, 560, SHEET.teeY - 120, 0.9);
    brushTrail(last, 300, -30);
    state.thrown = [3, 4]; state.turn = 0; state.hammer = 0;
    state.call = "takeout"; updateCall();
    state.aimAngle = Math.atan2(state.callTarget.y - SHEET.teeY, state.callTarget.x - SHEET.hackX) - 0.012;
    state.shotStone = state.stones[0];
    state.message = "Hammer stone — call the takeout, set the handle.";
    state.hint = "1/2/3 call the shot · Q/E handle · drag back and release to throw.";
  } else if (name === "end") {
    sceneStone(0, SHEET.teeX - 16, SHEET.teeY + 14, 0.5);
    sceneStone(0, SHEET.teeX + 40, SHEET.teeY - 48, -0.3);
    sceneStone(1, SHEET.teeX + 92, SHEET.teeY + 66, 1.0);
    sceneStone(1, SHEET.teeX - 120, SHEET.teeY - 70, 0.8);
    sceneStone(0, SHEET.teeX - 210, SHEET.teeY + 30, -1.2);
    const hero = sceneStone(0, SHEET.teeX - 30, SHEET.teeY - 58, 0.3);
    brushTrail(hero, 420, 36);
    state.thrown = [4, 4]; state.score = [6, 3]; state.hammer = 1;
    state.shotStone = state.stones[0];
    state.phase = "endBanner"; state.bannerTimer = 99;
    showBanner("YOU SCORE 2", "End 3 done · YOU 6 — 3 RIVAL · hammer to RIVAL SKIP");
    state.message = "Two counting stones inside the rival's best.";
    state.hint = "Closest stone scores; hammer passes to the team scored on.";
  }
}

// ---- Main loop ------------------------------------------------------------
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!state.paused && !params.get("shot")) update(dt);
  drawScene(ctx, state, ts);
  requestAnimationFrame(frame);
}
if (params.get("shot")) setupShot(params.get("shot"));
else {
  state.message = "Welcome to Lantern Ice.";
  state.hint = "Click Play, or press Enter.";
  // A dressed house behind the menu so the rink reads at a glance.
  setupShot("cover");
  state.phase = "menu";
}
requestAnimationFrame(frame);

// Headless QC hook: simulate a full match with the AI throwing for both
// sides and report the result; used by the maker's browser test.
window.__lantern = {
  state,
  simulateMatch(seed) {
    const simRng = mulberry32(seed || 7);
    const sim = { stones: [], thrown: [0, 0], active: null, aiPlan: null };
    let hammer = 0; const score = [0, 0]; let throws = 0;
    for (let end = 0; end < MATCH.ends; end++) {
      sim.stones = []; sim.thrown = [0, 0];
      let turn = 1 - hammer;
      for (let i = 0; i < MATCH.stonesPerEnd * 2; i++) {
        sim.aiPlan = planAiShot(sim, simRng);
        const s = makeStone(turn, SHEET.hackX, SHEET.teeY);
        s.vx = Math.cos(sim.aiPlan.angle) * sim.aiPlan.power;
        s.vy = Math.sin(sim.aiPlan.angle) * sim.aiPlan.power;
        s.spin = sim.aiPlan.spin; s.delivered = true;
        sim.stones.push(s); sim.active = s; sim.thrown[turn]++; throws++;
        let guard = 0;
        while (!allResting(sim.stones) && guard++ < 4000) {
          stepPhysics(sim.stones, s, aiWantsSweep(sim), 1 / 60, null);
        }
        applyRestRules(sim.stones);
        turn = 1 - turn;
      }
      const r = scoreEnd(sim.stones);
      if (r.team >= 0) { score[r.team] += r.points; hammer = 1 - r.team; }
    }
    return { score, throws, ends: MATCH.ends };
  },
};
