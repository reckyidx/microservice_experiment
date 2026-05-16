const jwt = require("../lib/jwt");
const responseUtil = require('../routes/utils/response');

// Public endpoints that don't require authentication
const publicPaths = ['/login', '/refresh'];

/**
 * Authentication middleware
 * Validates JWT token and attaches user info to request
 */
function authenticate(req, res, next) {
  const path = req.url;
  
  // Skip authentication for public endpoints
  if (publicPaths.includes(path)) {
    next();
    return;
  }
  
  // Get token from Authorization header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    responseUtil.sendError(res, 401, 'Access token required');
    return;
  }

  // Verify token
  try {
    const decoded = jwt.verifyAccessToken(token);
    // Attach user info to request
    req.user = decoded;
    next();
  } catch (error) {
    responseUtil.sendError(res, 403, 'Invalid or expired token');
    return;
  }
}

module.exports = authenticate;
