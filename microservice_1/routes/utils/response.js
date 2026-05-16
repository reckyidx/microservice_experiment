
class ResponseUtil {
  /**
   * Enable CORS headers for the response
   * @param {Object} res - HTTP response object
   */
  enableCors(res) {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, GET');
    res.setHeader('Access-Control-Max-Age', 2592000);
  }

  /**
   * Send a successful response
   * @param {Object} res - HTTP response object
   * @param {number} statusCode - HTTP status code
   * @param {Object} data - Response data
   */
  sendSuccess(res, statusCode, data) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      ...data
    }));
  }

  /**
   * Send an error response
   * @param {Object} res - HTTP response object
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Error message
   */
  sendError(res, statusCode, message) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: false,
      error: message
    }));
  }

  /**
   * Handle 404 Not Found errors
   * @param {Object} res - HTTP response object
   */
  handleNotFound(res) {
    this.sendError(res, 404, 'Route not found');
  }

  /**
   * Handle 500 Internal Server errors
   * @param {Object} res - HTTP response object
   * @param {Error} error - Error object
   */
  handleServerError(res, error) {
    console.error('Server error:', error);
    this.sendError(res, 500, 'Internal server error');
  }
}

module.exports = new ResponseUtil();
