// Lantern Maze — game state, run loop, HUD, panels and screenshot modes.
import { generateMaze, placeItems, findPath, cellIndex, cellAt, DIRECTIONS } from './maze.js';
import { LEVELS } from './levels.js';
import { drawScene, drawMinimap } from './render.js';
import { bindInput } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const minimapCtx = document.getElementById('minimap').getContext('2d');
const sound = new SoundBank();
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const shotSeed = Number.parseInt(params.get('seed') || '7', 10) || 7;

const progress = loadProgress();
let selectedLevel = Math.min(progress.unlocked, LEVELS.length - 1);
let state = null;
let view = { tile: 32, ox: 0, oy: 0, canvasW: 960, canvasH: 600 };
let heldDirections = [];
let moveQueue = [];
let toastTimer = 0;

function loadProgress() {
  try {
    const raw = localStorage.getItem('lantern-maze-progress');
    if (raw) {
      const parsed = JSON.parse(raw);
      return { unlocked: parsed.unlocked || 0, bestTimes: parsed.bestTimes || {}, bestScore: parsed.bestScore || 0 };
    }
  } catch { /* storage unavailable (e.g. some file:// setups) */ }
  return { unlocked: 0, bestTimes: {}, bestScore: 0 };
}

function saveProgress() {
  try {
    localStorage.setItem('lantern-maze-progress', JSON.stringify(progress));
  } catch { /* ignore */ }
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function showPanel(id) {
  for (const panel of ['panel-title', 'panel-pause', 'panel-complete', 'panel-fail', 'panel-victory']) {
    $(panel).hidden = panel !== id;
  }
}

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function revealAround(x, y, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius + radius) continue;
      const cell = cellAt(state.maze, x + dx, y + dy);
      if (cell) state.explored.add(cellIndex(state.maze, cell.x, cell.y));
    }
  }
}

function newRun(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const maze = generateMaze(level.width, level.height, seed);
  const items = placeItems(maze, seed, level.keys, level.gems);
  state = {
    mode: 'playing',
    levelIndex,
    level,
    maze,
    keys: items.keys,
    gems: items.gems,
    keysHeld: 0,
    keysNeeded: level.keys,
    gemsCollected: 0,
    player: { x: maze.start.x, y: maze.start.y, px: maze.start.x, py: maze.start.y, dir: 'east' },
    explored: new Set(),
    steps: 0,
    score: 0,
    timeLeft: level.time,
    timeTotal: level.time,
    moving: false,
    target: null,
    totalScore: state ? state.totalScore : 0,
    totalSteps: state ? state.totalSteps : 0,
  };
  heldDirections = [];
  moveQueue = [];
  revealAround(state.player.x, state.player.y, 3);
  resizeCanvas();
  updateHud();
  return state;
}

function updateHud() {
  if (!state) return;
  $('hud-level').textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  $('hud-time').textContent = formatTime(state.timeLeft);
  const bar = $('time-bar');
  bar.style.width = `${Math.max(0, (state.timeLeft / state.timeTotal) * 100)}%`;
  bar.classList.toggle('low', state.timeLeft <= state.timeTotal * 0.25);
  $('hud-steps').textContent = String(state.steps);
  $('hud-keys').textContent = `🔑 ${state.keysHeld}/${state.keysNeeded}`;
  $('hud-gems').textContent = `💎 ${state.gemsCollected}/${state.gems.length}`;
  $('hud-score').textContent = String(state.score);
}

function resizeCanvas() {
  if (!state) return;
  const stage = $('stage');
  const availW = Math.max(320, stage.clientWidth - 20);
  const availH = Math.max(320, stage.clientHeight - 20);
  const tile = Math.max(12, Math.floor(Math.min(availW / state.maze.width, availH / state.maze.height)));
  view = {
    tile,
    ox: tile * 0.4,
    oy: tile * 0.4,
    canvasW: Math.round(state.maze.width * tile + tile * 0.8),
    canvasH: Math.round(state.maze.height * tile + tile * 0.8),
  };
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = view.canvasW * dpr;
  canvas.height = view.canvasH * dpr;
  canvas.style.width = `${view.canvasW}px`;
  canvas.style.height = `${view.canvasH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(performance.now());
}

function draw(timeMs) {
  if (!state) return;
  drawScene(ctx, view, state, shotMode ? 1200 : timeMs);
  drawMinimap(minimapCtx, state);
}

function tryStep(directionName) {
  if (!state || state.mode !== 'playing' || state.target) return false;
  const dir = DIRECTIONS.find((d) => d.name === directionName);
  const cell = cellAt(state.maze, state.player.x, state.player.y);
  state.player.dir = directionName;
  if (cell.walls[dir.wall]) {
    sound.play('bump');
    return false;
  }
  state.target = { x: state.player.x + dir.dx, y: state.player.y + dir.dy };
  state.moving = true;
  return true;
}

function arriveAtCell() {
  const { x, y } = state.player;
  state.steps += 1;
  revealAround(x, y, 3);
  for (const gem of state.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true;
      state.gemsCollected += 1;
      state.score += 100;
      sound.play('gem');
      toast('💎 Gem collected! +100');
    }
  }
  for (const key of state.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      state.keysHeld += 1;
      state.score += 250;
      sound.play(state.keysHeld >= state.keysNeeded ? 'unlock' : 'key');
      toast(state.keysHeld >= state.keysNeeded
        ? '🔓 All keys found — the EXIT gate is open!'
        : `🔑 Key ${state.keysHeld}/${state.keysNeeded} — keep searching!`);
    }
  }
  if (x === state.maze.exit.x && y === state.maze.exit.y) {
    if (state.keysHeld >= state.keysNeeded) {
      completeLevel();
    } else {
      toast(`🔒 Locked! You need ${state.keysNeeded - state.keysHeld} more key(s).`);
      sound.play('bump');
    }
  }
  updateHud();
}

function completeLevel() {
  state.mode = 'complete';
  const timeBonus = Math.round(state.timeLeft) * 10;
  state.score += 500 + timeBonus;
  state.totalScore += state.score;
  state.totalSteps += state.steps;
  const timeUsed = state.timeTotal - state.timeLeft;
  const optimal = state.maze.solution.length;
  let stars = 1;
  if (state.timeLeft >= state.timeTotal * 0.3) stars += 1;
  if (state.steps <= optimal * 1.7) stars += 1;
  state.stars = stars;
  const prevBest = progress.bestTimes[state.levelIndex];
  const isBest = !prevBest || timeUsed < prevBest;
  if (isBest) progress.bestTimes[state.levelIndex] = Math.round(timeUsed);
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length - 1, state.levelIndex + 1));
  progress.bestScore = Math.max(progress.bestScore, state.totalScore);
  saveProgress();
  sound.play('win');
  updateHud();
  if (state.levelIndex === LEVELS.length - 1) {
    $('victory-score').textContent = String(state.totalScore);
    $('victory-steps').textContent = String(state.totalSteps);
    showPanel('panel-victory');
    return;
  }
  $('complete-stars').innerHTML = '★'.repeat(stars) + `<span class="dim">${'★'.repeat(3 - stars)}</span>`;
  $('complete-time').textContent = formatTime(state.timeLeft);
  $('complete-steps').textContent = String(state.steps);
  $('complete-gems').textContent = `${state.gemsCollected}/${state.gems.length}`;
  $('complete-score').textContent = String(state.score);
  $('complete-best').textContent = isBest ? '🏅 New best time for this level!' : `Best time: ${formatTime(prevBest)} used`;
  showPanel('panel-complete');
}

function failLevel() {
  state.mode = 'failed';
  state.timeLeft = 0;
  sound.play('lose');
  $('fail-steps').textContent = String(state.steps);
  $('fail-gems').textContent = `${state.gemsCollected}/${state.gems.length}`;
  $('fail-score').textContent = String(state.score);
  updateHud();
  showPanel('panel-fail');
}

function startLevel(levelIndex, seed) {
  const runSeed = seed ?? (Date.now() % 1000000000);
  newRun(levelIndex, runSeed);
  state.mode = 'playing';
  showPanel(null);
  toast(`Level ${levelIndex + 1}: ${LEVELS[levelIndex].name} — find the EXIT!`);
}

function goToTitle() {
  selectedLevel = Math.min(progress.unlocked, LEVELS.length - 1);
  newRun(selectedLevel, shotMode ? shotSeed : 4242);
  // Title backdrop: the whole maze dimly visible behind the panel.
  for (const cell of state.maze.cells) state.explored.add(cellIndex(state.maze, cell.x, cell.y));
  state.player.px = state.maze.width / 2;
  state.player.py = state.maze.height / 2;
  state.mode = 'title';
  buildLevelSelect();
  showPanel('panel-title');
  updateHud();
  draw(performance.now());
}

function buildLevelSelect() {
  const wrap = $('level-select');
  wrap.innerHTML = '';
  LEVELS.forEach((level, i) => {
    const button = document.createElement('button');
    button.className = 'level-button' + (i === selectedLevel ? ' selected' : '');
    const locked = i > progress.unlocked;
    button.disabled = locked;
    button.innerHTML = locked ? `🔒<small>Level ${i + 1}</small>` : `${i + 1}<small>${level.width}×${level.height}${level.keys ? ` · 🔑${level.keys}` : ''}</small>`;
    button.title = level.name;
    button.addEventListener('click', () => {
      selectedLevel = i;
      buildLevelSelect();
    });
    wrap.appendChild(button);
  });
}

// ---------- Screenshot states (deterministic) ----------
function simulateWalk(fraction, extraSteps) {
  const path = state.maze.solution;
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i <= upto && i < path.length; i++) {
    revealAround(path[i].x, path[i].y, 3);
  }
  const spot = path[Math.min(upto, path.length - 1)];
  state.player.x = spot.x;
  state.player.y = spot.y;
  state.player.px = spot.x;
  state.player.py = spot.y;
  state.player.dir = 'east';
  state.steps = upto + extraSteps;
}

function collectNearestGems(count) {
  const sorted = [...state.gems].sort((a, b) =>
    (Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y)) -
    (Math.abs(b.x - state.player.x) + Math.abs(b.y - state.player.y)));
  for (const gem of sorted.slice(0, count)) {
    gem.taken = true;
    state.gemsCollected += 1;
    state.score += 100;
    revealAround(gem.x, gem.y, 2);
  }
}

function setupShot() {
  if (shotMode === 'start') {
    selectedLevel = 0;
    newRun(0, shotSeed);
    for (const cell of state.maze.cells) state.explored.add(cellIndex(state.maze, cell.x, cell.y));
    state.player.px = state.maze.width / 2;
    state.player.py = state.maze.height / 2;
    state.mode = 'title';
    buildLevelSelect();
    showPanel('panel-title');
  } else if (shotMode === 'play') {
    newRun(2, shotSeed); // Level 3, first locked gate
    simulateWalk(0.46, 17);
    collectNearestGems(2);
    state.timeLeft = 68;
    state.score += 150;
    state.mode = 'playing';
    showPanel(null);
  } else if (shotMode === 'play2') {
    newRun(5, shotSeed); // Level 6, twin keys, bigger maze
    simulateWalk(0.7, 29);
    collectNearestGems(3);
    if (state.keys[0]) {
      state.keys[0].taken = true;
      state.keysHeld = 1;
      state.score += 250;
      revealAround(state.keys[0].x, state.keys[0].y, 2);
    }
    revealAround(state.maze.exit.x, state.maze.exit.y, 4); // gate in view on the map
    state.timeLeft = 96;
    state.score += 200;
    state.mode = 'playing';
    showPanel(null);
  } else if (shotMode === 'end') {
    newRun(2, shotSeed);
    simulateWalk(1, 12);
    collectNearestGems(4);
    for (const key of state.keys) key.taken = true;
    state.keysHeld = state.keysNeeded;
    state.timeLeft = 41;
    state.score += 500 + 410 + 250;
    state.mode = 'complete';
    $('complete-stars').innerHTML = '★★★';
    $('complete-time').textContent = formatTime(state.timeLeft);
    $('complete-steps').textContent = String(state.steps);
    $('complete-gems').textContent = `${state.gemsCollected}/${state.gems.length}`;
    $('complete-score').textContent = String(state.score);
    $('complete-best').textContent = '🏅 New best time for this level!';
    showPanel('panel-complete');
  }
  updateHud();
  resizeCanvas();
  draw(1200);
}

// ---------- Main loop ----------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state && state.mode === 'playing' && !shotMode) {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) failLevel();
    if (state.target) {
      const speed = 6.5 * dt;
      const dx = state.target.x - state.player.px;
      const dy = state.target.y - state.player.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        state.player.px = state.target.x;
        state.player.py = state.target.y;
        state.player.x = state.target.x;
        state.player.y = state.target.y;
        state.target = null;
        state.moving = false;
        sound.play('step');
        arriveAtCell();
      } else {
        state.player.px += (dx / dist) * speed;
        state.player.py += (dy / dist) * speed;
      }
    } else if (moveQueue.length) {
      const next = moveQueue.shift();
      const dx = next.x - state.player.x;
      const dy = next.y - state.player.y;
      const dir = DIRECTIONS.find((d) => d.dx === dx && d.dy === dy);
      if (dir) tryStep(dir.name);
    } else if (heldDirections.length) {
      tryStep(heldDirections[heldDirections.length - 1]);
    }
    updateHud();
  }
  draw(now);
  requestAnimationFrame(frame);
}

// ---------- Wiring ----------
bindInput(canvas, {
  onAnyGesture: () => sound.ensureStarted(),
  onPause: () => {
    if (!state) return;
    if (state.mode === 'playing') {
      state.mode = 'paused';
      showPanel('panel-pause');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      showPanel(null);
    }
  },
  onDirection: (dir, isDown) => {
    if (isDown) {
      if (!heldDirections.includes(dir)) heldDirections.push(dir);
      moveQueue = [];
      tryStep(dir);
    } else {
      heldDirections = heldDirections.filter((d) => d !== dir);
    }
  },
  onTileClick: (offsetX, offsetY) => {
    if (!state || state.mode !== 'playing') return;
    const tx = Math.floor((offsetX - view.ox) / view.tile);
    const ty = Math.floor((offsetY - view.oy) / view.tile);
    if (!cellAt(state.maze, tx, ty)) return;
    const path = findPath(state.maze, { x: state.player.x, y: state.player.y }, { x: tx, y: ty });
    if (path && path.length > 1) moveQueue = path.slice(1);
  },
});

$('btn-start').addEventListener('click', () => { sound.ensureStarted(); startLevel(selectedLevel); });
$('btn-pause').addEventListener('click', () => {
  if (state && state.mode === 'playing') { state.mode = 'paused'; showPanel('panel-pause'); }
});
$('btn-mute').addEventListener('click', () => {
  sound.ensureStarted();
  $('btn-mute').textContent = sound.toggleMute() ? '🔇' : '🔊';
});
$('btn-resume').addEventListener('click', () => { state.mode = 'playing'; showPanel(null); });
$('btn-restart').addEventListener('click', () => startLevel(state.levelIndex));
$('btn-quit').addEventListener('click', goToTitle);
$('btn-next').addEventListener('click', () => startLevel(Math.min(LEVELS.length - 1, state.levelIndex + 1)));
$('btn-replay').addEventListener('click', () => startLevel(state.levelIndex));
$('btn-complete-title').addEventListener('click', goToTitle);
$('btn-retry').addEventListener('click', () => startLevel(state.levelIndex));
$('btn-fail-title').addEventListener('click', goToTitle);
$('btn-again').addEventListener('click', () => { state.totalScore = 0; state.totalSteps = 0; startLevel(0); });
$('btn-victory-title').addEventListener('click', goToTitle);
window.addEventListener('resize', resizeCanvas);

if (shotMode) setupShot();
else goToTitle();
requestAnimationFrame(frame);
