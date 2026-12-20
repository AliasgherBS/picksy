/**
 * The only file in Picksy that constructs a Redis client (§12.1).
 *
 * Exposes a small JSON-shaped command surface rather than raw Redis, so the
 * Upstash adapter and the in-memory fallback cannot drift apart. The fallback
 * engages automatically when the Upstash variables are absent, which is what
 * lets `npm run dev` work with zero credentials (DECISIONS.md D0).
 *
 * Key layout is §9.4 verbatim.
 */
import { Redis } from '@upstash/redis';
import { env } from './env.ts';

/** 30 days, in seconds (§9.5). */
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export const keys = {
  session: (id: string) => `session:${id}`,
  votes: (id: string) => `votes:${id}`,
  rate: (ip: string, window: number) => `rate:${ip}:${window}`,
  aiQuota: (ip: string, day: string) => `aiq:${ip}:${day}`,
} as const;

export interface Store {
  readonly mode: 'upstash' | 'memory';
  getJSON<T>(key: string): Promise<T | null>;
  setJSON(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(...keys: string[]): Promise<void>;
  exists(key: string): Promise<boolean>;
  hsetJSON(key: string, field: string, value: unknown): Promise<void>;
  hgetJSON<T>(key: string, field: string): Promise<T | null>;
  hgetAllJSON<T>(key: string): Promise<Record<string, T>>;
  hdel(key: string, field: string): Promise<void>;
  hlen(key: string): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  /** INCR, then set the TTL only when the counter was just created. */
  incrWithTtl(key: string, ttlSeconds: number): Promise<number>;
  /** Every key matching a `prefix*` glob. Used by the retention sweep. */
  scanPrefix(prefix: string): Promise<string[]>;
}

/* ------------------------------------------------------------------ */
/* Upstash                                                             */
/* ------------------------------------------------------------------ */

function upstashStore(url: string, token: string): Store {
  const redis = new Redis({ url, token });
  // Upstash deserialises JSON on the way out, so values round-trip as objects.
  const decode = <T>(value: unknown): T | null => {
    if (value === null || value === undefined) return null;
    if (typeof value === 'string') {
      try {
        return JSON.parse(value) as T;
      } catch {
        return value as unknown as T;
      }
    }
    return value as T;
  };

  return {
    mode: 'upstash',
    async getJSON<T>(key: string) {
      return decode<T>(await redis.get(key));
    },
    async setJSON(key, value, ttlSeconds) {
      const payload = JSON.stringify(value);
      if (ttlSeconds === undefined) await redis.set(key, payload);
      else await redis.set(key, payload, { ex: ttlSeconds });
    },
    async del(...k) {
      if (k.length) await redis.del(...k);
    },
    async exists(key) {
      return (await redis.exists(key)) === 1;
    },
    async hsetJSON(key, field, value) {
      await redis.hset(key, { [field]: JSON.stringify(value) });
    },
    async hgetJSON<T>(key: string, field: string) {
      return decode<T>(await redis.hget(key, field));
    },
    async hgetAllJSON<T>(key: string) {
      const all = await redis.hgetall<Record<string, unknown>>(key);
      const out: Record<string, T> = {};
      for (const [field, value] of Object.entries(all ?? {})) {
        const decoded = decode<T>(value);
        if (decoded !== null) out[field] = decoded;
      }
      return out;
    },
    async hdel(key, field) {
      await redis.hdel(key, field);
    },
    async hlen(key) {
      return await redis.hlen(key);
    },
    async expire(key, ttlSeconds) {
      await redis.expire(key, ttlSeconds);
    },
    async incrWithTtl(key, ttlSeconds) {
      const next = await redis.incr(key);
      if (next === 1) await redis.expire(key, ttlSeconds);
      return next;
    },
    async scanPrefix(prefix) {
      const found: string[] = [];
      let cursor = '0';
      do {
        const [next, batch] = await redis.scan(cursor, {
          match: `${prefix}*`,
          count: 200,
        });
        found.push(...batch);
        cursor = String(next);
      } while (cursor !== '0');
      return found;
    },
  };
}

/* ------------------------------------------------------------------ */
/* In-memory fallback                                                  */
/* ------------------------------------------------------------------ */

type Entry = { value: string | Map<string, string>; expiresAt: number | null };

/**
 * Held on `globalThis` so a dev-server hot reload does not throw away the
 * sessions someone is in the middle of testing with.
 */
function memoryBacking(): Map<string, Entry> {
  const g = globalThis as typeof globalThis & {
    __picksyMemoryStore?: Map<string, Entry>;
  };
  g.__picksyMemoryStore ??= new Map<string, Entry>();
  return g.__picksyMemoryStore;
}

function memoryStore(backing: Map<string, Entry>): Store {
  const live = (key: string): Entry | undefined => {
    const map = backing;
    const entry = map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      map.delete(key);
      return undefined;
    }
    return entry;
  };

  const hash = (key: string, create: boolean): Map<string, string> | undefined => {
    const entry = live(key);
    if (entry) {
      if (!(entry.value instanceof Map)) {
        throw new Error(`picksy memory store: ${key} is not a hash`);
      }
      return entry.value;
    }
    if (!create) return undefined;
    const fresh = new Map<string, string>();
    backing.set(key, { value: fresh, expiresAt: null });
    return fresh;
  };

  const parse = <T>(value: string | undefined): T | null => {
    if (value === undefined) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  };

  return {
    mode: 'memory',
    async getJSON<T>(key: string) {
      const entry = live(key);
      if (!entry || entry.value instanceof Map) return null;
      return parse<T>(entry.value);
    },
    async setJSON(key, value, ttlSeconds) {
      backing.set(key, {
        value: JSON.stringify(value),
        expiresAt: ttlSeconds === undefined ? null : Date.now() + ttlSeconds * 1000,
      });
    },
    async del(...k) {
      for (const one of k) backing.delete(one);
    },
    async exists(key) {
      return live(key) !== undefined;
    },
    async hsetJSON(key, field, value) {
      hash(key, true)!.set(field, JSON.stringify(value));
    },
    async hgetJSON<T>(key: string, field: string) {
      return parse<T>(hash(key, false)?.get(field));
    },
    async hgetAllJSON<T>(key: string) {
      const out: Record<string, T> = {};
      for (const [field, value] of hash(key, false) ?? []) {
        const decoded = parse<T>(value);
        if (decoded !== null) out[field] = decoded;
      }
      return out;
    },
    async hdel(key, field) {
      hash(key, false)?.delete(field);
    },
    async hlen(key) {
      return hash(key, false)?.size ?? 0;
    },
    async expire(key, ttlSeconds) {
      const entry = live(key);
      if (entry) entry.expiresAt = Date.now() + ttlSeconds * 1000;
    },
    async incrWithTtl(key, ttlSeconds) {
      const entry = live(key);
      const current = entry && typeof entry.value === 'string' ? Number(entry.value) : 0;
      const next = (Number.isFinite(current) ? current : 0) + 1;
      backing.set(key, {
        value: String(next),
        expiresAt:
          next === 1 ? Date.now() + ttlSeconds * 1000 : (entry?.expiresAt ?? null),
      });
      return next;
    },
    async scanPrefix(prefix) {
      const out: string[] = [];
      for (const key of [...backing.keys()]) {
        if (key.startsWith(prefix) && live(key)) out.push(key);
      }
      return out;
    },
  };
}

/* ------------------------------------------------------------------ */

let singleton: Store | null = null;

/** The store for this process. Upstash when configured, memory otherwise. */
export function store(): Store {
  if (singleton) return singleton;
  singleton =
    env.storeMode === 'upstash'
      ? upstashStore(env.upstashUrl!, env.upstashToken!)
      : memoryStore(memoryBacking());
  return singleton;
}

/** For tests: a fresh in-memory store that shares nothing. */
export function createMemoryStore(): Store {
  return memoryStore(new Map<string, Entry>());
}

/** For tests: replace the store this process hands out. */
export function __setStoreForTests(replacement: Store | null): void {
  singleton = replacement;
}
