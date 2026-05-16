const responseUtil = require('../utils/response');
const kafkaOrderHandler = require('../../kafka/handlers/orderHandler');

/**
 * Kafka Handler
 * Handles API endpoints that use Kafka for event-driven architecture
 */
class KafkaHandler {
  /**
   * Handle Kafka-related requests
   * @param {string} path - Request path
   * @param {object} req - HTTP request object
   * @param {object} res - HTTP response object
   */
  async handle(path, req, res) {
    try {
      const segments = path.split('/').filter(Boolean);

      // POST /api/orders - Create a new order
      if (segments[0] === 'api' && segments[1] === 'orders' && req.method === 'POST') {
        await this.createOrder(req, res);
      }
      // GET /api/orders - Get all orders
      else if (segments[0] === 'api' && segments[1] === 'orders' && req.method === 'GET') {
        await this.getAllOrders(req, res);
      }
      // GET /api/orders/:orderId - Get specific order
      else if (segments[0] === 'api' && segments[1] === 'orders' && segments[2] && req.method === 'GET') {
        await this.getOrder(req, res, segments[2]);
      }
      // PUT /api/orders/:orderId/cancel - Cancel an order
      else if (segments[0] === 'api' && segments[1] === 'orders' && segments[2] === 'cancel' && req.method === 'PUT') {
        await this.cancelOrder(req, res);
      }
      // POST /api/orders/:orderId/process - Process an order
      else if (segments[0] === 'api' && segments[1] === 'orders' && segments[2] === 'process' && req.method === 'POST') {
        await this.processOrder(req, res);
      }
      else {
        responseUtil.handleNotFound(res);
      }
    } catch (error) {
      console.error('Error in Kafka handler:', error);
      responseUtil.handleServerError(res, error);
    }
  }

  /**
   * Create a new order
   * POST /api/orders
   */
  async createOrder(req, res) {
    try {
      const { customerId, items, totalAmount } = req.body;

      // Validate input
      if (!customerId || !items || !totalAmount) {
        responseUtil.sendErrorResponse(res, 400, 'Missing required fields: customerId, items, totalAmount');
        return;
      }

      if (!Array.isArray(items) || items.length === 0) {
        responseUtil.sendErrorResponse(res, 400, 'Items must be a non-empty array');
        return;
      }

      // Create order via Kafka
      const order = await kafkaOrderHandler.createOrder({
        customerId,
        items,
        totalAmount,
      });

      responseUtil.sendSuccessResponse(res, 201, {
        success: true,
        message: 'Order created successfully and published to Kafka',
        data: order,
      });
    } catch (error) {
      console.error('Error creating order:', error);
      responseUtil.sendErrorResponse(res, 500, 'Failed to create order', error.message);
    }
  }

  /**
   * Get all orders
   * GET /api/orders
   */
  async getAllOrders(req, res) {
    try {
      const orders = kafkaOrderHandler.getAllOrders();

      responseUtil.sendSuccessResponse(res, 200, {
        success: true,
        message: 'Orders retrieved successfully',
        count: orders.length,
        data: orders,
      });
    } catch (error) {
      console.error('Error getting orders:', error);
      responseUtil.sendErrorResponse(res, 500, 'Failed to retrieve orders', error.message);
    }
  }

  /**
   * Get a specific order
   * GET /api/orders/:orderId
   */
  async getOrder(req, res, orderId) {
    try {
      const order = kafkaOrderHandler.getOrder(orderId);

      if (!order) {
        responseUtil.sendErrorResponse(res, 404, `Order ${orderId} not found`);
        return;
      }

      responseUtil.sendSuccessResponse(res, 200, {
        success: true,
        message: 'Order retrieved successfully',
        data: order,
      });
    } catch (error) {
      console.error('Error getting order:', error);
      responseUtil.sendErrorResponse(res, 500, 'Failed to retrieve order', error.message);
    }
  }

  /**
   * Cancel an order
   * PUT /api/orders/:orderId/cancel
   */
  async cancelOrder(req, res) {
    try {
      const { orderId } = req.body;

      if (!orderId) {
        responseUtil.sendErrorResponse(res, 400, 'Missing required field: orderId');
        return;
      }

      const order = kafkaOrderHandler.getOrder(orderId);
      if (!order) {
        responseUtil.sendErrorResponse(res, 404, `Order ${orderId} not found`);
        return;
      }

      await kafkaOrderHandler.cancelOrder(orderId);

      responseUtil.sendSuccessResponse(res, 200, {
        success: true,
        message: 'Order cancellation request published to Kafka',
        data: {
          orderId,
          status: 'CANCELLING',
        },
      });
    } catch (error) {
      console.error('Error cancelling order:', error);
      responseUtil.sendErrorResponse(res, 500, 'Failed to cancel order', error.message);
    }
  }

  /**
   * Process an order manually (for demo purposes)
   * POST /api/orders/:orderId/process
   */
  async processOrder(req, res) {
    try {
      const { orderId, status } = req.body;

      if (!orderId || !status) {
        responseUtil.sendErrorResponse(res, 400, 'Missing required fields: orderId, status');
        return;
      }

      const order = kafkaOrderHandler.getOrder(orderId);
      if (!order) {
        responseUtil.sendErrorResponse(res, 404, `Order ${orderId} not found`);
        return;
      }

      await kafkaOrderHandler.updateOrderStatus(orderId, status);

      responseUtil.sendSuccessResponse(res, 200, {
        success: true,
        message: `Order status updated to ${status} and published to Kafka`,
        data: {
          orderId,
          status,
        },
      });
    } catch (error) {
      console.error('Error processing order:', error);
      responseUtil.sendErrorResponse(res, 500, 'Failed to process order', error.message);
    }
  }
}

module.exports = KafkaHandler;