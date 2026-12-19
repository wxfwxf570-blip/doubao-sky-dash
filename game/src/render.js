// render.js — chase-camera painting of the valley: sky, projected terrain
// strips with a river and fields, trees, a village, golden rings, the home
// runway, 豆包's little red plane (gold chain and all), a lit instrument
// panel and the altitude / speed / heading HUD.

import { terrainHeight, riverCentreX, RUNWAY } from './world.js';

const W = 1280;
const H = 720;
const FOCAL = 640;

export class Renderer {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 0, y: 110, z: -30 };
    this.horizon = 292;
  }

  project(x, y, z) {
    const dz = z - this.cam.z;
    if (dz < 3) return null;
    const s = FOCAL / dz;
    return {
      x: W / 2 + (x - this.cam.x) * s,
      y: this.horizon - (y - this.cam.y) * s,
      s,
      dz,
    };
  }

  draw(state) {
    const p = state.plane;
    this.cam.x += (p.x * 0.8 - this.cam.x) * 0.08;
    this.cam.y += (p.y + 9 - this.cam.y) * 0.08;
    this.cam.z = p.z - 30;
    this.horizon = 292 + p.pitch * 130 + p.bank * 6;
    this.drawSky(state);
    this.drawTerrain(state);
    this.drawRunway(state);
    this.drawVillage(state);
    this.drawTrees(state);
    this.drawRings(state);
    this.drawClouds(state);
    this.drawPlane(state);
    this.drawCockpit(state);
    this.drawHud(state);
    if (state.flash > 0) this.drawFlash(state);
    if (state.mode === 'menu') this.drawMenu(state);
    if (state.mode === 'crashed' || state.mode === 'landed' || state.mode === 'timeout') {
      this.drawEnd(state);
    }
    if (state.paused) this.drawPaused(state);
  }

  drawSky(state) {
    const c = this.ctx;
    const dusk = state.dusk; // 0 noon .. 1 golden hour
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mix('#2f7fe0', '#3a4a9e', dusk));
    sky.addColorStop(0.45, mix('#7ec3f2', '#e88ca0', dusk));
    sky.addColorStop(0.72, mix('#cfeefb', '#ffd9a0', dusk));
    sky.addColorStop(1, mix('#e8f7e9', '#ffe3b3', dusk));
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    // Sun with a grin, drifting down as dusk falls.
    const sunX = 1050 - state.plane.bank * 30;
    const sunY = 108 + dusk * 150;
    const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)');
    glow.addColorStop(0.35, 'rgba(255,214,120,0.45)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = glow;
    c.fillRect(sunX - 140, sunY - 140, 280, 280);
    c.fillStyle = '#ffe9a3';
    circle(c, sunX, sunY, 40);
    c.strokeStyle = '#e8a93d';
    c.lineWidth = 3;
    c.beginPath(); c.arc(sunX, sunY + 4, 20, 0.25, Math.PI - 0.25); c.stroke();
    c.fillStyle = '#c47f1d';
    circle(c, sunX - 14, sunY - 8, 4);
    circle(c, sunX + 14, sunY - 8, 4);
    // Far mountain silhouettes, two parallax ridges.
    this.ridge(196, 46, '#5b7fb8', state.plane.z * 0.002, 0.9);
    this.ridge(238, 58, '#47699e', state.plane.z * 0.004 + 9, 1);
  }

  ridge(baseY, amp, colour, phase, alpha) {
    const c = this.ctx;
    c.globalAlpha = alpha;
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const y = baseY
        - Math.abs(Math.sin(x * 0.004 + phase)) * amp
        - Math.sin(x * 0.011 + phase * 2) * amp * 0.35;
      c.lineTo(x, y);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
  }

  groundColour(x, z, h) {
    if (Math.abs(x - riverCentreX(z)) < 17) return '#3f9fd8';
    if (h > 118) return '#8b96ab';
    if (h > 92) return '#5f8f66';
    if (h > 68) return '#4f9455';
    if (h > 82) return '#6f9a5e';
    const field = (Math.floor(x / 80) + Math.floor(z / 80)) % 2 === 0;
    if (Math.abs(x) < 150) return field ? '#69b455' : '#7cc464';
    return '#5da354';
  }

  drawTerrain(state) {
    const c = this.ctx;
    const rows = [];
    let dz = 24;
    while (dz < 1900) {
      rows.push(dz);
      dz += dz < 200 ? 26 : dz < 700 ? 55 : 130;
    }
    for (let r = rows.length - 2; r >= 0; r--) {
      const z0 = this.cam.z + rows[r];
      const z1 = this.cam.z + rows[r + 1];
      for (let x = -360; x < 360; x += 45) {
        const a = this.project(x, terrainHeight(x, z0), z0);
        const b = this.project(x + 45, terrainHeight(x + 45, z0), z0);
        const d = this.project(x + 45, terrainHeight(x + 45, z1), z1);
        const e = this.project(x, terrainHeight(x, z1), z1);
        if (!a || !b || !d || !e) continue;
        const h = terrainHeight(x + 22, (z0 + z1) / 2);
        c.fillStyle = this.groundColour(x + 22, (z0 + z1) / 2, h);
        c.beginPath();
        c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.lineTo(e.x, e.y);
        c.closePath();
        c.fill();
        if (h > 124) { // snowy cap sparkle on the high walls
          c.fillStyle = 'rgba(255,255,255,0.75)';
          c.beginPath();
          c.moveTo(e.x, e.y); c.lineTo(d.x, d.y);
          c.lineTo((d.x + b.x) / 2, (d.y + b.y) / 2);
          c.lineTo((e.x + a.x) / 2, (e.y + a.y) / 2);
          c.closePath(); c.fill();
        }
      }
    }
    void state;
  }

  drawRunway(state) {
    const c = this.ctx;
    const { x, zStart, length, width, elevation } = RUNWAY;
    const corners = [
      this.project(x - width / 2, elevation, zStart),
      this.project(x + width / 2, elevation, zStart),
      this.project(x + width / 2, elevation, zStart + length),
      this.project(x - width / 2, elevation, zStart + length),
    ];
    if (corners.some((p) => !p)) return;
    c.fillStyle = '#4a4f57';
    poly(c, corners);
    // Threshold piano keys + centreline dashes.
    c.fillStyle = '#f5f7fa';
    for (let i = -2; i <= 2; i++) {
      const a = this.project(x + i * 6 - 1.6, elevation + 0.2, zStart + 6);
      const b = this.project(x + i * 6 + 1.6, elevation + 0.2, zStart + 6);
      const d = this.project(x + i * 6 + 1.6, elevation + 0.2, zStart + 42);
      const e = this.project(x + i * 6 - 1.6, elevation + 0.2, zStart + 42);
      if (a && b && d && e) poly(c, [a, b, d, e]);
    }
    for (let z = zStart + 80; z < zStart + length - 30; z += 70) {
      const a = this.project(x - 1.1, elevation + 0.2, z);
      const b = this.project(x + 1.1, elevation + 0.2, z);
      const d = this.project(x + 1.1, elevation + 0.2, z + 34);
      const e = this.project(x - 1.1, elevation + 0.2, z + 34);
      if (a && b && d && e) poly(c, [a, b, d, e]);
    }
    // Edge lights, lit and twinkling.
    for (let z = zStart; z <= zStart + length; z += 62) {
      for (const side of [-1, 1]) {
        const p = this.project(x + side * (width / 2 + 3), elevation + 1.2, z);
        if (!p) continue;
        const tw = 0.65 + 0.35 * Math.sin(state.time * 4 + z * 0.05);
        c.fillStyle = `rgba(255,214,110,${tw})`;
        circle(c, p.x, p.y, Math.max(1.6, p.s * 1.1));
      }
    }
  }

  drawVillage(state) {
    const c = this.ctx;
    const houses = [...state.village].sort((a, b) => b.z - a.z);
    for (const house of houses) {
      const ground = terrainHeight(house.x, house.z);
      const base = this.project(house.x, ground, house.z);
      if (!base || base.dz > 1500) continue;
      const w = house.w * base.s;
      const h = house.h * base.s;
      c.fillStyle = '#f3e2c2';
      c.fillRect(base.x - w / 2, base.y - h, w, h);
      c.fillStyle = house.roof > 0.5 ? '#c8543f' : '#8a5a44';
      c.beginPath();
      c.moveTo(base.x - w * 0.62, base.y - h);
      c.lineTo(base.x, base.y - h - w * 0.42);
      c.lineTo(base.x + w * 0.62, base.y - h);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,220,130,0.95)';
      c.fillRect(base.x - w * 0.28, base.y - h * 0.62, w * 0.2, h * 0.3);
      c.fillRect(base.x + w * 0.1, base.y - h * 0.62, w * 0.2, h * 0.3);
    }
  }

  drawTrees(state) {
    const c = this.ctx;
    for (const tree of state.trees) {
      const dz = tree.z - this.cam.z;
      if (dz < 20 || dz > 1250) continue;
      const ground = terrainHeight(tree.x, tree.z);
      const p = this.project(tree.x, ground, tree.z);
      if (!p) continue;
      const h = 11 * tree.size * p.s;
      const w = 5.2 * tree.size * p.s;
      c.fillStyle = '#6b4a2f';
      c.fillRect(p.x - w * 0.09, p.y - h * 0.32, w * 0.18, h * 0.32);
      c.fillStyle = tree.hue > 0.82 ? '#d98a3d' : tree.hue > 0.5 ? '#2e7d46' : '#35995a';
      for (let i = 0; i < 3; i++) {
        const ty = p.y - h * (0.28 + i * 0.24);
        const tw = w * (1 - i * 0.26);
        c.beginPath();
        c.moveTo(p.x - tw / 2, ty);
        c.lineTo(p.x, ty - h * 0.42);
        c.lineTo(p.x + tw / 2, ty);
        c.closePath(); c.fill();
      }
    }
  }

  drawRings(state) {
    const c = this.ctx;
    const rings = [...state.rings].sort((a, b) => b.z - a.z);
    for (const ring of rings) {
      const p = this.project(ring.x, ring.y, ring.z);
      if (!p || p.dz > 1700) continue;
      const r = ring.radius * p.s;
      const isNext = ring === state.nextRing;
      const pulse = isNext ? 1 + Math.sin(state.time * 5) * 0.045 : 1;
      c.save();
      c.translate(p.x, p.y);
      if (isNext) {
        const glow = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.7);
        glow.addColorStop(0, 'rgba(255,205,70,0.34)');
        glow.addColorStop(1, 'rgba(255,205,70,0)');
        c.fillStyle = glow;
        circle(c, 0, 0, r * 1.7);
      }
      c.lineWidth = Math.max(2.5, r * 0.13);
      c.strokeStyle = ring.passed ? 'rgba(110,230,160,0.85)'
        : ring.missed ? 'rgba(150,160,175,0.5)'
        : isNext ? '#ffd23e' : 'rgba(255,190,70,0.8)';
      c.beginPath();
      c.ellipse(0, 0, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = Math.max(1.2, r * 0.045);
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.ellipse(0, 0, r * 0.9 * pulse, r * 0.85 * pulse, 0, 0, Math.PI * 2);
      c.stroke();
      // Little pennants so rings read as a race course, not portals.
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + state.time * (isNext ? 0.7 : 0.15);
        const fx = Math.cos(a) * r * pulse;
        const fy = Math.sin(a) * r * 0.94 * pulse;
        c.fillStyle = i % 2 ? '#ff5a4e' : '#3fa7ff';
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx + r * 0.16, fy + r * 0.07);
        c.lineTo(fx, fy + r * 0.15);
        c.closePath(); c.fill();
      }
      c.restore();
    }
    // Guide arrow toward the next ring when it is off-centre.
    const next = state.nextRing;
    if (next && state.mode === 'flying') {
      const p = this.project(next.x, next.y, next.z);
      if (p) {
        const dx = p.x - W / 2;
        const dy = p.y - 330;
        if (Math.hypot(dx, dy) > 130) {
          const a = Math.atan2(dy, dx);
          const ax = W / 2 + Math.cos(a) * 205;
          const ay = 330 + Math.sin(a) * 150;
          c.save();
          c.translate(ax, ay);
          c.rotate(a);
          c.fillStyle = 'rgba(255,210,62,0.92)';
          c.beginPath();
          c.moveTo(20, 0); c.lineTo(-12, -11); c.lineTo(-5, 0); c.lineTo(-12, 11);
          c.closePath(); c.fill();
          c.restore();
        }
      }
    }
  }

  drawClouds(state) {
    const c = this.ctx;
    const clouds = [...state.clouds].sort((a, b) => b.z - a.z);
    for (const cloud of clouds) {
      const x = cloud.x + Math.sin(state.time * 0.05 * cloud.drift + cloud.z) * 8;
      const p = this.project(x, cloud.y, cloud.z);
      if (!p || p.dz > 2100) continue;
      const s = cloud.scale * p.s * 9;
      c.fillStyle = 'rgba(255,255,255,0.88)';
      for (const [ox, oy, r] of [[-1.5, 0.16, 0.75], [-0.6, -0.18, 1], [0.45, -0.3, 1.18], [1.45, 0.05, 0.85], [0.1, 0.22, 0.95]]) {
        c.beginPath();
        c.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.52, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = 'rgba(190,215,240,0.5)';
      c.beginPath();
      c.ellipse(p.x, p.y + s * 0.34, s * 1.9, s * 0.34, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  drawPlane(state) {
    const c = this.ctx;
    const p = state.plane;
    const bob = Math.sin(state.time * 2.3) * 4;
    const cx = W / 2 + p.bank * -46;
    const cy = 452 + bob - p.pitch * 26;
    c.save();
    c.translate(cx, cy);
    c.rotate(p.bank * 0.5);
    // Soft shadow blob is skipped in chase view; speed lines sell motion.
    if (p.speed > 62 && state.mode === 'flying') {
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 2.5;
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1;
        const y = -120 + i * 38 + Math.sin(state.time * 17 + i) * 8;
        const x = side * (330 + (i * 53) % 210);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * 64, y + 8); c.stroke();
      }
    }
    // Main wing (seen from behind-above) with cream tips and roundels.
    const wing = c.createLinearGradient(-260, 0, 260, 0);
    wing.addColorStop(0, '#c93a30');
    wing.addColorStop(0.5, '#e85447');
    wing.addColorStop(1, '#c93a30');
    c.fillStyle = wing;
    c.beginPath();
    c.moveTo(-258, 26);
    c.quadraticCurveTo(-150, -8, -34, 2);
    c.lineTo(34, 2);
    c.quadraticCurveTo(150, -8, 258, 26);
    c.quadraticCurveTo(150, 44, 30, 34);
    c.lineTo(-30, 34);
    c.quadraticCurveTo(-150, 44, -258, 26);
    c.closePath(); c.fill();
    c.fillStyle = '#fdf3d8';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.ellipse(side * 196, 22, 34, 11, side * 0.06, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2f6fd0';
      circle(c, side * 196, 22, 10);
      c.fillStyle = '#ffd23e';
      star(c, side * 196, 22, 6.5, 2.8);
      c.fillStyle = '#fdf3d8';
    }
    // Fuselage tapering toward the nose.
    const body = c.createLinearGradient(0, -46, 0, 66);
    body.addColorStop(0, '#f06a55');
    body.addColorStop(1, '#c93a30');
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(-31, 58);
    c.quadraticCurveTo(-38, -6, -17, -44);
    c.quadraticCurveTo(0, -58, 17, -44);
    c.quadraticCurveTo(38, -6, 31, 58);
    c.quadraticCurveTo(0, 74, -31, 58);
    c.closePath(); c.fill();
    c.fillStyle = '#fdf3d8';
    c.fillRect(-31, 34, 62, 9);
    // Tailplane + fin nearest the camera.
    c.fillStyle = '#d8453a';
    c.beginPath();
    c.moveTo(-104, 78); c.quadraticCurveTo(0, 58, 104, 78);
    c.quadraticCurveTo(0, 94, -104, 78);
    c.closePath(); c.fill();
    c.fillStyle = '#e85447';
    c.beginPath();
    c.moveTo(-7, 82); c.lineTo(0, 34); c.lineTo(9, 82);
    c.closePath(); c.fill();
    c.fillStyle = '#ffd23e';
    star(c, 0, 66, 7, 3);
    // Propeller blur disc at the nose.
    c.save();
    c.translate(0, -52);
    c.scale(1, 0.34);
    c.fillStyle = 'rgba(240,246,255,0.30)';
    circle(c, 0, 0, 58);
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 5;
    c.beginPath(); c.arc(0, 0, 56, 0, Math.PI * 2); c.stroke();
    const pa = state.time * (14 + p.throttle * 30);
    c.strokeStyle = 'rgba(90,60,40,0.75)';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(Math.cos(pa) * -54, Math.sin(pa) * -54);
    c.lineTo(Math.cos(pa) * 54, Math.sin(pa) * 54);
    c.stroke();
    c.restore();
    c.fillStyle = '#8a5a33';
    circle(c, 0, -52, 9);
    this.drawPilot(state);
    c.restore();
  }

  // 豆包 himself: chubby yellow pilot, aviator cap, goggles up, thick gold
  // chain, red scarf streaming, turned to the camera laughing.
  drawPilot(state) {
    const c = this.ctx;
    const laugh = Math.sin(state.time * 6) * 1.6;
    // Scarf tails fluttering behind.
    c.fillStyle = '#e23b3b';
    for (const [phase, len] of [[0, 92], [1.4, 72]]) {
      c.beginPath();
      const sway = Math.sin(state.time * 9 + phase) * 13;
      c.moveTo(-8, 6);
      c.quadraticCurveTo(-46, 26 + sway, -len, 58 + sway * 1.6);
      c.quadraticCurveTo(-44, 44 + sway, -4, 22);
      c.closePath(); c.fill();
    }
    // Cream belly / jacket.
    c.fillStyle = '#fff4dc';
    c.beginPath();
    c.ellipse(0, 30, 27, 24, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#7a4a2b';
    c.beginPath();
    c.ellipse(-26, 26, 10, 17, 0.5, 0, Math.PI * 2);
    c.ellipse(26, 26, 10, 17, -0.5, 0, Math.PI * 2);
    c.fill();
    // Thick gold chain with a round pendant.
    c.strokeStyle = '#f2b81d';
    c.lineWidth = 6;
    c.beginPath(); c.arc(0, 8, 21, 0.35, Math.PI - 0.35); c.stroke();
    c.strokeStyle = '#ffe08a';
    c.lineWidth = 2;
    c.beginPath(); c.arc(0, 8, 21, 0.35, Math.PI - 0.35); c.stroke();
    c.fillStyle = '#f7c948';
    circle(c, 0, 31, 8);
    c.fillStyle = '#b97e0e';
    c.font = 'bold 10px sans-serif';
    c.textAlign = 'center';
    c.fillText('豆', 0, 35);
    // Head.
    const hy = -16 + laugh;
    const head = c.createRadialGradient(-9, hy - 14, 6, 0, hy, 38);
    head.addColorStop(0, '#ffe27a');
    head.addColorStop(1, '#f7b733');
    c.fillStyle = head;
    circle(c, 0, hy, 31);
    // Rosy cheeks.
    c.fillStyle = 'rgba(255,130,110,0.55)';
    circle(c, -19, hy + 10, 7);
    circle(c, 19, hy + 10, 7);
    // Green eyes, squeezed happy.
    c.strokeStyle = '#1d5c38';
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    c.beginPath(); c.arc(-11, hy - 3, 6, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.beginPath(); c.arc(11, hy - 3, 6, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    // Wide laughing mouth with tongue.
    c.fillStyle = '#7c2d1e';
    c.beginPath();
    c.ellipse(0, hy + 13, 13, 9.5, 0, 0, Math.PI);
    c.closePath(); c.fill();
    c.fillStyle = '#ff8fa3';
    c.beginPath();
    c.ellipse(0, hy + 19, 8, 4.4, 0, 0, Math.PI);
    c.closePath(); c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(-11, hy + 12.4, 22, 3.6);
    // Aviator cap + goggles pushed up on the forehead.
    c.fillStyle = '#8a5a33';
    c.beginPath();
    c.arc(0, hy - 4, 32, Math.PI * 1.02, Math.PI * 1.98);
    c.quadraticCurveTo(0, hy - 26, -32, hy - 4);
    c.closePath(); c.fill();
    c.fillRect(-34, hy - 8, 8, 22);
    c.fillRect(26, hy - 8, 8, 22);
    c.strokeStyle = '#5d3d22';
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(-24, hy - 24); c.quadraticCurveTo(0, hy - 32, 24, hy - 24); c.stroke();
    for (const side of [-1, 1]) {
      c.fillStyle = '#bfe6ff';
      circle(c, side * 13, hy - 25, 9.5);
      c.strokeStyle = '#c98a2d';
      c.lineWidth = 3.4;
      c.beginPath(); c.arc(side * 13, hy - 25, 9.5, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      circle(c, side * 13 - 3, hy - 28, 2.6);
    }
  }

  drawCockpit(state) {
    const c = this.ctx;
    const p = state.plane;
    const top = H - 118;
    const panel = c.createLinearGradient(0, top, 0, H);
    panel.addColorStop(0, '#2c3442');
    panel.addColorStop(0.12, '#1d2431');
    panel.addColorStop(1, '#121722');
    c.fillStyle = panel;
    c.beginPath();
    c.moveTo(0, H);
    c.lineTo(0, top + 26);
    c.quadraticCurveTo(W / 2, top - 22, W, top + 26);
    c.lineTo(W, H);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,210,110,0.5)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, top + 26);
    c.quadraticCurveTo(W / 2, top - 22, W, top + 26);
    c.stroke();
    // Rivets.
    c.fillStyle = '#4b576c';
    for (let x = 36; x < W; x += 72) circle(c, x, H - 14, 3);
    const cy = top + 58;
    this.attitudeDial(238, cy, 42, p);
    this.needleDial(368, cy, 42, '高度 ALT', p.altitudeFt / 1000, 0, 4, '#7ee2a8');
    this.needleDial(912, cy, 42, '速度 SPD', p.speedKnots, 0, 160, '#ffd23e');
    this.compassDial(1042, cy, 42, p.heading);
    this.throttleQuadrant(640, cy, p.throttle);
    // Warning lamps.
    const lamps = [
      ['油门', p.throttle > 0.92, '#ffb020'],
      ['低空', p.agl < 26, '#ff5348'],
      ['圆环', !!state.nextRing, '#54e08a'],
    ];
    lamps.forEach(([label, on, colour], i) => {
      const x = 492 + i * 0; // labels stacked beside throttle instead
      void x;
      const lx = 742;
      const ly = top + 26 + i * 30;
      c.fillStyle = on ? colour : '#39424f';
      circle(c, lx, ly, 7);
      if (on) {
        c.fillStyle = colour + '55';
        circle(c, lx, ly, 13);
      }
      c.fillStyle = '#c9d4e6';
      c.font = '13px sans-serif';
      c.textAlign = 'left';
      c.fillText(label, lx + 14, ly + 4.5);
    });
    c.fillStyle = '#8fa3bf';
    c.font = '12px sans-serif';
    c.textAlign = 'center';
    c.fillText('豆包号 · DOUBAO-1', 640, H - 8);
  }

  dialFace(x, y, r, label) {
    const c = this.ctx;
    c.fillStyle = '#0d1119';
    circle(c, x, y, r + 5);
    c.strokeStyle = '#c98a2d';
    c.lineWidth = 3;
    c.beginPath(); c.arc(x, y, r + 4, 0, Math.PI * 2); c.stroke();
    const face = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r);
    face.addColorStop(0, '#26314a');
    face.addColorStop(1, '#141b2a');
    c.fillStyle = face;
    circle(c, x, y, r);
    if (label) {
      c.fillStyle = '#aebdd4';
      c.font = 'bold 11px sans-serif';
      c.textAlign = 'center';
      c.fillText(label, x, y + r - 7);
    }
  }

  attitudeDial(x, y, r, p) {
    const c = this.ctx;
    this.dialFace(x, y, r, '姿态');
    c.save();
    c.beginPath(); c.arc(x, y, r - 3, 0, Math.PI * 2); c.clip();
    c.translate(x, y);
    c.rotate(p.bank * 0.7);
    const shift = p.pitch * r * 0.8;
    c.fillStyle = '#4aa3e8';
    c.fillRect(-r, -r + shift, r * 2, r - shift);
    c.fillStyle = '#8a6a42';
    c.fillRect(-r, shift, r * 2, r);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(-r, shift); c.lineTo(r, shift); c.stroke();
    c.restore();
    c.strokeStyle = '#ffd23e';
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(x - 22, y); c.lineTo(x - 7, y); c.lineTo(x, y + 5);
    c.lineTo(x + 7, y); c.lineTo(x + 22, y);
    c.stroke();
  }

  needleDial(x, y, r, label, value, min, max, colour) {
    const c = this.ctx;
    this.dialFace(x, y, r, label);
    c.strokeStyle = '#dbe6f5';
    c.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
      c.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
      c.stroke();
    }
    const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const a = Math.PI * 0.75 + t * Math.PI * 1.5;
    c.strokeStyle = colour;
    c.lineWidth = 3.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - Math.cos(a) * 8, y - Math.sin(a) * 8);
    c.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
    c.stroke();
    c.fillStyle = '#e8eef8';
    circle(c, x, y, 4.5);
  }

  compassDial(x, y, r, heading) {
    const c = this.ctx;
    this.dialFace(x, y, r, null);
    const points = ['N', 'E', 'S', 'W'];
    c.font = 'bold 14px sans-serif';
    c.textAlign = 'center';
    points.forEach((label, i) => {
      const a = (i * 90 - heading) * Math.PI / 180 - Math.PI / 2;
      c.fillStyle = label === 'N' ? '#ff6a5e' : '#dbe6f5';
      c.fillText(label, x + Math.cos(a) * (r - 14), y + Math.sin(a) * (r - 14) + 5);
    });
    c.fillStyle = '#ffd23e';
    c.beginPath();
    c.moveTo(x, y - r + 3); c.lineTo(x - 6, y - r + 14); c.lineTo(x + 6, y - r + 14);
    c.closePath(); c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 15px sans-serif';
    c.fillText(String(Math.round(heading)).padStart(3, '0') + '°', x, y + 5);
    c.fillStyle = '#aebdd4';
    c.font = 'bold 10px sans-serif';
    c.fillText('航向 HDG', x, y + r - 6);
  }

  throttleQuadrant(x, y, throttle) {
    const c = this.ctx;
    c.fillStyle = '#0d1119';
    roundRect(c, x - 86, y - 44, 172, 88, 12);
    c.fill();
    c.strokeStyle = '#3d4a61';
    c.lineWidth = 2;
    roundRect(c, x - 86, y - 44, 172, 88, 12);
    c.stroke();
    c.fillStyle = '#aebdd4';
    c.font = 'bold 12px sans-serif';
    c.textAlign = 'center';
    c.fillText('油门 THROTTLE  W / S', x, y - 26);
    const barW = 138;
    c.fillStyle = '#232d40';
    roundRect(c, x - barW / 2, y - 12, barW, 20, 9);
    c.fill();
    const grad = c.createLinearGradient(x - barW / 2, 0, x + barW / 2, 0);
    grad.addColorStop(0, '#54e08a');
    grad.addColorStop(0.7, '#ffd23e');
    grad.addColorStop(1, '#ff6a5e');
    c.fillStyle = grad;
    if (throttle > 0.02) {
      roundRect(c, x - barW / 2, y - 12, barW * throttle, 20, 9);
      c.fill();
    }
    c.fillStyle = '#ffffff';
    c.font = 'bold 17px sans-serif';
    c.fillText(Math.round(throttle * 100) + '%', x, y + 32);
  }

  drawHud(state) {
    const c = this.ctx;
    const p = state.plane;
    // Top centre: score, rings, timer.
    c.textAlign = 'center';
    hudPill(c, W / 2 - 268, 16, 168, 52);
    hudPill(c, W / 2 - 84, 16, 168, 52);
    hudPill(c, W / 2 + 100, 16, 168, 52);
    c.fillStyle = '#9fd8ff';
    c.font = 'bold 13px sans-serif';
    c.fillText('分数 SCORE', W / 2 - 184, 36);
    c.fillText('金环 RINGS', W / 2, 36);
    c.fillText('时间 TIME', W / 2 + 184, 36);
    c.fillStyle = '#ffffff';
    c.font = 'bold 27px sans-serif';
    c.fillText(String(state.score), W / 2 - 184, 62);
    c.fillText(`${state.ringsPassed} / ${state.rings.length}`, W / 2, 62);
    c.fillStyle = state.timeLeft < 12 ? '#ff7a6e' : '#ffffff';
    c.fillText(state.timeLeft.toFixed(0) + 's', W / 2 + 184, 62);
    if (state.combo >= 2) {
      c.fillStyle = '#ffd23e';
      c.font = 'bold 24px sans-serif';
      c.fillText(`连击 x${state.combo}！`, W / 2, 132);
    }
    // Left altitude tape, right speed tape, top heading tape.
    this.tape(26, 150, 300, '高度', Math.round(p.altitudeFt), 'ft', 250);
    this.tape(W - 96, 150, 300, '速度', Math.round(p.speedKnots), 'kt', 20);
    this.headingTape(p.heading);
    // Floating score popups.
    for (const pop of state.popups) {
      c.globalAlpha = Math.max(0, 1 - pop.age / 1.3);
      c.fillStyle = pop.colour;
      c.font = 'bold 30px sans-serif';
      c.textAlign = 'center';
      c.fillText(pop.text, pop.x, pop.y - pop.age * 56);
    }
    c.globalAlpha = 1;
    if (state.message && state.time < state.messageUntil) {
      c.fillStyle = 'rgba(10,24,46,0.72)';
      roundRect(c, W / 2 - 250, 146, 500, 44, 22);
      c.fill();
      c.fillStyle = '#ffe9a3';
      c.font = 'bold 21px sans-serif';
      c.textAlign = 'center';
      c.fillText(state.message, W / 2, 175);
    }
  }

  tape(x, y, h, label, value, unit, step) {
    const c = this.ctx;
    c.fillStyle = 'rgba(10,24,46,0.62)';
    roundRect(c, x, y, 70, h, 12);
    c.fill();
    c.strokeStyle = 'rgba(159,216,255,0.55)';
    c.lineWidth = 1.6;
    roundRect(c, x, y, 70, h, 12);
    c.stroke();
    c.fillStyle = '#9fd8ff';
    c.font = 'bold 13px sans-serif';
    c.textAlign = 'center';
    c.fillText(label, x + 35, y + 22);
    c.save();
    c.beginPath(); c.rect(x + 3, y + 30, 64, h - 62); c.clip();
    c.font = '13px sans-serif';
    const base = Math.round(value / step) * step;
    for (let v = base - step * 4; v <= base + step * 4; v += step) {
      if (v < 0) continue;
      const yy = y + h / 2 - (v - value) / step * 34;
      c.fillStyle = 'rgba(219,230,245,0.8)';
      c.fillText(String(v), x + 35, yy + 4);
      c.fillRect(x + 6, yy, 10, 1.6);
      c.fillRect(x + 54, yy, 10, 1.6);
    }
    c.restore();
    c.fillStyle = '#ffd23e';
    roundRect(c, x + 5, y + h / 2 - 17, 60, 34, 8);
    c.fill();
    c.fillStyle = '#1d2431';
    c.font = 'bold 19px sans-serif';
    c.fillText(String(value), x + 35, y + h / 2 + 7);
    c.fillStyle = '#9fd8ff';
    c.font = '12px sans-serif';
    c.fillText(unit, x + 35, y + h - 10);
  }

  headingTape(heading) {
    const c = this.ctx;
    const w = 380;
    const x = W / 2 - w / 2;
    const y = 76;
    c.fillStyle = 'rgba(10,24,46,0.55)';
    roundRect(c, x, y, w, 30, 9);
    c.fill();
    c.save();
    c.beginPath(); c.rect(x + 4, y + 2, w - 8, 26); c.clip();
    c.textAlign = 'center';
    for (let d = -60; d <= 60; d += 15) {
      const deg = ((Math.round(heading / 15) * 15 + d) % 360 + 360) % 360;
      const xx = W / 2 + (Math.round(heading / 15) * 15 + d - heading) * 3.1;
      const names = { 0: 'N 北', 90: 'E 东', 180: 'S 南', 270: 'W 西' };
      c.fillStyle = names[deg] ? '#ffd23e' : 'rgba(219,230,245,0.85)';
      c.font = names[deg] ? 'bold 15px sans-serif' : '12px sans-serif';
      c.fillText(names[deg] || String(deg), xx, y + 20);
    }
    c.restore();
    c.fillStyle = '#ff6a5e';
    c.beginPath();
    c.moveTo(W / 2, y + 30); c.lineTo(W / 2 - 7, y + 18); c.lineTo(W / 2 + 7, y + 18);
    c.closePath(); c.fill();
  }

  drawFlash(state) {
    const c = this.ctx;
    c.fillStyle = `rgba(255,214,90,${state.flash * 0.35})`;
    c.fillRect(0, 0, W, H);
  }

  drawMenu(state) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,20,42,0.42)';
    c.fillRect(0, 0, W, H - 118);
    c.textAlign = 'center';
    c.fillStyle = '#ffd23e';
    c.font = 'bold 76px "PingFang SC","Microsoft YaHei",sans-serif';
    c.strokeStyle = 'rgba(90,45,0,0.85)';
    c.lineWidth = 10;
    c.strokeText('豆包大飞行', W / 2, 168);
    c.fillText('豆包大飞行', W / 2, 168);
    c.fillStyle = '#ffffff';
    c.font = 'bold 25px sans-serif';
    c.fillText('DOUBAO SKY DASH · 穿金环，回家降落！', W / 2, 212);
    c.font = '19px sans-serif';
    c.fillStyle = '#dcecfb';
    c.fillText('← → / A D 压坡转弯 · ↑ ↓ / 鼠标 升降 · W / S 油门 · Shift 加速', W / 2, 262);
    c.fillText('穿过 14 个金环攒分加时，最后对准跑道轻轻落下。小心山和地面！', W / 2, 294);
    const pulse = 1 + Math.sin(state.time * 4) * 0.03;
    c.save();
    c.translate(W / 2, 372);
    c.scale(pulse, pulse);
    c.fillStyle = '#ffcf3f';
    roundRect(c, -150, -34, 300, 68, 34);
    c.fill();
    c.fillStyle = '#5a3200';
    c.font = 'bold 29px sans-serif';
    c.fillText('▶  按回车起飞', 0, 10);
    c.restore();
    if (state.best > 0) {
      c.fillStyle = '#ffe9a3';
      c.font = 'bold 19px sans-serif';
      c.fillText(`历史最佳 ${state.best} 分`, W / 2, 448);
    }
  }

  drawEnd(state) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,20,42,0.55)';
    c.fillRect(0, 0, W, H - 118);
    c.textAlign = 'center';
    const titles = {
      landed: ['🎉 平稳降落，豆包到家啦！', '#7ee2a8'],
      crashed: ['💥 哎呀，摔了个屁股墩', '#ff8a7a'],
      timeout: ['⏰ 时间到，天黑啦', '#ffd23e'],
    };
    const [title, colour] = titles[state.mode];
    c.fillStyle = colour;
    c.font = 'bold 52px sans-serif';
    c.fillText(title, W / 2, 196);
    c.fillStyle = '#ffffff';
    c.font = 'bold 30px sans-serif';
    c.fillText(`得分 ${state.score} · 金环 ${state.ringsPassed}/${state.rings.length} · 最高连击 x${state.bestCombo}`, W / 2, 262);
    c.font = '21px sans-serif';
    c.fillStyle = '#dcecfb';
    c.fillText(state.endNote, W / 2, 306);
    if (state.score >= state.best && state.score > 0) {
      c.fillStyle = '#ffd23e';
      c.font = 'bold 23px sans-serif';
      c.fillText('★ 新纪录！ ★', W / 2, 348);
    }
    c.fillStyle = '#ffcf3f';
    roundRect(c, W / 2 - 150, 386, 300, 62, 31);
    c.fill();
    c.fillStyle = '#5a3200';
    c.font = 'bold 26px sans-serif';
    c.fillText('↻  回车再飞一次', W / 2, 426);
  }

  drawPaused(state) {
    const c = this.ctx;
    void state;
    c.fillStyle = 'rgba(8,20,42,0.5)';
    c.fillRect(0, 0, W, H - 118);
    c.fillStyle = '#ffffff';
    c.font = 'bold 44px sans-serif';
    c.textAlign = 'center';
    c.fillText('⏸ 暂停中 · 按 P 继续', W / 2, 320);
  }
}

function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function poly(c, pts) {
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.closePath();
  c.fill();
}

function star(c, x, y, outer, inner) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function hudPill(c, x, y, w, h) {
  c.fillStyle = 'rgba(10,24,46,0.66)';
  roundRect(c, x, y, w, h, 14);
  c.fill();
  c.strokeStyle = 'rgba(255,210,110,0.6)';
  c.lineWidth = 1.6;
  roundRect(c, x, y, w, h, 14);
  c.stroke();
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}
