/**
 * pieces.js — Chess piece definitions
 * Unicode glyphs, piece values, and helper constants.
 */

'use strict';

const PIECE = Object.freeze({
  // White
  wK: { color:'w', type:'K', glyph:'♔', value: 0  },
  wQ: { color:'w', type:'Q', glyph:'♕', value: 9  },
  wR: { color:'w', type:'R', glyph:'♖', value: 5  },
  wB: { color:'w', type:'B', glyph:'♗', value: 3  },
  wN: { color:'w', type:'N', glyph:'♘', value: 3  },
  wP: { color:'w', type:'P', glyph:'♙', value: 1  },
  // Black
  bK: { color:'b', type:'K', glyph:'♚', value: 0  },
  bQ: { color:'b', type:'Q', glyph:'♛', value: 9  },
  bR: { color:'b', type:'R', glyph:'♜', value: 5  },
  bB: { color:'b', type:'B', glyph:'♝', value: 3  },
  bN: { color:'b', type:'N', glyph:'♞', value: 3  },
  bP: { color:'b', type:'P', glyph:'♟', value: 1  },
});

// Initial board state: 64-element array, index 0 = a8 (top-left when white faces up)
const INITIAL_BOARD = [
  'bR','bN','bB','bQ','bK','bB','bN','bR',
  'bP','bP','bP','bP','bP','bP','bP','bP',
  null,null,null,null,null,null,null,null,
  null,null,null,null,null,null,null,null,
  null,null,null,null,null,null,null,null,
  null,null,null,null,null,null,null,null,
  'wP','wP','wP','wP','wP','wP','wP','wP',
  'wR','wN','wB','wQ','wK','wB','wN','wR',
];

// Coordinate helpers
function rankOf(sq)  { return Math.floor(sq / 8); }   // 0=top row (rank 8)
function fileOf(sq)  { return sq % 8; }                // 0=a-file
function sqOf(r, f)  { return r * 8 + f; }

// File letter (0→'a', 7→'h')
function fileLetter(f) { return String.fromCharCode(97 + f); }
// Rank number from white perspective (row 7 = rank 1, row 0 = rank 8)
function rankNumber(r) { return 8 - r; }

// Algebraic notation e.g. index 0 → 'a8'
function toAlg(sq) { return fileLetter(fileOf(sq)) + rankNumber(rankOf(sq)); }
