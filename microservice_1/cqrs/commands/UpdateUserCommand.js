const UserInfo = require('../../processor/userInfo');

/**
 * Command Handler: Update User
 * Handles updating an existing user
 */
class UpdateUserCommand {
  constructor() {
    this.userInfo = new UserInfo();
  }

  /**
   * Handle the update user command
   * @param {Object} payload - Command payload containing user id and data
   * @returns {Promise<Object>} Updated user object
   */
  async handle(payload) {
    const { id, name, email } = payload;

    if (!id) {
      throw new Error('User ID is required');
    }

    if (!name || !email) {
      throw new Error('Name and email are required');
    }

    return await this.userInfo.updateUser(id, name, email);
  }
}

module.exports = UpdateUserCommand;