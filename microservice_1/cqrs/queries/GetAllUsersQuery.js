const UserInfo = require('../../processor/userInfo');

/**
 * Query Handler: Get All Users
 * Handles querying all users
 */
class GetAllUsersQuery {
  constructor() {
    this.userInfo = new UserInfo();
  }

  /**
   * Handle the get all users query
   * @param {Object} payload - Query payload (empty for this query)
   * @returns {Promise<Array>} Array of users
   */
  async handle(payload) {
    return await this.userInfo.getAllUsers();
  }
}

module.exports = GetAllUsersQuery;