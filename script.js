const ROWS = 25, COLS = 40;
let inProgress   = false;
let stopped      = false;
let justFinished = false;
let startCell    = [11, 15];
let endCell      = [11, 25];
let cellsToAnimate = [];
let createWalls  = false;
let movingStart  = false;
let movingEnd    = false;
let mouseDown    = false;

// ── BUILD GRID ──
const tbody = document.getElementById('grid-body');
for (let r = 0; r < ROWS; r++) {
  const tr = document.createElement('tr');
  for (let c = 0; c < COLS; c++) {
    const td = document.createElement('td');
    td.dataset.r = r; td.dataset.c = c;
    tr.appendChild(td);
  }
  tbody.appendChild(tr);
}

function idx(r, c) { return r * COLS + c; }
function allCells() { return document.querySelectorAll('#grid-table td'); }

function clearBoard(keepWalls = false) {
  const cells = allCells();
  const si = idx(startCell[0], startCell[1]);
  const ei = idx(endCell[0], endCell[1]);
  cells.forEach((td, i) => {
    const wasWall = td.classList.contains('wall');
    td.className = '';
    if (i === si) td.classList.add('start');
    else if (i === ei) td.classList.add('end');
    else if (keepWalls && wasWall) td.classList.add('wall');
  });
}
clearBoard(false);

// ── MOUSE ──
document.addEventListener('mousedown', () => mouseDown = true);
document.addEventListener('mouseup',   () => {
  mouseDown = false; createWalls = false; movingStart = false; movingEnd = false;
});

document.getElementById('grid-table').addEventListener('mousedown', e => {
  if (inProgress) return;
  const td = e.target.closest('td'); if (!td) return;
  const r = +td.dataset.r, c = +td.dataset.c;
  const si = idx(startCell[0], startCell[1]);
  const ei = idx(endCell[0], endCell[1]);
  const ci = idx(r, c);
  if (justFinished) { clearBoard(true); justFinished = false; }
  if (ci === si) movingStart = true;
  else if (ci === ei) movingEnd = true;
  else { createWalls = true; td.classList.toggle('wall'); }
  e.preventDefault();
});

document.getElementById('grid-table').addEventListener('mouseover', e => {
  if (inProgress || !mouseDown) return;
  const td = e.target.closest('td'); if (!td) return;
  const r = +td.dataset.r, c = +td.dataset.c;
  const si = idx(startCell[0], startCell[1]);
  const ei = idx(endCell[0], endCell[1]);
  const ci = idx(r, c);
  if (justFinished) { clearBoard(true); justFinished = false; }
  if (movingStart && ci !== ei) { startCell = [r, c]; clearBoard(true); }
  else if (movingEnd && ci !== si) { endCell = [r, c]; clearBoard(true); }
  else if (createWalls && ci !== si && ci !== ei) td.classList.toggle('wall');
});

// ── BUTTONS ──
document.getElementById('startBtn').addEventListener('click', () => {
  if (inProgress) return;
  runDFS();
});
document.getElementById('clearBtn').addEventListener('click', () => {
  if (inProgress) return;
  cellsToAnimate = [];
  clearBoard(false);
  document.getElementById('duration-badge').classList.remove('show');
  setStatus('Board cleared. Press "Generate Spiral" to draw the maze, or "Start DFS" to run.');
});

document.getElementById('generateBtn').addEventListener('click', () => {
  if (inProgress) return;
  cellsToAnimate = [];
  document.getElementById('duration-badge').classList.remove('show');
  spiralMaze();
});

document.getElementById('stopBtn').addEventListener('click', () => {
  if (!inProgress) return;
  stopped = true;
  cellsToAnimate = [];
  document.getElementById('stopBtn').disabled = true;
  setStatus('⏹ Stopped.');
});

function setStatus(msg) { document.getElementById('status-msg').textContent = msg; }

// ── GRID HELPERS ──
function getNeighbors(r, c) {
  const nb = [];
  if (r > 0)       nb.push([r-1, c]);
  if (c > 0)       nb.push([r,   c-1]);
  if (r < ROWS-1)  nb.push([r+1, c]);
  if (c < COLS-1)  nb.push([r,   c+1]);
  return nb;
}

function createVisited() {
  const cells = allCells();
  return Array.from({length: ROWS}, (_, r) =>
    Array.from({length: COLS}, (__, c) =>
      cells[idx(r, c)].classList.contains('wall')
    )
  );
}

// ── DFS (iterative to avoid stack overflow) ──
function buildDFS() {
  const visited = createVisited();
  const stack   = [];
  const parent  = Array.from({length: ROWS}, () => Array(COLS).fill(null));
  const [sr, sc] = startCell;
  const [er, ec] = endCell;

  stack.push([sr, sc]);
  visited[sr][sc] = true;

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];

    if (r === er && c === ec) {
      // trace path
      cellsToAnimate.push([[r, c], 'success']);
      let cur = parent[r][c];
      while (cur) {
        cellsToAnimate.push([cur, 'success']);
        cur = parent[cur[0]][cur[1]];
      }
      return true;
    }

    // find next unvisited neighbour
    const neighbours = getNeighbors(r, c);
    let pushed = false;
    for (const [nr, nc] of neighbours) {
      if (!visited[nr][nc]) {
        visited[nr][nc] = true;
        parent[nr][nc]  = [r, c];
        cellsToAnimate.push([[r, c], 'searching']);
        stack.push([nr, nc]);
        pushed = true;
        break;
      }
    }

    if (!pushed) {
      // backtrack
      cellsToAnimate.push([[r, c], 'visited']);
      stack.pop();
    }
  }
  return false;
}

async function runDFS() {
  inProgress = true;
  stopped    = false;
  document.getElementById('stopBtn').disabled = false;
  document.getElementById('duration-badge').classList.remove('show');
  clearBoard(true);
  setStatus('Running DFS…');

  const t0    = Date.now();
  const found = buildDFS();
  const ms    = Date.now() - t0;

  await animateCells(50);

  document.getElementById('stopBtn').disabled = true;
  if (!stopped) {
    const pathLen = countSuccess();
    document.getElementById('dur-text').innerHTML =
      'Duration: ' + ms + ' ms<br>Length: ' + pathLen + ' blocks';
    document.getElementById('duration-badge').classList.add('show');
    setStatus(found ? '✔ Path found in ' + ms + ' ms!' : '✘ No path found');
    justFinished = true;
  } else {
    setStatus('⏹ Stopped.');
  }
  inProgress = false;
}

function countSuccess() {
  let count = 0;
  allCells().forEach(td => { if (td.classList.contains('success')) count++; });
  return count;
}

// ── ANIMATE ──
async function animateCells(delay) {
  const cells = allCells();
  const si    = idx(startCell[0], startCell[1]);
  const ei    = idx(endCell[0],   endCell[1]);
  for (const [[r, c], cls] of cellsToAnimate) {
    if (stopped) break;
    const i = idx(r, c);
    if (i === si || i === ei) continue;
    await new Promise(res => setTimeout(res, delay));
    cells[i].className = cls;
  }
  cellsToAnimate = [];
}

// ── SIMPLE SPIRAL MAZE ──
// Uses the exact same diagonal-spiral pattern as the original project screenshot
function buildSpiral() {
  // direction order: NE, SE, SW, NW  (row-delta, col-delta)
  const dirs = [
    [-1,  1],  // NE
    [ 1,  1],  // SE
    [ 1, -1],  // SW
    [-1, -1],  // NW
  ];

  let r = Math.floor(ROWS / 2);
  let c = Math.floor(COLS / 2);
  let length = 1;
  const walls = [];

  while (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
    const [dr, dc] = dirs[length % 4];
    for (let k = 0; k < length; k++) {
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        walls.push([r, c]);
      }
      r += dr;
      c += dc;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) break;
    }
    length++;
  }
  return walls;
}

async function spiralMaze() {
  if (inProgress) return;
  inProgress = true;
  clearBoard(false);
  setStatus('Generating Simple Spiral…');

  const walls = buildSpiral();
  const cells = allCells();
  const si    = idx(startCell[0], startCell[1]);
  const ei    = idx(endCell[0],   endCell[1]);

  for (const [r, c] of walls) {
    const i = idx(r, c);
    if (i === si || i === ei) continue;
    await new Promise(res => setTimeout(res, 20));
    cells[i].className = 'wall';
  }

  inProgress = false;
  setStatus('Simple Spiral ready — press Start DFS!');
}

// ── AUTO-GENERATE ON LOAD ──
window.addEventListener('load', () => setTimeout(spiralMaze, 300));
