import { getClientIp } from './http.js';

const MAX_BUCKETS = 5_000;
const PRUNE_INTERVAL_MS = 5 * 60 * 1000;

const buckets = new Map();
let lastPruneAt = 0;

function pruneExpiredBuckets(now) {
  if (buckets.size < MAX_BUCKETS && now - lastPruneAt < PRUNE_INTERVAL_MS) {
    return;
  }
  lastPruneAt = now;
  for (const [bucketKey, entry] of buckets.entries()) {
    const windowStart = now - entry.windowMs;
    const recent = entry.timestamps.filter((timestamp) => timestamp > windowStart);
    if (recent.length === 0) {
      buckets.delete(bucketKey);
    } else {
      entry.timestamps = recent;
    }
  }
  if (buckets.size > MAX_BUCKETS) {
    const overflow = buckets.size - MAX_BUCKETS;
    let removed = 0;
    for (const bucketKey of buckets.keys()) {
      buckets.delete(bucketKey);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

export function consumeRateLimit(bucketKey, { limit = 10, windowMs = 60_000, now = Date.now() } = {}) {
  pruneExpiredBuckets(now);

  const windowStart = now - windowMs;
  const existing = buckets.get(bucketKey);
  const recent = existing ? existing.timestamps.filter((timestamp) => timestamp > windowStart) : [];

  if (recent.length >= limit) {
    buckets.set(bucketKey, { timestamps: recent, windowMs });
    const retryAfterMs = recent[0] + windowMs - now;
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  recent.push(now);
  buckets.set(bucketKey, { timestamps: recent, windowMs });
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSec: 0,
  };
}

export function checkRateLimit(req, { key = 'default', limit = 10, windowMs = 60_000, now = Date.now() } = {}) {
  const ip = getClientIp(req);
  return consumeRateLimit(`${key}:${ip}`, { limit, windowMs, now });
}

export function resetRateLimitStore() {
  buckets.clear();
  lastPruneAt = 0;
}
