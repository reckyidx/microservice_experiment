const Campaign = require('../../processor/campaign');

/**
 * Command Handler: Add Message
 * Handles adding a message to a campaign
 */
class AddMessageCommand {
  constructor() {
    this.campaign = new Campaign();
  }

  /**
   * Handle the add message command
   * @param {Object} payload - Command payload containing message data
   * @returns {Promise<Object>} Result of message addition
   */
  async handle(payload) {
    if (!payload) {
      throw new Error('Message data is required');
    }

    return await this.campaign.add(payload);
  }
}

module.exports = AddMessageCommand;