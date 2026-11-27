// Rendering for Sky Harbor Run: a chase-camera pseudo-3D view.
// The world is projected point by point from the aircraft: sky and sun,
// layered coastal terrain with a river and patchwork fields, glowing
// target rings, the harbour runway, then the aircraft itself banking in
// the lower centre, a cockpit frame, and lit flight instruments.

import { RING, RUNWAY, SKY, WORLD } from './config.js';
import { riverX, terrainHeight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FOCAL = 520;
const VIEW_AHEAD = 1500;
const STRIP = 30;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  /** Project a world point into screen space relative to the plane. */
  function project(p, wx, wy, wz) {
    const dx = wx - p.x;
    const dz = wz - p.z;
    const headingRad = (p.heading * Math.PI) / 180;
    const sinH = Math.sin(headingRad);
    const cosH = Math.cos(headingRad);
    const forward = dz * cosH + dx * sinH;
    const right = dx * cosH - dz * sinH;
    if (forward < 2) return null;
    const scale = FOCAL / forward;
    const horizonY = height * 0.46 + p.pitch * height * 0.55;
    let sx = width / 2 + right * scale;
    let sy = horizonY - (wy - p.alt) * scale;
    // Roll the whole view around the screen centre, opposite the bank.
    const cx = width / 2;
    const cy = height * 0.46;
    const rollA = -p.roll * 0.55;
    const cosR = Math.cos(rollA);
    const sinR = Math.sin(rollA);
    const rx = sx - cx;
    const ry = sy - cy;
    sx = cx + rx * cosR - ry * sinR;
    sy = cy + rx * sinR + ry * cosR;
    return { x: sx, y: sy, scale, forward };
  }

  function drawSky(p) {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.7);
    grad.addColorStop(0, SKY.top);
    grad.addColorStop(0.55, SKY.mid);
    grad.addColorStop(1, SKY.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Sun with a soft halo.
    const sunX = width * SKY.sunX;
    const sunY = height * SKY.sunY;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    halo.addColorStop(0, 'rgba(255,244,190,0.95)');
    halo.addColorStop(0.25, 'rgba(255,238,160,0.55)');
    halo.addColorStop(1, 'rgba(255,238,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 95, sunY - 95, 190, 190);
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds, placed by world distance so they parallax.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 7; i += 1) {
      const cz = ((i * 613 + 400 - (p.z % 613)) % 2600 + 2600) % 2600 + 260;
      const cxw = Math.sin(i * 2.7) * 320;
      const spot = project(p, cxw, 235 + (i % 3) * 42, p.z + cz);
      if (!spot) continue;
      const s = spot.scale;
      cloud(spot.x, spot.y, 26 * s * 0.12 + 8);
    }
  }

  function cloud(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.9, y + r * 0.15, r * 0.72, 0, Math.PI * 2);
    ctx.arc(x - r * 0.9, y + r * 0.18, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTerrain(p) {
    // Far mountains silhouette.
    ctx.fillStyle = '#5d84a6';
    ctx.beginPath();
    const horizonY = height * 0.46 + p.pitch * height * 0.55;
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= width; x += 24) {
      const peak = Math.sin(x * 0.011 + p.heading * 0.05) * 20 + Math.sin(x * 0.004) * 26;
      ctx.lineTo(x, horizonY - 34 - peak);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    // Ground strips, far to near.
    const startSlice = Math.floor(p.z / STRIP) * STRIP;
    for (let slice = startSlice + VIEW_AHEAD; slice > p.z - 40; slice -= STRIP) {
      drawStrip(p, slice, slice + STRIP);
    }
  }

  function drawStrip(p, z0, z1) {
    const xs = [-460, -300, -170, -80, 0, 80, 170, 300, 460];
    for (let i = 0; i < xs.length - 1; i += 1) {
      const x0 = xs[i];
      const x1 = xs[i + 1];
      const corners = [
        [x0, z0], [x1, z0], [x1, z1], [x0, z1],
      ].map(([wx, wz]) => {
        const wy = isWater(wx, wz) ? -2 : terrainHeight(wx, wz);
        return project(p, wx, wy, wz);
      });
      if (corners.some((c) => c === null)) continue;
      ctx.fillStyle = groundColour(x0, z0);
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let k = 1; k < 4; k += 1) ctx.lineTo(corners[k].x, corners[k].y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function isWater(x, z) {
    if (z > RUNWAY.zStart - 650) return Math.abs(x) > 190; // the harbour opens out
    return Math.abs(x - riverX(z)) < 26;
  }

  function groundColour(x, z) {
    if (isWater(x, z)) return '#2f7fc4';
    if (z >= RUNWAY.zStart - 60 && Math.abs(x) < 120) return '#9aa0a3'; // airfield apron
    const h = terrainHeight(x, z);
    const patch = Math.sin(Math.floor(x / 85) * 12.9 + Math.floor(z / 130) * 7.7) > 0.25;
    if (h > 95) return '#7d8b74';
    if (h > 55) return '#5e9153';
    return patch ? '#86b364' : '#6fae57';
  }

  function drawRunway(p) {
    const corners = [
      [-RUNWAY.halfWidth, RUNWAY.zStart], [RUNWAY.halfWidth, RUNWAY.zStart],
      [RUNWAY.halfWidth, RUNWAY.zEnd], [-RUNWAY.halfWidth, RUNWAY.zEnd],
    ].map(([wx, wz]) => project(p, wx, 0.5, wz));
    if (corners.some((c) => c === null)) return;
    ctx.fillStyle = '#3c4147';
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let k = 1; k < 4; k += 1) ctx.lineTo(corners[k].x, corners[k].y);
    ctx.closePath();
    ctx.fill();
    // Centreline dashes and threshold marks.
    ctx.strokeStyle = '#f5f7f8';
    ctx.lineWidth = Math.max(1, corners[0].scale * 0.8);
    ctx.setLineDash([18 * corners[0].scale * 0.1 + 4, 14]);
    ctx.beginPath();
    const midA = project(p, 0, 0.6, RUNWAY.zStart);
    const midB = project(p, 0, 0.6, RUNWAY.zEnd);
    if (midA && midB) {
      ctx.moveTo(midA.x, midA.y);
      ctx.lineTo(midB.x, midB.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Approach lights.
    ctx.fillStyle = '#ffd94d';
    for (let i = 0; i < 5; i += 1) {
      const spot = project(p, 0, 1, RUNWAY.zStart - 60 - i * 46);
      if (spot) {
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, Math.max(1.2, spot.scale * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRings(p, rings) {
    for (const ring of rings) {
      if (ring.passed && !ring.hit) continue;
      const dz = ring.z - p.z;
      if (dz < 4 || dz > VIEW_AHEAD) continue;
      const pts = [];
      for (let a = 0; a <= 24; a += 1) {
        const ang = (a / 24) * Math.PI * 2;
        pts.push(project(p, ring.x + Math.cos(ang) * ring.radius, ring.alt + Math.sin(ang) * ring.radius, ring.z));
      }
      if (pts.some((pt) => pt === null)) continue;
      const next = rings.find((r) => !r.passed);
      const isNext = next === ring;
      ctx.strokeStyle = ring.hit ? '#7dff8a' : isNext ? '#ffb02e' : 'rgba(255,176,46,0.55)';
      ctx.lineWidth = Math.max(1.5, pts[0].scale * 1.1);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k += 1) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.stroke();
      if (isNext) {
        const centre = project(p, ring.x, ring.alt, ring.z);
        if (centre) {
          ctx.fillStyle = 'rgba(255,176,46,0.9)';
          ctx.beginPath();
          ctx.arc(centre.x, centre.y, Math.max(2, pts[0].scale * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPlane(p) {
    const cx = width / 2;
    const cy = height * 0.68;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.roll * 0.8);
    const s = Math.min(width, height) / 560;
    ctx.scale(s, s);
    // Shadow of the wing line and fuselage, drawn as a small chase-view jet
    // of our own design: the "Harbor Gull", cream and teal.
    ctx.fillStyle = 'rgba(20,40,30,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 46, 88, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Main wing.
    ctx.fillStyle = '#e8e3d3';
    ctx.beginPath();
    ctx.moveTo(-118, 16);
    ctx.lineTo(-16, -4);
    ctx.lineTo(16, -4);
    ctx.lineTo(118, 16);
    ctx.lineTo(96, 30);
    ctx.lineTo(-96, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1f7a8c';
    ctx.fillRect(-118, 14, 236, 5);
    // Fuselage.
    ctx.fillStyle = '#f2eee0';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.quadraticCurveTo(17, -30, 15, 22);
    ctx.quadraticCurveTo(12, 46, 0, 50);
    ctx.quadraticCurveTo(-12, 46, -15, 22);
    ctx.quadraticCurveTo(-17, -30, 0, -64);
    ctx.fill();
    // Canopy.
    ctx.fillStyle = '#274b63';
    ctx.beginPath();
    ctx.ellipse(0, -26, 8.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-2.5, -31, 3.4, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.fillStyle = '#1f7a8c';
    ctx.beginPath();
    ctx.moveTo(-4, 34);
    ctx.lineTo(0, 6);
    ctx.lineTo(4, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8e3d3';
    ctx.fillRect(-32, 40, 64, 8);
    // Prop blur when the engine is turning.
    if (p.throttle > 0.04) {
      ctx.strokeStyle = 'rgba(240,240,240,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -66, 15, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCockpitAndInstruments(state) {
    const p = state.plane;
    // Cockpit sill across the bottom.
    const sillGrad = ctx.createLinearGradient(0, height * 0.84, 0, height);
    sillGrad.addColorStop(0, '#3a3f45');
    sillGrad.addColorStop(1, '#191c20');
    ctx.fillStyle = sillGrad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.9);
    ctx.quadraticCurveTo(width / 2, height * 0.8, width, height * 0.9);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    const cy = height * 0.925;
    drawHorizonGauge(width * 0.5, cy, 44, p);
    drawDial(width * 0.5 - 128, cy, 36, 'ALT', `${Math.round(p.alt)}`, 'm', p.alt / WORLD.ceiling);
    drawDial(width * 0.5 + 128, cy, 36, 'SPD', `${Math.round(p.speed * 3.6)}`, 'km/h', p.speed / 90);
    drawFuel(width * 0.5 + 218, cy, p.fuel);

    // Heading tape along the top.
    ctx.fillStyle = 'rgba(10,18,28,0.55)';
    ctx.fillRect(width / 2 - 130, 12, 260, 26);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let off = -40; off <= 40; off += 10) {
      const hdg = ((Math.round(p.heading / 10) * 10 + off) % 360 + 360) % 360;
      const x = width / 2 + (off - (p.heading % 10)) * 2.6;
      ctx.fillText(String(hdg).padStart(3, '0'), x, 30);
    }
    ctx.fillStyle = '#ffb02e';
    ctx.fillRect(width / 2 - 1, 36, 2, 6);

    // HUD readouts, top corners.
    ctx.textAlign = 'left';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(`ALT ${Math.round(p.alt)} m`, 18, 30);
    ctx.fillText(`SPD ${Math.round(p.speed * 3.6)} km/h`, 18, 54);
    ctx.fillText(`HDG ${String(Math.round(p.heading)).padStart(3, '0')}°`, 18, 78);
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, width - 18, 30);
    ctx.fillText(`RINGS ${state.ringsHit}/${RING.count}`, width - 18, 54);
    ctx.fillText(`FUEL ${Math.round(p.fuel)}%`, width - 18, 78);
    ctx.shadowBlur = 0;

    if (state.message && state.messageTime > 0) {
      ctx.textAlign = 'center';
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.fillStyle = '#ffd94d';
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 6;
      ctx.fillText(state.message, width / 2, height * 0.3);
      ctx.shadowBlur = 0;
    }
  }

  function drawHorizonGauge(x, y, r, p) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-p.roll);
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-r, -r + p.pitch * 60, r * 2, r * 2);
    ctx.fillStyle = '#8a6b46';
    ctx.fillRect(-r, p.pitch * 60, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r, p.pitch * 60);
    ctx.lineTo(r, p.pitch * 60);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#cfd6dd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x - 5, y);
    ctx.moveTo(x + 5, y);
    ctx.lineTo(x + 16, y);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 5);
    ctx.stroke();
    label(x, y + r + 13, 'HORIZON');
  }

  function drawDial(x, y, r, name, value, unit, frac) {
    ctx.fillStyle = '#12161b';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cfd6dd';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = '#9fb2c1';
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6));
      ctx.lineTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11));
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(value, x, y + r * 0.52);
    label(x, y + r + 13, `${name} ${unit}`);
  }

  function drawFuel(x, y, fuel) {
    ctx.fillStyle = '#12161b';
    ctx.fillRect(x - 10, y - 34, 20, 68);
    ctx.strokeStyle = '#cfd6dd';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 10, y - 34, 20, 68);
    ctx.fillStyle = fuel < 22 ? '#e5484d' : '#57c84b';
    const h = (fuel / 100) * 62;
    ctx.fillRect(x - 7, y + 31 - h, 14, h);
    label(x, y + 47, 'FUEL');
  }

  function label(x, y, text) {
    ctx.fillStyle = '#aeb9c2';
    ctx.font = '600 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
  }

  function panel(title, lines, accent) {
    ctx.fillStyle = 'rgba(8,14,22,0.72)';
    const w = Math.min(560, width * 0.86);
    const h = 64 + lines.length * 27;
    const x = (width - w) / 2;
    const y = (height - h) / 2 - 30;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(title, width / 2, y + 46);
    ctx.fillStyle = '#eaf2f8';
    ctx.font = '500 16px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, width / 2, y + 82 + i * 27));
  }

  function draw(state, screen, best) {
    if (width === 0) resize();
    const p = state.plane;
    drawSky(p);
    drawTerrain(p);
    drawRunway(p);
    drawRings(p, state.rings);
    drawPlane(p);
    drawCockpitAndInstruments(state);

    if (screen === SCREEN_TITLE) {
      panel('SKY HARBOR RUN', [
        'Fly the coastal valley, thread the golden rings,',
        'then land on the harbour runway.',
        'Arrows / WASD steer · Shift / Ctrl throttle · Mouse drag steers',
        'Press Enter or tap to take off',
      ], '#ffd94d');
    } else if (screen === SCREEN_OVER) {
      const title = state.landed ? 'TOUCHDOWN!' : 'FLIGHT OVER';
      const lines = state.landed
        ? [`Score ${Math.floor(state.score)} · Rings ${state.ringsHit}/${RING.count}`, `Best ${Math.max(best, Math.floor(state.score))}`, 'Press Enter to fly again']
        : [state.crashReason || 'The flight ended early.', `Score ${Math.floor(state.score)} · Rings ${state.ringsHit}/${RING.count}`, 'Press Enter to try again'];
      panel(title, lines, state.landed ? '#7dff8a' : '#ff8a7d');
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['Press P or Esc to resume'], '#eaf6ff');
    }
  }

  return { draw, resize };
}
