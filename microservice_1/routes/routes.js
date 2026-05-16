const { CommandBus, QueryBus } = require('../cqrs');
const Service = require('../service/index');
const responseUtil = require('./utils/response');
const GetHandler = require('./handlers/getHandler');
const PostHandler = require('./handlers/postHandler');
const PutHandler = require('./handlers/putHandler');
const DeleteHandler = require('./handlers/deleteHandler');
const KafkaHandler = require('./handlers/kafkaHandler');
const authenticate = require("../middleware/auth");
const rateLimiter = require("../middleware/rateLimiter");
/**
 * Main Request router class
 * Routes incoming requests to appropriate handlers based on HTTP method
 */
class Request {
  constructor() {
    this.service = new Service();
    this.getHandler = new GetHandler(this.service);
    this.postHandler = new PostHandler(this.service);
    this.putHandler = new PutHandler(this.service);
    this.deleteHandler = new DeleteHandler(this.service);
    this.kafkaHandler = new KafkaHandler();
  }

  /**
   * Main route handler - routes requests to appropriate method handlers
   * @param {string} path - Request path
   * @param {string} method - HTTP method (GET, POST, PUT, DELETE)
   * @param {Object} req - HTTP request object
   * @param {Object} res - HTTP response object
   */
  routeHandler(path, method, req, res) {
    try {
      // Enable CORS for all requests
      responseUtil.enableCors(res);

      // Apply rate limiter middleware
      const rateLimitMiddleware = rateLimiter.middleware();

      // Check if this is a Kafka-related endpoint (orders API)
      if (path.includes('/api/orders')) {
        // For Kafka endpoints, apply rate limiter but skip auth for demo
        rateLimitMiddleware(req, res, () => {
          this.kafkaHandler.handle(path, req, res);
        });
        return;
      }

      // Route to appropriate handler based on HTTP method
      // Rate limiter -> Authentication -> Handler
      switch (method) {
        case 'GET':
          rateLimitMiddleware(req, res, () => 
            authenticate(req, res, () => this.getHandler.handle(path, req, res))
          );
          break;
        case 'POST':
          rateLimitMiddleware(req, res, () => 
            authenticate(req, res, () => this.postHandler.handle(path, req, res))
          );
          break;
        case 'PUT':
          rateLimitMiddleware(req, res, () => 
            authenticate(req, res, () => this.putHandler.handle(path, req, res))
          );
          break;
        case 'DELETE':
          rateLimitMiddleware(req, res, () => 
            authenticate(req, res, () => this.deleteHandler.handle(path, req, res))
          );
          break;
        default:
          responseUtil.handleNotFound(res);
      }
    } catch (error) {
      console.error('Error handling request:', error);
      responseUtil.handleServerError(res, error);
    }
  }
}

module.exports = Request;
