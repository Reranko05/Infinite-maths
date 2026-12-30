import { DurableObject } from 'cloudflare:workers';
import { createStore, handle } from './family.js';

export class Family extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.store = createStore(
      (sql, ...args) => ctx.storage.sql.exec(sql, ...args).toArray(),
      work => ctx.storage.transactionSync(work),
    );
  }

  fetch(request) {
    return handle(request, this.store, this.env);
  }
}

export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // A single object serializes changes for the entire family, including registration.
    return env.FAMILY.get(env.FAMILY.idFromName('family')).fetch(request);
  },
};
