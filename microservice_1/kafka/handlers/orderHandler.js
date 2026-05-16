const kafkaProducer = require('../producer');
const kafkaConsumer = require('../consumer');

/**
 * Kafka Order Handler
 * Demonstrates event-driven architecture for order processing
 */
class KafkaOrderHandler {
  constructor() {
    this.topics = {
      ORDERS: 'orders-topic',
      ORDER_UPDATES: 'order-updates-topic',
    };
    this.orderStore = new Map(); // In-memory store for demo (use database in production)
  }

  /**
   * Initialize Kafka for order processing
   */
  async initialize() {
    try {
      // Subscribe to order updates topic
      await kafkaConsumer.subscribe(this.topics.ORDER_UPDATES);
      
      // Register handler for order updates
      kafkaConsumer.onMessage(this.topics.ORDER_UPDATES, async (message, key, metadata) => {
        await this.handleOrderUpdate(message, key, metadata);
      });
      
      console.log('✅ Kafka order handler initialized');
    } catch (error) {
      console.error('❌ Failed to initialize Kafka order handler:', error);
      throw error;
    }
  }

  /**
   * Create and publish a new order to Kafka
   * @param {object} orderData - Order information
   * @returns {object} Created order with ID
   */
  async createOrder(orderData) {
    const orderId = `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const order = {
      orderId,
      customerId: orderData.customerId,
      items: orderData.items,
      totalAmount: orderData.totalAmount,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    // Store order locally (use database in production)
    this.orderStore.set(orderId, order);

    // Publish to Kafka topic
    await kafkaProducer.sendMessage(this.topics.ORDERS, order, orderId);

    console.log(`📦 Order ${orderId} published to Kafka`);
    return order;
  }

  /**
   * Handle order updates from Kafka
   * @param {object} message - Order update message
   * @param {string} key - Message key (orderId)
   * @param {object} metadata - Message metadata
   */
  async handleOrderUpdate(message, key, metadata) {
    const { orderId, status, updatedAt, ...otherData } = message;
    
    console.log(`🔄 Processing order update: ${orderId} -> ${status}`);
    
    // Update local order store
    if (this.orderStore.has(orderId)) {
      const existingOrder = this.orderStore.get(orderId);
      const updatedOrder = {
        ...existingOrder,
        status,
        updatedAt: updatedAt || new Date().toISOString(),
        ...otherData,
      };
      this.orderStore.set(orderId, updatedOrder);
    }

    // Simulate different processing based on status
    switch (status) {
      case 'PROCESSING':
        await this.processPayment(orderId);
        break;
      case 'PAID':
        await this.processOrder(orderId);
        break;
      case 'SHIPPED':
        await this.sendShipmentNotification(orderId);
        break;
      case 'DELIVERED':
        await this.completeOrder(orderId);
        break;
      case 'CANCELLED':
        await this.handleCancellation(orderId);
        break;
    }
  }

  /**
   * Simulate payment processing
   */
  async processPayment(orderId) {
    // Simulate payment processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Update order status
    await this.updateOrderStatus(orderId, 'PAID', {
      paymentId: `pay-${Date.now()}`,
      paymentMethod: 'credit_card',
    });
  }

  /**
   * Simulate order processing
   */
  async processOrder(orderId) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await this.updateOrderStatus(orderId, 'PROCESSING', {
      processingStartedAt: new Date().toISOString(),
    });
  }

  /**
   * Simulate shipping
   */
  async processOrder(orderId) {
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    await this.updateOrderStatus(orderId, 'SHIPPED', {
      shippedAt: new Date().toISOString(),
      trackingNumber: `track-${Math.random().toString(36).substr(2, 10).toUpperCase()}`,
    });
  }

  /**
   * Send shipment notification
   */
  async sendShipmentNotification(orderId) {
    const order = this.orderStore.get(orderId);
    console.log(`📧 Shipment notification sent for order ${orderId} to customer ${order.customerId}`);
  }

  /**
   * Complete order
   */
  async completeOrder(orderId) {
    await this.updateOrderStatus(orderId, 'DELIVERED', {
      deliveredAt: new Date().toISOString(),
    });
    console.log(`✅ Order ${orderId} completed successfully`);
  }

  /**
   * Handle order cancellation
   */
  async handleCancellation(orderId) {
    const order = this.orderStore.get(orderId);
    console.log(`❌ Order ${orderId} cancelled. Refund processing for ${order.totalAmount}`);
  }

  /**
   * Update order status and publish to Kafka
   * @param {string} orderId - Order ID
   * @param {string} status - New status
   * @param {object} additionalData - Additional order data
   */
  async updateOrderStatus(orderId, status, additionalData = {}) {
    const order = this.orderStore.get(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const update = {
      orderId,
      status,
      updatedAt: new Date().toISOString(),
      ...additionalData,
    };

    // Publish update to Kafka
    await kafkaProducer.sendMessage(this.topics.ORDER_UPDATES, update, orderId);
  }

  /**
   * Get order by ID
   * @param {string} orderId - Order ID
   * @returns {object} Order details
   */
  getOrder(orderId) {
    return this.orderStore.get(orderId);
  }

  /**
   * Get all orders
   * @returns {Array} List of all orders
   */
  getAllOrders() {
    return Array.from(this.orderStore.values());
  }

  /**
   * Cancel an order
   * @param {string} orderId - Order ID
   */
  async cancelOrder(orderId) {
    await this.updateOrderStatus(orderId, 'CANCELLED');
  }
}

// Create singleton instance
const kafkaOrderHandler = new KafkaOrderHandler();

module.exports = kafkaOrderHandler;