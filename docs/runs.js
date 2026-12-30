import { difficulties, matchesAnswer, newProgress, operations, record } from './maths.js';

export function newPlayer(name = 'Guest') {
  return { ...newProgress(), name, records: {} };
}

function validCount(n) {
  return Number.isSafeInteger(n) && n >= 0;
}

export function loadPlayers(data) {
  // Older saves had one shared collection without mode or timer information.
  const saved = Array.isArray(data?.players) ? data.players : [data?.player];
  const players = Array.from({ length: Math.min(20, saved.length || 1) }, () => newPlayer());
  players.forEach((player, i) => {
    const entry = saved[i];
    if (!entry) return;
    if (typeof entry.name === 'string' && entry.name.trim()) player.name = entry.name.trim().slice(0, 14);
    if (validCount(entry.coins)) player.coins = entry.coins;
    if (validCount(entry.best)) player.best = entry.best;
    if (Array.isArray(entry.mastered)) player.mastered = operations.filter(op => entry.mastered.includes(op));
    for (const difficulty of Object.keys(difficulties)) {
      const best = entry.records?.[difficulty];
      if (validCount(best?.score) && [...operations, 'mixed'].includes(best.mode) && validCount(best.seconds)) {
        player.records[difficulty] = best;
      }
    }
  });
  return players;
}

export function newRun(difficulty, mode, duration) {
  return { difficulty, mode, seconds: duration || difficulties[difficulty].seconds, score: 0, over: false, personalBest: false };
}

// A missed question is terminal. The final score stays available for the results screen.
export function submit(run, player, question, input, { expired = false, typing = false } = {}) {
  if (run.over) return;
  const correct = !expired && matchesAnswer(input, question.answer);
  // A partial answer is editable. Ignore a trailing Enter after automatic advance.
  if (!expired && (input === '' || (typing && !correct))) return;

  const { unlocked } = record(player, question.op, correct, run.score);
  if (correct) run.score++;
  else run.over = true;

  const previous = player.records[run.difficulty];
  if (!previous || run.score > previous.score) {
    player.records[run.difficulty] = { score: run.score, mode: run.mode, seconds: run.seconds };
    run.personalBest = run.score > 0;
  }
  return unlocked;
}

export function leaderboard(players, filter = 'all') {
  const rows = players.map((player, id) => {
    const best = Object.entries(player.records)
      .filter(([difficulty]) => filter === 'all' || difficulty === filter)
      .map(([difficulty, entry]) => ({ difficulty, ...entry }))
      .sort((a, b) => b.score - a.score)[0];
    return { id, name: player.name, best };
  });
  rows.sort((a, b) => (b.best?.score ?? -1) - (a.best?.score ?? -1));
  rows.forEach((row, i) => {
    if (row.best) {
      const previous = rows[i - 1];
      row.rank = previous?.best?.score === row.best.score ? previous.rank : i + 1;
    }
  });
  return rows;
}
