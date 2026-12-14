// Puzzle Race levels: drop, slide and drag tile puzzles that grow 4 → 6 → 8 → 12 tiles.
// Every player gets the same scrambled start, so the race is fair.

const SIZES = [4, 6, 8, 12];
// rows × cols for each tile count (taller than wide so it fits a phone)
const GRID = { 4: [2, 2], 6: [3, 2], 8: [4, 2], 12: [4, 3] };
// Seconds per level when the timer is on ("auto"). Slide puzzles take longer.
const SECONDS = {
  drop: { 4: 30, 6: 45, 8: 60, 12: 90 },
  drag: { 4: 30, 6: 45, 8: 75, 12: 105 },
  slide: { 4: 45, 6: 75, 8: 120, 12: 180 },
};
const MIX = ['drop', 'slide', 'drag'];

// Pictures are drawn in the browser from these emoji and colors
const PICTURES = {
  everyday: [
    { name: 'Safari', emoji: ['🦁', '🦒', '🌴', '☀️', '🐘', '🦜'], bg: ['#ffb347', '#ff5c8a'] },
    { name: 'Under the Sea', emoji: ['🐙', '🐠', '🐳', '🦀', '🐚', '🫧'], bg: ['#1fa2ff', '#12d8fa'] },
    { name: 'Outer Space', emoji: ['🚀', '🪐', '🌙', '⭐', '👽', '☄️'], bg: ['#1b1240', '#7f5af0'] },
    { name: 'Sweet Shop', emoji: ['🧁', '🍩', '🍭', '🍦', '🍪', '🍬'], bg: ['#ff9a9e', '#fad0c4'] },
    { name: 'Garden', emoji: ['🌻', '🐝', '🦋', '🌷', '🐞', '🍄'], bg: ['#56ab2f', '#a8e063'] },
    { name: 'Pizza Party', emoji: ['🍕', '🥤', '🎉', '🍟', '🎈', '🥳'], bg: ['#f7971e', '#ffd200'] },
    { name: 'Farm', emoji: ['🐮', '🐷', '🐔', '🚜', '🌽', '🐑'], bg: ['#96c93d', '#00b09b'] },
    { name: 'Game Night', emoji: ['🎲', '🃏', '🎯', '🏆', '🎮', '🧩'], bg: ['#8e2de2', '#4a00e0'] },
  ],
  holiday: [
    { name: 'Christmas', emoji: ['🎄', '🎅', '⛄', '🎁', '❄️', '🦌'], bg: ['#0f9b0f', '#c31432'] },
    { name: 'Halloween', emoji: ['🎃', '👻', '🦇', '🕸️', '🍬', '🧙'], bg: ['#ff7b00', '#3a0ca3'] },
    { name: 'Thanksgiving', emoji: ['🦃', '🥧', '🍂', '🌽', '🍁', '🥔'], bg: ['#c0392b', '#f39c12'] },
    { name: 'Hanukkah', emoji: ['🕎', '✡️', '🍩', '🕯️', '🥔', '💙'], bg: ['#1e3c72', '#2a8cd8'] },
    { name: 'New Year', emoji: ['🎆', '🥂', '🎉', '⏰', '🎇', '🪩'], bg: ['#141e30', '#c9a227'] },
    { name: "Valentine's Day", emoji: ['💝', '🌹', '💌', '🍫', '💘', '🧸'], bg: ['#ff416c', '#ff9eb5'] },
    { name: 'Spring Holidays', emoji: ['🐰', '🥚', '🌷', '🐣', '☘️', '🌈'], bg: ['#a1ffce', '#faffd1'] },
    { name: 'Lunar New Year', emoji: ['🧧', '🐉', '🏮', '🥟', '🎆', '🍊'], bg: ['#b31217', '#e5ad2a'] },
    { name: 'Diwali', emoji: ['🪔', '✨', '🎇', '🌸', '🍬', '🕯️'], bg: ['#ff8008', '#7b1fa2'] },
    { name: 'Fourth of July', emoji: ['🎆', '🦅', '🌭', '🍉', '🎇', '⭐'], bg: ['#1a2a6c', '#b21f1f'] },
  ],
};

const rand = (n) => Math.floor(Math.random() * n);
const isSolved = (a) => a.every((v, i) => v === i);

function shuffled(n) {
  let a;
  do {
    a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  } while (isSolved(a));
  return a;
}

// Slide: start solved (blank = last tile, bottom-right) and make random legal moves,
// so the puzzle is always solvable.
function scrambleSlide(rows, cols, moves) {
  const n = rows * cols;
  const blank = n - 1;
  let a;
  do {
    a = Array.from({ length: n }, (_, i) => i);
    let pos = n - 1, prev = -1;
    for (let m = 0; m < moves; m++) {
      const r = Math.floor(pos / cols), c = pos % cols;
      const nb = [];
      if (r > 0) nb.push(pos - cols);
      if (r < rows - 1) nb.push(pos + cols);
      if (c > 0) nb.push(pos - 1);
      if (c < cols - 1) nb.push(pos + 1);
      const opts = nb.filter((x) => x !== prev);
      const nxt = opts[rand(opts.length)];
      [a[pos], a[nxt]] = [a[nxt], a[pos]];
      prev = pos; pos = nxt;
    }
    // Re-roll if the random walk left it solved or too close to solved
  } while (isSolved(a) || (n > 4 && a.filter((v, i) => v === i && v !== blank).length > n / 3));
  return a;
}
const SLIDE_MOVES = { 4: 9, 6: 20, 8: 30, 12: 44 };

function makeLevels({ kind = 'mix', count = 4, theme = 'everyday' } = {}) {
  const pics = PICTURES[theme] || PICTURES.everyday;
  const picOrder = [];
  while (picOrder.length < count) picOrder.push(...pics.map((_, i) => i).sort(() => Math.random() - 0.5));
  return Array.from({ length: count }, (_, i) => {
    // Levels grow evenly through 4, 6, 8 and 12 tiles
    const n = SIZES[Math.min(SIZES.length - 1, Math.floor((i * SIZES.length) / count))];
    const k = kind === 'mix' ? MIX[i % MIX.length] : kind;
    const [rows, cols] = GRID[n];
    const start = k === 'slide' ? scrambleSlide(rows, cols, SLIDE_MOVES[n]) : shuffled(n);
    const pic = pics[picOrder[i]];
    return { kind: k, n, rows, cols, start, seconds: SECONDS[k][n], picture: { ...pic, seed: 1 + rand(1e9) } };
  });
}

module.exports = { makeLevels, SIZES, GRID, PICTURES };
