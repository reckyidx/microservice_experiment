const { CommandBus } = require('../../cqrs');
const responseUtil = require('../utils/response');

/**
 * Handle DELETE requests
 */
class DeleteHandler {
  constructor(service) {
    this.service = service;
  }

  /**
   * Handle DELETE request based on path
   * @param {string} path - Request path
   * @param {Object} req - HTTP request object
   * @param {Object} res - HTTP response object
   */
  async handle(path, req, res) {
    try {
      switch (path) {
        case '/':
          responseUtil.sendSuccess(res, 200, { message: 'Resource deleted successfully - DELETE request' });
          break;

        case '/about':
          responseUtil.sendSuccess(res, 200, { message: 'About page content deleted - DELETE request' });
          break;

        default:
          if (path.startsWith('/users/')) {
            const id = path.split('/')[2];
            try {
              const deletedUser = await CommandBus.execute({
                type: 'DeleteUser',
                payload: { id }
              });
              if (deletedUser) {
                responseUtil.sendSuccess(res, 200, { data: deletedUser, message: 'User deleted successfully' });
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
      console.error('DELETE request error:', error);
      responseUtil.handleServerError(res, error);
    }
  }
}

module.exports = DeleteHandler;
