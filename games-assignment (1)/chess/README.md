# ♛ Chess Game

A fully-featured, browser-based **Chess** game built with HTML, CSS, and vanilla JavaScript — no libraries, no frameworks.

![Chess Screenshot](assets/screenshot.png)

## ✨ Features

| Feature | Details |
|---|---|
| ♟ Full FIDE rules | Legal moves for all 6 piece types |
| 🏰 Castling | Both king-side (O-O) and queen-side (O-O-O) |
| ⚡ En passant | Special pawn capture fully implemented |
| 👑 Pawn promotion | Interactive modal — choose Q, R, B, or N |
| ✅ Check detection | King highlighted in red when in check |
| 🏁 Checkmate | Game ends with winner announcement |
| 🤝 Stalemate | Detected and displayed |
| ⏱ Timers | 10-minute clock per player |
| ↩ Undo | Take back the last move |
| ⇅ Flip board | Switch perspective |
| 📜 Move history | Full game PGN-style notation in sidebar |
| 🎯 Legal move hints | Dots/rings show all valid destinations |
| ♙ Captured pieces | Shown with material advantage |
| 🔊 Sound effects | Web Audio API — different tones for move/capture/check/castle |
| 📱 Responsive | Adapts to mobile and tablet |

## 🚀 How to Play

1. Open `index.html` in any modern browser — **no server needed**.
2. White always moves first.
3. Click a piece to select it — legal moves appear as dots.
4. Click a highlighted square to move.
5. When a pawn reaches the last rank, a promotion dialog appears.
6. Use the **Undo** button to take back moves.
7. Use the **Flip Board** button to view from Black's side.
8. Click **New Game** to restart.

## ♟ Chess Rules Implemented

- **Pawn**: Forward 1 (or 2 from starting rank), diagonal capture, en passant, promotion
- **Knight**: L-shaped jump (can jump over pieces)
- **Bishop**: Diagonal slides
- **Rook**: Horizontal/vertical slides
- **Queen**: All 8 directions
- **King**: One square any direction + castling
- **Check**: Cannot make a move that leaves own king in check
- **Checkmate**: No legal moves while in check → game ends
- **Stalemate**: No legal moves but not in check → draw
- **50-move rule**: Draw if 50 moves with no pawn move or capture
- **Castling conditions**: King/Rook must not have moved; no pieces between; king cannot be in check, pass through check, or land in check

## 📁 Folder Structure

```
chess/
├── index.html          # App shell with sidebar + board layout
├── css/
│   └── style.css       # All visual styles
├── js/
│   ├── pieces.js       # Piece definitions, INITIAL_BOARD, coordinate helpers
│   ├── engine.js       # Move generation, legality, check/mate/stalemate, apply/undo
│   └── ui.js           # Board rendering, interaction, history, timers, sound
├── assets/
│   └── screenshot.png  # (add your own screenshot)
└── README.md           # This file
```

## 🌐 Technologies

- **HTML5** — semantic layout with CSS Grid
- **CSS3** — custom properties, transitions, responsive grid
- **JavaScript (ES6+)** — classes, spread operators, arrow functions
- **Web Audio API** — procedural sound effects

## ⚖️ Academic Honesty

This project was written from scratch as a university assignment. The chess engine (move generation, minimax-style legality checking) and all UI code are original work. No copyrighted source was copied or plagiarized.

---

*Submitted for BS Artificial Intelligence — Emerson University Multan*
