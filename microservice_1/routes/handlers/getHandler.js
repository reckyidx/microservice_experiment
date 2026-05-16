const { QueryBus } = require('../../cqrs');
const responseUtil = require('../utils/response');
const { callMicroservice2 } = require('../utils/requestParser');

/**
 * Handle GET requests
 */
class GetHandler {
  constructor(service) {
    this.service = service;
  }

  /**
   * Handle GET request based on path
   * @param {string} path - Request path
   * @param {Object} req - HTTP request object
   * @param {Object} res - HTTP response object
   */
  async handle(path, req, res) {
    try {
      switch (path) {
        case '/':
          responseUtil.sendSuccess(res, 200, { message: 'Hello rdX - GET request' });
          break;

        case '/publish-campaign':
          await this.service.publish();
          responseUtil.sendSuccess(res, 200, { message: 'Campaign published' });
          break;

        case '/users':
          const users = await QueryBus.execute({
            type: 'GetAllUsers',
            payload: {}
          });
          responseUtil.sendSuccess(res, 200, { data: users, count: users.length });
          break;

        case '/getmessages':
          const messages = await QueryBus.execute({
            type: 'GetMessages',
            payload: {}
          });
          responseUtil.sendSuccess(res, 200, { count: messages.length, messages });
          break;

        case '/events-source':
          this.handleSSE(req, res);
          break;

        case '/callwebhook':
          await callMicroservice2();
          responseUtil.sendSuccess(res, 200, { message: 'M2 Acknowledged awaiting callback' });
          break;

        default:
          if (path.startsWith('/users/')) {
            const id = path.split('/')[2];
            try {
              const user = await QueryBus.execute({
                type: 'GetUserById',
                payload: { id }
              });
              if (user) {
                responseUtil.sendSuccess(res, 200, { data: user });
              } else {
                responseUtil.sendError(res, 404, 'User not found');
              }
            } catch (error) {
              responseUtil.sendError(res, 404, 'User not found');
            }
          } else {
            responseUtil.handleNotFound(res);
          }
      }
    } catch (error) {
      console.error('GET request error:', error);
      responseUtil.handleServerError(res, error);
    }
  }

  /**
   * Handle Server-Sent Events (SSE) connection
   * @param {Object} req - HTTP request object
   * @param {Object} res - HTTP response object
   */
  handleSSE(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Connection", "keep-alive");
    res.writeHead(200);
    res.flushHeaders();

    // Send initial connection message
    res.write('Connected to SSE stream\n\n');

    // Send periodic heartbeat to keep connection alive
    const heartbeatInterval = setInterval(() => {
      res.write('data: heartbeat\n\n');
    }, 30000);

    // Clean up on client disconnect
    req.on('close', () => {
      console.log('connection closed');
      clearInterval(heartbeatInterval);
    });
  }
}

module.exports = GetHandler;
