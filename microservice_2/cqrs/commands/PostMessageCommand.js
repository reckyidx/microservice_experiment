const Feed = require('../../processor/feed');

/**
 * Command Handler: Post Message
 * Handles posting a message to the feed
 */
class PostMessageCommand {
  constructor() {
    this.feed = new Feed();
  }

  /**
   * Handle the post message command
   * @param {Object} payload - Command payload containing message data
   * @returns {Promise<Object>} Result of message posting
   */
  async handle(payload) {
    const { message } = payload;

    if (!message) {
      throw new Error('Message is required');
    }

    return await this.feed.postMessage(message);
  }
}

module.exports = PostMessageCommand;