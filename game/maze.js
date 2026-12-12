// Lumen Maze — a little robot, a lamp, and a golden door.
// Three seeded mazes. Explore to light the map, gather light shards,
// and reach the EXIT before the clock eats your bonus.

const LEVELS = [
  { cols: 15, rows: 15, seed: 20261212, shards: 5, parSeconds: 75 },
  { cols: 21, rows: 21, seed: 77031, shards: 8, parSeconds: 120 },
  { cols: 27, rows: 27, seed: 424242, shards: 11, parSeconds: 180 },
];

const DIRS = {
  up: { dx: 0, dy: -1, wall: 0 },
  right: { dx: 1, dy: 0, wall: 1 },
  down: { dx: 0, dy: 1, wall: 2 },
  left: { dx: -1, dy: 0, wall: 3 },
};
const OPPOSITE = [2, 3, 0, 1];

// Small deterministic PRNG so every run of a level is the same maze.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Carve a perfect maze with an iterative depth-first walk.
// Each cell keeps four walls: [north, east, south, west].
function carveMaze(cols, rows, rand) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    const row = [];
    for (let x = 0; x < cols; x += 1) {
      row.push({ x, y, walls: [true, true, true, true], visited: false });
    }
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const dir of Object.values(DIRS)) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !cells[ny][nx].visited) {
        options.push({ dir, cell: cells[ny][nx] });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rand() * options.length)];
    cur.walls[pick.dir.wall] = false;
    pick.cell.walls[OPPOSITE[pick.dir.wall]] = false;
    pick.cell.visited = true;
    stack.push(pick.cell);
  }
  // Knock out a few extra walls so the maze has loops, not only dead ends.
  const loops = Math.floor(cols * rows * 0.04);
  for (let i = 0; i < loops; i += 1) {
    const x = Math.floor(rand() * cols);
    const y = Math.floor(rand() * rows);
    const dir = Object.values(DIRS)[Math.floor(rand() * 4)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
      cells[y][x].walls[dir.wall] = false;
      cells[ny][nx].walls[OPPOSITE[dir.wall]] = false;
    }
  }
  return cells;
}

// Breadth-first distances from a cell, used for exit placement and click-to-walk.
function distancesFrom(cells, sx, sy) {
  const rows = cells.length;
  const cols = cells[0].length;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue = [{ x: sx, y: sy }];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const dir of Object.values(DIRS)) {
      if (cells[cur.y][cur.x].walls[dir.wall]) continue;
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (dist[ny][nx] === -1) {
        dist[ny][nx] = dist[cur.y][cur.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

function pathTo(cells, sx, sy, tx, ty) {
  const dist = distancesFrom(cells, tx, ty);
  if (dist[sy][sx] < 0) return [];
  const path = [];
  let x = sx;
  let y = sy;
  while (x !== tx || y !== ty) {
    let stepped = false;
    for (const dir of Object.values(DIRS)) {
      if (cells[y][x].walls[dir.wall]) continue;
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (dist[ny][nx] === dist[y][x] - 1) {
        path.push({ x: nx, y: ny });
        x = nx;
        y = ny;
        stepped = true;
        break;
      }
    }
    if (!stepped) return [];
  }
  return path;
}

// Tiny WebAudio bleeps, synthesised on the fly — no audio files needed.
const Sound = {
  ctx: null,
  muted: false,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },
  step() { this.tone(320, 0.05, "triangle", 0.03); },
  bump() { this.tone(110, 0.09, "square", 0.05); },
  shard() { this.tone(880, 0.12, "sine", 0.09); this.tone(1320, 0.16, "sine", 0.07, 0.07); },
  clear() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.09, i * 0.11)); },
  win() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.09, i * 0.13)); },
};

const board = document.getElementById("board");
const bctx = board.getContext("2d");
const mini = document.getElementById("minimap");
const mctx = mini.getContext("2d");
const el = {
  level: document.getElementById("hud-level"),
  time: document.getElementById("hud-time"),
  steps: document.getElementById("hud-steps"),
  shards: document.getElementById("hud-shards"),
  score: document.getElementById("hud-score"),
  exploreFill: document.getElementById("explore-fill"),
  explorePct: document.getElementById("explore-pct"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayBody: document.getElementById("overlay-body"),
  overlayBtn: document.getElementById("overlay-btn"),
  pauseBtn: document.getElementById("btn-pause"),
  soundBtn: document.getElementById("btn-sound"),
};

const game = {
  levelIndex: 0,
  cells: [],
  cols: 0,
  rows: 0,
  player: { x: 0, y: 0, px: 0, py: 0, facing: "right" },
  exit: { x: 0, y: 0 },
  shards: new Set(),
  explored: new Set(),
  queue: [],
  anim: null,
  steps: 0,
  score: 0,
  levelScoreStart: 0,
  shardsGot: 0,
  totalSteps: 0,
  startedAt: 0,
  elapsedBeforePause: 0,
  paused: false,
  finished: false,
  bumpFlash: 0,
};

function key(x, y) { return `${x},${y}`; }

function loadLevel(index) {
  const spec = LEVELS[index];
  const rand = mulberry32(spec.seed);
  game.levelIndex = index;
  game.cols = spec.cols;
  game.rows = spec.rows;
  game.cells = carveMaze(spec.cols, spec.rows, rand);
  game.player = { x: 0, y: 0, px: 0, py: 0, facing: "right" };
  const dist = distancesFrom(game.cells, 0, 0);
  let far = { x: spec.cols - 1, y: spec.rows - 1, d: -1 };
  for (let y = 0; y < spec.rows; y += 1) {
    for (let x = 0; x < spec.cols; x += 1) {
      if (dist[y][x] > far.d) far = { x, y, d: dist[y][x] };
    }
  }
  game.exit = { x: far.x, y: far.y };
  game.shards = new Set();
  let guard = 0;
  while (game.shards.size < spec.shards && guard < 4000) {
    guard += 1;
    const x = Math.floor(rand() * spec.cols);
    const y = Math.floor(rand() * spec.rows);
    if ((x === 0 && y === 0) || (x === far.x && y === far.y)) continue;
    if (dist[y][x] >= 6) game.shards.add(key(x, y));
  }
  game.explored = new Set();
  game.queue = [];
  game.anim = null;
  game.steps = 0;
  game.shardsGot = 0;
  game.levelScoreStart = game.score;
  game.finished = false;
  game.paused = false;
  game.elapsedBeforePause = 0;
  game.startedAt = performance.now();
  el.pauseBtn.textContent = "Pause";
  el.overlay.classList.add("hidden");
  revealAround(0, 0, true);
  syncHud();
  draw();
}

function revealAround(cx, cy, first = false) {
  let fresh = 0;
  for (let y = cy - 1; y <= cy + 1; y += 1) {
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      if (x < 0 || y < 0 || x >= game.cols || y >= game.rows) continue;
      if (!game.explored.has(key(x, y))) {
        game.explored.add(key(x, y));
        fresh += 1;
      }
    }
  }
  if (!first && fresh > 0) game.score += fresh * 10;
  return fresh;
}

function elapsedSeconds() {
  if (game.finished) return game.elapsedBeforePause / 1000;
  const live = game.paused ? 0 : performance.now() - game.startedAt;
  return (game.elapsedBeforePause + live) / 1000;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function syncHud() {
  el.level.textContent = `${game.levelIndex + 1} / ${LEVELS.length}`;
  el.steps.textContent = String(game.steps);
  el.shards.textContent = `${game.shardsGot} / ${game.shards.size + game.shardsGot}`;
  el.score.textContent = String(game.score);
  const pct = Math.round((game.explored.size / (game.cols * game.rows)) * 100);
  el.explorePct.textContent = `${pct}%`;
  el.exploreFill.style.width = `${pct}%`;
}

function tryStep(name) {
  if (game.paused || game.finished) return;
  if (game.anim && performance.now() - game.anim.t0 >= game.anim.dur) game.anim = null;
  if (game.anim) return;
  const dir = DIRS[name];
  const cell = game.cells[game.player.y][game.player.x];
  game.player.facing = name;
  if (cell.walls[dir.wall]) {
    game.bumpFlash = performance.now();
    Sound.bump();
    draw();
    return;
  }
  startMove(game.player.x + dir.dx, game.player.y + dir.dy);
}

function startMove(nx, ny) {
  game.anim = {
    fromX: game.player.x,
    fromY: game.player.y,
    toX: nx,
    toY: ny,
    t0: performance.now(),
    dur: 130,
  };
  game.player.x = nx;
  game.player.y = ny;
  game.steps += 1;
  game.totalSteps += 1;
  Sound.step();
  revealAround(nx, ny);
  if (game.shards.has(key(nx, ny))) {
    game.shards.delete(key(nx, ny));
    game.shardsGot += 1;
    game.score += 50;
    Sound.shard();
  }
  syncHud();
  if (nx === game.exit.x && ny === game.exit.y) {
    finishLevel();
  }
}

function finishLevel() {
  game.finished = true;
  game.elapsedBeforePause += performance.now() - game.startedAt;
  const secs = elapsedSeconds();
  const par = LEVELS[game.levelIndex].parSeconds;
  const bonus = Math.max(0, Math.round((par - secs) * 5));
  game.score += bonus + 100;
  syncHud();
  const last = game.levelIndex === LEVELS.length - 1;
  if (last) {
    Sound.win();
    el.overlayTitle.textContent = "You made it home!";
    el.overlayBody.textContent =
      `Lumen cleared all ${LEVELS.length} mazes.\n` +
      `Final score ${game.score} · total steps ${game.totalSteps}\n` +
      `Last level: ${fmtTime(secs)} (time bonus +${bonus})`;
    el.overlayBtn.textContent = "Play again";
  } else {
    Sound.clear();
    el.overlayTitle.textContent = `Level ${game.levelIndex + 1} clear!`;
    el.overlayBody.textContent =
      `Time ${fmtTime(secs)} · steps ${game.steps} · shards ${game.shardsGot}\n` +
      `Clear bonus +100 · time bonus +${bonus}\n` +
      `Score so far: ${game.score}`;
    el.overlayBtn.textContent = "Next level";
  }
  el.overlay.classList.remove("hidden");
  draw();
}

// ---------- drawing ----------

function cellSize() {
  return board.width / Math.max(game.cols, game.rows);
}

function draw() {
  const size = cellSize();
  const w = board.width;
  bctx.clearRect(0, 0, w, w);
  bctx.fillStyle = "#0d1526";
  bctx.fillRect(0, 0, w, w);

  // Corridor floors: dim where unexplored, warm where Lumen has been.
  for (let y = 0; y < game.rows; y += 1) {
    for (let x = 0; x < game.cols; x += 1) {
      const seen = game.explored.has(key(x, y));
      bctx.fillStyle = seen ? "#22335e" : "#141f38";
      bctx.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    }
  }

  // The golden EXIT door, always faintly glowing so the goal reads at a glance.
  drawExit(size);

  // Light shards.
  for (const s of game.shards) {
    const [x, y] = s.split(",").map(Number);
    if (game.explored.has(s)) drawShard(x, y, size);
  }

  // Walls: the whole maze is faintly visible, explored walls shine.
  bctx.lineWidth = Math.max(2, size * 0.09);
  bctx.lineCap = "round";
  for (const pass of ["dim", "bright"]) {
    bctx.strokeStyle = pass === "dim" ? "#2c406e" : "#7fa6ff";
    bctx.beginPath();
    for (let y = 0; y < game.rows; y += 1) {
      for (let x = 0; x < game.cols; x += 1) {
        const seen = game.explored.has(key(x, y));
        if ((pass === "bright") !== seen) continue;
        const cell = game.cells[y][x];
        const px = x * size;
        const py = y * size;
        if (cell.walls[0]) { bctx.moveTo(px, py); bctx.lineTo(px + size, py); }
        if (cell.walls[1]) { bctx.moveTo(px + size, py); bctx.lineTo(px + size, py + size); }
        if (cell.walls[2]) { bctx.moveTo(px, py + size); bctx.lineTo(px + size, py + size); }
        if (cell.walls[3]) { bctx.moveTo(px, py); bctx.lineTo(px, py + size); }
      }
    }
    bctx.stroke();
  }

  // Lamp glow around the robot.
  const pos = robotPixelPos(size);
  const glow = bctx.createRadialGradient(pos.cx, pos.cy, size * 0.2, pos.cx, pos.cy, size * 2.6);
  glow.addColorStop(0, "rgba(255, 200, 77, 0.20)");
  glow.addColorStop(1, "rgba(255, 200, 77, 0)");
  bctx.fillStyle = glow;
  bctx.fillRect(0, 0, w, w);

  drawRobot(pos, size);
  drawMinimap();
}

function drawExit(size) {
  const px = game.exit.x * size;
  const py = game.exit.y * size;
  const seen = game.explored.has(key(game.exit.x, game.exit.y));
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 280);
  bctx.save();
  bctx.globalAlpha = seen ? 1 : 0.55 * pulse;
  bctx.fillStyle = "#ffc84d";
  bctx.shadowColor = "#ffc84d";
  bctx.shadowBlur = seen ? 16 : 8;
  const inset = size * 0.16;
  bctx.fillRect(px + inset, py + inset, size - inset * 2, size - inset * 2);
  bctx.shadowBlur = 0;
  bctx.fillStyle = "#231a02";
  bctx.font = `700 ${Math.max(9, size * 0.3)}px "Segoe UI", Arial, sans-serif`;
  bctx.textAlign = "center";
  bctx.textBaseline = "middle";
  bctx.fillText("EXIT", px + size / 2, py + size / 2);
  bctx.restore();
}

function drawShard(x, y, size) {
  const cx = x * size + size / 2;
  const cy = y * size + size / 2;
  const r = size * 0.2;
  const bob = Math.sin(performance.now() / 240 + x + y) * size * 0.04;
  bctx.save();
  bctx.fillStyle = "#5ee7e0";
  bctx.shadowColor = "#5ee7e0";
  bctx.shadowBlur = 12;
  bctx.beginPath();
  bctx.moveTo(cx, cy - r + bob);
  bctx.lineTo(cx + r * 0.7, cy + bob);
  bctx.lineTo(cx, cy + r + bob);
  bctx.lineTo(cx - r * 0.7, cy + bob);
  bctx.closePath();
  bctx.fill();
  bctx.restore();
}

function robotPixelPos(size) {
  let gx = game.player.x;
  let gy = game.player.y;
  if (game.anim) {
    const t = Math.min(1, (performance.now() - game.anim.t0) / game.anim.dur);
    const ease = t * (2 - t);
    gx = game.anim.fromX + (game.anim.toX - game.anim.fromX) * ease;
    gy = game.anim.fromY + (game.anim.toY - game.anim.fromY) * ease;
  }
  return { cx: gx * size + size / 2, cy: gy * size + size / 2 };
}

function drawRobot(pos, size) {
  const bump = performance.now() - game.bumpFlash < 140;
  const body = size * 0.62;
  const half = body / 2;
  const x = pos.cx - half;
  const y = pos.cy - half + size * 0.06;
  bctx.save();
  if (bump) bctx.translate(Math.sin(performance.now() / 18) * 1.6, 0);
  // Antenna with its little lamp.
  bctx.strokeStyle = "#9db0d8";
  bctx.lineWidth = Math.max(2, size * 0.05);
  bctx.beginPath();
  bctx.moveTo(pos.cx, y);
  bctx.lineTo(pos.cx, y - size * 0.2);
  bctx.stroke();
  bctx.fillStyle = "#ffc84d";
  bctx.shadowColor = "#ffc84d";
  bctx.shadowBlur = 10;
  bctx.beginPath();
  bctx.arc(pos.cx, y - size * 0.24, size * 0.09, 0, Math.PI * 2);
  bctx.fill();
  bctx.shadowBlur = 0;
  // Rounded-square head.
  bctx.fillStyle = "#2ec4bd";
  bctx.strokeStyle = "#0d5c58";
  bctx.lineWidth = 2;
  const r = size * 0.14;
  bctx.beginPath();
  bctx.roundRect(x, y, body, body * 0.92, r);
  bctx.fill();
  bctx.stroke();
  // Eyes look toward the facing direction.
  const look = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[game.player.facing];
  const ex = look[0] * size * 0.05;
  const ey = look[1] * size * 0.04;
  bctx.fillStyle = "#0a1020";
  for (const side of [-1, 1]) {
    bctx.beginPath();
    bctx.arc(pos.cx + side * size * 0.14 + ex, y + body * 0.42 + ey, size * 0.055, 0, Math.PI * 2);
    bctx.fill();
  }
  // Cheerful mouth.
  bctx.strokeStyle = "#0a1020";
  bctx.lineWidth = Math.max(1.5, size * 0.035);
  bctx.beginPath();
  bctx.arc(pos.cx + ex, y + body * 0.58 + ey, size * 0.11, 0.15 * Math.PI, 0.85 * Math.PI);
  bctx.stroke();
  bctx.restore();
}

function drawMinimap() {
  const size = mini.width / Math.max(game.cols, game.rows);
  mctx.clearRect(0, 0, mini.width, mini.height);
  mctx.fillStyle = "#0a1120";
  mctx.fillRect(0, 0, mini.width, mini.height);
  for (let y = 0; y < game.rows; y += 1) {
    for (let x = 0; x < game.cols; x += 1) {
      if (!game.explored.has(key(x, y))) continue;
      mctx.fillStyle = "#33509c";
      mctx.fillRect(x * size, y * size, size, size);
    }
  }
  mctx.fillStyle = "#ffc84d";
  mctx.fillRect(game.exit.x * size, game.exit.y * size, size, size);
  mctx.fillStyle = "#5ee7e0";
  for (const s of game.shards) {
    if (!game.explored.has(s)) continue;
    const [x, y] = s.split(",").map(Number);
    mctx.fillRect(x * size + size * 0.25, y * size + size * 0.25, size * 0.5, size * 0.5);
  }
  mctx.fillStyle = "#ffffff";
  mctx.beginPath();
  mctx.arc(game.player.x * size + size / 2, game.player.y * size + size / 2, Math.max(2.4, size * 0.32), 0, Math.PI * 2);
  mctx.fill();
}

// ---------- input & loop ----------

const KEYMAP = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  W: "up", S: "down", A: "left", D: "right",
};

window.addEventListener("keydown", (ev) => {
  const dir = KEYMAP[ev.key];
  if (dir) {
    ev.preventDefault();
    game.queue = [];
    tryStep(dir);
    return;
  }
  if (ev.key === "r" || ev.key === "R") restartLevel();
  if (ev.key === "p" || ev.key === "P") togglePause();
  if (ev.key === "m" || ev.key === "M") toggleSound();
});

board.addEventListener("click", (ev) => {
  if (game.paused || game.finished) return;
  const rect = board.getBoundingClientRect();
  const size = cellSize() * (rect.width / board.width);
  const tx = Math.floor((ev.clientX - rect.left) / size);
  const ty = Math.floor((ev.clientY - rect.top) / size);
  if (tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) return;
  if (!game.explored.has(key(tx, ty))) return;
  const path = pathTo(game.cells, game.player.x, game.player.y, tx, ty);
  if (path.length > 0) {
    game.queue = path;
    Sound.ensure();
  }
});

document.querySelectorAll(".dpad button").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.queue = [];
    tryStep(btn.dataset.dir);
  });
});

function restartLevel() {
  game.score = game.levelScoreStart;
  game.totalSteps -= game.steps;
  loadLevel(game.levelIndex);
}

function togglePause() {
  if (game.finished) return;
  if (game.paused) {
    game.paused = false;
    game.startedAt = performance.now();
    el.pauseBtn.textContent = "Pause";
  } else {
    game.paused = true;
    game.elapsedBeforePause += performance.now() - game.startedAt;
    el.pauseBtn.textContent = "Resume";
  }
  draw();
}

function toggleSound() {
  Sound.muted = !Sound.muted;
  el.soundBtn.textContent = Sound.muted ? "Sound: off" : "Sound: on";
}

document.getElementById("btn-restart").addEventListener("click", restartLevel);
el.pauseBtn.addEventListener("click", togglePause);
el.soundBtn.addEventListener("click", toggleSound);

el.overlayBtn.addEventListener("click", () => {
  if (game.levelIndex === LEVELS.length - 1) {
    game.score = 0;
    game.totalSteps = 0;
    loadLevel(0);
  } else {
    loadLevel(game.levelIndex + 1);
  }
});

function frame() {
  if (game.anim && performance.now() - game.anim.t0 >= game.anim.dur) {
    game.anim = null;
    if (game.queue.length > 0 && !game.finished) {
      const next = game.queue.shift();
      const dx = next.x - game.player.x;
      const dy = next.y - game.player.y;
      const name = Object.keys(DIRS).find((n) => DIRS[n].dx === dx && DIRS[n].dy === dy);
      if (name) tryStep(name);
    }
  }
  el.time.textContent = fmtTime(elapsedSeconds());
  draw();
  requestAnimationFrame(frame);
}

loadLevel(0);
requestAnimationFrame(frame);

// A small handle for automated play-testing.
window.__lumen = { game, loadLevel, tryStep, pathTo, LEVELS };
