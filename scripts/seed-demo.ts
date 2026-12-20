/**
 * Create the sample session (§W20). Idempotent: safe to run on every deploy.
 *
 *   npm run seed:demo
 *
 * With no Upstash credentials this writes to the in-process memory store,
 * which belongs to this process and disappears with it — locally the demo is
 * seeded on demand by `/demo` and by the landing page instead.
 */
import { DEMO_ID, ensureDemo } from '../lib/demo.ts';
import { env } from '../lib/env.ts';

const result = await ensureDemo();
console.log(
  `demo session ${DEMO_ID}: ${result} (store: ${env.storeMode})` +
    (env.storeMode === 'memory'
      ? '\nNo Upstash credentials: this seed lives only in this process.'
      : ''),
);
