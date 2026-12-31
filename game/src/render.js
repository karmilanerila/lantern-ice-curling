// Rendering: a night rink lit by paper lanterns, seen from above.
// Ice, house, stones, brush trails, sweepers, HUD and banners.
"use strict";

const pebble = (() => {
  const rng = mulberry32(20261231), dots = [];
  for (let i = 0; i < 900; i++) dots.push({
    x: SHEET.left + rng() * (SHEET.right - SHEET.left),
    y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
    r: 0.8 + rng() * 1.8, a: 0.05 + rng() * 0.13,
  });
  return dots;
})();
const lanterns = (() => {
  const rng = mulberry32(77), list = [];
  for (let i = 0; i < 15; i++) list.push({ x: 52 + i * 84 + rng() * 18, top: i % 2 === 0, hue: rng() });
  return list;
})();

function drawScene(ctx, state, now) {
  drawBackdrop(ctx, now);
  drawIce(ctx);
  drawHouse(ctx);
  drawTrails(ctx, state);
  if (state.phase === "aim") { drawAimGuide(ctx, state); drawStone(ctx, {team:state.turn,x:SHEET.hackX,y:SHEET.teeY,angle:state.spin>0?0.5:-0.5,trail:[]}, state); }
  for (const s of state.stones) if (s.live) drawStone(ctx, s, state);
  if (state.active && stoneSpeed(state.active) > 0) drawSweepers(ctx, state, now);
  drawHud(ctx, state);
  if (state.banner) drawBanner(ctx, state);
  if (state.phase === "menu") drawMenu(ctx, state, now);
  if (state.phase === "matchEnd") drawMatchEnd(ctx, state);
  if (state.paused) drawPaused(ctx);
}

function drawBackdrop(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, "#0a1626"); g.addColorStop(0.5, "#0e2036"); g.addColorStop(1, "#081120");
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Lantern strings above and below the sheet.
  for (const side of [0, 1]) {
    const yBase = side === 0 ? 34 : VIEW.h - 30;
    ctx.strokeStyle = "rgba(255,210,140,.35)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 32) {
      const y = yBase + Math.sin(x / 150) * 7 * (side ? -1 : 1);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (const L of lanterns) {
      if ((side === 0) !== L.top) continue;
      const y = yBase + Math.sin(L.x / 150) * 7 * (side ? -1 : 1) + (side ? -16 : 16);
      const warm = L.hue < 0.55;
      const flicker = 0.9 + 0.1 * Math.sin(now / 300 + L.x);
      const rg = ctx.createRadialGradient(L.x, y, 2, L.x, y, 34);
      rg.addColorStop(0, warm ? `rgba(255,176,66,${0.5 * flicker})` : `rgba(64,224,208,${0.42 * flicker})`);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(L.x, y, 34, 0, 7); ctx.fill();
      ctx.fillStyle = warm ? "#ffc46b" : "#7fe8dc";
      ctx.beginPath(); ctx.ellipse(L.x, y, 10, 13, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(90,50,10,.55)"; ctx.lineWidth = 1;
      for (const off of [-5, 0, 5]) {
        ctx.beginPath(); ctx.ellipse(L.x, y, Math.max(2, 10 - Math.abs(off) * 1.4), 13, 0, 0, 7); ctx.stroke();
      }
    }
  }
}

function drawIce(ctx) {
  const { left, right, top, bottom } = SHEET;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 10;
  const g = ctx.createLinearGradient(left, top, right, bottom);
  g.addColorStop(0, "#dceef7"); g.addColorStop(0.45, "#c4e2f2");
  g.addColorStop(0.78, "#d8edf8"); g.addColorStop(1, "#bcdcf0");
  ctx.fillStyle = g;
  roundRect(ctx, left, top, right - left, bottom - top, 26); ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 26); ctx.clip();
  // Centre line and lane sheen.
  ctx.fillStyle = "rgba(255,255,255,.34)";
  ctx.fillRect(left, SHEET.teeY - 46, right - left, 92);
  for (const d of pebble) {
    ctx.fillStyle = `rgba(255,255,255,${d.a})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  }
  // Skate-scratch arcs for texture.
  ctx.strokeStyle = "rgba(140,180,205,.10)"; ctx.lineWidth = 1.2;
  const rng = mulberry32(4242);
  for (let i = 0; i < 26; i++) {
    const x = left + rng() * (right - left), y = top + rng() * (bottom - top);
    ctx.beginPath(); ctx.arc(x, y, 30 + rng() * 90, rng() * 3, rng() * 2 + 0.6); ctx.stroke();
  }
  ctx.restore();
  // Lines: hog lines, back line, tee line, hack.
  line(ctx, SHEET.nearHogX, top + 8, SHEET.nearHogX, bottom - 8, "#d94f4f", 5);
  line(ctx, SHEET.farHogX, top + 8, SHEET.farHogX, bottom - 8, "#d94f4f", 5);
  line(ctx, SHEET.backX, top + 8, SHEET.backX, bottom - 8, "rgba(70,110,140,.65)", 3);
  line(ctx, left + 10, SHEET.teeY, right - 10, SHEET.teeY, "rgba(70,110,140,.4)", 2);
  label(ctx, "HOG LINE", SHEET.farHogX, top + 24, "#b03a3a", 13);
  label(ctx, "BACK LINE", SHEET.backX - 4, top + 24, "#4a6e8c", 13);
  // Hack: two footholds.
  ctx.fillStyle = "#37506b";
  roundRect(ctx, SHEET.hackX - 34, SHEET.teeY - 30, 20, 24, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 34, SHEET.teeY + 6, 20, 24, 5); ctx.fill();
  label(ctx, "HACK", SHEET.hackX - 24, SHEET.teeY + 52, "#4a6e8c", 13);
  // Free-guard zone shading.
  ctx.fillStyle = "rgba(255,180,58,.10)";
  ctx.fillRect(SHEET.farHogX, top + 8, SHEET.teeX - SHEET.rings[0] - SHEET.farHogX, bottom - top - 16);
  label(ctx, "GUARD ZONE", (SHEET.farHogX + SHEET.teeX - SHEET.rings[0]) / 2, bottom - 18, "#9a6a1e", 13);
}

function drawHouse(ctx) {
  const cols = ["#2b6cb0", "#f4f9fc", "#d94f4f", "#f4f9fc"];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, r, 0, 7);
    ctx.fillStyle = cols[i]; ctx.fill();
    ctx.strokeStyle = "rgba(40,70,100,.35)"; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, 5, 0, 7);
  ctx.fillStyle = "#20303f"; ctx.fill();
  label(ctx, "THE HOUSE", SHEET.teeX, SHEET.teeY - SHEET.rings[0] - 14, "#2b5a86", 15);
}

function drawTrails(ctx, state) {
  for (const s of state.stones) {
    if (s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i++) {
      const a = s.trail[i - 1], b = s.trail[i];
      if (b.life <= 0) continue;
      ctx.strokeStyle = `rgba(255,196,92,${0.5 * b.life})`;
      ctx.lineWidth = 15 * b.life + 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = `rgba(255,240,205,${0.65 * b.life})`;
      ctx.lineWidth = 4 * b.life + 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

function drawStone(ctx, s, state) {
  const team = TEAMS[s.team], r = SHEET.stoneR;
  ctx.save();
  ctx.shadowColor = "rgba(20,40,60,.45)"; ctx.shadowBlur = 7; ctx.shadowOffsetY = 4;
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, r);
  g.addColorStop(0, "#f2f6f9"); g.addColorStop(0.55, "#b9c9d4"); g.addColorStop(1, "#7e95a6");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(40,60,80,.5)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(s.x, s.y, r - 0.75, 0, 7); ctx.stroke();
  // Coloured band + handle, rotating with the stone's handle.
  ctx.strokeStyle = team.color; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(s.x, s.y, r - 5, 0, 7); ctx.stroke();
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -3.5, -11, 7, 22, 3.5); ctx.fill();
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 7); ctx.fill();
  ctx.restore();
  if (state.shotStone === s) {
    ctx.strokeStyle = "rgba(255,215,110,.95)"; ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 7, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, "SHOT ROCK", s.x, s.y - r - 16, "#8a5c08", 12);
  }
}

function drawSweepers(ctx, state, now) {
  const s = state.active;
  const sp = stoneSpeed(s); if (!sp) return;
  const ux = s.vx / sp, uy = s.vy / sp;
  const sweeping = state.sweeping;
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 34 - uy * side * 26;
    const by = s.y + uy * 34 + ux * side * 26;
    const scrub = sweeping ? Math.sin(now / 34 + side * 2) * 9 : 0;
    const hx = bx + ux * scrub, hy = by + uy * scrub;
    // Brush: handle to a sweeper dot, head scrubbing the ice.
    ctx.strokeStyle = "#6b4a26"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.lineTo(hx - ux * 30 - uy * side * 14, hy - uy * 30 + ux * side * 14); ctx.stroke();
    ctx.fillStyle = sweeping ? "#ffd76e" : "#c9a24d";
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(uy, ux));
    roundRect(ctx, -5, -15, 10, 30, 4); ctx.fill(); ctx.restore();
    const px = hx - ux * 40 - uy * side * 18, py = hy - uy * 40 + ux * side * 18;
    ctx.fillStyle = TEAMS[s.team].color;
    ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.fill();
    ctx.fillStyle = "#f6d9b8";
    ctx.beginPath(); ctx.arc(px, py - 2, 6.5, 0, 7); ctx.fill();
  }
  if (sweeping) label(ctx, "SWEEP!", s.x, s.y - 46, "#b07a10", 17);
}

function drawAimGuide(ctx, state) {
  // Dotted preview of the first stretch, bending with the handle.
  let x = SHEET.hackX, y = SHEET.teeY;
  let vx = Math.cos(state.aimAngle) * state.aimPower;
  let vy = Math.sin(state.aimAngle) * state.aimPower;
  const ghost = makeStone(state.turn, x, y);
  ghost.vx = vx; ghost.vy = vy; ghost.spin = state.spin;
  ctx.fillStyle = "#ff8c1a";
  for (let i = 0; i < 46; i++) {
    stepPhysics([ghost], ghost, false, 1 / 30, null);
    if (stoneSpeed(ghost) === 0) break;
    if (i % 2 === 0) {
      ctx.globalAlpha = 0.95 - i / 60;
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 5.6 - i * 0.06, 0, 7); ctx.fill(); ctx.strokeStyle="rgba(255,255,255,.9)"; ctx.lineWidth=1.4; ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // Broom target where the skip calls the shot.
  const tx = state.callTarget.x, ty = state.callTarget.y;
  ctx.strokeStyle = "#ffb43a"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(tx, ty, 20, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx - 28, ty); ctx.lineTo(tx - 12, ty);
  ctx.moveTo(tx + 12, ty); ctx.lineTo(tx + 28, ty);
  ctx.moveTo(tx, ty - 28); ctx.lineTo(tx, ty - 12);
  ctx.moveTo(tx, ty + 12); ctx.lineTo(tx, ty + 28);
  ctx.stroke();
}

function drawHud(ctx, state) {
  // Top scoreboard.
  ctx.fillStyle = "rgba(7,18,32,.88)";
  roundRect(ctx, 300, 56, 680, 52, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,92,.5)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd76e"; ctx.font = "800 25px system-ui, sans-serif";
  ctx.fillText("LANTERN ICE", 640, 74);
  ctx.font = "700 17px system-ui, sans-serif"; ctx.fillStyle = "#eaf4fb";
  const hammerName = TEAMS[state.hammer].name;
  ctx.fillText(
    `END ${Math.min(state.end, MATCH.ends)}/${MATCH.ends}   ·   YOU ${state.score[0]} — ${state.score[1]} RIVAL   ·   HAMMER: ${hammerName}`,
    640, 97);
  // Stones remaining pips, both teams.
  for (let t = 0; t < 2; t++) {
    const x0 = t === 0 ? 84 : 1046, y = 82;
    label(ctx, TEAMS[t].name, x0 + 66, y - 20, TEAMS[t].color, 14);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const used = i < state.thrown[t];
      ctx.beginPath(); ctx.arc(x0 + i * 36, y + 8, 13, 0, 7);
      ctx.fillStyle = used ? "rgba(255,255,255,.14)" : TEAMS[t].color; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
      if (!used) {
        ctx.fillStyle = TEAMS[t].dark;
        roundRect(ctx, x0 + i * 36 - 2.5, y + 1, 5, 14, 2.5); ctx.fill();
      }
    }
  }
  drawBottomBar(ctx, state);
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = "rgba(7,18,32,.88)";
  roundRect(ctx, 64, 634, 1152, 72, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,92,.4)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#eaf4fb"; ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText(state.message || "", 88, 656);
  ctx.font = "500 15px system-ui, sans-serif"; ctx.fillStyle = "#a9c4d8";
  ctx.fillText(state.hint || "", 88, 684);
  if (state.phase === "aim" && state.turn === 0) {
    // Shot-call chips.
    SHOT_CALLS.forEach((c, i) => {
      const x = 700 + i * 118;
      ctx.fillStyle = state.call === c.id ? "#ffb43a" : "rgba(255,255,255,.12)";
      roundRect(ctx, x, 640, 108, 28, 9); ctx.fill();
      ctx.fillStyle = state.call === c.id ? "#3a2404" : "#eaf4fb";
      ctx.font = "800 15px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(c.label, x + 54, 655);
    });
    ctx.textAlign = "left";
    // Power meter with the called weight marked.
    const mx = 700, mw = 344;
    ctx.fillStyle = "rgba(255,255,255,.14)";
    roundRect(ctx, mx, 686, mw, 12, 6); ctx.fill();
    const frac = (state.aimPower - PHYS.minPower) / (PHYS.maxPower - PHYS.minPower);
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, "#2fd4c4"); grad.addColorStop(0.65, "#ffd76e"); grad.addColorStop(1, "#ff7a4d");
    ctx.fillStyle = grad;
    roundRect(ctx, mx, 686, Math.max(10, mw * frac), 12, 6); ctx.fill();
    const callFrac = (state.callPower - PHYS.minPower) / (PHYS.maxPower - PHYS.minPower);
    ctx.fillStyle = "#fff";
    ctx.fillRect(mx + mw * clamp(callFrac, 0, 1) - 1.5, 682, 3, 20);
    ctx.fillStyle = "#a9c4d8"; ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText("WEIGHT", mx, 677);
    ctx.textAlign = "right";
    ctx.fillText(state.spin > 0 ? "HANDLE ↷ CURLS RIGHT" : "HANDLE ↶ CURLS LEFT", mx + mw, 677);
    ctx.textAlign = "left";
  }
  if (state.phase === "sliding") {
    ctx.fillStyle = state.sweeping ? "#ffd76e" : "#a9c4d8";
    ctx.font = "800 18px system-ui, sans-serif"; ctx.textAlign = "right";
    ctx.fillText(state.turn === 0 ? "HOLD SPACE / MOUSE — SWEEP!" : "RIVAL SWEEPERS AT WORK…", 1192, 670);
    ctx.textAlign = "left";
  }
}

function drawBanner(ctx, state) {
  const b = state.banner;
  ctx.save();
  ctx.globalAlpha = clamp(b.life, 0, 1);
  ctx.fillStyle = "rgba(7,18,32,.9)";
  roundRect(ctx, 340, 300, 600, 118, 18); ctx.fill();
  ctx.strokeStyle = "#ffd76e"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd76e"; ctx.font = "800 36px system-ui, sans-serif";
  ctx.fillText(b.title, 640, 342);
  ctx.fillStyle = "#eaf4fb"; ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText(b.sub, 640, 384);
  ctx.restore();
}

function drawMenu(ctx, state, now) {
  ctx.fillStyle = "rgba(5,12,22,.62)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd76e"; ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText("LANTERN ICE", 640, 210);
  ctx.fillStyle = "#eaf4fb"; ctx.font = "600 24px system-ui, sans-serif";
  ctx.fillText("Championship curling under the festival lanterns", 640, 268);
  ctx.font = "500 19px system-ui, sans-serif"; ctx.fillStyle = "#c7dcee";
  const lines = [
    "4 ends · 4 stones each · hammer throws last",
    "Drag back and release to throw — or ← → aim, ↑ ↓ weight, Enter throws",
    "Q / E sets the handle: the stone curls as it slows",
    "Hold SPACE while it slides: sweeping bends the line and carries it farther",
    "Closest stone to the button scores. Beat the rival skip.",
  ];
  lines.forEach((l, i) => ctx.fillText(l, 640, 330 + i * 34));
  const pulse = 0.75 + 0.25 * Math.sin(now / 280);
  ctx.fillStyle = `rgba(255,180,58,${pulse})`;
  roundRect(ctx, 490, 528, 300, 58, 16); ctx.fill();
  ctx.fillStyle = "#3a2404"; ctx.font = "800 25px system-ui, sans-serif";
  ctx.fillText("▶  PLAY THE MATCH", 640, 558);
}

function drawMatchEnd(ctx, state) {
  ctx.fillStyle = "rgba(5,12,22,.66)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const youWin = state.score[0] > state.score[1];
  ctx.fillStyle = "#ffd76e"; ctx.font = "900 64px system-ui, sans-serif";
  ctx.fillText(youWin ? "🏆 LANTERN CHAMPION" : "THE RIVAL TAKES IT", 640, 250);
  ctx.fillStyle = "#eaf4fb"; ctx.font = "800 40px system-ui, sans-serif";
  ctx.fillText(`YOU ${state.score[0]} — ${state.score[1]} RIVAL SKIP`, 640, 330);
  ctx.font = "500 20px system-ui, sans-serif"; ctx.fillStyle = "#c7dcee";
  ctx.fillText(state.endLog.join("   ·   "), 640, 386);
  ctx.fillStyle = "#ffb43a";
  roundRect(ctx, 500, 440, 280, 56, 16); ctx.fill();
  ctx.fillStyle = "#3a2404"; ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillText("↻  REMATCH (R)", 640, 469);
}

function drawPaused(ctx) {
  ctx.fillStyle = "rgba(5,12,22,.55)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#eaf4fb"; ctx.font = "800 44px system-ui, sans-serif";
  ctx.fillText("PAUSED — P to resume", 640, 360);
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function line(ctx, x1, y1, x2, y2, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function label(ctx, text, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}
