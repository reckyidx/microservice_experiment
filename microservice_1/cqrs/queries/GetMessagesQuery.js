const Campaign = require('../../processor/campaign');

/**
 * Query Handler: Get Messages
 * Handles querying all campaign messages
 */
class GetMessagesQuery {
  constructor() {
    this.campaign = new Campaign();
  }

  /**
   * Handle the get messages query
   * @param {Object} payload - Query payload (empty for this query)
   * @returns {Promise<Array>} Array of messages
   */
  async handle(payload) {
    return await this.campaign.getList();
  }
}

module.exports = GetMessagesQuery;