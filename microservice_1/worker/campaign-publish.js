const { queueInstance } = require('../processor/queue');
const Microservice2 = require('../lib/microservice2-lib');

class CampaignPublish {
  constructor() {
    this.queue = queueInstance;
    this.client = new Microservice2();
  }

  /**
   * Publish campaign messages to microservice 2
   * @returns {Promise<Object>} Response from microservice 2
   */
  async do() {
    try {
      // Check if queue is empty
      if (this.queue.isEmpty()) {
        throw new Error('No messages to publish - queue is empty');
      }

      // Dequeue all messages
      const messages = [];
      while (!this.queue.isEmpty()) {
        const message = this.queue.dequeue();
        if (message !== null) {
          messages.push(message);
        }
      }

      if (messages.length === 0) {
        throw new Error('No valid messages to publish');
      }

      // Send messages to microservice 2
      const response = await this.client.sendMessage(messages);
      
      return response;
    } catch (error) {
      console.error('Campaign publish failed:', error);
      throw new Error(`Failed to publish campaign: ${error.message}`);
    }
  }
}

module.exports = CampaignPublish;
