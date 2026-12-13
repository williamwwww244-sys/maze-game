// Lumen Maze — Cute Edition
// --------------------------
// Lumen is a round little robot with a star lamp on its antenna. It wakes
// at the north-west corner of each pastel maze and has to reach the golden
// EXIT door. Walking lights up the ground around it, light shards are worth
// pocketing (chain them for combo ripples and happy faces!), and every run
// is timed and step-counted. Seven seeded mazes, increasing in size, plus
// endless mode. Two difficulty layers: Cozy (the classic stroll) and
// Challenge (thicker fog, tighter par, and a sleepy patrol guard who
// bumps Lumen back to the start). Everything is drawn and sounded
// locally, no assets, no network.

// Level table: grid size, generation seed, shard count, par time in seconds.
const THEMES = {
  dawn:   { name: "Peach Dawn",  bg: "#fff7ed", lit: "#ffe8cc", dark: "#f6ddc4", wall: "#f4845f", wallDim: "#edb39b", accent: "#ffb703" },
  deepsea:{ name: "Bubble Sea",  bg: "#eef9ff", lit: "#d8f3ff", dark: "#c2e2f2", wall: "#4dabf7", wallDim: "#a5d8ff", accent: "#22b8cf" },
  ember:  { name: "Berry Jam",   bg: "#fff0f3", lit: "#ffd6de", dark: "#f2bfcb", wall: "#ff5d8f", wallDim: "#ffa4b8", accent: "#ff8fa3" },
  violet: { name: "Lavender Milk", bg: "#f5f0ff", lit: "#e5dbff", dark: "#d8c8f5", wall: "#9775fa", wallDim: "#c5b3f0", accent: "#b197fc" },
  aurora: { name: "Mint Soda",   bg: "#eafff5", lit: "#c3fae8", dark: "#a7e6cc", wall: "#12b886", wallDim: "#8ce8c3", accent: "#38d9a9" },
  lemon:  { name: "Lemon Drop",  bg: "#fffbe6", lit: "#fff3bf", dark: "#f2e2a0", wall: "#f08c00", wallDim: "#ffd43b", accent: "#fab005" },
  sakura: { name: "Sakura Milk", bg: "#fff5f7", lit: "#ffe0e9", dark: "#f6c6d4", wall: "#f06595", wallDim: "#faa2c1", accent: "#ff87ab" },
};
const LEVELS = [
  { cols: 15, rows: 15, seed: 20261212, shards: 5, par: 75, theme: "dawn", title: "First Light" },
  { cols: 21, rows: 21, seed: 77031, shards: 8, par: 120, theme: "deepsea", title: "Deep Glow" },
  { cols: 27, rows: 27, seed: 424242, shards: 11, par: 180, theme: "ember", title: "Heart of the Maze" },
  { cols: 31, rows: 31, seed: 135711, shards: 13, par: 230, theme: "violet", title: "Violet Deep" },
  { cols: 35, rows: 35, seed: 987654, shards: 15, par: 290, theme: "aurora", title: "Aurora Garden" },
  { cols: 37, rows: 37, seed: 555013, shards: 17, par: 320, theme: "lemon", title: "Lemon Loop" },
  { cols: 41, rows: 41, seed: 314159, shards: 19, par: 360, theme: "sakura", title: "Sakura Summit" },
];
const SHOT_MODE = new URLSearchParams(location.search).has("shots");

// Walls are stored as a bitmask per cell: 1 north, 2 east, 4 south, 8 west.
const HEADINGS = {
  up: { dx: 0, dy: -1, bit: 1, flip: 4 },
  right: { dx: 1, dy: 0, bit: 2, flip: 8 },
  down: { dx: 0, dy: 1, bit: 4, flip: 1 },
  left: { dx: -1, dy: 0, bit: 8, flip: 2 },
};
const HEADING_LIST = Object.values(HEADINGS);

const STEP_MS = 130; // one cell of travel takes this long
const SPARKLE_MS = 520; // shard star-burst lifetime
const SPARKLE_COUNT = 16; // star particles per shard burst
const POINTS_PER_NEW_CELL = 10;
const POINTS_PER_SHARD = 50;
const COMBO_BONUS_PER_CHAIN = 10; // extra points per chained shard
const COMBO_WINDOW_MS = 4000; // shards pocketed inside this window chain
const RIPPLE_MS = 650; // scoring ripple lifetime
const POINTS_CLEAR = 100;
const POINTS_CHALLENGE_CLEAR_BONUS = 50;
const POINTS_PER_SECOND_UNDER_PAR = 5;
const CHALLENGE_PAR_FACTOR = 0.75; // Challenge par is 25% tighter
const GUARD_CATCH_PENALTY = 30; // points lost when the guard bumps Lumen home

// Deterministic pseudo-random source (xorshift32) so a level's maze is
// identical on every visit.
function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function roll() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

// Build a perfect maze with an explicit stack (depth-first carving), then
// punch a handful of extra openings so routes can loop instead of always
// ending in dead ends. Returns a rows-of-cells grid; each cell is a bitmask.
function generateMaze(cols, rows, roll) {
  const grid = [];
  const seen = [];
  for (let y = 0; y < rows; y += 1) {
    grid.push(new Array(cols).fill(15));
    seen.push(new Array(cols).fill(false));
  }
  const trail = [{ x: 0, y: 0 }];
  seen[0][0] = true;
  while (trail.length > 0) {
    const here = trail[trail.length - 1];
    const choices = [];
    for (const h of HEADING_LIST) {
      const nx = here.x + h.dx;
      const ny = here.y + h.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny][nx]) {
        choices.push({ h, nx, ny });
      }
    }
    if (choices.length === 0) {
      trail.pop();
      continue;
    }
    const chosen = choices[Math.floor(roll() * choices.length)];
    grid[here.y][here.x] &= ~chosen.h.bit;
    grid[chosen.ny][chosen.nx] &= ~chosen.h.flip;
    seen[chosen.ny][chosen.nx] = true;
    trail.push({ x: chosen.nx, y: chosen.ny });
  }
  // Extra openings for loops: roughly one per twenty-five cells.
  const extra = Math.floor((cols * rows) / 25);
  for (let i = 0; i < extra; i += 1) {
    const x = Math.floor(roll() * cols);
    const y = Math.floor(roll() * rows);
    const h = HEADING_LIST[Math.floor(roll() * 4)];
    const nx = x + h.dx;
    const ny = y + h.dy;
    if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
      grid[y][x] &= ~h.bit;
      grid[ny][nx] &= ~h.flip;
    }
  }
  return grid;
}

// Breadth-first sweep: distance (in steps) from one cell to every other,
// -1 where unreachable. Drives both EXIT placement and click-to-walk.
function sweepDistances(grid, fromX, fromY) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = [];
  for (let y = 0; y < rows; y += 1) dist.push(new Array(cols).fill(-1));
  const frontier = [{ x: fromX, y: fromY }];
  dist[fromY][fromX] = 0;
  for (let head = 0; head < frontier.length; head += 1) {
    const cur = frontier[head];
    for (const h of HEADING_LIST) {
      if (grid[cur.y][cur.x] & h.bit) continue; // wall in the way
      const nx = cur.x + h.dx;
      const ny = cur.y + h.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[cur.y][cur.x] + 1;
      frontier.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest walkable route from (sx, sy) to (tx, ty) as a list of cells to
// step onto, in order. Empty when already there or unreachable. Computed by
// sweeping out from the target and then walking downhill in distance.
function pathTo(grid, sx, sy, tx, ty) {
  const dist = sweepDistances(grid, tx, ty);
  if (dist[sy][sx] < 0) return [];
  const route = [];
  let x = sx;
  let y = sy;
  while (x !== tx || y !== ty) {
    let advanced = false;
    for (const h of HEADING_LIST) {
      if (grid[y][x] & h.bit) continue;
      const nx = x + h.dx;
      const ny = y + h.dy;
      if (nx < 0 || ny < 0 || nx >= grid[0].length || ny >= grid.length) continue;
      if (dist[ny][nx] === dist[y][x] - 1) {
        route.push({ x: nx, y: ny });
        x = nx;
        y = ny;
        advanced = true;
        break;
      }
    }
    if (!advanced) return [];
  }
  return route;
}

// ---------------------------------------------------------------------------
// Sound: short tones synthesised with WebAudio, so the game ships no audio.
// ---------------------------------------------------------------------------
const beeper = {
  ctx: null,
  muted: false,
  wake() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  tone(freq, seconds, shape = "sine", volume = 0.08, delay = 0) {
    if (this.muted) return;
    this.wake();
    if (!this.ctx) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(volume, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  },
  footstep() { this.tone(300, 0.05, "triangle", 0.03); },
  thud() { this.tone(105, 0.09, "square", 0.05); },
  chime() { this.tone(880, 0.12, "sine", 0.09); this.tone(1318, 0.16, "sine", 0.07, 0.07); },
  pop(chain) { this.tone(660 + Math.min(chain, 8) * 90, 0.1, "sine", 0.08); this.tone(990 + Math.min(chain, 8) * 120, 0.14, "sine", 0.06, 0.05); },
  boing() { this.tone(220, 0.12, "triangle", 0.09); this.tone(165, 0.16, "triangle", 0.07, 0.08); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.09, i * 0.11)); },
  triumph() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.09, i * 0.13)); },
};

// ---------------------------------------------------------------------------
// Page handles and run state.
// ---------------------------------------------------------------------------
const boardEl = document.getElementById("board");
const boardCtx = boardEl.getContext("2d");
const miniEl = document.getElementById("minimap");
const miniCtx = miniEl.getContext("2d");
const ui = {
  level: document.getElementById("hud-level"),
  time: document.getElementById("hud-time"),
  steps: document.getElementById("hud-steps"),
  shards: document.getElementById("hud-shards"),
  score: document.getElementById("hud-score"),
  fill: document.getElementById("explore-fill"),
  pct: document.getElementById("explore-pct"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayBody: document.getElementById("overlay-body"),
  overlayBtn: document.getElementById("overlay-btn"),
  pauseBtn: document.getElementById("btn-pause"),
  soundBtn: document.getElementById("btn-sound"),
  titleScreen: document.getElementById("title-screen"),
  startBtn: document.getElementById("btn-start"),
  hint: document.getElementById("hint"),
  hintText: document.getElementById("hint-text"),
  hintClose: document.getElementById("hint-close"),
  overlayBtn2: document.getElementById("overlay-btn2"),
  themeLabel: document.getElementById("hud-theme"),
  diffCozy: document.getElementById("diff-cozy"),
  diffChallenge: document.getElementById("diff-challenge"),
  levelPick: document.getElementById("level-pick"),
};

const game = {
  levelIndex: 0,
  cells: [],
  cols: 0,
  rows: 0,
  player: { x: 0, y: 0, facing: "right" },
  exit: { x: 0, y: 0 },
  shards: new Set(),       // "x,y" keys of shards still on the floor
  explored: new Set(),     // "x,y" keys Lumen has lit up
  queue: [],               // pending click-to-walk cells
  anim: null,              // active step animation, or null
  steps: 0,
  score: 0,
  scoreAtLevelStart: 0,
  shardsGot: 0,
  totalSteps: 0,
  clockStart: 0,
  clockBankedMs: 0,
  paused: false,
  finished: false,
  bumpAt: -1000,
  sparkles: [],            // live shard star-burst particles {x,y,vx,vy,t0,life,r}
  floaters: [],            // rising "+50" texts {x,y,text,t0}
  ripples: [],             // scoring ripple rings {x,y,t0,strong}
  spec: LEVELS[0],
  endless: false,
  endlessRound: 0,
  started: false,
  hintDone: false,
  happyUntil: 0,
  dizzyUntil: 0,
  difficulty: "cozy",      // "cozy" | "challenge"
  startLevel: 0,           // level chosen on the title screen
  combo: 0,                // current shard chain length
  comboUntil: 0,           // chain expires at this timestamp
  guard: null,             // Challenge patrol guard {x,y,route,idx,dir}
};

function cellKey(x, y) {
  return x + "," + y;
}

// Burst of short-lived star particles at a cell centre, fired when a shard
// is pocketed. Stars drift outward, twirl, ease down, and fade over
// SPARKLE_MS; paintSparkles prunes them once expired.
const STAR_COLORS = ["#ffc84d", "#ff8fab", "#63e6be", "#74c0fc"];
function spawnSparkles(cellX, cellY, chain = 1) {
  const t0 = performance.now();
  const count = SPARKLE_COUNT + Math.min(chain - 1, 4) * 4;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.35;
    const speed = 0.35 + Math.random() * 0.75; // cells per lifetime
    game.sparkles.push({
      x: cellX + 0.5,
      y: cellY + 0.5,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.15,
      t0,
      life: SPARKLE_MS * (0.75 + Math.random() * 0.4),
      r: 0.05 + Math.random() * 0.05,
      color: STAR_COLORS[i % STAR_COLORS.length],
      spin: Math.random() * Math.PI,
    });
  }
}

function paintStar(cx, cy, r, rot) {
  boardCtx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) boardCtx.moveTo(px, py);
    else boardCtx.lineTo(px, py);
  }
  boardCtx.closePath();
}

function paintSparkles(size) {
  if (game.sparkles.length === 0) return;
  const now = performance.now();
  game.sparkles = game.sparkles.filter((p) => now - p.t0 < p.life);
  boardCtx.save();
  for (const p of game.sparkles) {
    const t = (now - p.t0) / p.life; // 0..1
    const ease = 1 - (1 - t) * (1 - t);
    const px = (p.x + p.vx * ease) * size;
    const py = (p.y + p.vy * ease + t * t * 0.18) * size;
    const alpha = Math.max(0, 1 - t);
    const radius = Math.max(1.5, p.r * size * (1 - t * 0.4));
    boardCtx.globalAlpha = alpha;
    boardCtx.fillStyle = p.color;
    boardCtx.shadowColor = p.color;
    boardCtx.shadowBlur = 8 * alpha;
    paintStar(px, py, radius, p.spin + t * 2.2);
    boardCtx.fill();
  }
  boardCtx.restore();
}

// Scoring ripples (BOSS pick #2): soft rings bloom outward from the cell
// where points were scored, like a pebble dropped in a pond. Stronger
// ripples (level clear) bloom wider and in gold.
function spawnRipple(cellX, cellY, strong = false) {
  game.ripples.push({ x: cellX + 0.5, y: cellY + 0.5, t0: performance.now(), strong });
  if (strong) game.ripples.push({ x: cellX + 0.5, y: cellY + 0.5, t0: performance.now() + 140, strong });
}

function paintRipples(size) {
  if (game.ripples.length === 0) return;
  const now = performance.now();
  game.ripples = game.ripples.filter((r) => now - r.t0 < RIPPLE_MS);
  boardCtx.save();
  for (const r of game.ripples) {
    if (now < r.t0) continue;
    const t = (now - r.t0) / RIPPLE_MS;
    const maxR = size * (r.strong ? 2.6 : 1.5);
    for (const lag of [0, 0.22]) {
      const lt = Math.max(0, t - lag);
      if (lt <= 0) continue;
      boardCtx.globalAlpha = (1 - lt) * (r.strong ? 0.75 : 0.55);
      boardCtx.strokeStyle = r.strong ? "#ffb703" : "#ff8fab";
      boardCtx.lineWidth = Math.max(1.5, size * 0.05 * (1 - lt * 0.6));
      boardCtx.beginPath();
      boardCtx.arc(r.x * size, r.y * size, maxR * (1 - (1 - lt) * (1 - lt)), 0, Math.PI * 2);
      boardCtx.stroke();
    }
  }
  boardCtx.restore();
}

function isChallenge() {
  return game.difficulty === "challenge";
}

function effectivePar() {
  return isChallenge() ? Math.ceil(game.spec.par * CHALLENGE_PAR_FACTOR) : game.spec.par;
}

// Light the ground around a cell. Cozy lights the full 3x3 block;
// Challenge fog is thicker, so only the plus shape (self + orthogonal
// neighbours) clears. Returns how many cells were new; outside the
// opening reveal, new cells pay out points.
function lightAround(cx, cy, opening = false) {
  let fresh = 0;
  const offsets = isChallenge()
    ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
    : [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [dx, dy] of offsets) {
    const x = cx + dx;
    const y = cy + dy;
    if (x < 0 || y < 0 || x >= game.cols || y >= game.rows) continue;
    const k = cellKey(x, y);
    if (!game.explored.has(k)) {
      game.explored.add(k);
      fresh += 1;
    }
  }
  if (!opening && fresh > 0) game.score += fresh * POINTS_PER_NEW_CELL;
  return fresh;
}

// Challenge patrol guard: picks two far-apart anchor cells deep in the
// maze and walks the shortest route between them, ping-ponging forever.
// It advances one cell per player step; bumping into it (or it bumping
// into Lumen) sends Lumen back to the start with a small points penalty.
function placeGuard(dist) {
  const maxD = dist[game.exit.y][game.exit.x];
  let anchorA = null;
  let bestA = -1;
  for (let y = 0; y < game.rows; y += 1) {
    for (let x = 0; x < game.cols; x += 1) {
      if (dist[y][x] < maxD * 0.55) continue;
      if (x === game.exit.x && y === game.exit.y) continue;
      const score = dist[y][x] + Math.abs(x - game.cols / 2) + Math.abs(y - game.rows / 2);
      if (score > bestA) { bestA = score; anchorA = { x, y }; }
    }
  }
  if (!anchorA) { game.guard = null; return; }
  const distA = sweepDistances(game.cells, anchorA.x, anchorA.y);
  let anchorB = null;
  let bestB = -1;
  for (let y = 0; y < game.rows; y += 1) {
    for (let x = 0; x < game.cols; x += 1) {
      if (x === 0 && y === 0) continue;
      if (x === game.exit.x && y === game.exit.y) continue;
      if (distA[y][x] > bestB) { bestB = distA[y][x]; anchorB = { x, y }; }
    }
  }
  const route = [anchorA, ...pathTo(game.cells, anchorA.x, anchorA.y, anchorB.x, anchorB.y)];
  if (route.length < 3) { game.guard = null; return; }
  game.guard = { x: anchorA.x, y: anchorA.y, route, idx: 0, dir: 1, tick: 0, sleep: 0 };
}

function guardCatch() {
  game.score = Math.max(game.scoreAtLevelStart, game.score - GUARD_CATCH_PENALTY);
  game.floaters.push({ x: game.player.x + 0.5, y: game.player.y + 0.2, text: "Boop! -" + GUARD_CATCH_PENALTY, t0: performance.now() });
  spawnRipple(game.player.x, game.player.y);
  beeper.boing();
  game.player.x = 0;
  game.player.y = 0;
  game.queue = [];
  game.anim = null;
  game.combo = 0;
  game.dizzyUntil = performance.now() + 1100;
  if (game.guard) game.guard.sleep = 4; // the guard dozes off, giving Lumen a head start
  lightAround(0, 0, true);
  refreshHud();
}

// Lumen stepping into the guard boops it one route-cell away (whichever
// way leads farther from Lumen) for +5 — corridors stay passable, but
// letting the guard walk into Lumen still sends Lumen home.
function pushGuard(fromX, fromY) {
  const g = game.guard;
  if (!g) return;
  const options = [];
  if (g.idx + 1 < g.route.length) options.push(g.idx + 1);
  if (g.idx - 1 >= 0) options.push(g.idx - 1);
  let best = g.idx;
  let bestDist = -1;
  for (const i of options) {
    const d = Math.abs(g.route[i].x - fromX) + Math.abs(g.route[i].y - fromY);
    if (d > bestDist) { bestDist = d; best = i; }
  }
  g.dir = best > g.idx ? 1 : -1;
  g.idx = best;
  g.x = g.route[best].x;
  g.y = g.route[best].y;
  game.score += 5;
  game.floaters.push({ x: g.x + 0.5, y: g.y + 0.2, text: "Boop! +5", t0: performance.now() });
  spawnRipple(g.x, g.y);
  beeper.pop(2);
}

function advanceGuard() {
  const g = game.guard;
  if (!g) return;
  if (g.sleep > 0) { g.sleep -= 1; return; }
  g.tick += 1;
  if (g.tick % 2 === 1) return; // the sleepy guard ambles at half Lumen's pace
  let next = g.idx + g.dir;
  if (next >= g.route.length || next < 0) {
    g.dir *= -1;
    next = g.idx + g.dir;
  }
  g.idx = next;
  g.x = g.route[next].x;
  g.y = g.route[next].y;
  if (g.x === game.player.x && g.y === game.player.y) guardCatch();
}

function loadLevel(index) {
  loadSpec(LEVELS[index], index);
}

function loadSpec(spec, index) {
  game.spec = spec;
  game.endless = index === -1;
  const roll = seededRandom(spec.seed);
  game.levelIndex = index;
  game.cols = spec.cols;
  game.rows = spec.rows;
  game.cells = generateMaze(spec.cols, spec.rows, roll);
  game.player = { x: 0, y: 0, facing: "right" };

  // EXIT goes on the cell farthest (by walking distance) from the start.
  const dist = sweepDistances(game.cells, 0, 0);
  let farthest = { x: spec.cols - 1, y: spec.rows - 1, d: -1 };
  for (let y = 0; y < spec.rows; y += 1) {
    for (let x = 0; x < spec.cols; x += 1) {
      if (dist[y][x] > farthest.d) farthest = { x, y, d: dist[y][x] };
    }
  }
  game.exit = { x: farthest.x, y: farthest.y };

  // Scatter shards on cells at least six steps from the start.
  game.shards = new Set();
  let attempts = 0;
  while (game.shards.size < spec.shards && attempts < 6000) {
    attempts += 1;
    const x = Math.floor(roll() * spec.cols);
    const y = Math.floor(roll() * spec.rows);
    if (x === 0 && y === 0) continue;
    if (x === farthest.x && y === farthest.y) continue;
    if (dist[y][x] >= 6) game.shards.add(cellKey(x, y));
  }

  game.explored = new Set();
  game.queue = [];
  game.anim = null;
  game.sparkles = [];
  game.ripples = [];
  game.combo = 0;
  game.comboUntil = 0;
  game.dizzyUntil = 0;
  game.steps = 0;
  game.shardsGot = 0;
  game.scoreAtLevelStart = game.score;
  game.finished = false;
  game.paused = false;
  game.clockBankedMs = 0;
  game.clockStart = performance.now();
  ui.pauseBtn.textContent = "Pause";
  ui.overlay.classList.add("hidden");
  lightAround(0, 0, true);
  game.floaters = [];
  ui.overlayBtn2.classList.add("hidden");
  game.guard = null;
  if (isChallenge()) placeGuard(dist);
  ui.themeLabel.textContent = THEMES[spec.theme].name + " · " + spec.title + " · " + (isChallenge() ? "Challenge ⭐" : "Cozy 🌸");
  refreshHud();
  updateHint();
  paint();
}

function startEndless() {
  game.endlessRound += 1;
  const r = game.endlessRound;
  const size = Math.min(41, 27 + r * 2);
  const themeKeys = Object.keys(THEMES);
  loadSpec({
    cols: size, rows: size, seed: (900001 + r * 7919) >>> 0,
    shards: 11 + r, par: 180 + r * 25,
    theme: themeKeys[(r - 1) % themeKeys.length], title: "Endless " + r,
  }, -1);
}

function updateHint() {
  if (SHOT_MODE || game.hintDone || game.levelIndex !== 0 || game.endless || !game.started) {
    ui.hint.classList.add("hidden");
    return;
  }
  ui.hint.classList.remove("hidden");
  if (game.steps < 1) ui.hintText.textContent = "Step 1 of 3 — Move with arrow keys / WASD, or click any square.";
  else if (game.shardsGot < 1) ui.hintText.textContent = "Step 2 of 3 — Pocket a star shard for +50. Chain shards fast for combo ripples!";
  else ui.hintText.textContent = isChallenge()
    ? "Step 3 of 3 — Reach the golden EXIT. Boop the sleepy guard aside, but don't let it walk into you!"
    : "Step 3 of 3 — Reach the golden EXIT door to clear the level.";
}

function runSeconds() {
  const live = !game.started || game.paused || game.finished ? 0 : performance.now() - game.clockStart;
  return (game.clockBankedMs + live) / 1000;
}

function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  return minutes + ":" + seconds.toFixed(1).padStart(4, "0");
}

function refreshHud() {
  ui.level.textContent = game.endless ? "∞ " + game.endlessRound : (game.levelIndex + 1) + " / " + LEVELS.length;
  ui.steps.textContent = String(game.steps);
  ui.shards.textContent = game.shardsGot + " / " + (game.shards.size + game.shardsGot);
  ui.score.textContent = String(game.score);
  const pct = Math.round((game.explored.size / (game.cols * game.rows)) * 100);
  ui.pct.textContent = pct + "%";
  ui.fill.style.width = pct + "%";
}

// Attempt one step in a named direction. A step whose animation has already
// run its full duration no longer blocks the next one.
function tryStep(name) {
  if (!game.started || game.paused || game.finished) return;
  if (game.anim && performance.now() - game.anim.t0 >= game.anim.dur) game.anim = null;
  if (game.anim) return;
  const h = HEADINGS[name];
  if (!h) return;
  game.player.facing = name;
  if (game.cells[game.player.y][game.player.x] & h.bit) {
    game.bumpAt = performance.now();
    beeper.thud();
    paint();
    return;
  }
  beginStep(game.player.x + h.dx, game.player.y + h.dy);
}

function beginStep(nx, ny) {
  game.anim = { fromX: game.player.x, fromY: game.player.y, toX: nx, toY: ny, t0: performance.now(), dur: STEP_MS };
  game.player.x = nx;
  game.player.y = ny;
  game.steps += 1;
  game.totalSteps += 1;
  beeper.footstep();
  lightAround(nx, ny);
  // Stepping into the patrol guard boops it aside (+5); only the guard
  // walking into Lumen sends Lumen home.
  if (game.guard && game.guard.x === nx && game.guard.y === ny) {
    pushGuard(game.anim.fromX, game.anim.fromY);
  }
  const k = cellKey(nx, ny);
  if (game.shards.has(k)) {
    game.shards.delete(k);
    game.shardsGot += 1;
    const now = performance.now();
    game.combo = now < game.comboUntil ? game.combo + 1 : 1;
    game.comboUntil = now + COMBO_WINDOW_MS;
    const gained = POINTS_PER_SHARD + (game.combo - 1) * COMBO_BONUS_PER_CHAIN;
    game.score += gained;
    if (game.combo >= 2) beeper.pop(game.combo);
    else beeper.chime();
    spawnSparkles(nx, ny, game.combo);
    spawnRipple(nx, ny);
    game.floaters.push({ x: nx + 0.5, y: ny + 0.3, text: "+" + gained, t0: now });
    if (game.combo >= 2) {
      game.floaters.push({ x: nx + 0.5, y: ny - 0.25, text: "Combo x" + game.combo + "!", t0: now });
    }
    game.happyUntil = now + 900 + Math.min(game.combo, 5) * 220;
  }
  refreshHud();
  updateHint();
  if (nx === game.exit.x && ny === game.exit.y) {
    completeLevel();
    return;
  }
  advanceGuard();
}

function completeLevel() {
  game.clockBankedMs += performance.now() - game.clockStart;
  game.finished = true;
  const secs = runSeconds();
  const par = effectivePar();
  const timeBonus = Math.max(0, Math.round((par - secs) * POINTS_PER_SECOND_UNDER_PAR));
  const challengeBonus = isChallenge() ? POINTS_CHALLENGE_CLEAR_BONUS : 0;
  game.score += POINTS_CLEAR + timeBonus + challengeBonus;
  refreshHud();
  const shardsTotal = game.shards.size + game.shardsGot;
  const stars = (secs <= par && game.shardsGot >= Math.ceil(shardsTotal * 0.6)) ? 3
    : (secs <= par * 1.4 || game.shardsGot >= Math.ceil(shardsTotal / 2)) ? 2 : 1;
  const starLine = "★".repeat(stars) + "☆".repeat(3 - stars) + "  (" + stars + " star" + (stars > 1 ? "s" : "") + ": time + shards)"
    + (isChallenge() ? " · Challenge ⭐ par " + par + "s" : "");
  game.floaters.push({ x: game.exit.x + 0.5, y: game.exit.y + 0.2, text: "+" + (POINTS_CLEAR + timeBonus + challengeBonus), t0: performance.now() });
  spawnRipple(game.exit.x, game.exit.y, true);
  spawnSparkles(game.exit.x, game.exit.y, 4);
  game.happyUntil = performance.now() + 1600;
  const isFinal = !game.endless && game.levelIndex === LEVELS.length - 1;
  if (game.endless) {
    beeper.triumph();
    ui.overlayTitle.textContent = "Endless " + game.endlessRound + " clear!";
    ui.overlayBody.textContent =
      starLine + "\n" +
      "Time " + formatClock(secs) + " · steps " + game.steps + " · shards " + game.shardsGot + "/" + shardsTotal + "\n" +
      "Score so far: " + game.score + " — the maze grows again…";
    ui.overlayBtn.textContent = "Next endless maze";
    ui.overlayBtn2.textContent = "Back to level 1";
    ui.overlayBtn2.classList.remove("hidden");
  } else if (isFinal) {
    beeper.triumph();
    ui.overlayTitle.textContent = "You made it home!";
    ui.overlayBody.textContent =
      starLine + "\n" +
      "Lumen cleared all " + LEVELS.length + " mazes.\n" +
      "Final score " + game.score + " · total steps " + game.totalSteps + "\n" +
      "Last level: " + formatClock(secs) + " (time bonus +" + timeBonus + ")";
    ui.overlayBtn.textContent = "Play again";
    ui.overlayBtn2.textContent = "Endless mode ∞";
    ui.overlayBtn2.classList.remove("hidden");
  } else {
    beeper.fanfare();
    ui.overlayTitle.textContent = "Level " + (game.levelIndex + 1) + " clear!";
    ui.overlayBody.textContent =
      starLine + "\n" +
      "Time " + formatClock(secs) + " · steps " + game.steps + " · shards " + game.shardsGot + "/" + shardsTotal + "\n" +
      "Clear bonus +" + POINTS_CLEAR + " · time bonus +" + timeBonus + (challengeBonus ? " · challenge bonus +" + challengeBonus : "") + "\n" +
      "Score so far: " + game.score;
    ui.overlayBtn.textContent = "Next level";
  }
  game.hintDone = true;
  updateHint();
  ui.overlay.classList.remove("hidden");
  paint();
}

// ---------------------------------------------------------------------------
// Painting. The full maze is always faintly visible; explored ground and
// its walls are drawn bright so progress reads at a glance.
// ---------------------------------------------------------------------------
function tileSize() {
  return boardEl.width / Math.max(game.cols, game.rows);
}

function paint() {
  const size = tileSize();
  const w = boardEl.width;
  boardCtx.clearRect(0, 0, w, w);
  const theme = THEMES[game.spec.theme];
  const bgGrad = boardCtx.createLinearGradient(0, 0, w, w);
  bgGrad.addColorStop(0, theme.bg);
  bgGrad.addColorStop(1, theme.lit);
  boardCtx.fillStyle = bgGrad;
  boardCtx.fillRect(0, 0, w, w);

  // Cute rounded tiles: explored ground glows soft and bright, the rest
  // sits a shade deeper. In Challenge the unexplored tiles wear a milky
  // fog veil so the thicker mist reads at a glance.
  const inset = Math.max(1, size * 0.06);
  const radius = Math.max(2, size * 0.22);
  for (let y = 0; y < game.rows; y += 1) {
    for (let x = 0; x < game.cols; x += 1) {
      const known = game.explored.has(cellKey(x, y));
      boardCtx.fillStyle = known ? theme.lit : theme.dark;
      boardCtx.beginPath();
      boardCtx.roundRect(x * size + inset, y * size + inset, size - inset * 2, size - inset * 2, radius);
      boardCtx.fill();
      if (!known && isChallenge()) {
        boardCtx.fillStyle = "rgba(255, 255, 255, 0.38)";
        boardCtx.beginPath();
        boardCtx.roundRect(x * size + inset, y * size + inset, size - inset * 2, size - inset * 2, radius);
        boardCtx.fill();
      }
    }
  }

  paintRipples(size);
  paintExit(size);

  for (const k of game.shards) {
    if (!game.explored.has(k)) continue;
    const parts = k.split(",");
    paintShard(Number(parts[0]), Number(parts[1]), size);
  }

  boardCtx.lineWidth = Math.max(2.5, size * 0.13);
  boardCtx.lineCap = "round";
  for (const bright of [false, true]) {
    boardCtx.strokeStyle = bright ? theme.wall : theme.wallDim;
    boardCtx.beginPath();
    for (let y = 0; y < game.rows; y += 1) {
      for (let x = 0; x < game.cols; x += 1) {
        if (game.explored.has(cellKey(x, y)) !== bright) continue;
        const mask = game.cells[y][x];
        const px = x * size;
        const py = y * size;
        if (mask & 1) { boardCtx.moveTo(px, py); boardCtx.lineTo(px + size, py); }
        if (mask & 2) { boardCtx.moveTo(px + size, py); boardCtx.lineTo(px + size, py + size); }
        if (mask & 4) { boardCtx.moveTo(px, py + size); boardCtx.lineTo(px + size, py + size); }
        if (mask & 8) { boardCtx.moveTo(px, py); boardCtx.lineTo(px, py + size); }
      }
    }
    boardCtx.stroke();
  }

  const robot = robotCentre(size);
  const halo = boardCtx.createRadialGradient(robot.cx, robot.cy, size * 0.2, robot.cx, robot.cy, size * 2.6);
  halo.addColorStop(0, "rgba(255, 183, 197, 0.28)");
  halo.addColorStop(1, "rgba(255, 183, 197, 0)");
  boardCtx.fillStyle = halo;
  boardCtx.fillRect(0, 0, w, w);

  paintGuard(size);
  paintRobot(robot, size);
  paintSparkles(size);
  paintFloaters(size);
  paintMinimap();
}

function paintFloaters(size) {
  if (game.floaters.length === 0) return;
  const now = performance.now();
  game.floaters = game.floaters.filter((f) => now - f.t0 < 1100);
  boardCtx.save();
  boardCtx.textAlign = "center";
  boardCtx.textBaseline = "middle";
  for (const f of game.floaters) {
    const t = (now - f.t0) / 1100;
    boardCtx.globalAlpha = Math.max(0, 1 - t * t);
    const isCombo = f.text.startsWith("Combo");
    const isBoop = f.text.startsWith("Boop");
    boardCtx.font = "800 " + Math.max(13, size * (isCombo ? 0.62 : 0.55)) + 'px "Segoe UI", Arial, sans-serif';
    boardCtx.fillStyle = isBoop ? "#9775fa" : isCombo ? "#ff5d8f" : "#f08c00";
    boardCtx.shadowColor = isBoop ? "#b197fc" : isCombo ? "#ff8fab" : "#fab005";
    boardCtx.shadowBlur = 10;
    boardCtx.fillText(f.text, f.x * size, (f.y - t * 0.9) * size);
  }
  boardCtx.restore();
}

function paintExit(size) {
  const px = game.exit.x * size;
  const py = game.exit.y * size;
  const known = game.explored.has(cellKey(game.exit.x, game.exit.y));
  const now = performance.now();
  const pulse = 0.75 + 0.25 * Math.sin(now / 280);
  // Expanding beacon ring so the goal reads from across the board: it grows
  // from the door's edge to just past the cell, fading as it goes, then
  // restarts. Two rings half a cycle apart keep it gentle rather than busy.
  boardCtx.save();
  const haloR = size * (1.1 + 0.25 * Math.sin(now / 280));
  const halo = boardCtx.createRadialGradient(px + size / 2, py + size / 2, size * 0.2, px + size / 2, py + size / 2, haloR);
  halo.addColorStop(0, "rgba(255, 200, 77, 0.30)");
  halo.addColorStop(1, "rgba(255, 200, 77, 0)");
  boardCtx.fillStyle = halo;
  boardCtx.fillRect(px + size / 2 - haloR, py + size / 2 - haloR, haloR * 2, haloR * 2);
  boardCtx.restore();
  boardCtx.save();
  for (const offset of [0, 0.5]) {
    const phase = ((now / 1600) + offset) % 1;
    const grow = phase * size * 0.34;
    boardCtx.globalAlpha = (known ? 0.55 : 0.3) * (1 - phase);
    boardCtx.strokeStyle = "#ffc84d";
    boardCtx.lineWidth = Math.max(1.5, size * 0.045 * (1 - phase * 0.6));
    boardCtx.beginPath();
    boardCtx.roundRect(
      px + size * 0.1 - grow,
      py + size * 0.1 - grow,
      size * 0.8 + grow * 2,
      size * 0.8 + grow * 2,
      size * 0.16 + grow * 0.5,
    );
    boardCtx.stroke();
  }
  boardCtx.restore();
  boardCtx.save();
  boardCtx.globalAlpha = known ? 1 : 0.55 * pulse;
  boardCtx.fillStyle = "#ffc84d";
  boardCtx.shadowColor = "#ffc84d";
  boardCtx.shadowBlur = known ? 16 : 8;
  const inset = size * 0.16;
  boardCtx.fillRect(px + inset, py + inset, size - inset * 2, size - inset * 2);
  boardCtx.shadowBlur = 0;
  boardCtx.fillStyle = "#231a02";
  boardCtx.font = "700 " + Math.max(9, size * 0.3) + 'px "Segoe UI", Arial, sans-serif';
  boardCtx.textAlign = "center";
  boardCtx.textBaseline = "middle";
  boardCtx.fillText("EXIT", px + size / 2, py + size / 2);
  boardCtx.restore();
}

function paintShard(x, y, size) {
  const cx = x * size + size / 2;
  const bob = Math.sin(performance.now() / 240 + x * 1.7 + y) * size * 0.04;
  const cy = y * size + size / 2 + bob;
  const r = size * 0.24;
  boardCtx.save();
  boardCtx.fillStyle = "#ffd43b";
  boardCtx.shadowColor = "#fab005";
  boardCtx.shadowBlur = 12;
  paintStar(cx, cy, r, Math.sin(performance.now() / 500 + x + y) * 0.25);
  boardCtx.fill();
  boardCtx.fillStyle = "#fff3bf";
  paintStar(cx, cy, r * 0.45, 0);
  boardCtx.fill();
  boardCtx.restore();
}

// The Challenge patrol guard: a round lavender guard with a tiny cap and
// sleepy eyes. It shows as a soft ghost through the fog so Lumen can
// always plan around it, and flashes a "!" when it gets close.
function paintGuard(size) {
  const g = game.guard;
  if (!g) return;
  const cx = g.x * size + size / 2;
  const cy = g.y * size + size / 2;
  const known = game.explored.has(cellKey(g.x, g.y));
  const near = Math.abs(g.x - game.player.x) + Math.abs(g.y - game.player.y) <= 3;
  boardCtx.save();
  boardCtx.globalAlpha = known ? 1 : 0.5;
  const body = size * 0.6;
  boardCtx.fillStyle = "#b197fc";
  boardCtx.strokeStyle = "#7048e8";
  boardCtx.lineWidth = 2;
  boardCtx.beginPath();
  boardCtx.roundRect(cx - body / 2, cy - body / 2, body, body * 0.94, size * 0.2);
  boardCtx.fill();
  boardCtx.stroke();
  // Tiny cap.
  boardCtx.fillStyle = "#7048e8";
  boardCtx.beginPath();
  boardCtx.roundRect(cx - body * 0.34, cy - body * 0.62, body * 0.68, size * 0.16, size * 0.07);
  boardCtx.fill();
  boardCtx.fillStyle = "#ffd43b";
  boardCtx.beginPath();
  boardCtx.arc(cx, cy - body * 0.55, size * 0.05, 0, Math.PI * 2);
  boardCtx.fill();
  // Sleepy eyes (closed arcs) and a small o mouth.
  boardCtx.strokeStyle = "#2b1a4d";
  boardCtx.lineWidth = Math.max(1.5, size * 0.035);
  for (const side of [-1, 1]) {
    boardCtx.beginPath();
    boardCtx.arc(cx + side * size * 0.13, cy - size * 0.02, size * 0.055, Math.PI * 0.1, Math.PI * 0.9);
    boardCtx.stroke();
  }
  boardCtx.beginPath();
  boardCtx.arc(cx, cy + size * 0.14, size * 0.045, 0, Math.PI * 2);
  boardCtx.stroke();
  if (near && !game.finished) {
    boardCtx.globalAlpha = 0.75 + 0.25 * Math.sin(performance.now() / 150);
    boardCtx.fillStyle = "#ff5d8f";
    boardCtx.font = "900 " + Math.max(13, size * 0.5) + 'px "Segoe UI", Arial, sans-serif';
    boardCtx.textAlign = "center";
    boardCtx.textBaseline = "middle";
    boardCtx.fillText("!", cx, cy - body * 0.85);
  }
  boardCtx.restore();
}

// Where the robot's centre sits in pixels, easing between cells mid-step.
function robotCentre(size) {
  let gx = game.player.x;
  let gy = game.player.y;
  if (game.anim) {
    const t = Math.min(1, (performance.now() - game.anim.t0) / game.anim.dur);
    const eased = t * t * (3 - 2 * t); // smoothstep: gentle start and landing
    gx = game.anim.fromX + (game.anim.toX - game.anim.fromX) * eased;
    gy = game.anim.fromY + (game.anim.toY - game.anim.fromY) * eased;
  }
  return { cx: gx * size + size / 2, cy: gy * size + size / 2 };
}

function paintRobot(centre, size) {
  const body = size * 0.62;
  const left = centre.cx - body / 2;
  // Gentle idle bob: only while standing still, so travel stays crisp.
  // The body rises a touch and the antenna lamp bobs a little further,
  // with its glow breathing in time.
  const now = performance.now();
  const idle = game.anim ? 0 : Math.sin(now / 380);
  const bob = idle * size * 0.018;
  const lampBob = idle * size * 0.035;
  const top = centre.cy - body / 2 + size * 0.06 - bob;
  boardCtx.save();
  if (now - game.bumpAt < 140) {
    boardCtx.translate(Math.sin(now / 18) * 1.6, 0);
  }
  // Antenna stalk and its twinkling star lamp.
  boardCtx.strokeStyle = "#ffa4b8";
  boardCtx.lineWidth = Math.max(2, size * 0.05);
  boardCtx.beginPath();
  boardCtx.moveTo(centre.cx, top);
  boardCtx.lineTo(centre.cx, top - size * 0.2 - lampBob);
  boardCtx.stroke();
  boardCtx.fillStyle = "#ffd43b";
  boardCtx.shadowColor = "#fab005";
  boardCtx.shadowBlur = 10 + idle * 3;
  paintStar(centre.cx, top - size * 0.26 - lampBob, size * (0.12 + idle * 0.008), Math.sin(now / 600) * 0.2);
  boardCtx.fill();
  boardCtx.shadowBlur = 0;
  // Extra-round pastel-mint head with a cream belly patch.
  boardCtx.fillStyle = "#7be0d3";
  boardCtx.strokeStyle = "#2b8a7e";
  boardCtx.lineWidth = 2;
  boardCtx.beginPath();
  boardCtx.roundRect(left, top, body, body * 0.94, size * 0.24);
  boardCtx.fill();
  boardCtx.stroke();
  boardCtx.fillStyle = "rgba(255, 251, 235, 0.85)";
  boardCtx.beginPath();
  boardCtx.roundRect(centre.cx - body * 0.26, top + body * 0.55, body * 0.52, body * 0.3, size * 0.12);
  boardCtx.fill();
  // Eyes and smile shift toward the heading. Expressions follow the
  // scoring chain: blinking at rest, ^ ^ when happy, star eyes on a
  // combo of 3+, and dizzy >< right after a guard boop.
  const gaze = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[game.player.facing];
  const gx = gaze[0] * size * 0.05;
  const gy = gaze[1] * size * 0.04;
  const happy = now < game.happyUntil;
  const dizzy = now < game.dizzyUntil;
  const excited = happy && game.combo >= 3;
  const blinking = !game.anim && !happy && !dizzy && (now % 3400) < 130;
  boardCtx.strokeStyle = "#173f3a";
  boardCtx.fillStyle = "#173f3a";
  boardCtx.lineWidth = Math.max(1.5, size * 0.035);
  for (const side of [-1, 1]) {
    const ex = centre.cx + side * size * 0.14 + gx;
    const ey = top + body * 0.4 + gy;
    if (dizzy) { // >< squeezed eyes
      boardCtx.beginPath();
      boardCtx.moveTo(ex - size * 0.05, ey - size * 0.04);
      boardCtx.lineTo(ex + size * 0.05, ey + size * 0.04);
      boardCtx.moveTo(ex + size * 0.05, ey - size * 0.04);
      boardCtx.lineTo(ex - size * 0.05, ey + size * 0.04);
      boardCtx.stroke();
    } else if (excited) { // star eyes
      boardCtx.fillStyle = "#f08c00";
      paintStar(ex, ey, size * 0.075, 0);
      boardCtx.fill();
      boardCtx.fillStyle = "#173f3a";
    } else if (happy) { // ^ ^ eyes
      boardCtx.beginPath();
      boardCtx.arc(ex, ey + size * 0.03, size * 0.06, Math.PI * 1.05, Math.PI * 1.95);
      boardCtx.stroke();
    } else if (blinking) { // closed lids
      boardCtx.beginPath();
      boardCtx.moveTo(ex - size * 0.05, ey);
      boardCtx.lineTo(ex + size * 0.05, ey);
      boardCtx.stroke();
    } else { // round eyes with a sparkle highlight
      boardCtx.beginPath();
      boardCtx.arc(ex, ey, size * 0.06, 0, Math.PI * 2);
      boardCtx.fill();
      boardCtx.fillStyle = "#ffffff";
      boardCtx.beginPath();
      boardCtx.arc(ex + size * 0.02, ey - size * 0.02, size * 0.02, 0, Math.PI * 2);
      boardCtx.fill();
      boardCtx.fillStyle = "#173f3a";
    }
  }
  // Blush cheeks: always a whisper, deeper when happy.
  boardCtx.fillStyle = happy ? "rgba(255, 120, 150, 0.65)" : "rgba(255, 150, 170, 0.35)";
  for (const side of [-1, 1]) {
    boardCtx.beginPath();
    boardCtx.arc(centre.cx + side * size * 0.23 + gx, top + body * 0.54 + gy, size * 0.05, 0, Math.PI * 2);
    boardCtx.fill();
  }
  boardCtx.strokeStyle = "#173f3a";
  if (dizzy) { // wobbly mouth
    boardCtx.beginPath();
    boardCtx.arc(centre.cx + gx, top + body * 0.62 + gy, size * 0.05, 0, Math.PI * 2);
    boardCtx.stroke();
  } else if (excited) { // open happy mouth
    boardCtx.fillStyle = "#173f3a";
    boardCtx.beginPath();
    boardCtx.arc(centre.cx + gx, top + body * 0.56 + gy, size * 0.09, 0.1 * Math.PI, 0.9 * Math.PI);
    boardCtx.closePath();
    boardCtx.fill();
  } else {
    boardCtx.beginPath();
    boardCtx.arc(centre.cx + gx, top + body * (happy ? 0.52 : 0.56) + gy, size * (happy ? 0.14 : 0.11), 0.15 * Math.PI, 0.85 * Math.PI);
    boardCtx.stroke();
  }
  boardCtx.restore();
}

function paintMinimap() {
  const size = miniEl.width / Math.max(game.cols, game.rows);
  const theme = THEMES[game.spec.theme];
  miniCtx.clearRect(0, 0, miniEl.width, miniEl.height);
  miniCtx.fillStyle = theme.bg;
  miniCtx.fillRect(0, 0, miniEl.width, miniEl.height);
  miniCtx.fillStyle = theme.wall;
  for (let y = 0; y < game.rows; y += 1) {
    for (let x = 0; x < game.cols; x += 1) {
      if (game.explored.has(cellKey(x, y))) miniCtx.fillRect(x * size, y * size, size, size);
    }
  }
  miniCtx.fillStyle = "#ffc84d";
  miniCtx.fillRect(game.exit.x * size, game.exit.y * size, size, size);
  miniCtx.fillStyle = "#fab005";
  for (const k of game.shards) {
    if (!game.explored.has(k)) continue;
    const parts = k.split(",");
    miniCtx.fillRect(Number(parts[0]) * size + size * 0.25, Number(parts[1]) * size + size * 0.25, size * 0.5, size * 0.5);
  }
  if (game.guard) {
    miniCtx.fillStyle = "#9775fa";
    miniCtx.beginPath();
    miniCtx.arc(game.guard.x * size + size / 2, game.guard.y * size + size / 2, Math.max(2.2, size * 0.3), 0, Math.PI * 2);
    miniCtx.fill();
  }
  miniCtx.fillStyle = "#ffffff";
  miniCtx.beginPath();
  miniCtx.arc(game.player.x * size + size / 2, game.player.y * size + size / 2, Math.max(2.4, size * 0.32), 0, Math.PI * 2);
  miniCtx.fill();
}

// ---------------------------------------------------------------------------
// Input wiring and the animation loop.
// ---------------------------------------------------------------------------
const KEY_HEADING = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", a: "left", s: "down", d: "right",
  W: "up", A: "left", S: "down", D: "right",
};

window.addEventListener("keydown", (ev) => {
  const heading = KEY_HEADING[ev.key];
  if (heading) {
    ev.preventDefault();
    game.queue = [];
    tryStep(heading);
    return;
  }
  if (ev.key === "r" || ev.key === "R") restartLevel();
  else if (ev.key === "p" || ev.key === "P") togglePause();
  else if (ev.key === "m" || ev.key === "M") toggleSound();
});

boardEl.addEventListener("click", (ev) => {
  if (!game.started || game.paused || game.finished) return;
  const rect = boardEl.getBoundingClientRect();
  const pxPerCell = tileSize() * (rect.width / boardEl.width);
  const tx = Math.floor((ev.clientX - rect.left) / pxPerCell);
  const ty = Math.floor((ev.clientY - rect.top) / pxPerCell);
  if (tx < 0 || ty < 0 || tx >= game.cols || ty >= game.rows) return;
  // any cell works: Lumen walks the shortest route, lighting the way
  const route = pathTo(game.cells, game.player.x, game.player.y, tx, ty);
  if (route.length > 0) {
    game.queue = route;
    beeper.wake();
  }
});

document.querySelectorAll(".dpad button").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.queue = [];
    tryStep(btn.dataset.dir);
  });
});

function restartLevel() {
  game.score = game.scoreAtLevelStart;
  game.totalSteps -= game.steps;
  if (game.endless) loadSpec(game.spec, -1);
  else loadLevel(game.levelIndex);
}

function togglePause() {
  if (game.finished) return;
  if (game.paused) {
    game.paused = false;
    game.clockStart = performance.now();
    ui.pauseBtn.textContent = "Pause";
  } else {
    game.paused = true;
    game.clockBankedMs += performance.now() - game.clockStart;
    ui.pauseBtn.textContent = "Resume";
  }
  paint();
}

function toggleSound() {
  beeper.muted = !beeper.muted;
  ui.soundBtn.textContent = beeper.muted ? "Sound: off" : "Sound: on";
}

document.getElementById("btn-restart").addEventListener("click", restartLevel);
ui.pauseBtn.addEventListener("click", togglePause);
ui.soundBtn.addEventListener("click", toggleSound);

ui.overlayBtn.addEventListener("click", () => {
  if (game.endless) {
    startEndless();
  } else if (game.levelIndex === LEVELS.length - 1) {
    game.score = 0;
    game.totalSteps = 0;
    game.endlessRound = 0;
    loadLevel(0);
  } else {
    loadLevel(game.levelIndex + 1);
  }
});

ui.overlayBtn2.addEventListener("click", () => {
  if (game.endless) {
    game.score = 0;
    game.totalSteps = 0;
    game.endlessRound = 0;
    loadLevel(0);
  } else {
    startEndless();
  }
});

function refreshTitlePicks() {
  ui.diffCozy.classList.toggle("picked", game.difficulty === "cozy");
  ui.diffChallenge.classList.toggle("picked", game.difficulty === "challenge");
  ui.levelPick.querySelectorAll("button").forEach((btn) => {
    btn.classList.toggle("picked", Number(btn.dataset.level) === game.startLevel);
  });
  const spec = LEVELS[game.startLevel];
  ui.startBtn.textContent = "▶ Start level " + (game.startLevel + 1) + " · " + THEMES[spec.theme].name + (isChallenge() ? " ⭐" : " 🌸");
}

function setDifficulty(mode) {
  game.difficulty = mode;
  refreshTitlePicks();
  if (!game.started) loadLevel(game.startLevel);
}

ui.diffCozy.addEventListener("click", () => setDifficulty("cozy"));
ui.diffChallenge.addEventListener("click", () => setDifficulty("challenge"));
ui.levelPick.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.startLevel = Number(btn.dataset.level);
    refreshTitlePicks();
    if (!game.started) loadLevel(game.startLevel);
  });
});

function beginGame() {
  game.started = true;
  ui.titleScreen.classList.add("hidden");
  if (game.levelIndex !== game.startLevel) loadLevel(game.startLevel);
  game.clockStart = performance.now();
  game.clockBankedMs = 0;
  beeper.wake();
  updateHint();
  paint();
}
ui.startBtn.addEventListener("click", beginGame);
ui.hintClose.addEventListener("click", () => { game.hintDone = true; updateHint(); });

function tick() {
  if (game.combo > 0 && performance.now() > game.comboUntil) game.combo = 0;
  if (game.anim && performance.now() - game.anim.t0 >= game.anim.dur) game.anim = null;
  if (!game.anim) {
    if (game.queue.length > 0 && !game.finished) {
      const nextCell = game.queue.shift();
      const dx = nextCell.x - game.player.x;
      const dy = nextCell.y - game.player.y;
      const name = Object.keys(HEADINGS).find((n) => HEADINGS[n].dx === dx && HEADINGS[n].dy === dy);
      if (name) tryStep(name);
    }
  }
  ui.time.textContent = formatClock(runSeconds());
  paint();
  requestAnimationFrame(tick);
}

loadLevel(0);
refreshTitlePicks();
if (SHOT_MODE) beginGame();
requestAnimationFrame(tick);

// Handle for automated play-testing.
window.__lumen = { game, loadLevel, tryStep, pathTo, LEVELS, THEMES, spawnSparkles, spawnRipple, beginGame, startEndless, setDifficulty, effectivePar, advanceGuard };
