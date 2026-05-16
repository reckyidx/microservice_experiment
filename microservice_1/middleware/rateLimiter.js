const { SlidingWindowRateLimiter } = require('../lib/rateLimiters/algorithms');
const responseUtil = require('../routes/utils/response');

/**
 * Rate Limiter Configuration
 * Can be customized per route or globally
 */
const rateLimitConfig = {
  // Default limits (applied to all routes unless overridden)
  default: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 requests per minute
  },
  // Specific route limits
  routes: {
    '/login': {
      windowMs: 60 * 1000,
      maxRequests: 5, // 5 login attempts per minute (prevent brute force)
    },
    '/refresh': {
      windowMs: 60 * 1000,
      maxRequests: 10, // 10 token refreshes per minute
    },
  },
  // Rate limit by user or IP
  keyGenerator: (req) => {
    // If user is authenticated, use user ID
    if (req.user && req.user.userId) {
      return `user:${req.user.userId}`;
    }
    // Otherwise use IP address
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    return `ip:${ip}`;
  },
};

/**
 * Rate Limiter Middleware Factory
 * Uses Sliding Window algorithm for production use
 */
class RateLimiterMiddleware {
  constructor(config) {
    this.config = config;
    // Create a new instance of the sliding window rate limiter
    this.limiter = new SlidingWindowRateLimiter(require('../lib/redis'));
  }

  /**
   * Get rate limit configuration for a specific route
   */
  getRouteConfig(path) {
    return this.config.routes[path] || this.config.default;
  }

  /**
   * Generate rate limit key for Redis
   */
  generateKey(req, path) {
    const identifier = this.config.keyGenerator(req);
    const cleanPath = path.replace(/\//g, ':');
    return `ratelimit:${cleanPath}:${identifier}`;
  }

  /**
   * Rate limiting middleware
   * @param {Object} options - Override default configuration for this middleware instance
   */
  middleware(options = {}) {
    const customConfig = { ...this.config, ...options };

    return async (req, res, next) => {
      try {
        const path = req.url;
        const routeConfig = customConfig.routes[path] || customConfig.default;
        const { windowMs, maxRequests } = routeConfig;
        const key = this.generateKey(req, path);

        // Check rate limit using sliding window algorithm
        const rateLimitInfo = await this.limiter.check(key, maxRequests, windowMs);

        // Add rate limit headers to response
        res.setHeader('X-RateLimit-Limit', maxRequests);
        res.setHeader('X-RateLimit-Remaining', rateLimitInfo.remaining);
        res.setHeader('X-RateLimit-Reset', new Date(rateLimitInfo.resetTime).toISOString());

        if (!rateLimitInfo.allowed) {
          // Rate limit exceeded
          res.setHeader('Retry-After', Math.ceil(windowMs / 1000));
          responseUtil.sendError(
            res,
            429,
            'Too many requests. Please try again later.',
            {
              limit: maxRequests,
              window: windowMs,
              retryAfter: Math.ceil(windowMs / 1000),
            }
          );
          return;
        }

        // Attach rate limit info to request for handlers to use
        req.rateLimit = rateLimitInfo;
        next();
      } catch (error) {
        console.error('Rate limiting error:', error);
        // On error, allow request but log it (fail-open policy)
        // This ensures rate limiter failures don't break the application
        next();
      }
    };
  }

  /**
   * Create a custom rate limiter for specific routes
   * @param {Object} customLimits - Custom rate limit configuration
   */
  create(customLimits) {
    return this.middleware({ routes: customLimits });
  }
}

// Export singleton instance with default configuration
const rateLimiter = new RateLimiterMiddleware(rateLimitConfig);

module.exports = rateLimiter;
