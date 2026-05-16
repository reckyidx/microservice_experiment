const { producer } = require('./config');

/**
 * Kafka Producer Service
 * Handles publishing messages to Kafka topics
 */
class KafkaProducer {
  constructor() {
    this.isConnected = false;
  }

  /**
   * Connect to Kafka broker
   */
  async connect() {
    if (this.isConnected) {
      console.log('Kafka producer already connected');
      return;
    }

    try {
      await producer.connect();
      this.isConnected = true;
      console.log('✅ Kafka producer connected successfully');
    } catch (error) {
      console.error('❌ Failed to connect Kafka producer:', error);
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
      await producer.disconnect();
      this.isConnected = false;
      console.log('✅ Kafka producer disconnected successfully');
    } catch (error) {
      console.error('❌ Failed to disconnect Kafka producer:', error);
      throw error;
    }
  }

  /**
   * Send message to a Kafka topic
   * @param {string} topic - The Kafka topic
   * @param {object} message - The message payload
   * @param {string} key - Optional message key for partitioning
   */
  async sendMessage(topic, message, key = null) {
    try {
      if (!this.isConnected) {
        await this.connect();
      }

      const messagePayload = {
        topic,
        messages: [
          {
            key: key ? String(key) : null,
            value: JSON.stringify(message),
            timestamp: Date.now().toString(),
          },
        ],
      };

      const result = await producer.send(messagePayload);
      console.log(`✅ Message sent to topic '${topic}':`, {
        partition: result[0].partition,
        offset: result[0].offset,
      });

      return result;
    } catch (error) {
      console.error(`❌ Failed to send message to topic '${topic}':`, error);
      throw error;
    }
  }

  /**
   * Send multiple messages to a Kafka topic (batch send)
   * @param {string} topic - The Kafka topic
   * @param {Array} messages - Array of message payloads
   */
  async sendBatch(topic, messages) {
    try {
      if (!this.isConnected) {
        await this.connect();
      }

      const messagePayload = {
        topic,
        messages: messages.map((msg, index) => ({
          key: msg.key ? String(msg.key) : null,
          value: JSON.stringify(msg.value),
          timestamp: Date.now().toString(),
        })),
      };

      const result = await producer.send(messagePayload);
      console.log(`✅ Batch of ${messages.length} messages sent to topic '${topic}'`);
      return result;
    } catch (error) {
      console.error(`❌ Failed to send batch to topic '${topic}':`, error);
      throw error;
    }
  }
}

// Create singleton instance
const kafkaProducer = new KafkaProducer();

module.exports = kafkaProducer;