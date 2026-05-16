const Feed = require('../processor/feed')

class Service {
  constructor() {
    this.feed = new Feed();
  }

  async postMessage(message) {
    try {
      return await this.feed.postMessage(message);
    } catch (error) {
      console.error('getUserInfo failed:', error);
      throw error;
    }
  }
}

module.exports = Service;
