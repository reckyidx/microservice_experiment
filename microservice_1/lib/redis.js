const { createClient } = require('redis');

class Redis {
  constructor() {
    this.client = null;
    this.started = false;
  }

  // wrapper: high-level API (preferred for application logic)
  async set(key, value) {
    if (!this.client) throw new Error('Redis not started');
    return this.client.set(key, value);
  }

  async get(key) {
    if (!this.client) throw new Error('Redis not started');
    return this.client.get(key);
  }

  async del(key) {
    if (!this.client) throw new Error('Redis not started');
    return this.client.del(key);
  }

  async rPush(key) {
    if (!this.client) throw new Error('Redis not started');
    return this.client.rPush(key);
  }


  eventHandlers() {
    if (this.started) return; // avoid adding handlers multiple times
    this.started = true;

    this.client.on('error', (err) => {
      console.error('Redis Client Error', err);
    });
  }


  // start and await connection so callers can rely on readiness
  async start() {
    try {
      if (this.client && this.client.isOpen) return; // already started

      this.client = createClient({
        url: 'redis://localhost:6379/7'
      });
      await this.client.connect();
      this.eventHandlers();
    } catch (error) {
      console.error('Failed to create Redis client:', error);
      throw error;
    }
  }

  // disconnect redis client (used for graceful shutdown)
  async stop() {
    try {
      if (this.client && this.client.isOpen) {
        await this.client.quit();
      }
    } catch (err) {
      console.error('Error while stopping Redis client', err);
    } finally {
      this.started = false;
      this.client = null;
    }
  }
}

module.exports = new Redis();