import test from 'node:test';
import assert from 'node:assert/strict';
import {
  badges, difficulties, level, makeQuestion, matchesAnswer, newProgress, operations, record, session,
} from '../docs/maths.js';

const calculate = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
};

for (const difficulty of Object.keys(difficulties)) {
  for (const op of operations) {
    test(difficulty + ' ' + op + ' produces valid facts at low and high levels', () => {
      for (const wins of [0, 5, 30, 500, 5000, 1_000_000_000]) {
        for (let i = 0; i < 500; i++) {
          const { left, right, answer } = makeQuestion(difficulty, op, wins);
          assert.ok(left > 0n && right > 0n && answer >= 0n);
          assert.equal(answer, calculate[op](left, right));
          assert.ok(matchesAnswer(String(answer), answer));
          if (op === 'divide') assert.equal(left % right, 0n);
          if (wins === 0 && op === 'multiply') {
            assert.ok(difficulty === 'hard' ? left >= 11n && left <= 22n : left <= 10n);
            assert.ok(right <= (difficulty === 'hard' ? 14n : 10n));
          }
          if (wins === 0 && op === 'add') {
            assert.ok(left <= (difficulty === 'hard' ? 219n : 59n));
          }
          if (wins === 1_000_000_000 && op === 'add') {
            assert.ok(answer > BigInt(Number.MAX_SAFE_INTEGER));
          }
        }
      }
    });
  }
}

test('each difficulty levels up at the intended pace and continues past level one million', () => {
  for (const [name, pace] of [['easy', 8], ['medium', 5], ['hard', 3]]) {
    assert.equal(level(name, 0), 1);
    assert.equal(level(name, pace - 1), 1);
    assert.equal(level(name, pace), 2);
    assert.equal(level(name, 1_000_000 * pace), 1_000_001);
    for (const op of operations) {
      const first = makeQuestion(name, op, 0);
      const later = makeQuestion(name, op, 1000000 * pace);
      assert.ok(later.left > first.left && later.right > first.right);
    }
  }
});

test('answers stay exact beyond five digits and the safe integer boundary', () => {
  assert.ok(matchesAnswer('00000', 0n));
  assert.ok(matchesAnswer('0012345678', 12345678n));
  assert.ok(matchesAnswer('9007199254740993', 9007199254740993n));
  assert.ok(!matchesAnswer('9007199254740992', 9007199254740993n));
  assert.ok(!matchesAnswer('', 0n));
  assert.ok(!matchesAnswer('1e2', 100n));
});

test('mixed practice cycles through every operation before refilling', () => {
  const ask = session('medium', 'mixed');
  for (let i = 0; i < 100; i++) {
    const ops = Array.from({ length: 4 }, (_, j) => ask(i * 4 + j).op);
    assert.deepEqual(new Set(ops), new Set(operations));
  }
});

test('single operation practice never repeats a question immediately', () => {
  for (const op of operations) {
    const ask = session('easy', op);
    let previous = ask(0);
    for (let i = 0; i < 100; i++) {
      const next = ask(i);
      assert.equal(next.op, op);
      assert.notDeepEqual(next, previous);
      previous = next;
    }
  }
});

test('the shared collection awards each badge once and keeps rewards after mistakes', () => {
  const p = newProgress();
  const awarded = [];
  for (let i = 0; i < 400; i++) {
    const { unlocked } = record(p, operations[i % 4], true, i);
    awarded.push(...unlocked);
  }
  assert.equal(record(p, 'add', false, 400).streak, 0);
  assert.equal(awarded.length, badges.length);
  assert.deepEqual(new Set(awarded), new Set(badges));
  assert.equal(p.coins, 400);
  assert.equal(p.best, 400);
});
