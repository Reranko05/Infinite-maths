import test from 'node:test';
import assert from 'node:assert/strict';
import { level } from '../docs/maths.js';
import { leaderboard, loadPlayers, newPlayer, newRun, submit } from '../docs/runs.js';

const newPlayers = () => ['Dino', 'Mango', 'Comet'].map(newPlayer);
const question = { op: 'add', answer: 15n };

function play(player, count, difficulty = 'medium', mode = 'mixed', duration = 0) {
  const run = newRun(difficulty, mode, duration);
  for (let i = 0; i < count; i++) submit(run, player, question, '15');
  return run;
}

test('the first error ends a run and prevents all further scoring', () => {
  const [player] = newPlayers();
  const run = play(player, 5);
  assert.equal(run.over, false);
  assert.equal(level(run.difficulty, run.score), 2);
  submit(run, player, question, '14');
  assert.equal(run.over, true);
  submit(run, player, question, '15');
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
  submit(run, players[1], question, '15', { expired: true });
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
  assert.equal(players[0].name, 'Dino');
});

test('a shorter run cannot replace a high score or its operation and timer', () => {
  const [player] = newPlayers();
  const first = play(player, 6, 'hard', 'add', 60);
  const next = play(player, 2, 'hard', 'mixed', 15);
  submit(next, player, question, '14');
  assert.equal(first.personalBest, true);
  assert.equal(next.personalBest, false);
  assert.deepEqual(player.records.hard, { score: 6, mode: 'add', seconds: 60 });
  play(player, 7, 'hard');
  assert.deepEqual(player.records.hard, { score: 7, mode: 'mixed', seconds: 20 });
});

test('nicknames, rewards and scores survive saving and remain separate', () => {
  const players = newPlayers();
  players[2].name = 'Dash';
  play(players[2], 5);
  const restored = loadPlayers(JSON.parse(JSON.stringify({ players })));
  assert.deepEqual(restored, players);
  assert.equal(restored[0].coins, 0);
  assert.equal(restored[2].best, 5);
  assert.equal(leaderboard(restored)[0].name, 'Dash');
});

test('old rewards transfer to the first slot without inventing a leaderboard entry', () => {
  const players = loadPlayers({ player: { coins: 20, best: 8, mastered: ['add'] } });
  assert.equal(players[0].coins, 20);
  assert.equal(players[0].best, 8);
  assert.equal(players.length, 1);
  assert.equal(leaderboard(players)[0].best, undefined);
  assert.deepEqual(loadPlayers({ players: [{ records: { hard: { score: -2 } } }] }), [newPlayer()]);
});

test('typing advances only on a full match and a trailing Enter cannot end the run', () => {
  const [player] = newPlayers();
  const run = newRun('medium', 'mixed');
  const typing = { typing: true };
  for (const edit of ['1', '14', '', '1']) {
    assert.equal(submit(run, player, question, edit, typing), undefined);
    assert.equal(run.over, false);
    assert.equal(run.score, 0);
    assert.deepEqual(player.records, {});
  }
  const unlocked = submit(run, player, question, '15', typing);
  assert.equal(unlocked[0].name, 'First coin');
  assert.equal(submit(run, player, question, ''), undefined);
  assert.equal(run.over, false);
  assert.equal(run.score, 1);
  assert.equal(player.coins, 1);
  assert.equal(player.records.medium.score, 1);
});

test('zero advances immediately and a late correct digit cannot beat the timer', () => {
  const [player] = newPlayers();
  const run = newRun('medium', 'mixed');
  submit(run, player, { op: 'subtract', answer: 0n }, '0', { typing: true });
  assert.equal(run.score, 1);
  submit(run, player, question, '15', { typing: true, expired: true });
  assert.equal(run.over, true);
  assert.equal(run.score, 1);
});

test('a partial number is only counted as a miss when submitted', () => {
  const [player] = newPlayers();
  const run = newRun('medium', 'mixed');
  submit(run, player, question, '1', { typing: true });
  assert.equal(run.over, false);
  submit(run, player, question, '1');
  assert.equal(run.over, true);
  assert.equal(run.score, 0);
});

test('fresh installs have a single guest and can restore up to 20 named profiles', () => {
  assert.deepEqual(loadPlayers(null), [newPlayer()]);
  const players = Array.from({ length: 20 }, (_, i) => newPlayer('Dino ' + i));
  play(players[19], 5);
  assert.deepEqual(loadPlayers({ players: [...players, newPlayer('Extra')] }), players);
  assert.equal(leaderboard(players)[0].name, 'Dino 19');
});
