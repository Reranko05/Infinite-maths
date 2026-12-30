import { difficulties, operations } from '../docs/maths.js';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const modes = [...operations, 'mixed'];

export function createStore(query, transaction) {
  query(`CREATE TABLE IF NOT EXISTS players (
    slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 20),
    id TEXT UNIQUE NOT NULL, key_hash TEXT UNIQUE NOT NULL,
    nickname TEXT NOT NULL, normalized TEXT UNIQUE NOT NULL, progress TEXT NOT NULL
  )`);
  query(`CREATE TABLE IF NOT EXISTS receipts (
    player INTEGER NOT NULL, run TEXT NOT NULL, PRIMARY KEY(player, run)
  )`);

  return (hash, registration, runs) => transaction(() => {
    let [player] = query('SELECT * FROM players WHERE key_hash = ?', hash);
    if (!player && registration) {
      const name = registration.name;
      const normalized = name.normalize('NFKC').toLowerCase();
      if (query('SELECT slot FROM players WHERE normalized = ?', normalized).length) {
        return { error: 'That nickname is taken.', status: 409 };
      }
      const [{ count }] = query('SELECT COUNT(*) AS count FROM players');
      if (count >= 20) return { error: 'All 20 accounts are in use.', status: 409 };
      const progress = { coins: 0, best: 0, mastered: [], records: {} };
      [player] = query(`INSERT INTO players (id, key_hash, nickname, normalized, progress)
                        VALUES (?, ?, ?, ?, ?) RETURNING *`,
        crypto.randomUUID(), hash, name, normalized, JSON.stringify(progress));
    }
    if (!player) return { error: 'Check your player code.', status: 401 };

    const progress = JSON.parse(player.progress);
    for (const run of runs) {
      // Retrying a lost response must never award the same coins twice.
      const added = query('INSERT OR IGNORE INTO receipts VALUES (?, ?) RETURNING run', player.slot, run.id);
      if (!added.length) continue;
      const { difficulty, score, mode, seconds, mastered } = run;
      progress.coins += score;
      progress.best = Math.max(progress.best, score);
      progress.mastered = [...new Set([...progress.mastered, ...mastered])];
      if (score > (progress.records[difficulty]?.score ?? -1)) {
        progress.records[difficulty] = { score, mode, seconds };
      }
    }
    if (runs.length) query('UPDATE players SET progress = ? WHERE slot = ?', JSON.stringify(progress), player.slot);
    const board = query('SELECT id, nickname, progress FROM players ORDER BY slot').map(row => ({
      id: row.id, name: row.nickname, records: JSON.parse(row.progress).records,
    }));
    return { me: { id: player.id, name: player.nickname, ...progress }, board };
  });
}

function validRun(run) {
  return typeof run?.id === 'string' && uuid.test(run.id) &&
    typeof run.difficulty === 'string' && Object.hasOwn(difficulties, run.difficulty) &&
    modes.includes(run.mode) && [15, 30, 60, difficulties[run.difficulty].seconds].includes(run.seconds) &&
    Number.isSafeInteger(run.score) && run.score >= 0 && run.score <= 2147483647 &&
    Array.isArray(run.mastered) && run.mastered.length <= Math.min(4, run.score) &&
    run.mastered.every(op => operations.includes(op) && (run.mode === 'mixed' || run.mode === op));
}

export async function handle(request, store, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
  const reply = (data, status = 200) => Response.json(data, { headers, status });
  if (origin && origin !== url.origin && origin !== env.PAGES_ORIGIN) {
    return reply({ error: 'Origin denied.' }, 403);
  }
  if (origin) headers.set('Access-Control-Allow-Origin', origin);
  if (request.method === 'OPTIONS') {
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    headers.set('Access-Control-Allow-Methods', 'POST');
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'POST' || !['/api/register', '/api/sync'].includes(url.pathname)) {
    return reply({ error: 'Unknown request.' }, 404);
  }
  const code = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{22})$/)?.[1];
  if (!code) return reply({ error: 'Check your player code.' }, 401);
  if (Number(request.headers.get('Content-Length')) > 16384) return reply({ error: 'Too large.' }, 413);
  const data = await request.json().catch(() => null);
  let registration;
  if (url.pathname === '/api/register') {
    if (!env.FAMILY_INVITE || env.FAMILY_INVITE.length < 16) {
      return reply({ error: 'Ask the host to set up the family invite.' }, 503);
    }
    if (data?.invite !== env.FAMILY_INVITE) return reply({ error: 'Check the family invite.' }, 403);
    const name = typeof data.name === 'string' && data.name.trim();
    if (!name || name.length > 14 || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} _-]*$/u.test(name)) {
      return reply({ error: 'Use letters or numbers for your nickname.' }, 400);
    }
    registration = { name };
  }
  const runs = registration ? [] : data?.runs;
  if (!Array.isArray(runs) || runs.length > 25 || !runs.every(validRun)) {
    return reply({ error: 'Invalid results.' }, 400);
  }
  // Codes contain 16 random bytes. Only their digest is stored on the server.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  const result = store(btoa(String.fromCharCode(...new Uint8Array(digest))), registration, runs);
  return reply(result, result.status);
}
