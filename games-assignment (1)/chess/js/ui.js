/**
 * ui.js — Chess UI controller
 *
 * Handles: board rendering, square selection, legal move hints,
 * move history table, captured pieces display, timer, sound effects,
 * board flipping, pawn promotion modal, game-over modal, undo.
 */

'use strict';

// ─── State ────────────────────────────────────────────────
let gs          = new GameState();
let selected    = null;   // index of selected square
let legalDests  = [];     // legal destination squares for selected piece
let flipped     = false;  // board orientation
let lastFrom    = null;
let lastTo      = null;

// Timer
let timerInterval = null;
const TIME_LIMIT  = 10 * 60; // 10 minutes each
let timeLeft      = { w: TIME_LIMIT, b: TIME_LIMIT };
let timerRunning  = false;

// Pending promotion
let pendingPromo  = null; // { from, to }

// ─── Audio ────────────────────────────────────────────────
let audioCtx;
function getAC() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function tone(freq, type='sine', dur=0.15, vol=0.2) {
  try {
    const ctx = getAC();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch(_) {}
}
const sfx = {
  move:     () => tone(400, 'sine', 0.1, 0.15),
  capture:  () => { tone(300, 'sawtooth', 0.1, 0.2); setTimeout(()=>tone(200,'sawtooth',0.08,0.1),80); },
  check:    () => { tone(600,'square',0.08,0.2); setTimeout(()=>tone(500,'square',0.12,0.15),100); },
  castle:   () => { tone(350,'triangle',0.1); setTimeout(()=>tone(500,'triangle',0.12),120); },
  gameover: () => { [440,370,300].forEach((f,i) => setTimeout(()=>tone(f,'sawtooth',0.2,0.15),i*180)); },
  illegal:  () => tone(180, 'sawtooth', 0.08, 0.1),
};

// ─── DOM refs ─────────────────────────────────────────────
const boardEl      = document.getElementById('board');
const statusTurn   = document.getElementById('turn-text');
const turnDot      = document.getElementById('turn-dot');
const statusMsg    = document.getElementById('status-msg');
const historyTbody = document.getElementById('history-tbody');
const historyBody  = document.getElementById('history-body');
const capBlack     = document.getElementById('cap-black-pieces');
const capWhite     = document.getElementById('cap-white-pieces');
const advWhite     = document.getElementById('cap-adv-white');
const advBlack     = document.getElementById('cap-adv-black');
const twEl         = document.getElementById('tw');
const tbEl         = document.getElementById('tb');
const timerW       = document.getElementById('timer-white');
const timerB       = document.getElementById('timer-black');
const promoModal   = document.getElementById('promo-modal');
const promoChoices = document.getElementById('promo-choices');
const gameoverModal= document.getElementById('gameover-modal');
const goTitle      = document.getElementById('go-title');
const goSub        = document.getElementById('go-sub');
const goEmoji      = document.getElementById('go-emoji');
const rankLabelsL  = document.getElementById('rank-labels-left');
const rankLabelsR  = document.getElementById('rank-labels-right');
const fileLabelsT  = document.getElementById('file-labels-top');
const fileLabelsB  = document.getElementById('file-labels-bottom');

// ─── Board rendering ──────────────────────────────────────
function buildBoard() {
  boardEl.innerHTML = '';
  for (let vis = 0; vis < 64; vis++) {
    const sq = flipped ? (63 - vis) : vis;
    const r = rankOf(sq), f = fileOf(sq);

    const div = document.createElement('div');
    div.className = `sq ${(r + f) % 2 === 0 ? 'light' : 'dark'}`;
    div.dataset.sq = sq;

    const piece = gs.board[sq];
    if (piece) {
      const span = document.createElement('span');
      span.className = 'piece';
      span.textContent = PIECE[piece].glyph;
      div.appendChild(span);
    }

    div.addEventListener('click', () => onSquareClick(sq));
    boardEl.appendChild(div);
  }

  renderHighlights();
}

function renderHighlights() {
  const squares = boardEl.querySelectorAll('.sq');
  squares.forEach(sq => {
    const idx = parseInt(sq.dataset.sq, 10);
    sq.classList.remove('selected','highlight','can-move','can-capture','in-check','last-from','last-to');

    if (idx === lastFrom) sq.classList.add('last-from');
    if (idx === lastTo)   sq.classList.add('last-to');

    if (selected === idx) sq.classList.add('selected');

    if (legalDests.includes(idx)) {
      const hasEnemyOrEP = gs.board[idx] || idx === gs.enPassant;
      sq.classList.add(hasEnemyOrEP ? 'can-capture' : 'can-move');
    }

    // Check highlight on king
    if (gs.status === 'check' || gs.status === 'checkmate') {
      const kPiece = gs.turn + 'K';
      if (gs.board[idx] === kPiece) sq.classList.add('in-check');
    }
  });
}

function updateBoardPieces() {
  boardEl.querySelectorAll('.sq').forEach(div => {
    const idx = parseInt(div.dataset.sq, 10);
    div.innerHTML = '';
    const piece = gs.board[idx];
    if (piece) {
      const span = document.createElement('span');
      span.className = 'piece';
      span.textContent = PIECE[piece].glyph;
      div.appendChild(span);
    }
  });
  renderHighlights();
}

function buildLabels() {
  rankLabelsL.innerHTML = '';
  rankLabelsR.innerHTML = '';
  fileLabelsT.innerHTML = '';
  fileLabelsB.innerHTML = '';

  const ranks = flipped ? [1,2,3,4,5,6,7,8] : [8,7,6,5,4,3,2,1];
  const files = flipped ? ['h','g','f','e','d','c','b','a'] : ['a','b','c','d','e','f','g','h'];

  ranks.forEach(n => {
    [rankLabelsL, rankLabelsR].forEach(el => {
      const d = document.createElement('div');
      d.className = 'board-label';
      d.textContent = n;
      el.appendChild(d);
    });
  });
  files.forEach(c => {
    [fileLabelsT, fileLabelsB].forEach(el => {
      const d = document.createElement('div');
      d.className = 'board-label';
      d.textContent = c;
      el.appendChild(d);
    });
  });
}

// ─── Square click handler ─────────────────────────────────
function onSquareClick(sq) {
  if (gs.status === 'checkmate' || gs.status === 'stalemate' || gs.status === 'draw') return;
  if (pendingPromo) return;

  const piece = gs.board[sq];

  // If a piece is already selected
  if (selected !== null) {
    // Clicking a legal destination → make move
    if (legalDests.includes(sq)) {
      attemptMove(selected, sq);
      return;
    }
    // Clicking own piece → re-select
    if (piece && PIECE[piece].color === gs.turn) {
      selected    = sq;
      legalDests  = legalMoves(gs, sq);
      renderHighlights();
      return;
    }
    // Clicking elsewhere → deselect
    selected = null;
    legalDests = [];
    renderHighlights();
    return;
  }

  // No selection yet
  if (piece && PIECE[piece].color === gs.turn) {
    selected   = sq;
    legalDests = legalMoves(gs, sq);
    renderHighlights();
  }
}

// ─── Move execution ───────────────────────────────────────
function attemptMove(from, to) {
  const piece = gs.board[from];
  const { type, color } = PIECE[piece];

  // Check if pawn promotion is needed
  if (type === 'P') {
    const promoRank = color === 'w' ? 0 : 7;
    if (rankOf(to) === promoRank) {
      pendingPromo = { from, to };
      showPromoModal(color);
      return;
    }
  }

  executeMove(from, to, null);
}

function executeMove(from, to, promoPiece) {
  const prevCaptured  = gs.capturedBy.w.length + gs.capturedBy.b.length;
  const snap = applyMove(gs, from, to, promoPiece);

  selected   = null;
  legalDests = [];
  lastFrom   = from;
  lastTo     = to;

  const newCaptured = gs.capturedBy.w.length + gs.capturedBy.b.length;
  const didCapture  = newCaptured > prevCaptured;

  // Sound
  if (snap.special === 'castleK' || snap.special === 'castleQ') sfx.castle();
  else if (didCapture) sfx.capture();
  else sfx.move();

  if (gs.status === 'check')     sfx.check();
  if (gs.status === 'checkmate' || gs.status === 'stalemate') sfx.gameover();

  updateBoardPieces();
  updateStatus();
  updateCaptured();
  updateHistory();

  if (gs.status === 'checkmate' || gs.status === 'stalemate' || gs.status === 'draw') {
    stopTimer();
    setTimeout(showGameover, 700);
  } else {
    switchTimer();
  }
}

// ─── Promotion modal ──────────────────────────────────────
function showPromoModal(color) {
  const pieces = ['Q','R','B','N'];
  promoChoices.innerHTML = '';
  pieces.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'promo-btn';
    btn.textContent = PIECE[color + t].glyph;
    btn.title = t;
    btn.addEventListener('click', () => {
      hideModal(promoModal);
      const { from, to } = pendingPromo;
      pendingPromo = null;
      executeMove(from, to, color + t);
    });
    promoChoices.appendChild(btn);
  });
  showModal(promoModal);
}

// ─── Game-over modal ──────────────────────────────────────
function showGameover() {
  if (gs.status === 'checkmate') {
    const winner = gs.winner === 'w' ? 'White' : 'Black';
    goEmoji.textContent = gs.winner === 'w' ? '♔' : '♚';
    goTitle.textContent = 'Checkmate!';
    goSub.textContent   = `${winner} wins!`;
  } else if (gs.status === 'stalemate') {
    goEmoji.textContent = '🤝';
    goTitle.textContent = 'Stalemate!';
    goSub.textContent   = 'The game is a draw.';
  } else {
    goEmoji.textContent = '🤝';
    goTitle.textContent = 'Draw!';
    goSub.textContent   = '50-move rule.';
  }
  showModal(gameoverModal);
}

function showModal(m) { m.classList.add('visible'); m.setAttribute('aria-hidden','false'); }
function hideModal(m) { m.classList.remove('visible'); m.setAttribute('aria-hidden','true'); }

// ─── Status display ───────────────────────────────────────
function updateStatus() {
  const color = gs.turn;
  turnDot.className = `dot ${color === 'w' ? 'white' : 'black'}`;

  let turnStr = `${color === 'w' ? 'White' : 'Black'} to move`;
  let msgStr  = '';

  if (gs.status === 'check')      { msgStr = '⚠️ Check!'; }
  if (gs.status === 'checkmate')  { turnStr = 'Game Over'; msgStr = `Checkmate — ${gs.winner === 'w' ? 'White' : 'Black'} wins!`; }
  if (gs.status === 'stalemate')  { turnStr = 'Game Over'; msgStr = 'Stalemate — Draw'; }
  if (gs.status === 'draw')       { turnStr = 'Game Over'; msgStr = 'Draw (50-move rule)'; }

  statusTurn.textContent = turnStr;
  statusMsg.textContent  = msgStr;
}

// ─── Captured pieces ──────────────────────────────────────
function updateCaptured() {
  const sortOrder = { Q: 0, R: 1, B: 2, N: 3, P: 4 };
  const sorted = arr => [...arr].sort((a,b) => sortOrder[PIECE[a].type] - sortOrder[PIECE[b].type]);

  capBlack.textContent = '';
  sorted(gs.capturedBy.w).forEach(p => { const s = document.createElement('span'); s.textContent = PIECE[p].glyph; capBlack.appendChild(s); });

  capWhite.textContent = '';
  sorted(gs.capturedBy.b).forEach(p => { const s = document.createElement('span'); s.textContent = PIECE[p].glyph; capWhite.appendChild(s); });

  const mat = materialAdvantage(gs);
  advWhite.textContent = mat.w > mat.b ? `+${mat.w - mat.b}` : '';
  advBlack.textContent = mat.b > mat.w ? `+${mat.b - mat.w}` : '';
}

// ─── Move history ──────────────────────────────────────────
function updateHistory() {
  historyTbody.innerHTML = '';
  const h = gs.history;

  for (let i = 0; i < h.length; i += 2) {
    const wMove = h[i];
    const bMove = h[i+1];
    const row   = document.createElement('tr');
    const num   = Math.floor(i/2) + 1;

    const tdN = document.createElement('td'); tdN.textContent = num + '.';
    const tdW = document.createElement('td'); tdW.textContent = wMove.notation;
    const tdB = document.createElement('td'); tdB.textContent = bMove ? bMove.notation : '';

    // Highlight last move
    if (i + 1 === h.length - 1) tdW.classList.add('last-move');
    if (bMove && i + 1 === h.length - 1 && h.length % 2 === 0) {
      tdW.classList.remove('last-move');
      tdB.classList.add('last-move');
    }
    if (i === h.length - 1) tdW.classList.add('last-move');

    row.appendChild(tdN); row.appendChild(tdW); row.appendChild(tdB);
    historyTbody.appendChild(row);
  }
  historyBody.scrollTop = historyBody.scrollHeight;
}

// ─── Timer ────────────────────────────────────────────────
function formatTime(s) {
  const m = Math.floor(s/60), sec = s%60;
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

function updateTimerDisplay() {
  twEl.textContent = formatTime(timeLeft.w);
  tbEl.textContent = formatTime(timeLeft.b);
  timerW.classList.toggle('active', gs.turn === 'w' && timerRunning);
  timerB.classList.toggle('active', gs.turn === 'b' && timerRunning);
}

function startTimer() {
  if (timerInterval) return;
  timerRunning = true;
  timerInterval = setInterval(() => {
    const color = gs.turn;
    timeLeft[color]--;
    updateTimerDisplay();
    if (timeLeft[color] <= 0) {
      timeLeft[color] = 0;
      stopTimer();
      gs.status = 'checkmate';
      gs.winner = color === 'w' ? 'b' : 'w';
      updateStatus();
      sfx.gameover();
      setTimeout(showGameover, 300);
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerRunning  = false;
  timerW.classList.remove('active');
  timerB.classList.remove('active');
}

function switchTimer() {
  if (!timerRunning) startTimer();
}

// ─── New game ─────────────────────────────────────────────
function newGame() {
  stopTimer();
  gs          = new GameState();
  selected    = null;
  legalDests  = [];
  lastFrom    = null;
  lastTo      = null;
  pendingPromo= null;
  timeLeft    = { w: TIME_LIMIT, b: TIME_LIMIT };
  timerRunning = false;

  hideModal(gameoverModal);
  hideModal(promoModal);
  buildLabels();
  buildBoard();
  updateStatus();
  updateCaptured();
  updateHistory();
  updateTimerDisplay();
}

// ─── Flip board ───────────────────────────────────────────
function flipBoard() {
  flipped = !flipped;
  buildLabels();
  buildBoard();
}

// ─── Undo ─────────────────────────────────────────────────
function undo() {
  if (gs.history.length === 0) return;
  // Undo twice if vs. same player (one undo per full move)
  undoMove(gs);
  // Restore last move indicators
  const h = gs.history;
  lastFrom = h.length > 0 ? h[h.length-1].from : null;
  lastTo   = h.length > 0 ? h[h.length-1].to   : null;
  selected   = null;
  legalDests = [];
  buildBoard();
  updateStatus();
  updateCaptured();
  updateHistory();
  stopTimer();
  timerRunning = false;
  updateTimerDisplay();
}

// ─── Event listeners ──────────────────────────────────────
document.getElementById('btn-new').addEventListener('click', newGame);
document.getElementById('btn-flip').addEventListener('click', flipBoard);
document.getElementById('btn-undo').addEventListener('click', undo);
document.getElementById('go-new').addEventListener('click', newGame);

// ─── Init ─────────────────────────────────────────────────
newGame();
