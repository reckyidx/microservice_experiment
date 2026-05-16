# Rate Limiting Implementation Guide

This guide explains the rate limiting implementation in your microservice and how to use it effectively.

## Overview

Your application now has a comprehensive rate limiting system that:

1. **Uses Redis** for distributed rate limiting across multiple instances
2. **Implements Sliding Window algorithm** for smooth and fair rate limiting
3. **Supports multiple algorithms** for educational purposes
4. **Applies rate limits per route** with different configurations
5. **Limits by user ID** (authenticated) or IP address (unauthenticated)

## Rate Limiting Algorithms Implemented

For learning purposes, all 5 common rate limiting algorithms are implemented:

### 1. Fixed Window Rate Limiter (`lib/rateLimiters/algorithms.js`)
- Tracks requests in fixed time intervals
- Simple but allows bursts at window boundaries
- **Location**: `lib/rateLimiters/algorithms.js` - `FixedWindowRateLimiter`

### 2. Sliding Window Rate Limiter ⭐ **(Active)**
- Tracks requests in a rolling time window
- Smooth rate limiting with no boundary bursts
- **Currently in use for production**

### 3. Token Bucket Rate Limiter
- Bucket fills with tokens at constant rate
- Allows burst traffic within limits
- Industry standard (AWS, Google Cloud)

### 4. Leaky Bucket Rate Limiter
- Requests queue up and drain at constant rate
- Smooths traffic but can introduce latency

### 5. Sliding Log Rate Limiter
- Most accurate but memory-intensive
- Stores every request timestamp

## Current Configuration

The rate limiter is configured in `middleware/rateLimiter.js`:

```javascript
{
  default: {
    windowMs: 60 * 1000,    // 1 minute
    maxRequests: 100,       // 100 requests per minute
  },
  routes: {
    '/login': {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5,      // 5 login attempts (prevent brute force)
    },
    '/refresh': {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10,     // 10 token refreshes
    },
  }
}
```

## How It Works

### Request Flow

```
Request → Rate Limiter → Authentication → Handler → Response
            ↓
         Check Redis
            ↓
    Update headers (X-RateLimit-*)
```

### Rate Limiting Logic

1. **Generate Key**: Based on user ID (authenticated) or IP (unauthenticated)
2. **Check Redis**: Count requests in the sliding window
3. **Apply Limit**: 
   - If under limit: Allow request, decrement counter
   - If over limit: Return 429 Too Many Requests
4. **Add Headers**: Include rate limit info in response

### Response Headers

Every response includes these headers:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 2024-02-19T12:01:00.000Z
Retry-After: 60
```

## Usage Examples

### Basic Usage (Already Implemented)

The rate limiter is automatically applied to all routes in `routes/routes.js`:

```javascript
const rateLimiter = require("../middleware/rateLimiter");

rateLimiter.middleware(req, res, () => {
  // Your handler logic
});
```

### Custom Route Limits

Add custom limits for specific routes in `middleware/rateLimiter.js`:

```javascript
routes: {
  '/api/upload': {
    windowMs: 60 * 1000,
    maxRequests: 10,  // Only 10 uploads per minute
  },
  '/api/export': {
    windowMs: 60 * 60 * 1000,  // 1 hour
    maxRequests: 5,  // 5 exports per hour
  },
}
```

### Create Custom Rate Limiter

Create a rate limiter with custom configuration:

```javascript
const customLimiter = rateLimiter.create({
  '/api/sensitive': {
    windowMs: 60 * 1000,
    maxRequests: 2,
  }
});

customLimiter(req, res, () => {
  // Handler logic
});
```

### Access Rate Limit Info in Handlers

The rate limit info is attached to the request object:

```javascript
// In your handler
function handler(req, res) {
  const rateLimitInfo = req.rateLimit;
  console.log(`Requests made: ${rateLimitInfo.currentCount}`);
  console.log(`Remaining: ${rateLimitInfo.remaining}`);
}
```

### Use Different Algorithms

For educational purposes, you can use any algorithm:

```javascript
const { TokenBucketRateLimiter } = require('../lib/rateLimiters/algorithms');

const tokenBucket = new TokenBucketRateLimiter(Redis);
const result = await tokenBucket.check(key, capacity, refillRate);

if (result.allowed) {
  // Allow request
} else {
  // Rate limited
}
```

## Configuration Options

### Default Limits

Apply to all routes unless overridden:

```javascript
default: {
  windowMs: 60 * 1000,    // Time window in milliseconds
  maxRequests: 100,       // Maximum requests per window
}
```

### Per-Route Limits

Override for specific routes:

```javascript
routes: {
  '/your-route': {
    windowMs: 60 * 1000,
    maxRequests: 50,
  }
}
```

### Key Generator

Customize how rate limit keys are generated:

```javascript
keyGenerator: (req) => {
  if (req.user && req.user.userId) {
    return `user:${req.user.userId}`;
  }
  const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  return `ip:${ip}`;
}
```

## Testing Rate Limiting

### Test with cURL

```bash
# Make 6 login requests (limit is 5)
for i in {1..6}; do
  curl -X POST http://localhost:3000/login \
    -H "Content-Type: application/json" \
    -d '{"username":"test","password":"test"}'
done
```

### Test with JavaScript

```javascript
const axios = require('axios');

// Make 10 requests (limit is 100 per minute)
for (let i = 0; i < 10; i++) {
  try {
    const response = await axios.get('http://localhost:3000/api/data');
    console.log(`Request ${i + 1}: Success`);
    console.log(`Rate limit headers:`, response.headers);
  } catch (error) {
    if (error.response?.status === 429) {
      console.log(`Request ${i + 1}: Rate limited!`);
      console.log(`Retry after: ${error.response.headers['retry-after']}s`);
    }
  }
}
```

### Monitor Redis

Check rate limit data in Redis:

```bash
# Connect to Redis
redis-cli -n 7

# List all rate limit keys
KEYS ratelimit:*

# Check a specific key
ZREMRANGEBYSCORE ratelimit::api:data:user:123 0 <timestamp>
ZRANGE ratelimit::api:data:user:123 0 -1 WITHSCORES
```

## Best Practices

### 1. Set Appropriate Limits

- **Public APIs**: 100-1000 requests per minute
- **Authenticated APIs**: 100-500 requests per minute
- **Sensitive Operations** (login, password reset): 5-10 per minute
- **Heavy Operations** (exports, reports): 1-10 per hour

### 2. Use Different Limits for Different Operations

```javascript
routes: {
  '/api/data': { windowMs: 60000, maxRequests: 100 },
  '/api/upload': { windowMs: 60000, maxRequests: 10 },
  '/api/export': { windowMs: 3600000, maxRequests: 5 },
}
```

### 3. Monitor and Adjust

- Monitor Redis memory usage
- Adjust limits based on traffic patterns
- Set up alerts for rate limit violations

### 4. Handle Rate Limit Errors

Always handle 429 errors gracefully on the client:

```javascript
async function makeRequest() {
  try {
    const response = await axios.get('/api/data');
    return response.data;
  } catch (error) {
    if (error.response?.status === 429) {
      const retryAfter = error.response.headers['retry-after'];
      console.log(`Rate limited. Retry after ${retryAfter} seconds`);
      // Implement exponential backoff
    }
  }
}
```

### 5. Document Rate Limits

Include rate limit information in your API documentation:

```
GET /api/data
Rate Limit: 100 requests per minute
Headers: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset
```

## Troubleshooting

### Rate Limiter Not Working

1. **Check Redis Connection**:
```javascript
// Ensure Redis is started
await Redis.start();
```

2. **Check Middleware Order**:
```javascript
// Rate limiter must come before your handler
rateLimiter(req, res, () => handler());
```

3. **Check Redis Keys**:
```bash
redis-cli
KEYS ratelimit:*
```

### Too Many False Positives

1. Increase the limit for affected routes
2. Check if users are behind NAT/proxy
3. Consider user-based limiting for authenticated routes

### High Redis Memory Usage

1. Reduce the time window size
2. Use fixed window instead of sliding window
3. Implement cleanup for inactive keys

## Production Considerations

1. **Redis Persistence**: Ensure Redis has persistence configured
2. **Monitoring**: Set up monitoring for Redis and rate limit violations
3. **Alerting**: Alert on abnormal rate limiting patterns
4. **Scaling**: Redis clustering for high-traffic applications
5. **Fallback**: Implement fallback if Redis is unavailable (currently fails open)

## Security Considerations

1. **Brute Force Protection**: Strict limits on login/authentication
2. **DoS Protection**: Lower limits for expensive operations
3. **User Isolation**: Rate limits are per-user, not global
4. **IP Spoofing**: Use `X-Forwarded-For` header behind proxies

## Further Reading

- [Rate Limiting Strategies](https://cloud.google.com/architecture/rate-limiting-strategies-techniques)
- [Redis for Rate Limiting](https://redis.io/docs/manual/patterns/distributed-locks/)
- [API Rate Limiting Best Practices](https://restfulapi.net/rate-limiting/)

## Support

For issues or questions about rate limiting:

1. Check the algorithm implementations in `lib/rateLimiters/algorithms.js`
2. Review the configuration in `middleware/rateLimiter.js`
3. Monitor Redis keys for debugging
4. Check server logs for errors
