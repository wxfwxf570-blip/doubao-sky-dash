// main.js — flight model and game flow for 豆包大飞行 (Doubao Sky Dash).
// Steer the little red plane through 14 golden rings over a green valley,
// manage throttle and altitude like a real (friendly) flight sim, then
// line up with the home runway and land gently before dark.

import { buildRingCourse, buildClouds, buildTrees, buildVillage, terrainHeight, RUNWAY, WORLD } from './world.js';
import { Renderer } from './render.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const audio = new FlightAudio();
const keys = new Set();
const pointer = { active: false, x: 0.5, y: 0.5 };

const state = {
  mode: 'menu',
  paused: false,
  time: 0,
  timeLeft: 95,
  score: 0,
  combo: 0,
  bestCombo: 0,
  ringsPassed: 0,
  best: loadBest(),
  flash: 0,
  dusk: 0.12,
  message: '',
  messageUntil: 0,
  endNote: '',
  popups: [],
  rings: buildRingCourse(),
  clouds: buildClouds(),
  trees: buildTrees(),
  village: buildVillage(),
  nextRing: null,
  plane: freshPlane(),
};
state.nextRing = state.rings[0];

function freshPlane() {
  return {
    x: 0, y: 98, z: 0,
    vx: 0, vy: 0,
    speed: 46,          // metres per second
    throttle: 0.62,
    bank: 0,            // -1 left .. 1 right
    pitch: 0,           // -1 dive .. 1 climb
    heading: 0,
    altitudeFt: 322,
    speedKnots: 89,
    agl: 70,
  };
}

function loadBest() {
  try { return Number(localStorage.getItem('doubao-sky-dash-best')) || 0; }
  catch { return 0; }
}

function saveBest() {
  try { localStorage.setItem('doubao-sky-dash-best', String(state.best)); }
  catch { /* private mode: the sky does not care */ }
}

function resetFlight() {
  state.mode = 'flying';
  state.paused = false;
  state.timeLeft = 95;
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.ringsPassed = 0;
  state.flash = 0;
  state.dusk = 0.1;
  state.popups = [];
  state.rings = buildRingCourse();
  state.nextRing = state.rings[0];
  state.plane = freshPlane();
  say('起飞啦！跟着金色箭头穿环 →', 3.2);
  audio.unlock();
  audio.giggle();
}

function say(text, seconds) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function popup(text, colour = '#ffd23e') {
  state.popups.push({ text, colour, x: 640 + (Math.random() - 0.5) * 160, y: 300, age: 0 });
}

function endFlight(mode, note) {
  state.mode = mode;
  state.endNote = note;
  if (state.score > state.best) {
    state.best = state.score;
    saveBest();
  }
  if (mode === 'landed') audio.fanfare();
  if (mode === 'crashed') audio.thump();
}

function update(dt) {
  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 2.4);
  for (const pop of state.popups) pop.age += dt;
  state.popups = state.popups.filter((p) => p.age < 1.3);
  const p = state.plane;

  if (state.mode === 'menu') {
    // Gentle autopilot backdrop behind the title.
    p.z += 34 * dt;
    p.x = Math.sin(state.time * 0.24) * 46;
    p.y = 104 + Math.sin(state.time * 0.5) * 9;
    p.bank = Math.cos(state.time * 0.24) * 0.4;
    p.pitch = Math.cos(state.time * 0.5) * 0.12;
    if (p.z > 2600) p.z = 0;
    syncInstruments();
    return;
  }
  if (state.mode !== 'flying' || state.paused) {
    audio.update(0, 0, false);
    return;
  }

  // --- controls -----------------------------------------------------------
  let bankInput = 0;
  let pitchInput = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) bankInput -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) bankInput += 1;
  if (keys.has('ArrowUp')) pitchInput += 1;
  if (keys.has('ArrowDown')) pitchInput -= 1;
  if (pointer.active) {
    bankInput += clamp((pointer.x - 0.5) * 2.6, -1, 1);
    pitchInput += clamp((0.52 - pointer.y) * 2.6, -1, 1);
  }
  if (keys.has('KeyW')) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (keys.has('KeyS')) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');

  // --- flight model (arcade, but with honest energy) ----------------------
  p.bank += (clamp(bankInput, -1, 1) - p.bank) * Math.min(1, dt * 4.2);
  p.pitch += (clamp(pitchInput, -1, 1) - p.pitch) * Math.min(1, dt * 3.6);
  const targetSpeed = 26 + p.throttle * 46 + (boost ? 14 : 0) - p.pitch * 11;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.55);
  p.speed = clamp(p.speed, 17, 92);
  const stall = p.speed < 25 ? (25 - p.speed) * 0.9 : 0;
  p.vy = p.pitch * (7 + p.speed * 0.22) - stall;
  p.vx = p.bank * p.speed * 0.62;
  const prevZ = p.z;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.speed * dt;
  // Soft valley walls: the mountains nudge you back to the course.
  if (Math.abs(p.x) > WORLD.valleyHalfWidth) {
    p.x = Math.sign(p.x) * WORLD.valleyHalfWidth;
    say('山太高啦，往河谷里飞！', 1.6);
  }
  p.y = Math.min(p.y, 265);
  p.heading = ((Math.atan2(p.vx, p.speed) * 180 / Math.PI) + 360) % 360;
  syncInstruments();
  state.dusk = clamp(0.1 + (p.z / (WORLD.courseLength + RUNWAY.length)) * 0.75, 0, 0.92);
  audio.update(p.throttle, p.speedKnots, true);

  // --- timer --------------------------------------------------------------
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endFlight('timeout', '豆包摸黑迫降在草地上，明天再战！');
    return;
  }

  // --- rings --------------------------------------------------------------
  for (const ring of state.rings) {
    if (ring.passed || ring.missed) continue;
    if (prevZ < ring.z && p.z >= ring.z) {
      const dist = Math.hypot(p.x - ring.x, p.y - ring.y);
      if (dist <= ring.radius) {
        ring.passed = true;
        state.ringsPassed++;
        state.combo++;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const gained = 100 + (state.combo - 1) * 25;
        state.score += gained;
        state.timeLeft += 4;
        state.flash = 1;
        popup(`+${gained} 穿环啦！`);
        audio.ringChime(state.combo);
        if (state.ringsPassed === state.rings.length) {
          say('金环全收集！对准跑道，收油门降落 🛬', 4);
        }
      } else if (dist <= ring.radius * 2.1) {
        ring.missed = true;
        state.combo = 0;
        state.score += 25;
        popup('擦边而过 +25', '#9fd8ff');
        audio.missBuzz();
      } else {
        ring.missed = true;
        state.combo = 0;
        popup('漏环啦…', '#c9d4e6');
        audio.missBuzz();
      }
      state.nextRing = state.rings.find((r) => !r.passed && !r.missed) || null;
    }
  }

  // --- ground, runway, landing --------------------------------------------
  const ground = terrainHeight(p.x, p.z);
  p.agl = p.y - ground;
  const onRunwayStrip =
    p.z >= RUNWAY.zStart && p.z <= RUNWAY.zStart + RUNWAY.length &&
    Math.abs(p.x - RUNWAY.x) <= RUNWAY.width / 2;
  if (onRunwayStrip && p.y <= RUNWAY.elevation + 2.6) {
    if (p.vy > -10 && p.speed < 60) {
      const ringBonus = state.ringsPassed * 20;
      const timeBonus = Math.round(state.timeLeft) * 5;
      state.score += 300 + ringBonus + timeBonus;
      endFlight('landed',
        `落地奖 300 + 金环奖 ${ringBonus} + 时间奖 ${timeBonus}，金链子都没晃！`);
    } else {
      endFlight('crashed', p.speed >= 60
        ? '冲太快啦，豆包一头扎进草垛里。'
        : '下降太猛，起落架抗议了。');
    }
    return;
  }
  if (p.y <= ground + 1.6) {
    endFlight('crashed', '撞上山坡啦。拉杆、加油门，下次飞高一点！');
    return;
  }
  if (p.z > RUNWAY.zStart + RUNWAY.length + 500) {
    endFlight('timeout', '飞过头啦，豆包绕去邻村吃晚饭了。');
  }
}

function syncInstruments() {
  const p = state.plane;
  p.altitudeFt = p.y * 3.28084;
  p.speedKnots = p.speed * 1.94384;
  p.agl = p.y - terrainHeight(p.x, p.z);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// --- input ------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  audio.unlock();
  if (e.code === 'Enter' || e.code === 'Space') {
    if (state.mode !== 'flying') resetFlight();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state.mode === 'flying') state.paused = !state.paused;
  }
  if (e.code === 'KeyM') {
    say(audio.toggleMute() ? '静音啦 🔇' : '声音回来啦 🔊', 1.4);
  }
  if (e.code === 'KeyR' && state.mode === 'flying') resetFlight();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  pointer.y = clamp((e.clientY - rect.top) / rect.height, 0, 1);
}
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  pointerPos(e);
  pointer.active = true;
  if (state.mode !== 'flying') resetFlight();
});
canvas.addEventListener('pointermove', (e) => {
  if (pointer.active) pointerPos(e);
});
window.addEventListener('pointerup', () => { pointer.active = false; });

// --- screenshot staging (?shot=menu|play|ring|land) --------------------------
// Deterministic scenes so the entry screenshots are real renders of this
// exact code at its most complete-looking moments.
function stageShot(name) {
  const p = state.plane;
  if (name === 'menu') {
    state.mode = 'menu';
    state.time = 3.1;
    p.z = 900; p.x = 18; p.y = 106; p.bank = 0.32; p.pitch = 0.08;
  } else if (name === 'play') {
    state.mode = 'flying';
    state.time = 21.4;
    state.score = 425; state.combo = 3; state.bestCombo = 3;
    state.ringsPassed = 4; state.timeLeft = 68;
    state.rings.forEach((r, i) => { r.passed = i < 4; });
    state.nextRing = state.rings[4];
    const ring = state.nextRing;
    p.x = ring.x - 14; p.y = ring.y + 4; p.z = ring.z - 210;
    p.bank = 0.38; p.pitch = 0.14; p.speed = 58; p.throttle = 0.74;
    p.vx = 13; p.heading = 13;
    state.dusk = 0.3;
    say('穿环啦！连击 x3 🔥', 99);
  } else if (name === 'ring') {
    state.mode = 'flying';
    state.time = 34.8;
    state.score = 900; state.combo = 6; state.bestCombo = 6;
    state.ringsPassed = 8; state.timeLeft = 54;
    state.rings.forEach((r, i) => { r.passed = i < 8; });
    state.nextRing = state.rings[8];
    const ring = state.nextRing;
    p.x = ring.x + 6; p.y = ring.y - 2; p.z = ring.z - 95;
    p.bank = -0.22; p.pitch = 0.05; p.speed = 64; p.throttle = 0.82;
    p.vx = -9; p.heading = 352;
    state.dusk = 0.55;
    state.flash = 0.55;
    popup('+225 穿环啦！');
  } else if (name === 'land') {
    state.mode = 'flying';
    state.time = 72.2;
    state.score = 1575; state.combo = 5; state.bestCombo = 8;
    state.ringsPassed = 12; state.timeLeft = 31;
    state.rings.forEach((r, i) => { r.passed = i < 12; r.missed = i >= 12; });
    state.nextRing = null;
    p.x = 3; p.y = RUNWAY.elevation + 34; p.z = RUNWAY.zStart - 330;
    p.bank = 0.06; p.pitch = -0.16; p.speed = 44; p.throttle = 0.34;
    p.vx = 1; p.heading = 1;
    state.dusk = 0.85;
    say('对准跑道，收油门，轻轻落下 🛬', 99);
  }
  syncInstruments();
  renderer.cam.x = p.x * 0.8;
  renderer.cam.y = p.y + 9;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  renderer.draw(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
