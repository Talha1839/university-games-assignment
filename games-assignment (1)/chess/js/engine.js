/**
 * engine.js — Chess game engine
 *
 * Implements full FIDE chess rules:
 *  - Legal move generation for all piece types
 *  - Check, Checkmate, Stalemate detection
 *  - Castling (king-side and queen-side)
 *  - En passant
 *  - Pawn promotion
 *  - Move legality (must not leave own king in check)
 *  - Algebraic notation for move history
 *
 * Author: [Your Name]
 * Institution: Emerson University Multan
 */

'use strict';

// ─────────────────────────────────────────────────────────
// Game State
// ─────────────────────────────────────────────────────────
class GameState {
  constructor() { this.reset(); }

  reset() {
    this.board        = [...INITIAL_BOARD];
    this.turn         = 'w';       // 'w' or 'b'
    this.castleRights = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant    = null;      // target square index or null
    this.halfmove     = 0;         // for 50-move rule
    this.fullmove     = 1;
    this.history      = [];        // [{from,to,piece,captured,special,notation,boardSnapshot,...}]
    this.capturedBy   = { w: [], b: [] }; // pieces captured by each color
    this.status       = 'playing'; // 'playing'|'check'|'checkmate'|'stalemate'|'draw'
    this.winner       = null;
  }

  clone() {
    const s = new GameState();
    s.board        = [...this.board];
    s.turn         = this.turn;
    s.castleRights = { ...this.castleRights };
    s.enPassant    = this.enPassant;
    s.halfmove     = this.halfmove;
    s.fullmove     = this.fullmove;
    s.history      = [];           // shallow – not needed for lookahead
    s.capturedBy   = { w: [...this.capturedBy.w], b: [...this.capturedBy.b] };
    s.status       = this.status;
    s.winner       = this.winner;
    return s;
  }
}

// ─────────────────────────────────────────────────────────
// Raw move generation (without legality filter)
// ─────────────────────────────────────────────────────────
function rawMoves(board, sq, castleRights, enPassant) {
  const piece = board[sq];
  if (!piece) return [];
  const { color, type } = PIECE[piece];
  const r = rankOf(sq), f = fileOf(sq);
  const moves = [];

  const enemy = color === 'w' ? 'b' : 'w';
  const isEnemy = (s) => board[s] && PIECE[board[s]].color === enemy;
  const isEmpty = (s) => !board[s];
  const inBounds = (rr, ff) => rr >= 0 && rr < 8 && ff >= 0 && ff < 8;

  const slide = (dr, df) => {
    let rr = r + dr, ff = f + df;
    while (inBounds(rr, ff)) {
      const s = sqOf(rr, ff);
      if (isEmpty(s)) { moves.push(s); }
      else { if (isEnemy(s)) moves.push(s); break; }
      rr += dr; ff += df;
    }
  };

  const step = (dr, df) => {
    const rr = r + dr, ff = f + df;
    if (!inBounds(rr, ff)) return;
    const s = sqOf(rr, ff);
    if (isEmpty(s) || isEnemy(s)) moves.push(s);
  };

  switch (type) {
    case 'P': {
      const dir  = color === 'w' ? -1 : 1;
      const start= color === 'w' ? 6   : 1;
      // Forward
      const fwd = sqOf(r + dir, f);
      if (inBounds(r+dir, f) && isEmpty(fwd)) {
        moves.push(fwd);
        // Double push from starting rank
        if (r === start) {
          const fwd2 = sqOf(r + 2*dir, f);
          if (isEmpty(fwd2)) moves.push(fwd2);
        }
      }
      // Captures (diagonal)
      for (const df of [-1, 1]) {
        if (!inBounds(r+dir, f+df)) continue;
        const s = sqOf(r+dir, f+df);
        if (isEnemy(s)) moves.push(s);
        // En passant
        if (enPassant !== null && s === enPassant) moves.push(s);
      }
      break;
    }
    case 'N':
      for (const [dr,df] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])
        step(dr, df);
      break;
    case 'B': [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([dr,df]) => slide(dr,df)); break;
    case 'R': [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,df]) => slide(dr,df)); break;
    case 'Q': [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,df]) => slide(dr,df)); break;
    case 'K': {
      for (const [dr,df] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]])
        step(dr, df);
      // Castling
      if (color === 'w') {
        if (castleRights.wK && isEmpty(sqOf(7,5)) && isEmpty(sqOf(7,6))) moves.push(sqOf(7,6));
        if (castleRights.wQ && isEmpty(sqOf(7,3)) && isEmpty(sqOf(7,2)) && isEmpty(sqOf(7,1))) moves.push(sqOf(7,2));
      } else {
        if (castleRights.bK && isEmpty(sqOf(0,5)) && isEmpty(sqOf(0,6))) moves.push(sqOf(0,6));
        if (castleRights.bQ && isEmpty(sqOf(0,3)) && isEmpty(sqOf(0,2)) && isEmpty(sqOf(0,1))) moves.push(sqOf(0,2));
      }
      break;
    }
  }
  return moves;
}

// ─────────────────────────────────────────────────────────
// Check detection
// ─────────────────────────────────────────────────────────
function findKing(board, color) {
  const target = color + 'K';
  for (let i = 0; i < 64; i++) if (board[i] === target) return i;
  return -1;
}

function isAttacked(board, sq, byColor, castleRights = { wK:false,wQ:false,bK:false,bQ:false }) {
  for (let i = 0; i < 64; i++) {
    if (!board[i]) continue;
    if (PIECE[board[i]].color !== byColor) continue;
    const moves = rawMoves(board, i, castleRights, null);
    if (moves.includes(sq)) return true;
  }
  return false;
}

function inCheck(board, color, castleRights) {
  const kSq = findKing(board, color);
  if (kSq < 0) return false;
  return isAttacked(board, kSq, color === 'w' ? 'b' : 'w', castleRights);
}

// ─────────────────────────────────────────────────────────
// Legal move generation (filters out moves leaving king in check)
// ─────────────────────────────────────────────────────────
function legalMoves(state, sq) {
  const piece = state.board[sq];
  if (!piece) return [];
  const { color } = PIECE[piece];
  if (color !== state.turn) return [];

  const raw = rawMoves(state.board, sq, state.castleRights, state.enPassant);
  const legal = [];

  for (const to of raw) {
    // Test move on clone
    const { board, castleRights } = applyMoveRaw(state.board, sq, to, state.castleRights, state.enPassant, null);
    // Castling legality: king must not pass through attacked square
    const fromType = PIECE[piece].type;
    if (fromType === 'K') {
      const fileFrom = fileOf(sq), fileTo = fileOf(to);
      if (Math.abs(fileTo - fileFrom) === 2) {
        // King-side or queen-side: check transit square
        const dir = fileTo > fileFrom ? 1 : -1;
        const transit = sqOf(rankOf(sq), fileFrom + dir);
        if (isAttacked(state.board, sq, color === 'w' ? 'b' : 'w', state.castleRights)) continue;
        if (isAttacked(state.board, transit, color === 'w' ? 'b' : 'w', state.castleRights)) continue;
      }
    }
    if (!inCheck(board, color, castleRights)) legal.push(to);
  }
  return legal;
}

// ─────────────────────────────────────────────────────────
// Apply move (raw — for lookahead & real moves)
// Returns { board, castleRights, special, captured }
// ─────────────────────────────────────────────────────────
function applyMoveRaw(board, from, to, castleRights, enPassant, promoPiece) {
  const b = [...board];
  const cr = { ...castleRights };
  const piece = b[from];
  const { color, type } = PIECE[piece];
  let special = null;
  let captured = b[to];

  // En passant capture
  if (type === 'P' && to === enPassant && enPassant !== null) {
    const dir = color === 'w' ? 1 : -1;
    const epCap = sqOf(rankOf(to) + dir, fileOf(to));
    captured = b[epCap];
    b[epCap] = null;
    special = 'ep';
  }

  // Castling: move rook
  if (type === 'K') {
    const df = fileOf(to) - fileOf(from);
    if (Math.abs(df) === 2) {
      if (df === 2) { // King-side
        b[sqOf(rankOf(from), 7)] = null;
        b[sqOf(rankOf(from), 5)] = color + 'R';
        special = 'castleK';
      } else {        // Queen-side
        b[sqOf(rankOf(from), 0)] = null;
        b[sqOf(rankOf(from), 3)] = color + 'R';
        special = 'castleQ';
      }
    }
    // King moved — lose both castling rights
    cr[color + 'K'] = false;
    cr[color + 'Q'] = false;
  }

  // Rook moved/captured — update castling rights
  if (type === 'R') {
    if (from === sqOf(7,0)) cr.wQ = false;
    if (from === sqOf(7,7)) cr.wK = false;
    if (from === sqOf(0,0)) cr.bQ = false;
    if (from === sqOf(0,7)) cr.bK = false;
  }
  // Rook captured
  if (to === sqOf(7,0)) cr.wQ = false;
  if (to === sqOf(7,7)) cr.wK = false;
  if (to === sqOf(0,0)) cr.bQ = false;
  if (to === sqOf(0,7)) cr.bK = false;

  // Promotion
  let isPromo = false;
  if (type === 'P') {
    const promoRank = color === 'w' ? 0 : 7;
    if (rankOf(to) === promoRank) {
      b[to] = promoPiece || (color + 'Q'); // default queen
      b[from] = null;
      isPromo = true;
      special = 'promo';
    }
  }

  if (!isPromo) {
    b[to] = piece;
    b[from] = null;
  }

  return { board: b, castleRights: cr, special, captured };
}

// ─────────────────────────────────────────────────────────
// Apply a full move to the game state
// ─────────────────────────────────────────────────────────
function applyMove(state, from, to, promoPiece = null) {
  const piece = state.board[from];
  const { color, type } = PIECE[piece];

  const { board, castleRights, special, captured } =
    applyMoveRaw(state.board, from, to, state.castleRights, state.enPassant, promoPiece);

  // Update en passant target
  let newEP = null;
  if (type === 'P' && Math.abs(rankOf(to) - rankOf(from)) === 2) {
    newEP = sqOf((rankOf(from) + rankOf(to)) / 2, fileOf(from));
  }

  // Build SAN notation
  const notation = buildNotation(state, from, to, piece, captured, special, promoPiece, board);

  // Update captured list
  const capBy = { w: [...state.capturedBy.w], b: [...state.capturedBy.b] };
  if (captured) {
    capBy[color].push(captured);
  }

  // Save snapshot for undo
  const snapshot = {
    from, to, piece,
    captured, special,
    castleRights: { ...state.castleRights },
    enPassant: state.enPassant,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
    notation,
    capturedBy: { w: [...state.capturedBy.w], b: [...state.capturedBy.b] },
    boardBefore: [...state.board],
  };

  // Update state
  state.board        = board;
  state.castleRights = castleRights;
  state.enPassant    = newEP;
  state.halfmove     = (type === 'P' || captured) ? 0 : state.halfmove + 1;
  if (color === 'b') state.fullmove++;
  state.capturedBy   = capBy;
  state.turn         = color === 'w' ? 'b' : 'w';
  state.history.push(snapshot);

  // Check game status
  updateStatus(state);

  return snapshot;
}

// ─────────────────────────────────────────────────────────
// Undo last move
// ─────────────────────────────────────────────────────────
function undoMove(state) {
  if (state.history.length === 0) return false;
  const snap = state.history.pop();

  state.board        = snap.boardBefore;
  state.castleRights = snap.castleRights;
  state.enPassant    = snap.enPassant;
  state.halfmove     = snap.halfmove;
  state.fullmove     = snap.fullmove;
  state.capturedBy   = snap.capturedBy;
  state.turn         = PIECE[snap.piece].color;
  state.status       = 'playing';
  state.winner       = null;
  return true;
}

// ─────────────────────────────────────────────────────────
// Game status update
// ─────────────────────────────────────────────────────────
function updateStatus(state) {
  const color = state.turn;
  const checked = inCheck(state.board, color, state.castleRights);

  // Any legal moves?
  let hasLegal = false;
  for (let i = 0; i < 64 && !hasLegal; i++) {
    if (state.board[i] && PIECE[state.board[i]].color === color) {
      if (legalMoves(state, i).length > 0) hasLegal = true;
    }
  }

  if (!hasLegal) {
    if (checked) {
      state.status = 'checkmate';
      state.winner = color === 'w' ? 'b' : 'w';
    } else {
      state.status = 'stalemate';
      state.winner = null;
    }
    return;
  }

  // 50-move rule
  if (state.halfmove >= 100) {
    state.status = 'draw';
    return;
  }

  state.status = checked ? 'check' : 'playing';
}

// ─────────────────────────────────────────────────────────
// Simple algebraic notation builder (SAN-like)
// ─────────────────────────────────────────────────────────
function buildNotation(state, from, to, piece, captured, special, promoPiece, boardAfter) {
  const { type, color } = PIECE[piece];

  if (special === 'castleK') return 'O-O';
  if (special === 'castleQ') return 'O-O-O';

  let s = '';

  if (type === 'P') {
    if (captured || special === 'ep') {
      s += fileLetter(fileOf(from)) + 'x';
    }
    s += toAlg(to);
    if (special === 'promo') {
      s += '=' + (promoPiece ? PIECE[promoPiece].type : 'Q');
    }
  } else {
    s += type;
    // Disambiguation (simplified)
    s += (captured ? 'x' : '') + toAlg(to);
  }

  // Check / checkmate suffix
  const nextColor = color === 'w' ? 'b' : 'w';
  if (inCheck(boardAfter, nextColor, state.castleRights)) {
    s += '+';
  }

  return s;
}

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────
function allLegalMoves(state) {
  const moves = [];
  for (let sq = 0; sq < 64; sq++) {
    if (state.board[sq] && PIECE[state.board[sq]].color === state.turn) {
      legalMoves(state, sq).forEach(to => moves.push({ from: sq, to }));
    }
  }
  return moves;
}

function materialAdvantage(state) {
  let w = 0, b = 0;
  state.capturedBy.w.forEach(p => w += PIECE[p].value);
  state.capturedBy.b.forEach(p => b += PIECE[p].value);
  return { w, b };
}
