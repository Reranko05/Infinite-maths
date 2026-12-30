import test from 'node:test';
import assert from 'node:assert/strict';
import { level } from '../docs/maths.js';
import { leaderboard, loadPlayers, newPlayers, newRun, submit } from '../docs/runs.js';

const question = { op: 'add', answer: 15n };

function play(player, count, difficulty = 'medium', mode = 'mixed', duration = 0) {
  const run = newRun(difficulty, mode, duration);
  for (let i = 0; i < count; i++) submit(run, player, question, '15', false);
  return run;
}

test('the first error ends a run and prevents all further scoring', () => {
  const [player] = newPlayers();
  const run = play(player, 5);
  assert.equal(run.over, false);
  assert.equal(level(run.difficulty, run.score), 2);
  submit(run, player, question, '14', false);
  assert.equal(run.over, true);
  submit(run, player, question, '15', false);
  assert.equal(run.score, 5);
  assert.equal(player.coins, 5);
  assert.equal(player.records.medium.score, 5);
  const retry = newRun(run.difficulty, run.mode, run.seconds);
  assert.equal(retry.score, 0);
  assert.equal(retry.over, false);
  assert.equal(level(retry.difficulty, retry.score), 1);
  assert.equal(player.coins, 5);
});

test('an expired answer ends the run even if correct, and zero differs from unplayed', () => {
  const players = newPlayers();
  const run = play(players[1], 0);
  submit(run, players[1], question, '15', true);
  assert.equal(run.over, true);
  assert.equal(run.score, 0);
  const rows = leaderboard(players);
  assert.equal(rows[0].id, 1);
  assert.equal(rows[0].best.score, 0);
  assert.equal(rows[1].best, undefined);
  assert.equal(rows[1].rank, undefined);
});

test('the board ranks each player once per filter and shares ranks for ties', () => {
  const players = newPlayers();
  play(players[0], 7);
  play(players[0], 2, 'hard');
  play(players[1], 3, 'hard');
  play(players[2], 7, 'easy');
  const overall = leaderboard(players);
  assert.deepEqual(overall.map(row => row.id), [0, 2, 1]);
  assert.deepEqual(overall.map(row => row.rank), [1, 1, 3]);
  assert.deepEqual(leaderboard(players, 'hard').map(row => row.id), [1, 0, 2]);
  assert.equal(leaderboard(players, 'hard')[2].rank, undefined);
  assert.equal(players[0].name, 'Player 1');
});

test('a shorter run cannot replace a high score or its operation and timer', () => {
  const [player] = newPlayers();
  const first = play(player, 6, 'hard', 'add', 60);
  const next = play(player, 2, 'hard', 'mixed', 15);
  submit(next, player, question, '14', false);
  assert.equal(first.personalBest, true);
  assert.equal(next.personalBest, false);
  assert.deepEqual(player.records.hard, { score: 6, mode: 'add', seconds: 60 });
  play(player, 7, 'hard');
  assert.deepEqual(player.records.hard, { score: 7, mode: 'mixed', seconds: 20 });
});

test('nicknames, rewards and scores survive saving and remain separate', () => {
  const players = newPlayers();
  players[2].name = 'Dino';
  play(players[2], 5);
  const restored = loadPlayers(JSON.parse(JSON.stringify({ players })));
  assert.deepEqual(restored, players);
  assert.equal(restored[0].coins, 0);
  assert.equal(restored[2].best, 5);
  assert.equal(leaderboard(restored)[0].name, 'Dino');
});

test('old rewards transfer to the first slot without inventing a leaderboard entry', () => {
  const players = loadPlayers({ player: { coins: 20, best: 8, mastered: ['add'] } });
  assert.equal(players[0].coins, 20);
  assert.equal(players[0].best, 8);
  assert.equal(players[1].coins, 0);
  assert.equal(leaderboard(players)[0].best, undefined);
  assert.deepEqual(loadPlayers({ players: [{ records: { hard: { score: -2 } } }] }), newPlayers());
});
