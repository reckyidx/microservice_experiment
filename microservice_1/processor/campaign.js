const { queueInstance } = require('./queue');

class Campaign {
  constructor() {
    this.queue = queueInstance;
  }

  /**
   * Add a message to the campaign queue
   * @param {*} item - The message item to add
   * @returns {void}
   */
  add(item) {
    if (item === undefined || item === null) {
      throw new Error('Message item is required');
    }
    this.queue.enqueue(item);
  }

  /**
   * Get all messages from the campaign queue
   * @returns {Array} List of messages
   */
  getList() {
    return this.queue.getList();
  }

  /**
   * Get the number of messages in the queue
   * @returns {number} Number of messages
   */
  getMessageCount() {
    return this.queue.size();
  }

  /**
   * Check if the campaign queue is empty
   * @returns {boolean} True if queue is empty
   */
  isEmpty() {
    return this.queue.isEmpty();
  }
}

module.exports = Campaign;
