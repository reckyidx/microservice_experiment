const UserInfo = require('../../processor/userInfo');

/**
 * Command Handler: Create User
 * Handles the creation of a new user
 */
class CreateUserCommand {
  constructor() {
    this.userInfo = new UserInfo();
  }

  /**
   * Handle the create user command
   * @param {Object} payload - Command payload containing user data
   * @returns {Promise<Object>} Created user object
   */
  async handle(payload) {
    const { name, email } = payload;

    if (!name || !email) {
      throw new Error('Name and email are required');
    }

    return await this.userInfo.createUser(name, email);
  }
}

module.exports = CreateUserCommand;