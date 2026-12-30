import { familyOrigin } from './config.js';

export const api = familyOrigin || (location.hostname.endsWith('.workers.dev') ||
  location.port === '8787' ? location.origin : '');

export function playerCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').slice(0, 22);
}

async function request(code, route, data) {
  try {
    const response = await fetch(api + '/api/' + route, {
      method: 'POST', redirect: 'error', credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + code },
      body: JSON.stringify(data), signal: AbortSignal.timeout(10000),
    });
    const body = await response.json();
    if (!response.ok) return { error: body.error || 'Please try again.' };
    return body;
  } catch {
    return { error: 'Cannot reach the family board. Please try again.' };
  }
}

// Sign-in codes stay in memory. Persist only unacknowledged results under the
// server's public player ID, so switching accounts cannot send someone else's run.
export async function connect(code, registration) {
  const state = await request(code, registration ? 'register' : 'sync', registration || { runs: [] });
  if (state.error) return state;
  const prefix = 'infinite-maths-run:' + state.me.id + ':';
  const pending = new Map();
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix)) pending.set(key, JSON.parse(localStorage.getItem(key)));
    }
  } catch { /* Keep playing if storage is disabled. */ }

  let syncing;
  async function flush() {
    do {
      const batch = [...pending.entries()].slice(0, 25);
      const result = await request(code, 'sync', { runs: batch.map(([, run]) => run) });
      if (result.error) return result;
      for (const [key] of batch) {
        pending.delete(key);
        try { localStorage.removeItem(key); } catch { /* Safe to resend later. */ }
      }
      state.me = result.me;
      state.board = result.board;
    } while (pending.size);
    return state;
  }
  return {
    state,
    queue(run) {
      const key = prefix + run.id;
      pending.set(key, run);
      try { localStorage.setItem(key, JSON.stringify(run)); } catch { /* Retry in memory. */ }
    },
    sync() {
      syncing ??= flush().finally(() => { syncing = null; });
      return syncing;
    },
    get pending() { return pending.size; },
  };
}
