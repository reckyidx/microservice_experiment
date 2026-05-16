const { consumer } = require('./config');

/**
 * Kafka Consumer Service
 * Handles consuming messages from Kafka topics
 */
class KafkaConsumer {
  constructor() {
    this.isConnected = false;
    this.subscriptions = new Map();
    this.messageHandlers = new Map();
  }

  /**
   * Connect to Kafka broker
   */
  async connect() {
    if (this.isConnected) {
      console.log('Kafka consumer already connected');
      return;
    }

    try {
      await consumer.connect();
      this.isConnected = true;
      console.log('✅ Kafka consumer connected successfully');
    } catch (error) {
      console.error('❌ Failed to connect Kafka consumer:', error);
      throw error;
    }
  }

  /**
   * Disconnect from Kafka broker
   */
  async disconnect() {
    if (!this.isConnected) {
      return;
    }

    try {
      await consumer.disconnect();
      this.isConnected = false;
      this.subscriptions.clear();
      this.messageHandlers.clear();
      console.log('✅ Kafka consumer disconnected successfully');
    } catch (error) {
      console.error('❌ Failed to disconnect Kafka consumer:', error);
      throw error;
    }
  }

  /**
   * Subscribe to a Kafka topic
   * @param {string} topic - The topic to subscribe to
   * @param {string} fromBeginning - Whether to start from beginning or latest
   */
  async subscribe(topic, fromBeginning = false) {
    try {
      if (!this.isConnected) {
        await this.connect();
      }

      await consumer.subscribe({ topic, fromBeginning });
      this.subscriptions.set(topic, fromBeginning);
      console.log(`✅ Subscribed to topic '${topic}'`);
    } catch (error) {
      console.error(`❌ Failed to subscribe to topic '${topic}':`, error);
      throw error;
    }
  }

  /**
   * Register a message handler for a specific topic
   * @param {string} topic - The topic to handle
   * @param {Function} handler - The handler function
   */
  onMessage(topic, handler) {
    if (typeof handler !== 'function') {
      throw new Error('Handler must be a function');
    }
    this.messageHandlers.set(topic, handler);
    console.log(`✅ Message handler registered for topic '${topic}'`);
  }

  /**
   * Start consuming messages
   */
  async start() {
    if (!this.isConnected) {
      await this.connect();
    }

    try {
      await consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          try {
            const messageValue = JSON.parse(message.value.toString());
            const messageKey = message.key?.toString();
            
            console.log(`📨 Received message from topic '${topic}':`, {
              key: messageKey,
              partition,
              offset: message.offset,
              value: messageValue,
            });

            // Call the registered handler for this topic
            const handler = this.messageHandlers.get(topic);
            if (handler) {
              await handler(messageValue, messageKey, { topic, partition, offset: message.offset });
            } else {
              console.warn(`⚠️  No handler registered for topic '${topic}'`);
            }
          } catch (error) {
            console.error(`❌ Error processing message from topic '${topic}':`, error);
            // In production, you might want to send failed messages to a dead letter queue
          }
        },
      });
      console.log('✅ Kafka consumer started');
    } catch (error) {
      console.error('❌ Failed to start Kafka consumer:', error);
      throw error;
    }
  }

  /**
   * Stop consuming messages
   */
  async stop() {
    try {
      await consumer.stop();
      console.log('✅ Kafka consumer stopped');
    } catch (error) {
      console.error('❌ Failed to stop Kafka consumer:', error);
      throw error;
    }
  }

  /**
   * Get list of subscribed topics
   */
  getSubscriptions() {
    return Array.from(this.subscriptions.keys());
  }
}

// Create singleton instance
const kafkaConsumer = new KafkaConsumer();

module.exports = kafkaConsumer;