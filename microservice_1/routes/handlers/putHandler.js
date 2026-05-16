const { CommandBus } = require('../../cqrs');
const responseUtil = require('../utils/response');
const { parseRequestBody } = require('../utils/requestParser');

/**
 * Handle PUT requests
 */
class PutHandler {
  constructor(service) {
    this.service = service;
  }

  /**
   * Handle PUT request based on path
   * @param {string} path - Request path
   * @param {Object} req - HTTP request object
   * @param {Object} res - HTTP response object
   */
  async handle(path, req, res) {
    try {
      switch (path) {
        case '/':
          responseUtil.sendSuccess(res, 200, { message: 'Resource updated successfully - PUT request' });
          break;

        case '/about':
          responseUtil.sendSuccess(res, 200, { message: 'About page updated - PUT request' });
          break;

        case '/add-message':
          const messageData = await parseRequestBody(req);
          await CommandBus.execute({
            type: 'AddMessage',
            payload: messageData
          });
          responseUtil.sendSuccess(res, 201, { message: 'Message Added to Campaign' });
          break;

        default:
          if (path.startsWith('/users/')) {
            const id = path.split('/')[2];
            const userData = await parseRequestBody(req);
            try {
              const updatedUser = await CommandBus.execute({
                type: 'UpdateUser',
                payload: { id, ...userData }
              });
              if (updatedUser) {
                responseUtil.sendSuccess(res, 200, { data: updatedUser, message: 'User updated successfully' });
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
      console.error('PUT request error:', error);
      if (error.message === 'Invalid JSON data') {
        responseUtil.sendError(res, 400, 'Invalid JSON data');
      } else {
        responseUtil.handleServerError(res, error);
      }
    }
  }
}

module.exports = PutHandler;
