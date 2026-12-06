/**
 * Lightweight per-user / per-IP sliding-window rate limiter for AI endpoints
 * to prevent abuse and protect free-tier Gemini API quotas.
 */
const createRateLimiter = ({ windowMs = 60_000, maxRequests = 15 } = {}) => {
  const hits = new Map();

  // Periodic cleanup of expired buckets so memory stays bounded
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, fresh);
      }
    }
  }, windowMs);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const identity = req.user?.uid || req.user?.userId || req.ip || 'anonymous';
    const key = `${identity}:${req.baseUrl || '/api/ai'}`;
    const now = Date.now();
    const cutoff = now - windowMs;

    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      const oldestInWindow = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: `Too many AI requests. Please wait ${retryAfterSec} seconds before trying again.`,
        retryAfterSeconds: retryAfterSec,
      });
    }

    recent.push(now);
    hits.set(key, recent);
    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - recent.length)));
    return next();
  };
};

module.exports = { createRateLimiter };
