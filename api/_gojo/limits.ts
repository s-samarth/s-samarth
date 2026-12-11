/**
 * How many calls Gojo takes: a few an hour per caller, a fixed number a day
 * in all. Counters live in Upstash Redis when its REST URL and token are
 * set (through its REST API, so no package), and in memory otherwise.
 * Upstash's own console names them UPSTASH_REDIS_REST_URL and _TOKEN; the
 * Vercel Marketplace integration names them KV_REST_API_URL and _TOKEN.
 * Either works. Memory resets whenever Vercel starts a fresh
 * instance, so it is a speed bump, not a wall: the wall is the prepaid
 * Sarvam balance. Caller addresses are hashed before they are used as keys.
 */
import { createHash } from "node:crypto";
import { gojoLimits } from "../../src/data/gojo.js";

interface Store {
  /** Adds one and returns the new count; the key expires `ttl` seconds after it is first made. */
  incr(key: string, ttl: number): Promise<number>;
  /** True only the first time a key is set within `ttl` seconds. */
  once(key: string, ttl: number): Promise<boolean>;
}

const memory = new Map<string, { n: number; until: number }>();

const memoryStore: Store = {
  async incr(key, ttl) {
    const now = Date.now();
    const hit = memory.get(key);
    const next = hit && hit.until > now ? { n: hit.n + 1, until: hit.until } : { n: 1, until: now + ttl * 1000 };
    memory.set(key, next);
    return next.n;
  },
  async once(key, ttl) {
    return (await memoryStore.incr(key, ttl)) === 1;
  },
};

function upstash(url: string, token: string): Store {
  const run = async (commands: (string | number)[][]) => {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`upstash answered ${res.status}`);
    return (await res.json()) as { result: unknown }[];
  };
  return {
    async incr(key, ttl) {
      const [count] = await run([["INCR", key], ["EXPIRE", key, ttl, "NX"]]);
      return Number(count.result);
    },
    async once(key, ttl) {
      const [set] = await run([["SET", key, "1", "NX", "EX", ttl]]);
      return set.result === "OK";
    },
  };
}

/** Redis if configured and reachable, memory if not: a Redis outage must not take Gojo down. */
function store(): Store {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return memoryStore;
  const remote = upstash(url, token);
  const fallback = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, local: (...a: A) => Promise<R>) =>
    (...args: A) => fn(...args).catch((err) => {
      console.error("gojo: limits store unreachable, using memory", String(err));
      return local(...args);
    });
  return { incr: fallback(remote.incr, memoryStore.incr), once: fallback(remote.once, memoryStore.once) };
}

const hashed = (ip: string) => createHash("sha256").update(`gojo:${ip}`).digest("hex").slice(0, 20);

const limit = (name: string, fallback: number) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export type Admission = "ok" | "caller" | "day";

/** Counts a call attempt against this caller's hour and then the site's day. */
export async function admitCall(ip: string, now = Date.now()): Promise<Admission> {
  const s = store();
  const hour = Math.floor(now / 3_600_000);
  const day = new Date(now).toISOString().slice(0, 10);
  if ((await s.incr(`gojo:ip:${hashed(ip)}:${hour}`, 3600)) > limit("GOJO_CALLS_PER_HOUR", gojoLimits.callsPerHourPerCaller)) {
    return "caller";
  }
  if ((await s.incr(`gojo:day:${day}`, 86_400)) > limit("GOJO_CALLS_PER_DAY", gojoLimits.callsPerDay)) return "day";
  return "ok";
}

/** True the first time a call's summary is sent, so a retried hang-up can't email twice. */
export const firstSummary = (callId: string) => store().once(`gojo:sent:${callId}`, 7200);

/** For tests. */
export const resetMemoryLimits = () => memory.clear();
