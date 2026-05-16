const UserInfo = require('../../processor/userInfo');

/**
 * Command Handler: Delete User
 * Handles deleting an existing user
 */
class DeleteUserCommand {
  constructor() {
    this.userInfo = new UserInfo();
  }

  /**
   * Handle the delete user command
   * @param {Object} payload - Command payload containing user id
   * @returns {Promise<Object>} Deleted user object
   */
  async handle(payload) {
    const { id } = payload;

    if (!id) {
      throw new Error('User ID is required');
    }

    return await this.userInfo.deleteUser(id);
  }
}

module.exports = DeleteUserCommand;