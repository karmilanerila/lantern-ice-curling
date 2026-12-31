// LANTERN ICE — championship curling under festival lanterns.
// Sheet geometry, teams, match format and tuning constants.
"use strict";

const VIEW = { w: 1280, h: 720 };
const SHEET = {
  left: 64, right: 1216, top: 118, bottom: 622,
  hackX: 168, nearHogX: 356, farHogX: 764,
  teeX: 1012, teeY: 370, backX: 1176,
  rings: [148, 108, 68, 30], stoneR: 17,
};
const TEAMS = [
  { id: "you", name: "YOU", color: "#ffb43a", dark: "#8a5410", glow: "rgba(255,180,58,.55)" },
  { id: "ai", name: "RIVAL SKIP", color: "#2fd4c4", dark: "#0d6b62", glow: "rgba(47,212,196,.55)" },
];
const MATCH = { ends: 4, stonesPerEnd: 4 };
const PHYS = {
  friction: 62,          // px/s^2 on unswept ice
  sweepFrictionMul: 0.52,
  curl: 26,              // lateral accel at full handle, scaled by speed
  sweepCurlMul: 0.35,
  restitution: 0.94,
  stopSpeed: 7,
  maxPower: 640, minPower: 240,
};
const SHOT_CALLS = [
  { id: "draw", label: "DRAW", hint: "weight to the button" },
  { id: "guard", label: "GUARD", hint: "sit in front of the house" },
  { id: "takeout", label: "TAKEOUT", hint: "hit and roll" },
];
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
