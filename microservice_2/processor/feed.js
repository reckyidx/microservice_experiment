const db = require('../config/database');


class Feed {
  constructor() {
  }

  async postMessage(message) {
    try {
      const result = await db.query(
        `INSERT INTO feed (message) values ($1) returning *`, [message]
      )
      console.log(`message inserted`)
      return result?.rows[0];
    } catch (error) {
      console.error('Error inserting feed:', error);
      throw error;
    }
  }
}

module.exports = Feed;