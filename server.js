// Quiz Party — real-time multiplayer trivia server
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const fs = require('fs');
const QRCode = require('qrcode');
const { MODES } = require('./questions');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 20;
const SPEED_BONUS = [5, 4, 3, 2, 1]; // bonus for 1st..5th correct answer; everyone else correct gets +0 bonus
const REVEAL_ANSWER_DELAY_MS = 600;
// Tile Board: 5 rows of rising point values; speed bonus for the first 5 correct answers
const BOARD_VALUES = [100, 200, 300, 400, 500];
const BOARD_SPEED_BONUS = [50, 40, 30, 20, 10];
const BOARD_MAX_COLS = 6;
const STYLES = ['classic', 'board', 'race'];
const { makeLevels } = require('./puzzles');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/modes', (_req, res) => {
  res.json(Object.entries(MODES).map(([id, m]) => ({
    id, name: m.name, tagline: m.tagline, emoji: m.emoji,
    categories: m.categories.map((c, i) => ({ id: i, name: c.name, emoji: c.emoji, count: c.questions.length })),
  })));
});
app.get('/api/qr', async (req, res) => {
  try {
    const svg = await QRCode.toString(String(req.query.u || '').slice(0, 300), { type: 'svg', margin: 1, color: { dark: '#1b1240', light: '#ffffff' } });
    res.type('image/svg+xml').send(svg);
  } catch { res.status(400).end(); }
});
// Tells the client which optional audio files exist in public/audio
app.get('/api/audio', (_req, res) => {
  const dir = path.join(__dirname, 'public', 'audio');
  const has = (f) => fs.existsSync(path.join(dir, f));
  res.json({ music: has('music.mp3'), buzzer: has('buzzer.mp3') });
});
// LAN addresses so phones on the same Wi-Fi can join when the host opens localhost
function lanAddresses() {
  const out = [];
  for (const list of Object.values(require('os').networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  // Prefer typical home/office ranges
  return out.sort((a, b) => (/^(192\.168|10\.|172\.)/.test(b) ? 1 : 0) - (/^(192\.168|10\.|172\.)/.test(a) ? 1 : 0));
}
app.get('/api/info', (_req, res) => res.json({ lan: lanAddresses(), port: Number(PORT) }));
app.get('/healthz', (_req, res) => res.send('ok'));

/** @type {Map<string, any>} */
const rooms = new Map();
const TEAM_PRESETS = [
  { name: 'Red Rockets', color: '#ff5470' },
  { name: 'Blue Comets', color: '#3da9fc' },
  { name: 'Green Geckos', color: '#2cb67d' },
  { name: 'Gold Stars', color: '#ffb547' },
];

function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  } while (rooms.has(code));
  return code;
}
function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function cleanName(s) {
  return String(s || '').replace(/[<>]/g, '').trim().slice(0, 16);
}

function toQuestion(mode, cat, q) {
  const [text, correct, ...wrong] = q;
  const choices = shuffle([correct, ...wrong]);
  return {
    text,
    choices,
    answer: choices.indexOf(correct),
    category: mode.categories[cat].name,
    categoryEmoji: mode.categories[cat].emoji,
    seenKey: seenKeyOf(mode, cat),
    qid: qidOf(mode.categories[cat], q),
  };
}
// Some categories (word scrambles, missing vowels) generate fresh puzzles every round
const poolOf = (c) => (typeof c.make === 'function' ? c.make() : c.questions);

// ---- No-repeat question history ----
// The host's browser remembers which questions it has already shown (localStorage) and sends
// that list when a game starts, so history survives server restarts (Render free tier).
// Each category is used up completely before any of its questions comes back.
const MODE_ID = new Map(Object.entries(MODES).map(([id, m]) => [m, id]));
const seenKeyOf = (mode, cat) => `${MODE_ID.get(mode)}:${mode.categories[cat].name}`;
// Short stable id: generated puzzles change their wording each round, so they are keyed by the answer
function qidOf(c, q) {
  const s = typeof c.make === 'function' ? q[1] : q[0];
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
// Accepts the host's saved history, keeping only well-formed entries
function cleanSeen(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw).slice(0, 500)) {
    if (typeof k === 'string' && k.length <= 80 && Array.isArray(v)) {
      out[k] = new Set(v.filter((x) => typeof x === 'string' && x.length <= 12).slice(0, 5000));
    }
  }
  return out;
}
// Unseen questions first (shuffled), then the already-seen ones (shuffled) only if the unseen run out
function freshFirst(mode, i, seen) {
  const c = mode.categories[i];
  const set = seen[seenKeyOf(mode, i)] || new Set();
  const all = poolOf(c);
  const fresh = all.filter((q) => !set.has(qidOf(c, q)));
  const used = all.filter((q) => set.has(qidOf(c, q)));
  return [...shuffle(fresh), ...shuffle(used)];
}
// Called whenever a question goes on screen
function markSeen(room, q) {
  if (!q || !q.seenKey) return;
  const key = q.seenKey;
  room.shownThisGame[key] = room.shownThisGame[key] || new Set();
  let set = room.seen[key] || new Set();
  // Every question in this category has now been seen: start a new cycle,
  // counting only what this game has already shown so those don't come right back
  if (set.has(q.qid)) set = new Set(room.shownThisGame[key]);
  set.add(q.qid);
  room.shownThisGame[key].add(q.qid);
  room.seen[key] = set;
  io.to(room.hostSocket).emit('seen', { key, ids: [...set] });
}

function buildRound(modeId, categoryIds, count, seen = {}) {
  const mode = MODES[modeId];
  const cats = categoryIds.map((i) => ({ i, c: mode.categories[i] })).filter((x) => x.c);
  // Order each category fresh-first, then interleave so the round mixes categories evenly.
  const pools = cats.map(({ i }) => freshFirst(mode, i, seen).map((q) => ({ q, cat: i })));
  const out = [];
  let k = 0;
  while (out.length < count && pools.some((p) => p.length)) {
    const p = pools[k % pools.length];
    if (p.length) out.push(p.shift());
    k++;
  }
  return out.map(({ q, cat }) => toQuestion(mode, cat, q));
}

// Tile Board: one column per category (up to 6), 5 tiles per column worth 100..500 points
function buildBoard(modeId, categoryIds, seen = {}) {
  const mode = MODES[modeId];
  const picked = shuffle(categoryIds.filter((i) => mode.categories[i])).slice(0, BOARD_MAX_COLS).sort((a, b) => a - b);
  return {
    cols: picked.map((i) => {
      const qs = freshFirst(mode, i, seen).slice(0, BOARD_VALUES.length);
      return {
        name: mode.categories[i].name,
        emoji: mode.categories[i].emoji,
        tiles: BOARD_VALUES.map((value, r) => ({ value, used: false, q: toQuestion(mode, i, qs[r]) })),
      };
    }),
  };
}
const boardTilesLeft = (room) => room.board ? room.board.cols.reduce((s, c) => s + c.tiles.filter((t) => !t.used).length, 0) : 0;

function publicPlayers(room) {
  const racing = room.phase === 'puzzle';
  return [...room.players.values()].map((p) => ({
    id: p.id, name: p.name, avatar: p.avatar, color: p.color, team: p.team,
    score: p.score, connected: p.connected,
    answered: racing ? p.solvedAt !== null : p.answer !== null,
    progress: racing ? p.progress : undefined,
    streak: p.streak,
  }));
}
function teamScores(room) {
  if (!room.settings.teamMode) return [];
  // Team score is always the sum of its players' points
  return room.teams.map((t, i) => {
    const members = [...room.players.values()].filter((p) => p.team === i);
    return { ...t, id: i, score: members.reduce((s, p) => s + p.score, 0), members: members.length };
  });
}
function roomState(room) {
  const q = room.current;
  const st = room.settings;
  const showQ = q && (room.phase === 'question' || room.phase === 'reveal' || room.phase === 'final') && !room.level;
  const total = st.style === 'board' ? (room.board ? room.board.cols.length * BOARD_VALUES.length : 0)
    : st.style === 'race' ? (room.levels?.length || 0) : room.questions.length;
  return {
    code: room.code,
    phase: room.phase,
    settings: st,
    modeName: st.style === 'race' ? 'Puzzle Race' : MODES[st.mode]?.name,
    players: publicPlayers(room),
    teams: st.teamMode ? teamScores(room) : [],
    qIndex: room.qIndex,
    total,
    question: showQ ? {
      text: q.text, choices: q.choices, category: q.category, categoryEmoji: q.categoryEmoji, value: q.value,
      answer: room.phase === 'reveal' || room.phase === 'final' ? q.answer : undefined,
    } : null,
    // Puzzle Race: the current level (same scrambled start for every player)
    puzzle: room.level && room.phase !== 'lobby' ? { ...room.level, index: room.qIndex } : null,
    board: room.board ? { cols: room.board.cols.map((c) => ({ name: c.name, emoji: c.emoji, tiles: c.tiles.map((t) => ({ value: t.value, used: t.used })) })), left: boardTilesLeft(room) } : null,
    picker: room.picker,
    deadline: room.deadline,
    timeTotal: room.timeTotal,
    serverNow: Date.now(),
    lastResults: room.phase === 'reveal' || room.phase === 'final' ? room.lastResults : null,
  };
}
function broadcast(room) {
  clearTimeout(room.bcTimer); room.bcTimer = null;
  const state = roomState(room);
  io.to(room.code).emit('state', state);
  // Each player gets their own answer privately
  for (const p of room.players.values()) {
    if (p.socketId) io.to(p.socketId).emit('me', { id: p.id, answer: p.answer, solved: p.solvedAt !== null, score: p.score, team: p.team, lastGain: p.lastGain, rank: rankOf(room, p.id) });
  }
}
// Puzzle progress updates arrive often; send them at most twice a second
function softBroadcast(room) {
  if (!room.bcTimer) room.bcTimer = setTimeout(() => broadcast(room), 500);
}
function rankOf(room, id) {
  const sorted = [...room.players.values()].sort((a, b) => b.score - a.score);
  const me = room.players.get(id);
  return me ? sorted.filter((p) => p.score > me.score).length + 1 : null;
}
function resetRound(p) { p.answer = null; p.answerAt = null; p.lastGain = 0; p.solvedAt = null; p.progress = 0; }

function startQuestion(room) {
  clearTimeout(room.timer);
  room.phase = 'question';
  room.qStart = Date.now();
  markSeen(room, room.current);
  for (const p of room.players.values()) resetRound(p);
  const secs = room.settings.timer;
  room.timeTotal = secs ? secs * 1000 : null;
  room.deadline = secs ? room.qStart + secs * 1000 : null;
  if (secs) room.timer = setTimeout(() => reveal(room, true), secs * 1000 + 250);
  broadcast(room);
}

function startPuzzle(room) {
  clearTimeout(room.timer);
  room.level = room.levels[room.qIndex];
  room.phase = 'puzzle';
  room.qStart = Date.now();
  for (const p of room.players.values()) resetRound(p);
  const secs = room.settings.raceTimer === 'off' ? 0 : room.level.seconds;
  room.timeTotal = secs ? secs * 1000 : null;
  room.deadline = secs ? room.qStart + secs * 1000 : null;
  if (secs) room.timer = setTimeout(() => revealPuzzle(room, true), secs * 1000 + 250);
  broadcast(room);
}

function revealPuzzle(room, timeUp = false) {
  if (room.phase !== 'puzzle') return;
  clearTimeout(room.timer);
  const solvers = [...room.players.values()].filter((p) => p.solvedAt !== null).sort((a, b) => a.solvedAt - b.solvedAt);
  for (const p of room.players.values()) p.lastGain = 0;
  const results = solvers.map((p, order) => {
    // Same scoring as trivia: 1 point for solving + speed bonus by finish order
    const bonus = SPEED_BONUS[order] ?? 0;
    p.lastGain = 1 + bonus;
    p.score += p.lastGain;
    p.streak = (p.streak || 0) + 1;
    return { id: p.id, correct: true, place: order + 1, gain: p.lastGain, base: 1, bonus, ms: p.solvedAt - room.qStart };
  });
  for (const p of room.players.values()) if (p.solvedAt === null) {
    p.streak = 0;
    results.push({ id: p.id, correct: false, gain: 0, progress: p.progress });
  }
  room.lastResults = { results, counts: null, timeUp, noAnswer: room.players.size - solvers.length };
  room.phase = 'reveal';
  room.deadline = null;
  broadcast(room);
}

function reveal(room, timeUp = false) {
  if (room.phase === 'puzzle') return revealPuzzle(room, timeUp);
  if (room.phase !== 'question') return;
  clearTimeout(room.timer);
  const q = room.current;
  const board = room.settings.style === 'board';
  const answered = [...room.players.values()].filter((p) => p.answer !== null).sort((a, b) => a.answerAt - b.answerAt);
  const results = [];
  let order = 0;
  for (const p of room.players.values()) { p.lastGain = 0; }
  for (const p of answered) {
    if (p.answer === q.answer) {
      // Classic: 1 point + speed bonus. Tile Board: the tile's value + a bigger speed bonus.
      const base = board ? q.value : 1;
      const bonus = (board ? BOARD_SPEED_BONUS : SPEED_BONUS)[order] ?? 0;
      order++;
      p.lastGain = base + bonus;
      p.score += p.lastGain;
      p.streak = (p.streak || 0) + 1;
      results.push({ id: p.id, correct: true, place: order, gain: p.lastGain, base, bonus, ms: p.answerAt - room.qStart });
    } else {
      p.streak = 0;
      results.push({ id: p.id, correct: false, gain: 0, ms: p.answerAt - room.qStart });
    }
  }
  for (const p of room.players.values()) if (p.answer === null) p.streak = 0;
  const counts = q.choices.map((_, i) => answered.filter((p) => p.answer === i).length);
  // Tile Board: the fastest correct player picks the next tile
  if (board) {
    const first = results.find((r) => r.correct && r.place === 1);
    if (first) room.picker = first.id;
  }
  room.lastResults = { results, counts, timeUp, noAnswer: room.players.size - answered.length };
  room.phase = 'reveal';
  room.deadline = null;
  broadcast(room);
}

function next(room) {
  const st = room.settings;
  if (st.style === 'board') {
    if (!boardTilesLeft(room)) { room.phase = 'final'; return broadcast(room); }
    room.phase = 'board';
    room.current = null;
    if (room.picker && !room.players.get(room.picker)?.connected) room.picker = null;
    return broadcast(room);
  }
  const total = st.style === 'race' ? room.levels.length : room.questions.length;
  if (room.qIndex + 1 >= total) {
    room.phase = 'final';
    broadcast(room);
    return;
  }
  room.qIndex++;
  if (st.style === 'race') return startPuzzle(room);
  room.current = room.questions[room.qIndex];
  startQuestion(room);
}

function pickTile(room, col, row) {
  if (room.phase !== 'board') return;
  const t = room.board.cols[col]?.tiles[row];
  if (!t || t.used) return;
  t.used = true;
  room.current = { ...t.q, value: t.value };
  room.qIndex++;
  startQuestion(room);
}

function autoBalanceTeam(room) {
  const counts = room.teams.map((_, i) => [...room.players.values()].filter((p) => p.team === i).length);
  return counts.indexOf(Math.min(...counts));
}
function checkAllDone(room) {
  const live = [...room.players.values()].filter((x) => x.connected);
  if (!live.length) return;
  if (room.phase === 'question' && live.every((x) => x.answer !== null)) setTimeout(() => reveal(room), REVEAL_ANSWER_DELAY_MS);
  if (room.phase === 'puzzle' && live.every((x) => x.solvedAt !== null)) setTimeout(() => revealPuzzle(room), REVEAL_ANSWER_DELAY_MS);
}

io.on('connection', (socket) => {
  let ctx = { room: null, role: null, playerId: null };

  socket.on('host:create', (_, cb) => {
    const code = makeCode();
    const room = {
      code, hostSocket: socket.id, hostKey: Math.random().toString(36).slice(2),
      phase: 'lobby', players: new Map(), questions: [], current: null, qIndex: 0, deadline: null, timeTotal: null, timer: null,
      board: null, picker: null, levels: null, level: null,
      teams: TEAM_PRESETS.slice(0, 2),
      settings: {
        style: 'classic', mode: 'office', categories: MODES.office.categories.map((_, i) => i), length: 20, timer: 20, teamMode: false, teamCount: 2,
        raceKind: 'mix', raceLevels: 4, raceTheme: 'everyday', raceTimer: 'auto',
      },
      lastResults: null, createdAt: Date.now(), seen: {}, shownThisGame: {},
    };
    rooms.set(code, room);
    socket.join(code);
    ctx = { room, role: 'host' };
    cb?.({ ok: true, code, hostKey: room.hostKey });
    broadcast(room);
  });

  socket.on('host:resume', ({ code, hostKey }, cb) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room || room.hostKey !== hostKey) return cb?.({ ok: false });
    room.hostSocket = socket.id;
    socket.join(room.code);
    ctx = { room, role: 'host' };
    cb?.({ ok: true, code: room.code });
    broadcast(room);
  });

  const isHost = () => ctx.role === 'host' && ctx.room && ctx.room.hostSocket === socket.id;

  socket.on('host:settings', (s) => {
    if (!isHost() || ctx.room.phase !== 'lobby' || !s) return;
    const room = ctx.room;
    const st = room.settings;
    if (STYLES.includes(s.style)) st.style = s.style;
    if (s.mode && MODES[s.mode] && s.mode !== st.mode) { st.mode = s.mode; st.categories = MODES[s.mode].categories.map((_, i) => i); }
    const nCats = MODES[st.mode].categories.length;
    if (Array.isArray(s.categories)) st.categories = [...new Set(s.categories.filter((i) => Number.isInteger(i) && i >= 0 && i < nCats))];
    if ([20, 40, 60].includes(s.length)) st.length = s.length;
    if ([0, 10, 15, 20, 30, 45].includes(s.timer)) st.timer = s.timer;
    if (typeof s.teamMode === 'boolean') st.teamMode = s.teamMode;
    if ([2, 3, 4].includes(s.teamCount)) st.teamCount = s.teamCount;
    if (['mix', 'slide', 'drag', 'drop'].includes(s.raceKind)) st.raceKind = s.raceKind;
    if ([4, 8, 12].includes(s.raceLevels)) st.raceLevels = s.raceLevels;
    if (['everyday', 'holiday'].includes(s.raceTheme)) st.raceTheme = s.raceTheme;
    if (['auto', 'off'].includes(s.raceTimer)) st.raceTimer = s.raceTimer;
    room.teams = TEAM_PRESETS.slice(0, st.teamCount);
    if (st.teamMode) {
      for (const p of room.players.values()) if (p.team === null || p.team >= st.teamCount) p.team = autoBalanceTeam(room);
    }
    broadcast(room);
  });

  socket.on('host:moveplayer', ({ id, team }) => {
    if (!isHost()) return;
    const p = ctx.room.players.get(id);
    if (p && Number.isInteger(team) && team >= 0 && team < ctx.room.teams.length) { p.team = team; broadcast(ctx.room); }
  });
  socket.on('host:kick', ({ id }) => {
    if (!isHost()) return;
    const p = ctx.room.players.get(id);
    if (!p) return;
    if (p.socketId) io.to(p.socketId).emit('kicked');
    ctx.room.players.delete(id);
    if (ctx.room.picker === id) ctx.room.picker = null;
    broadcast(ctx.room);
  });

  socket.on('host:start', ({ seen } = {}, cb) => {
    if (!isHost()) return;
    const room = ctx.room;
    const st = room.settings;
    if (room.phase !== 'lobby') return cb?.({ ok: false, error: 'The game already started.' });
    if (!room.players.size) return cb?.({ ok: false, error: 'Wait for at least one player to join.' });
    room.board = null; room.levels = null; room.level = null; room.current = null; room.questions = []; room.picker = null;
    room.seen = cleanSeen(seen); room.shownThisGame = {};
    if (st.style === 'race') {
      room.levels = makeLevels({ kind: st.raceKind, count: st.raceLevels, theme: st.raceTheme });
    } else {
      if (!st.categories.length) return cb?.({ ok: false, error: 'Pick at least one category.' });
      if (st.style === 'board') {
        if (st.categories.length < 2) return cb?.({ ok: false, error: 'Pick at least 2 categories for the Tile Board.' });
        room.board = buildBoard(st.mode, st.categories, room.seen);
        // A random player picks the first tile
        const live = [...room.players.values()].filter((p) => p.connected);
        room.picker = live.length ? live[Math.floor(Math.random() * live.length)].id : null;
      } else {
        const available = st.categories.reduce((s, i) => s + MODES[st.mode].categories[i].questions.length, 0);
        if (available < st.length) return cb?.({ ok: false, error: `Those categories hold ${available} questions. Pick more categories for a ${st.length}-question round.` });
        room.questions = buildRound(st.mode, st.categories, st.length, room.seen);
        room.current = room.questions[0];
      }
    }
    room.qIndex = 0;
    for (const p of room.players.values()) { p.score = 0; p.streak = 0; resetRound(p); }
    if (st.teamMode) for (const p of room.players.values()) if (p.team === null) p.team = autoBalanceTeam(room);
    room.phase = 'countdown';
    broadcast(room);
    setTimeout(() => {
      if (room.phase !== 'countdown') return;
      if (st.style === 'race') startPuzzle(room);
      else if (st.style === 'board') { room.phase = 'board'; broadcast(room); }
      else startQuestion(room);
    }, 3500);
    cb?.({ ok: true });
  });
  socket.on('host:pick', ({ col, row } = {}) => { if (isHost()) pickTile(ctx.room, col, row); });
  socket.on('host:reveal', () => { if (isHost()) reveal(ctx.room); });
  socket.on('host:next', () => { if (isHost() && ctx.room.phase === 'reveal') next(ctx.room); });
  socket.on('host:end', () => { if (isHost()) { clearTimeout(ctx.room.timer); ctx.room.phase = 'final'; ctx.room.deadline = null; broadcast(ctx.room); } });
  socket.on('host:lobby', () => {
    if (!isHost()) return;
    const room = ctx.room;
    clearTimeout(room.timer);
    room.phase = 'lobby'; room.questions = []; room.current = null; room.qIndex = 0; room.lastResults = null;
    room.board = null; room.picker = null; room.levels = null; room.level = null; room.deadline = null;
    for (const p of room.players.values()) { p.score = 0; p.streak = 0; resetRound(p); }
    broadcast(room);
  });

  socket.on('player:join', ({ code, name, avatar, color, playerId, team } = {}, cb) => {
    const room = rooms.get(String(code || '').toUpperCase().trim());
    if (!room) return cb?.({ ok: false, error: 'No room with that code. Check with your host.' });
    // Rejoin
    if (playerId && room.players.has(playerId)) {
      const p = room.players.get(playerId);
      p.socketId = socket.id; p.connected = true;
      socket.join(room.code);
      ctx = { room, role: 'player', playerId };
      cb?.({ ok: true, playerId, code: room.code });
      return broadcast(room);
    }
    name = cleanName(name);
    if (!name) return cb?.({ ok: false, error: 'Please enter a name.' });
    if (room.players.size >= MAX_PLAYERS) return cb?.({ ok: false, error: 'This room is full (20 players max).' });
    if ([...room.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) return cb?.({ ok: false, error: 'Someone already has that name. Try another.' });
    const id = Math.random().toString(36).slice(2, 10);
    let t = null;
    if (room.settings.teamMode) t = Number.isInteger(team) && team >= 0 && team < room.teams.length ? team : autoBalanceTeam(room);
    const p = { id, name, avatar: String(avatar || 'fox').slice(0, 20), color: String(color || '#7f5af0').slice(0, 9), team: t, score: 0, answer: null, answerAt: null, solvedAt: null, progress: 0, lastGain: 0, streak: 0, socketId: socket.id, connected: true };
    room.players.set(id, p);
    socket.join(room.code);
    ctx = { room, role: 'player', playerId: id };
    cb?.({ ok: true, playerId: id, code: room.code });
    broadcast(room);
  });

  socket.on('player:team', ({ team } = {}) => {
    if (ctx.role !== 'player' || ctx.room.phase !== 'lobby' || !ctx.room.settings.teamMode) return;
    const p = ctx.room.players.get(ctx.playerId);
    if (p && Number.isInteger(team) && team >= 0 && team < ctx.room.teams.length) { p.team = team; broadcast(ctx.room); }
  });

  // Tile Board: the player "in control" picks the next tile from their phone
  socket.on('player:pick', ({ col, row } = {}) => {
    if (ctx.role !== 'player' || !ctx.room || ctx.room.picker !== ctx.playerId) return;
    pickTile(ctx.room, col, row);
  });

  socket.on('player:answer', ({ choice } = {}) => {
    if (ctx.role !== 'player') return;
    const room = ctx.room;
    const p = room.players.get(ctx.playerId);
    if (!p || room.phase !== 'question' || p.answer !== null) return; // locked in
    const q = room.current;
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) return;
    if (room.deadline && Date.now() > room.deadline) return;
    p.answer = choice;
    p.answerAt = Date.now();
    broadcast(room);
    checkAllDone(room);
  });

  // Puzzle Race: live progress (0..1) and the finished arrangement
  socket.on('player:progress', ({ level, progress } = {}) => {
    if (ctx.role !== 'player') return;
    const room = ctx.room;
    const p = room.players.get(ctx.playerId);
    if (!p || room.phase !== 'puzzle' || level !== room.qIndex || p.solvedAt !== null) return;
    p.progress = Math.max(0, Math.min(1, Number(progress) || 0));
    softBroadcast(room);
  });
  socket.on('player:solve', ({ level, arrangement } = {}) => {
    if (ctx.role !== 'player') return;
    const room = ctx.room;
    const p = room.players.get(ctx.playerId);
    if (!p || room.phase !== 'puzzle' || level !== room.qIndex || p.solvedAt !== null) return;
    if (room.deadline && Date.now() > room.deadline) return;
    const n = room.level.n;
    const solved = Array.isArray(arrangement) && arrangement.length === n && arrangement.every((v, i) => v === i);
    if (!solved) return;
    p.solvedAt = Date.now();
    p.progress = 1;
    broadcast(room);
    checkAllDone(room);
  });

  socket.on('player:leave', () => {
    if (ctx.role !== 'player') return;
    ctx.room.players.delete(ctx.playerId);
    broadcast(ctx.room);
    checkAllDone(ctx.room);
    ctx = { room: null };
  });

  socket.on('disconnect', () => {
    if (ctx.role === 'player' && ctx.room) {
      const p = ctx.room.players.get(ctx.playerId);
      if (p && p.socketId === socket.id) {
        p.connected = false;
        broadcast(ctx.room);
        // If everyone left still connected has answered, move on
        checkAllDone(ctx.room);
      }
    }
  });
});

// Clean up rooms older than 12 hours
setInterval(() => {
  const cutoff = Date.now() - 12 * 3600 * 1000;
  for (const [code, r] of rooms) if (r.createdAt < cutoff) { clearTimeout(r.timer); clearTimeout(r.bcTimer); rooms.delete(code); }
}, 3600 * 1000);

server.listen(PORT, () => {
  console.log(`QuizBlast is running!`);
  console.log(`  Host screen:  http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`  Phones on your Wi-Fi join at:  http://${ip}:${PORT}`);
});
