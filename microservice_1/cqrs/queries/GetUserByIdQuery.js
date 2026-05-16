const UserInfo = require('../../processor/userInfo');

/**
 * Query Handler: Get User By ID
 * Handles querying a user by their ID
 */
class GetUserByIdQuery {
  constructor() {
    this.userInfo = new UserInfo();
  }

  /**
   * Handle the get user by ID query
   * @param {Object} payload - Query payload containing user id
   * @returns {Promise<Object>} User object
   */
  async handle(payload) {
    const { id } = payload;

    if (!id) {
      throw new Error('User ID is required');
    }

    return await this.userInfo.getUserById(id);
  }
}

module.exports = GetUserByIdQuery;