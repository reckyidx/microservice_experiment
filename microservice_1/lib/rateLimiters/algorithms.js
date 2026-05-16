/**
 * Rate Limiting Algorithms - Educational Implementations
 * Each algorithm demonstrates a different approach to rate limiting
 */

const Redis = require('../redis');

/**
 * ============================================================
 * 1. FIXED WINDOW RATE LIMITER
 * ============================================================
 * 
 * Concept: Track requests in fixed time intervals (e.g., 100 requests per minute)
 * Window resets at fixed intervals (e.g., at 12:00, 12:01, 12:02, etc.)
 * 
 * Pros:
 * - Simple to implement
 * - Predictable behavior
 * - Low memory usage
 * 
 * Cons:
 * - "Burst" problem at window boundaries
 * - Users can potentially double their limit (send 100 at 12:00:59, then 100 more at 12:01:00)
 * 
 * Implementation:
 * - Store request count in Redis with TTL
 * - Key format: ratelimit:fixed:{path}:{identifier}:{windowStartTimestamp}
 */
class FixedWindowRateLimiter {
  constructor(redis) {
    this.redis = redis;
  }

  /**
   * Check if request is allowed using fixed window algorithm
   * @param {string} key - Unique identifier (IP, user ID, etc.)
   * @param {number} limit - Max requests allowed
   * @param {number} windowMs - Time window in milliseconds
   * @returns {Promise<Object>} Rate limit info
   */
  async check(key, limit, windowMs) {
    // Calculate current window start time
    const now = Date.now();
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const windowKey = `${key}:${windowStart}`;

    try {
      // Get current count
      const currentCount = await this.redis.client.get(windowKey);
      let count = currentCount ? parseInt(currentCount) : 0;

      if (count >= limit) {
        // Rate limit exceeded
        return {
          allowed: false,
          limit,
          remaining: 0,
          resetTime: windowStart + windowMs,
          windowStart,
          windowEnd: windowStart + windowMs,
        };
      }

      // Increment counter
      const newCount = await this.redis.client.incr(windowKey);
      
      // Set expiration on first request
      if (newCount === 1) {
        await this.redis.client.expire(windowKey, Math.ceil(windowMs / 1000));
      }

      return {
        allowed: true,
        limit,
        remaining: limit - newCount,
        resetTime: windowStart + windowMs,
        windowStart,
        windowEnd: windowStart + windowMs,
      };
    } catch (error) {
      console.error('Fixed Window Rate Limiter error:', error);
      throw error;
    }
  }
}

/**
 * ============================================================
 * 2. SLIDING WINDOW RATE LIMITER (Recommended)
 * ============================================================
 * 
 * Concept: Track requests in a rolling time window (e.g., last 60 seconds from now)
 * Window continuously slides forward as time passes
 * 
 * Pros:
 * - Smooth rate limiting, no burst at boundaries
 * - More fair to users
 * - Precise control
 * 
 * Cons:
 * - More complex implementation
 * - Higher memory usage (stores each request timestamp)
 * - More Redis operations
 * 
 * Implementation:
 * - Use Redis sorted set (ZSET)
 * - Score = request timestamp
 * - Member = request identifier
 * - Remove entries older than windowStart
 * - Count remaining entries
 */
class SlidingWindowRateLimiter {
  constructor(redis) {
    this.redis = redis;
  }

  /**
   * Check if request is allowed using sliding window algorithm
   * @param {string} key - Unique identifier (IP, user ID, etc.)
   * @param {number} limit - Max requests allowed
   * @param {number} windowMs - Time window in milliseconds
   * @returns {Promise<Object>} Rate limit info
   */
  async check(key, limit, windowMs) {
    const now = Date.now();
    const windowStart = now - windowMs;

    try {
      // Use Redis pipeline for atomic operations
      const pipeline = this.redis.client.multi();

      // Remove expired entries (older than windowStart)
      pipeline.zRemRangeByScore(key, 0, windowStart);

      // Count current requests in window
      pipeline.zCard(key);

      // Add current request
      pipeline.zAdd(key, { score: now, value: `${now}-${Math.random()}` });

      // Set expiration to prevent memory leaks
      pipeline.expire(key, Math.ceil(windowMs / 1000) + 1);

      const results = await pipeline.exec();
      const requestCount = results[1][1];

      return {
        allowed: requestCount <= limit,
        limit,
        remaining: Math.max(0, limit - requestCount),
        resetTime: now + windowMs,
        currentCount: requestCount,
        windowStart,
        windowEnd: now,
      };
    } catch (error) {
      console.error('Sliding Window Rate Limiter error:', error);
      throw error;
    }
  }

  /**
   * Reset rate limit for a key (useful for testing or manual override)
   */
  async reset(key) {
    await this.redis.client.del(key);
  }
}

/**
 * ============================================================
 * 3. TOKEN BUCKET RATE LIMITER
 * ============================================================
 * 
 * Concept: Bucket fills with tokens at a constant rate. Each request consumes a token.
 * If bucket is empty, request is blocked.
 * 
 * Pros:
 * - Allows burst traffic (if bucket has accumulated tokens)
 * - Smooths out traffic over time
 * - Industry standard (used by AWS, Google Cloud)
 * - Very flexible
 * 
 * Cons:
 * - More complex to implement correctly
 * - Requires tracking bucket state
 * 
 * Implementation:
 * - Store last refill time and current token count
 * - On each request, calculate tokens to add based on time elapsed
 * - If tokens available, consume one and allow request
 */
class TokenBucketRateLimiter {
  constructor(redis) {
    this.redis = redis;
  }

  /**
   * Check if request is allowed using token bucket algorithm
   * @param {string} key - Unique identifier (IP, user ID, etc.)
   * @param {number} capacity - Maximum bucket capacity
   * @param {number} refillRate - Tokens to add per second
   * @returns {Promise<Object>} Rate limit info
   */
  async check(key, capacity, refillRate) {
    const now = Date.now();
    const refillMs = 1000 / refillRate; // Milliseconds per token

    try {
      // Get current bucket state
      const bucketData = await this.redis.client.get(key);
      let bucket = bucketData ? JSON.parse(bucketData) : {
        tokens: capacity,
        lastRefill: now,
      };

      // Calculate time elapsed since last refill
      const timeElapsed = now - bucket.lastRefill;

      // Calculate tokens to add
      const tokensToAdd = Math.min(
        Math.floor(timeElapsed / refillMs),
        capacity - bucket.tokens
      );

      // Refill bucket
      bucket.tokens = Math.min(bucket.tokens + tokensToAdd, capacity);
      bucket.lastRefill = now;

      // Check if token available
      if (bucket.tokens >= 1) {
        bucket.tokens -= 1;
        await this.redis.client.set(key, JSON.stringify(bucket), 'EX', 3600);

        return {
          allowed: true,
          limit: capacity,
          remaining: bucket.tokens,
          refillRate,
          nextRefill: now + refillMs,
        };
      }

      // Calculate time until next token
      const timeUntilToken = Math.ceil(refillMs - timeElapsed);

      return {
        allowed: false,
        limit: capacity,
        remaining: 0,
        refillRate,
        retryAfter: Math.ceil(timeUntilToken / 1000),
      };
    } catch (error) {
      console.error('Token Bucket Rate Limiter error:', error);
      throw error;
    }
  }
}

/**
 * ============================================================
 * 4. LEAKY BUCKET RATE LIMITER
 * ============================================================
 * 
 * Concept: Requests are added to a queue. Queue drains at constant rate.
 * If queue is full, new requests are rejected.
 * 
 * Pros:
 * - Smooths traffic by processing at constant rate
 * - Prevents sudden traffic spikes
 * - Good for traffic shaping
 * 
 * Cons:
 * - Can introduce latency (requests wait in queue)
 * - Queue management complexity
 * 
 * Implementation:
 * - Use Redis list as queue
 * - Add request to queue
 * - Periodically process items from queue at constant rate
 * - Reject if queue is full
 */
class LeakyBucketRateLimiter {
  constructor(redis) {
    this.redis = redis;
  }

  /**
   * Check if request is allowed using leaky bucket algorithm
   * @param {string} key - Unique identifier (IP, user ID, etc.)
   * @param {number} capacity - Maximum queue size
   * @param {number} leakRate - Items to process per second
   * @returns {Promise<Object>} Rate limit info
   */
  async check(key, capacity, leakRate) {
    const now = Date.now();

    try {
      // Process leak (remove items that should have been processed)
      const pipeline = this.redis.client.multi();

      // Get current queue length
      pipeline.lLen(key);

      // Get oldest item timestamp
      pipeline.lIndex(key, 0);

      const results = await pipeline.exec();
      const queueLength = results[0][1];
      const oldestItem = results[1][1];

      // Remove items that should have leaked out
      const leakInterval = 1000 / leakRate; // Time between leaks
      const shouldLeak = oldestItem ? (now - parseInt(oldestItem)) >= leakInterval : false;

      if (shouldLeak) {
        await this.redis.client.lPop(key);
      }

      // Get updated queue length
      const currentLength = await this.redis.client.lLen(key);

      if (currentLength >= capacity) {
        return {
          allowed: false,
          limit: capacity,
          remaining: 0,
          queueSize: currentLength,
          leakRate,
        };
      }

      // Add request to queue
      await this.redis.client.rPush(key, now.toString());
      await this.redis.client.expire(key, Math.ceil(capacity / leakRate) + 10);

      return {
        allowed: true,
        limit: capacity,
        remaining: capacity - currentLength - 1,
        queueSize: currentLength + 1,
        leakRate,
      };
    } catch (error) {
      console.error('Leaky Bucket Rate Limiter error:', error);
      throw error;
    }
  }
}

/**
 * ============================================================
 * 5. SLIDING LOG RATE LIMITER
 * ============================================================
 * 
 * Concept: Log every request timestamp with high precision
 * Most accurate but most memory-intensive
 * 
 * Pros:
 * - Most accurate rate limiting
 * - Precise to the millisecond
 * 
 * Cons:
 * - High memory usage (stores every request)
 * - Not scalable for high traffic
 * - High Redis operations count
 * 
 * Implementation:
 * - Store all request timestamps in a list
 * - Count requests within the time window
 * - Trim old entries
 */
class SlidingLogRateLimiter {
  constructor(redis) {
    this.redis = redis;
  }

  /**
   * Check if request is allowed using sliding log algorithm
   * @param {string} key - Unique identifier (IP, user ID, etc.)
   * @param {number} limit - Max requests allowed
   * @param {number} windowMs - Time window in milliseconds
   * @returns {Promise<Object>} Rate limit info
   */
  async check(key, limit, windowMs) {
    const now = Date.now();
    const windowStart = now - windowMs;

    try {
      // Use Redis list to store all request timestamps
      // Add current request
      await this.redis.client.rPush(key, now.toString());

      // Get all timestamps
      const allTimestamps = await this.redis.client.lRange(key, 0, -1);

      // Filter timestamps within window
      const validTimestamps = allTimestamps
        .map(t => parseInt(t))
        .filter(t => t > windowStart);

      // Rebuild list with only valid timestamps
      if (validTimestamps.length < allTimestamps.length) {
        await this.redis.client.del(key);
        if (validTimestamps.length > 0) {
          await this.redis.client.rPush(key, validTimestamps.map(t => t.toString()));
        }
      }

      // Set expiration
      await this.redis.client.expire(key, Math.ceil(windowMs / 1000) + 10);

      const requestCount = validTimestamps.length;

      return {
        allowed: requestCount <= limit,
        limit,
        remaining: Math.max(0, limit - requestCount),
        resetTime: now + windowMs,
        currentCount: requestCount,
        windowStart,
        windowEnd: now,
      };
    } catch (error) {
      console.error('Sliding Log Rate Limiter error:', error);
      throw error;
    }
  }
}

module.exports = {
  FixedWindowRateLimiter,
  SlidingWindowRateLimiter,
  TokenBucketRateLimiter,
  LeakyBucketRateLimiter,
  SlidingLogRateLimiter,
};
