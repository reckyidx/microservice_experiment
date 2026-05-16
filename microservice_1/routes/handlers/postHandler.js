const { CommandBus } = require('../../cqrs');
const responseUtil = require('../utils/response');
const jwt = require("../../lib/jwt")
const { parseRequestBody } = require('../utils/requestParser');

/**
 * Handle POST requests
 */
class PostHandler {
  constructor(service) {
    this.service = service;
  }

  /**
   * Handle POST request based on path
   * @param {string} path - Request path
   * @param {Object} req - HTTP request object
   * @param {Object} res - HTTP response object
   */
  async handle(path, req, res) {
    let source;
    try {
      switch (path) {
        case '/':
          responseUtil.sendSuccess(res, 201, { message: 'Resource created successfully - POST request' });
          break;

        case '/about':
          responseUtil.sendSuccess(res, 200, { message: 'About page updated - POST request' });
          break;

        case '/users':
          const userData = await parseRequestBody(req);
          const newUser = await CommandBus.execute({
            type: 'CreateUser',
            payload: userData
          });
          responseUtil.sendSuccess(res, 201, { data: newUser, message: 'User created successfully' });
          break;

        case '/events-source':
          source = await parseRequestBody(req);
          responseUtil.sendSuccess(res, 200, { success: true, message: source });
          break;

        case '/login':
          const loginData = await parseRequestBody(req);
          const user = this.service.validateUser(loginData);
          if (!user) {
            responseUtil.sendError(res, 401, 'Invalid username or password');
            break;
          }

          // Generate access and refresh tokens
          const accessToken = jwt.generateAccessToken({ userId: user.id, username: user.username });
          const refreshToken = jwt.generateRefreshToken({ userId: user.id, username: user.username });
          
          responseUtil.sendSuccess(res, 200, {
            success: true,
            message: 'Login successful',
            accessToken,
            refreshToken,
            user: { id: user.id, username: user.username }
          });
          break;

        case '/refresh':
          const refreshData = await parseRequestBody(req);
          const { refreshToken: refreshTokenFromRequest } = refreshData;
          
          if (!refreshTokenFromRequest) {
            responseUtil.sendError(res, 400, 'Refresh token required');
            break;
          }
          
          // Verify refresh token
          try {
            const decoded = jwt.verifyRefreshToken(refreshTokenFromRequest);
            
            // Generate new access token
            const newAccessToken = jwt.generateAccessToken({ userId: decoded.userId, username: decoded.username });
            
            responseUtil.sendSuccess(res, 200, {
              success: true,
              accessToken: newAccessToken
            });
          } catch (error) {
            responseUtil.sendError(res, 403, 'Invalid or expired refresh token');
            break;
          }
          break;

        default:
          responseUtil.handleNotFound(res);
      }
    } catch (error) {
      console.error('POST request error:', error);
      if (error.message === 'Invalid JSON data') {
        responseUtil.sendError(res, 400, 'Invalid JSON data');
      } else {
        responseUtil.handleServerError(res, error);
      }
    }
  }
}

module.exports = PostHandler;
