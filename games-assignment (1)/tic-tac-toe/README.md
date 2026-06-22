# Tic-Tac-Toe 🎮

A fully-featured, responsive **Tic-Tac-Toe** game built with HTML, CSS, and vanilla JavaScript — no frameworks, no dependencies.

![Game Screenshot](assets/screenshot.png)

## ✨ Features

| Feature | Details |
|---|---|
| 🎯 Two-player mode | Take turns as X and O |
| 🤖 AI mode (Minimax) | Unbeatable AI using Alpha-Beta Pruning |
| 📊 Score tracking | Persists across rounds |
| 📜 Move history | Every move logged with cell coordinates |
| 🏆 Win detection | All 8 win conditions checked |
| 🤝 Draw detection | Full-board draw check |
| 🎨 Animated win line | SVG line drawn through winning cells |
| 🔊 Sound effects | Web Audio API — no external files needed |
| ✨ Animations | Cell pop-in, win pulse, modal spring |
| 🌌 Space theme | Star field background |
| 📱 Responsive | Works on mobile, tablet, desktop |

## 🚀 How to Play

1. Open `index.html` in any modern browser — no server required.
2. **Player X** always goes first.
3. Click any empty cell to place your mark.
4. Toggle **Play vs AI** to switch to single-player mode.
5. Hit **New Game** to restart the round.
6. Hit **Reset Score** to clear all scores and restart.

## 🤖 AI Difficulty

The AI uses the **Minimax algorithm with Alpha-Beta Pruning** — it plays perfectly and cannot be beaten, only drawn. This demonstrates classical game-tree search in AI.

## 📁 Folder Structure

```
tic-tac-toe/
├── index.html          # Main HTML file
├── css/
│   └── style.css       # All styles (CSS variables, animations)
├── js/
│   └── game.js         # Game logic, AI, audio, UI
├── assets/
│   └── screenshot.png  # (add after taking screenshot)
└── README.md           # This file
```

## 🌐 Technologies

- **HTML5** — semantic markup
- **CSS3** — custom properties, grid, animations, SVG
- **JavaScript (ES6+)** — classes, arrow functions, template literals
- **Web Audio API** — procedural sound effects

## 📐 Game Rules (Standard Tic-Tac-Toe)

- 3×3 grid
- Players alternate placing X and O
- First to get 3 in a row (horizontal, vertical, diagonal) wins
- If all 9 squares are filled with no winner, it's a draw

## 📜 Academic Honesty

This project was written from scratch as a university assignment. No external code was copied. All logic, design, and implementation is original work.

---

*Submitted for BS Artificial Intelligence — Emerson University Multan*
