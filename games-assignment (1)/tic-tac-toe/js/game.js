/**
 * TIC-TAC-TOE
 * Features: 2-player mode, AI mode (minimax), move history,
 * win detection, draw detection, score tracking, animations,
 * web audio sound effects, responsive UI.
 *
 * Author: [Your Name]
 * Institution: Emerson University Multan
 */

'use strict';

// ─── Constants ────────────────────────────────────────────────────────────────
const WIN_COMBOS = [
  [0,1,2], [3,4,5], [6,7,8],   // rows
  [0,3,6], [1,4,7], [2,5,8],   // cols
  [0,4,8], [2,4,6]             // diagonals
];

const WIN_LINE_COORDS = {
  // [x1,y1,x2,y2] in grid units (0–3 range, cell centres at 0.5,1.5,2.5)
  "0,1,2": [0.5,0.5, 2.5,0.5],
  "3,4,5": [0.5,1.5, 2.5,1.5],
  "6,7,8": [0.5,2.5, 2.5,2.5],
  "0,3,6": [0.5,0.5, 0.5,2.5],
  "1,4,7": [1.5,0.5, 1.5,2.5],
  "2,5,8": [2.5,0.5, 2.5,2.5],
  "0,4,8": [0.5,0.5, 2.5,2.5],
  "2,4,6": [2.5,0.5, 0.5,2.5],
};

// ─── State ────────────────────────────────────────────────────────────────────
let board     = Array(9).fill(null);
let current   = 'X';
let gameOver  = false;
let vsAI      = false;
let score     = { X: 0, O: 0, draw: 0 };
let history   = [];   // [{player, cell, label}]

// ─── DOM refs ─────────────────────────────────────────────────────────────────
const cells       = [...document.querySelectorAll('.cell')];
const statusText  = document.getElementById('status-text');
const turnIcon    = document.getElementById('turn-icon');
const turnInd     = document.getElementById('turn-indicator');
const scoreX      = document.getElementById('score-x-val');
const scoreO      = document.getElementById('score-o-val');
const scoreDraw   = document.getElementById('score-draw-val');
const scoreCardX  = document.getElementById('score-x');
const scoreCardO  = document.getElementById('score-o');
const historyList = document.getElementById('history-list');
const modal       = document.getElementById('modal');
const modalTitle  = document.getElementById('modal-title');
const modalSub    = document.getElementById('modal-sub');
const modalEmoji  = document.getElementById('modal-emoji');
const winLine     = document.getElementById('winLine');
const aiToggle    = document.getElementById('ai-toggle');

// ─── Audio (Web Audio API) ────────────────────────────────────────────────────
let audioCtx;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playTone(freq, type = 'sine', duration = 0.12, gain = 0.18) {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.8, ctx.currentTime + duration);
    vol.gain.setValueAtTime(gain, ctx.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(vol);
    vol.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

const sfx = {
  placeX:  () => playTone(660, 'square', 0.1, 0.15),
  placeO:  () => playTone(440, 'triangle', 0.12, 0.15),
  win:     () => { playTone(523, 'sine', 0.15); setTimeout(() => playTone(659, 'sine', 0.15), 120); setTimeout(() => playTone(784, 'sine', 0.25), 240); },
  draw:    () => { playTone(300, 'sawtooth', 0.2, 0.1); setTimeout(() => playTone(250, 'sawtooth', 0.2, 0.08), 150); },
};

// ─── Stars ────────────────────────────────────────────────────────────────────
(function createStars() {
  const container = document.getElementById('stars');
  for (let i = 0; i < 120; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 2.5 + 0.5;
    s.style.cssText = `
      width:${size}px; height:${size}px;
      left:${Math.random()*100}%; top:${Math.random()*100}%;
      --dur:${(Math.random()*4+2).toFixed(1)}s;
      --delay:-${(Math.random()*6).toFixed(1)}s;
      --min-op:${(Math.random()*0.2).toFixed(2)};
      --max-op:${(Math.random()*0.7+0.3).toFixed(2)};
    `;
    container.appendChild(s);
  }
})();

// ─── Score display ────────────────────────────────────────────────────────────
function updateScoreDisplay() {
  scoreX.textContent    = score.X;
  scoreO.textContent    = score.O;
  scoreDraw.textContent = score.draw;
}

function highlightActivePlayer() {
  scoreCardX.classList.toggle('active-x', current === 'X' && !gameOver);
  scoreCardO.classList.toggle('active-o', current === 'O' && !gameOver);
}

// ─── Status display ───────────────────────────────────────────────────────────
function setStatus(text, player = null) {
  statusText.textContent = text;
  turnIcon.textContent   = player === 'X' ? '✕' : player === 'O' ? '○' : '◈';
  turnInd.className      = 'turn-indicator';
  if (player === 'X')    { turnInd.classList.add('turn-x'); turnIcon.style.color = 'var(--x-color)'; }
  else if (player === 'O'){ turnInd.classList.add('turn-o'); turnIcon.style.color = 'var(--o-color)'; }
  else                   { turnInd.classList.add('turn-draw'); turnIcon.style.color = 'var(--accent-win)'; }
}

// ─── History ──────────────────────────────────────────────────────────────────
const COL_LABELS = ['A','B','C'];
const ROW_LABELS = ['1','2','3'];

function cellLabel(index) {
  return COL_LABELS[index % 3] + ROW_LABELS[Math.floor(index / 3)];
}

function addHistory(player, index) {
  const move = { player, cell: cellLabel(index), num: history.length + 1 };
  history.push(move);
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<p class="history-empty">No moves yet.</p>';
    return;
  }
  historyList.innerHTML = history.map(m =>
    `<span class="history-chip chip-${m.player.toLowerCase()}">
      ${m.num}. ${m.player}→${m.cell}
    </span>`
  ).join('');
  historyList.scrollLeft = historyList.scrollWidth;
}

// ─── Win line animation ───────────────────────────────────────────────────────
function drawWinLine(combo) {
  const key = combo.join(',');
  const coords = WIN_LINE_COORDS[key];
  if (!coords) return;
  const [x1, y1, x2, y2] = coords;
  winLine.setAttribute('x1', x1);
  winLine.setAttribute('y1', y1);
  winLine.setAttribute('x2', x2);
  winLine.setAttribute('y2', y2);
  winLine.setAttribute('opacity', '1');
}

function clearWinLine() {
  winLine.setAttribute('opacity', '0');
}

// ─── Game logic ───────────────────────────────────────────────────────────────
function checkWinner(b) {
  for (const combo of WIN_COMBOS) {
    const [a, c1, c2] = combo;
    if (b[a] && b[a] === b[c1] && b[a] === b[c2]) {
      return { winner: b[a], combo };
    }
  }
  return null;
}

function isDraw(b) {
  return b.every(cell => cell !== null);
}

function handleMove(index) {
  if (gameOver || board[index]) return;

  // Place piece
  board[index] = current;
  const cell = cells[index];
  cell.textContent = current === 'X' ? '✕' : '○';
  cell.classList.add('taken', `${current.toLowerCase()}-cell`, 'cell-pop');
  cell.addEventListener('animationend', () => cell.classList.remove('cell-pop'), { once: true });

  // Sound
  current === 'X' ? sfx.placeX() : sfx.placeO();

  // History
  addHistory(current, index);

  // Check result
  const result = checkWinner(board);
  if (result) {
    result.combo.forEach(i => cells[i].classList.add('winner'));
    drawWinLine(result.combo);
    score[result.winner]++;
    updateScoreDisplay();
    gameOver = true;
    const label = (vsAI && result.winner === 'O') ? 'AI' : `Player ${result.winner}`;
    setStatus(`${label} wins! 🏆`, null);
    sfx.win();
    scoreCardX.classList.remove('active-x');
    scoreCardO.classList.remove('active-o');
    setTimeout(() => showModal(result.winner), 600);
    return;
  }

  if (isDraw(board)) {
    score.draw++;
    updateScoreDisplay();
    gameOver = true;
    setStatus("It's a draw! 🤝", null);
    sfx.draw();
    scoreCardX.classList.remove('active-x');
    scoreCardO.classList.remove('active-o');
    setTimeout(() => showModal(null), 600);
    return;
  }

  // Switch turn
  current = current === 'X' ? 'O' : 'X';
  const turnLabel = (vsAI && current === 'O') ? "AI is thinking…" : `Player ${current}'s turn`;
  setStatus(turnLabel, current);
  highlightActivePlayer();

  // AI move
  if (vsAI && current === 'O' && !gameOver) {
    cells.forEach(c => c.style.pointerEvents = 'none');
    setTimeout(() => {
      const aiIdx = getBestMove(board);
      cells.forEach(c => c.style.pointerEvents = '');
      handleMove(aiIdx);
    }, 420);
  }
}

// ─── Minimax AI ───────────────────────────────────────────────────────────────
function minimax(b, depth, isMax, alpha, beta) {
  const res = checkWinner(b);
  if (res) return res.winner === 'O' ? 10 - depth : depth - 10;
  if (isDraw(b)) return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = 'O';
        best = Math.max(best, minimax(b, depth + 1, false, alpha, beta));
        b[i] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = 'X';
        best = Math.min(best, minimax(b, depth + 1, true, alpha, beta));
        b[i] = null;
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function getBestMove(b) {
  let bestScore = -Infinity, bestMove = -1;
  for (let i = 0; i < 9; i++) {
    if (!b[i]) {
      b[i] = 'O';
      const s = minimax(b, 0, false, -Infinity, Infinity);
      b[i] = null;
      if (s > bestScore) { bestScore = s; bestMove = i; }
    }
  }
  return bestMove;
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function showModal(winner) {
  if (winner) {
    const isAI = vsAI && winner === 'O';
    modalEmoji.textContent  = winner === 'X' ? '🎉' : isAI ? '🤖' : '🏆';
    modalTitle.textContent  = isAI ? 'AI Wins!' : `Player ${winner} Wins!`;
    modalSub.textContent    = isAI ? 'Better luck next time!' : 'Congratulations!';
  } else {
    modalEmoji.textContent  = '🤝';
    modalTitle.textContent  = "It's a Draw!";
    modalSub.textContent    = 'Well played by both sides!';
  }
  modal.classList.add('visible');
  modal.setAttribute('aria-hidden', 'false');
}

function hideModal() {
  modal.classList.remove('visible');
  modal.setAttribute('aria-hidden', 'true');
}

// ─── Restart / Reset ──────────────────────────────────────────────────────────
function restartGame() {
  board   = Array(9).fill(null);
  current = 'X';
  gameOver = false;
  history = [];
  cells.forEach(c => {
    c.textContent = '';
    c.className   = 'cell';
    c.style.pointerEvents = '';
  });
  clearWinLine();
  renderHistory();
  setStatus("Player X's turn", 'X');
  highlightActivePlayer();
  hideModal();
}

// ─── Event listeners ─────────────────────────────────────────────────────────
cells.forEach(cell => {
  cell.addEventListener('click', () => {
    if (vsAI && current === 'O') return;
    handleMove(parseInt(cell.dataset.index, 10));
  });
});

document.getElementById('btn-restart').addEventListener('click', restartGame);

document.getElementById('btn-reset-score').addEventListener('click', () => {
  score = { X: 0, O: 0, draw: 0 };
  updateScoreDisplay();
  restartGame();
});

document.getElementById('modal-play-again').addEventListener('click', restartGame);

aiToggle.addEventListener('change', () => {
  vsAI = aiToggle.checked;
  restartGame();
});

// ─── Init ─────────────────────────────────────────────────────────────────────
updateScoreDisplay();
setStatus("Player X's turn", 'X');
highlightActivePlayer();
