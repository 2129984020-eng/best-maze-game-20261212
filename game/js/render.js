// Canvas rendering: stone maze, lantern light, fog of war, hooded explorer,
// glowing exit portal, keys, gems and the corner minimap.
import { cellIndex } from './maze.js';

function mix(a, b, t) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

// 1 = fully lantern-lit, ~0.55 = explored memory, ~0.16 = unexplored dark.
export function cellBrightness(state, x, y) {
  const dx = x - state.player.px;
  const dy = y - state.player.py;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const lit = dist <= 2.1 ? 1 : dist >= 4.2 ? 0 : 1 - (dist - 2.1) / 2.1;
  const explored = state.explored.has(cellIndex(state.maze, x, y));
  return Math.max(0.16, explored ? 0.55 : 0.16, lit);
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawFloorAndWalls(ctx, view, state) {
  const { maze } = state;
  const t = view.tile;
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const b = cellBrightness(state, x, y);
      const checker = (x + y) % 2 === 0;
      const warm = checker ? [112, 88, 62] : [98, 76, 54];
      ctx.fillStyle = mix([16, 18, 34], warm, b);
      ctx.fillRect(view.ox + x * t, view.oy + y * t, t + 1, t + 1);
      if (b > 0.3) {
        ctx.fillStyle = `rgba(0,0,0,${0.16 * b})`;
        const sx = view.ox + (x + 0.2 + hash2(x, y) * 0.55) * t;
        const sy = view.oy + (y + 0.2 + hash2(y, x + 9) * 0.55) * t;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, t * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const wallT = Math.max(3, t * 0.24);
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const cell = maze.cells[cellIndex(maze, x, y)];
      const b = cellBrightness(state, x, y);
      const px = view.ox + x * t;
      const py = view.oy + y * t;
      const drawWall = (wx, wy, ww, wh) => {
        ctx.fillStyle = mix([24, 27, 48], [86, 96, 128], b);
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = mix([38, 42, 70], [150, 162, 196], b);
        if (ww >= wh) ctx.fillRect(wx, wy, ww, Math.max(1.5, wh * 0.32));
        else ctx.fillRect(wx, wy, Math.max(1.5, ww * 0.32), wh);
      };
      if (cell.walls[0]) drawWall(px - wallT / 2, py - wallT / 2, t + wallT, wallT);
      if (cell.walls[3]) drawWall(px - wallT / 2, py - wallT / 2, wallT, t + wallT);
      if (y === maze.height - 1 && cell.walls[2]) drawWall(px - wallT / 2, py + t - wallT / 2, t + wallT, wallT);
      if (x === maze.width - 1 && cell.walls[1]) drawWall(px + t - wallT / 2, py - wallT / 2, wallT, t + wallT);
    }
  }
}

function drawGem(ctx, cx, cy, t, timeMs, seed) {
  const sparkle = 0.75 + 0.25 * Math.sin(timeMs / 240 + seed * 1.7);
  const r = t * 0.24 * sparkle;
  ctx.save();
  ctx.shadowColor = 'rgba(80,220,255,0.9)';
  ctx.shadowBlur = t * 0.45;
  ctx.fillStyle = '#59e3ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.72, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.55);
  ctx.lineTo(cx + r * 0.34, cy);
  ctx.lineTo(cx, cy + r * 0.2);
  ctx.lineTo(cx - r * 0.34, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, cx, cy, t, timeMs) {
  const bob = Math.sin(timeMs / 320) * t * 0.05;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(-0.6);
  ctx.shadowColor = 'rgba(255,200,60,0.95)';
  ctx.shadowBlur = t * 0.4;
  ctx.strokeStyle = '#ffcf4d';
  ctx.fillStyle = '#ffcf4d';
  ctx.lineWidth = Math.max(2, t * 0.11);
  ctx.beginPath();
  ctx.arc(-t * 0.16, 0, t * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(t * 0.34, 0);
  ctx.stroke();
  ctx.fillRect(t * 0.2, 0, t * 0.09, t * 0.2);
  ctx.fillRect(t * 0.32, 0, t * 0.09, t * 0.26);
  ctx.restore();
}

function drawExitPortal(ctx, view, state, timeMs) {
  const { maze } = state;
  const t = view.tile;
  const seen = state.explored.has(cellIndex(maze, maze.exit.x, maze.exit.y));
  if (!seen) return;
  const cx = view.ox + (maze.exit.x + 0.5) * t;
  const cy = view.oy + (maze.exit.y + 0.5) * t;
  const locked = state.keysHeld < state.keysNeeded;
  const pulse = 0.85 + 0.15 * Math.sin(timeMs / 300);
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 1.5);
  glow.addColorStop(0, locked ? 'rgba(255,120,80,0.55)' : 'rgba(90,255,190,0.6)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - t * 1.5, cy - t * 1.5, t * 3, t * 3);
  ctx.shadowColor = locked ? '#ff8a5c' : '#4dffb8';
  ctx.shadowBlur = t * 0.6 * pulse;
  ctx.strokeStyle = locked ? '#ffb08a' : '#8affd2';
  ctx.lineWidth = Math.max(2.5, t * 0.13);
  ctx.beginPath();
  ctx.ellipse(cx, cy, t * 0.3, t * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = locked ? 'rgba(255,140,90,0.35)' : 'rgba(90,255,190,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, t * 0.24, t * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  if (locked) {
    ctx.strokeStyle = '#d8deee';
    ctx.lineWidth = Math.max(2, t * 0.09);
    for (const off of [-0.16, 0, 0.16]) {
      ctx.beginPath();
      ctx.moveTo(cx + off * t, cy - t * 0.4);
      ctx.lineTo(cx + off * t, cy + t * 0.4);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffcf4d';
    ctx.fillRect(cx - t * 0.13, cy - t * 0.02, t * 0.26, t * 0.24);
    ctx.strokeStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(cx, cy - t * 0.02, t * 0.11, Math.PI, 0);
    ctx.stroke();
  }
  ctx.font = `700 ${Math.max(10, t * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,10,20,0.75)';
  const label = locked ? `EXIT 🔒 ${state.keysHeld}/${state.keysNeeded}` : 'EXIT ➜';
  const w = ctx.measureText(label).width + 12;
  ctx.fillRect(cx - w / 2, cy - t * 1.08, w, Math.max(15, t * 0.55));
  ctx.fillStyle = locked ? '#ffc4a3' : '#a7ffd9';
  ctx.fillText(label, cx, cy - t * 1.08 + Math.max(12, t * 0.42));
  ctx.restore();
}

function drawPlayer(ctx, view, state, timeMs) {
  const t = view.tile;
  const bob = state.moving ? Math.abs(Math.sin(timeMs / 90)) * t * 0.07 : Math.sin(timeMs / 500) * t * 0.025;
  const cx = view.ox + (state.player.px + 0.5) * t;
  const cy = view.oy + (state.player.py + 0.5) * t - bob;
  const flip = state.player.dir === 'west' ? -1 : 1;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, view.oy + (state.player.py + 0.88) * t, t * 0.3, t * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = '#b8433a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.42);
  ctx.quadraticCurveTo(cx + t * 0.34, cy - t * 0.05, cx + t * 0.3, cy + t * 0.42);
  ctx.quadraticCurveTo(cx, cy + t * 0.3, cx - t * 0.3, cy + t * 0.42);
  ctx.quadraticCurveTo(cx - t * 0.34, cy - t * 0.05, cx, cy - t * 0.42);
  ctx.fill();
  ctx.fillStyle = '#8f2f2a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.42);
  ctx.quadraticCurveTo(cx + flip * t * 0.3, cy, cx + flip * t * 0.28, cy + t * 0.4);
  ctx.quadraticCurveTo(cx, cy + t * 0.28, cx, cy - t * 0.42);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#7a2823';
  ctx.beginPath();
  ctx.arc(cx, cy - t * 0.28, t * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(cx + flip * t * 0.03, cy - t * 0.24, t * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1c14';
  ctx.beginPath();
  ctx.arc(cx + flip * t * 0.09, cy - t * 0.26, Math.max(1.2, t * 0.03), 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand
  const lx = cx + flip * t * 0.4;
  const ly = cy + t * 0.16 + Math.sin(timeMs / 260) * t * 0.03;
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx + flip * t * 0.18, cy + t * 0.05);
  ctx.lineTo(lx, ly - t * 0.14);
  ctx.stroke();
  ctx.shadowColor = 'rgba(255,190,80,1)';
  ctx.shadowBlur = t * 0.7;
  ctx.fillStyle = '#ffd873';
  ctx.fillRect(lx - t * 0.11, ly - t * 0.14, t * 0.22, t * 0.3);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6b4a26';
  ctx.strokeRect(lx - t * 0.11, ly - t * 0.14, t * 0.22, t * 0.3);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(lx, ly, t * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, view, state, timeMs) {
  const { maze } = state;
  ctx.fillStyle = '#0b0e1d';
  ctx.fillRect(0, 0, view.canvasW, view.canvasH);
  drawFloorAndWalls(ctx, view, state);
  const t = view.tile;
  for (const gem of state.gems) {
    if (gem.taken) continue;
    if (!state.explored.has(cellIndex(maze, gem.x, gem.y))) continue;
    drawGem(ctx, view.ox + (gem.x + 0.5) * t, view.oy + (gem.y + 0.5) * t, t, timeMs, gem.x + gem.y * 3);
  }
  for (const key of state.keys) {
    if (key.taken) continue;
    if (!state.explored.has(cellIndex(maze, key.x, key.y))) continue;
    drawKey(ctx, view.ox + (key.x + 0.5) * t, view.oy + (key.y + 0.5) * t, t, timeMs);
  }
  // Warm lantern light wash over the lit area.
  const pcx = view.ox + (state.player.px + 0.5) * t;
  const pcy = view.oy + (state.player.py + 0.5) * t;
  const light = ctx.createRadialGradient(pcx, pcy, t * 0.4, pcx, pcy, t * 4.4);
  light.addColorStop(0, 'rgba(255,196,96,0.34)');
  light.addColorStop(0.55, 'rgba(255,170,80,0.13)');
  light.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = light;
  ctx.fillRect(pcx - t * 4.4, pcy - t * 4.4, t * 8.8, t * 8.8);
  drawExitPortal(ctx, view, state, timeMs);
  drawPlayer(ctx, view, state, timeMs);
}

export function drawMinimap(ctx, state) {
  const { maze } = state;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = 'rgba(8,11,24,0.92)';
  ctx.fillRect(0, 0, w, h);
  const t = Math.min((w - 8) / maze.width, (h - 8) / maze.height);
  const ox = (w - t * maze.width) / 2;
  const oy = (h - t * maze.height) / 2;
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(ox + x * t, oy + y * t, Math.ceil(t), Math.ceil(t));
    }
  }
  ctx.strokeStyle = 'rgba(20,24,44,0.9)';
  ctx.lineWidth = 1;
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      const cell = maze.cells[cellIndex(maze, x, y)];
      ctx.beginPath();
      if (cell.walls[0]) { ctx.moveTo(ox + x * t, oy + y * t); ctx.lineTo(ox + (x + 1) * t, oy + y * t); }
      if (cell.walls[3]) { ctx.moveTo(ox + x * t, oy + y * t); ctx.lineTo(ox + x * t, oy + (y + 1) * t); }
      ctx.stroke();
    }
  }
  if (state.explored.has(cellIndex(maze, maze.exit.x, maze.exit.y))) {
    ctx.fillStyle = '#3dffb0';
    ctx.beginPath();
    ctx.arc(ox + (maze.exit.x + 0.5) * t, oy + (maze.exit.y + 0.5) * t, Math.max(3, t * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff5545';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ox + (state.player.px + 0.5) * t, oy + (state.player.py + 0.5) * t, Math.max(3, t * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8e2d0';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP', 6, 13);
}
