// Maze generation (seeded recursive backtracker) and BFS pathfinding.
// Pure logic, no DOM: this module is also imported by the Node test script.

export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 0, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, wall: 1, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, wall: 2, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function cellIndex(maze, x, y) {
  return y * maze.width + x;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return null;
  return maze.cells[cellIndex(maze, x, y)];
}

export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  const result = [];
  if (!cell) return result;
  for (const dir of DIRECTIONS) {
    if (!cell.walls[dir.wall]) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (cellAt(maze, nx, ny)) result.push({ x: nx, y: ny, dir: dir.name });
    }
  }
  return result;
}

export function distancesFrom(maze, start) {
  const dist = new Array(maze.width * maze.height).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist[cellIndex(maze, cur.x, cur.y)];
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (dist[i] === -1) {
        dist[i] = d + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const prev = new Map();
  const seen = new Set([cellIndex(maze, from.x, from.y)]);
  const queue = [{ x: from.x, y: from.y }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (seen.has(i)) continue;
      seen.add(i);
      prev.set(i, cur);
      if (next.x === to.x && next.y === to.y) {
        const path = [{ x: to.x, y: to.y }];
        let step = cur;
        while (!(step.x === from.x && step.y === from.y)) {
          path.push({ x: step.x, y: step.y });
          step = prev.get(cellIndex(maze, step.x, step.y));
        }
        path.push({ x: from.x, y: from.y });
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

export function generateMaze(width, height, seed) {
  const rng = createRng(seed);
  const cells = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const maze = { width, height, cells, seed };
  // Recursive backtracker (iterative stack version).
  const stack = [cells[cellIndex(maze, 0, height - 1)]];
  stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const next = cellAt(maze, cur.x + dir.dx, cur.y + dir.dy);
      if (next && !next.visited) options.push({ dir, next });
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const { dir, next } = options[Math.floor(rng() * options.length)];
    cur.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Braid a few loops so chases and detours feel less like a single corridor.
  const braidCount = Math.floor(width * height * 0.035);
  for (let i = 0; i < braidCount; i++) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const dir = DIRECTIONS[Math.floor(rng() * DIRECTIONS.length)];
    const next = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
    if (next) {
      cell.walls[dir.wall] = false;
      next.walls[dir.opposite] = false;
    }
  }
  maze.start = { x: 0, y: height - 1 };
  const dist = distancesFrom(maze, maze.start);
  let exit = maze.start;
  let best = -1;
  for (const cell of cells) {
    const d = dist[cellIndex(maze, cell.x, cell.y)];
    // Prefer far cells, with a nudge toward the top-right corner.
    const score = d + (cell.x / width + (height - 1 - cell.y) / height) * 2;
    if (score > best) {
      best = score;
      exit = { x: cell.x, y: cell.y };
    }
  }
  maze.exit = exit;
  maze.solution = findPath(maze, maze.start, maze.exit);
  maze.deadEnds = cells
    .filter((c) => c.walls.filter(Boolean).length === 3)
    .map((c) => ({ x: c.x, y: c.y }));
  return maze;
}

// Keys and gems hide in dead ends far from the start, spaced apart.
export function placeItems(maze, seed, keyCount, gemCount) {
  const rng = createRng(seed * 7919 + 104729);
  const dist = distancesFrom(maze, maze.start);
  const solutionSet = new Set(maze.solution.map((p) => cellIndex(maze, p.x, p.y)));
  const reserved = new Set([
    cellIndex(maze, maze.start.x, maze.start.y),
    cellIndex(maze, maze.exit.x, maze.exit.y),
  ]);
  const candidates = maze.cells
    .filter((c) => !reserved.has(cellIndex(maze, c.x, c.y)))
    .map((c) => ({
      x: c.x,
      y: c.y,
      dist: dist[cellIndex(maze, c.x, c.y)],
      deadEnd: c.walls.filter(Boolean).length === 3,
      onSolution: solutionSet.has(cellIndex(maze, c.x, c.y)),
      jitter: rng(),
    }))
    .filter((c) => c.dist >= 5)
    .sort((a, b) => {
      const rank = (c) => (c.deadEnd ? 0 : 1) + (c.onSolution ? 0.5 : 0);
      return rank(a) - rank(b) || b.dist + b.jitter * 6 - (a.dist + a.jitter * 6);
    });
  const chosen = [];
  const pickSpaced = (count, minGap) => {
    const picked = [];
    for (const cand of candidates) {
      if (picked.length >= count) break;
      if (chosen.some((c) => Math.abs(c.x - cand.x) + Math.abs(c.y - cand.y) < minGap)) continue;
      picked.push({ x: cand.x, y: cand.y, taken: false });
      chosen.push(cand);
    }
    return picked;
  };
  const keys = pickSpaced(keyCount, 6);
  if (keys.length < keyCount) keys.push(...pickSpaced(keyCount - keys.length, 1));
  const gems = pickSpaced(gemCount, 4);
  if (gems.length < gemCount) gems.push(...pickSpaced(gemCount - gems.length, 1));
  return { keys, gems };
}
