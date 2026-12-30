import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createStore, handle } from '../worker/family.js';

const origin = 'https://family.example';
const invite = 'test-only-secret-invite';
const env = { FAMILY_INVITE: invite, PAGES_ORIGIN: origin };
const codeA = 'A'.repeat(22);
const codeB = 'B'.repeat(22);
const attempt = (score, mode = 'add') => ({
  id: crypto.randomUUID(), difficulty: 'medium', seconds: 25, mode, score, mastered: score ? [mode] : [],
});

function server(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const store = createStore((sql, ...args) => db.prepare(sql).all(...args), work => {
    db.exec('BEGIN');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  });
  const post = async (route, code, body, config = env, source = origin) => {
    const response = await handle(new Request('https://game.example/api/' + route, {
      method: 'POST', headers: { Origin: source, Authorization: 'Bearer ' + code },
      body: JSON.stringify(body),
    }), store, config);
    return { ...await response.json(), status: response.status };
  };
  return {
    post,
    join: (code, name) => post('register', code, { name, invite }),
    sync: (code, ...runs) => post('sync', code, { runs }),
    handle: req => handle(req, store, env),
  };
}

test('reject uninvited registration, anonymous reads, bad origins and duplicate names', async t => {
  const { join, sync, post, handle } = server(t);
  assert.equal((await post('register', codeA, { name: 'Pip', invite }, { PAGES_ORIGIN: origin })).status, 503);
  assert.equal((await post('register', codeA, { name: 'Pip', invite: 'no' })).status, 403);
  assert.equal((await sync(codeA)).status, 401);
  assert.equal((await join(codeA, '   ')).status, 400);
  const me = (await join(codeA, 'Pip')).me;
  assert.deepEqual((await join(codeA, 'Pip')).me, me);
  assert.equal((await join(codeB, ' pip ')).status, 409);
  assert.equal((await post('sync', codeA, { runs: [] }, env, 'https://elsewhere.example')).status, 403);
  const cors = await handle(new Request('https://game.example/api/sync', { method: 'OPTIONS', headers: { Origin: origin } }));
  assert.equal(cors.status, 204);
  assert.equal(cors.headers.get('Access-Control-Allow-Origin'), origin);
});

test('parallel registrations stop at exactly 20 with no impact on existing logins', async t => {
  const { join, sync } = server(t);
  const responses = await Promise.all(Array.from({ length: 24 }, (_, i) =>
    join(String(i).padStart(22, 'x'), 'Dino ' + i)));
  assert.equal(responses.filter(r => r.me).length, 20);
  assert.equal(responses.filter(r => r.status === 409).length, 4);
  const i = responses.findIndex(r => r.me);
  assert.equal((await sync(String(i).padStart(22, 'x'))).board.length, 20);
});

test('merge two devices, keep the highest score, count each run once and isolate accounts', async t => {
  const { join, sync, post } = server(t);
  const a = await join(codeA, 'Pip');
  const b = await join(codeB, 'Zig');
  const high = attempt(17, 'multiply');
  await Promise.all([sync(codeA, high), sync(codeA, attempt(3)), sync(codeA, high)]);
  await post('sync', codeB, { id: a.me.id, runs: [attempt(0)] });
  const { me } = await sync(codeA);
  assert.equal(me.coins, 20);
  assert.equal(me.best, 17);
  assert.deepEqual(me.mastered.sort(), ['add', 'multiply']);
  const { board, me: other } = await sync(codeB);
  assert.equal(other.id, b.me.id);
  assert.equal(other.coins, 0);
  assert.equal(other.records.medium.score, 0);
  assert.deepEqual(board[0], {
    name: 'Pip', id: a.me.id, records: { medium: { score: 17, mode: 'multiply', seconds: 25 } },
  });
  assert.ok(!JSON.stringify(board).includes(codeA));
});

test('reject malformed results without applying any part of the batch', async t => {
  const { join, sync } = server(t);
  await join(codeA, 'Pip');
  for (const bad of [{ score: -1 }, { mode: 'test' }, { seconds: 1 }, { difficulty: '__proto__' },
    { mastered: ['divide'] }, { id: '' }, { score: 0.5 }]) {
    assert.equal((await sync(codeA, attempt(2), { ...attempt(3), ...bad })).status, 400);
  }
  assert.equal((await sync(codeA)).me.coins, 0);
});

test('a lost response and a fresh login replay only the right player’s queued scores', async t => {
  const backend = server(t);
  const oldFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = oldFetch;
    delete globalThis.location;
    delete globalThis.localStorage;
  });
  globalThis.location = new URL('https://example.workers.dev');
  globalThis.localStorage = {
    setItem(k, v) { this[k] = v; }, getItem(k) { return this[k]; }, removeItem(k) { delete this[k]; },
  };
  let loseResponse = false;
  globalThis.fetch = async (url, init) => {
    const result = await backend.handle(new Request(url, init));
    if (loseResponse) throw new Error('offline');
    return result;
  };
  const { connect, playerCode } = await import('../docs/family.js');
  const key = playerCode();
  const pip = await connect(key, { name: 'Pip', invite });
  pip.queue(attempt(8));
  loseResponse = true;
  assert.ok((await pip.sync()).error);
  loseResponse = false;
  const zig = await connect(codeB, { name: 'Zig', invite });
  assert.equal(zig.pending, 0);
  assert.ok(!JSON.stringify(localStorage).includes(key));
  const retry = await connect(key);
  assert.equal(retry.pending, 1);
  for (let i = 0; i < 30; i++) retry.queue(attempt(1));
  assert.equal((await retry.sync()).me.coins, 38);
  assert.equal(retry.pending, 0);
  assert.equal((await zig.sync()).board[0].records.medium.score, 8);
});
