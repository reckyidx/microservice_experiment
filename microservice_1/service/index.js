const UserInfo = require('../processor/userInfo');
const Campaign = require('../processor/campaign');
const CampaignPublish = require('../worker/campaign-publish');

class Service {
  constructor() {
    this.userInfo = new UserInfo();
    this.campaign = new Campaign();
    this.campaignPublish = new CampaignPublish();
  }

  async getUserInfo() {
    return await this.userInfo.getAllUsers();
  }

  async getUserById(id) {
    if (!id) {
      throw new Error('User ID is required');
    }
    return await this.userInfo.getUserById(id);
  }

  async createUser(userData) {
    const { name, email } = userData;

    if (!name || !email) {
      throw new Error('Name and email are required');
    }

    return await this.userInfo.createUser(name, email);
  }

  async updateUser(id, userData) {
    if (!id) {
      throw new Error('User ID is required');
    }

    const { name, email } = userData;

    if (!name || !email) {
      throw new Error('Name and email are required');
    }

    return await this.userInfo.updateUser(id, name, email);
  }

  async deleteUser(id) {
    if (!id) {
      throw new Error('User ID is required');
    }
    return await this.userInfo.deleteUser(id);
  }

  async addMessage(messageData) {
    if (!messageData) {
      throw new Error('Message data is required');
    }
    return await this.campaign.add(messageData);
  }

  async getMessages() {
    return await this.campaign.getList();
  }

  async publish() {
    return await this.campaignPublish.do();
  }

  validateUser(payload) {
    const { username, password } = payload;
    // Simple validation - in production, verify against database with hashed passwords
    if (username === 'madhan' && password === 'raj') {
      return { id: 1, username: 'madhan' };
    }
    return null;
  }
}

module.exports = Service;
