/**
 * Distributed Lock Implementation using Redis
 * 
 * This implements a distributed lock using Redis SET with NX and PX options.
 * It provides mutual exclusion across multiple processes/servers.
 * 
 * Features:
 * - Atomic lock acquisition with SET NX PX
 * - Automatic lock expiration (prevents deadlocks)
 * - Lock renewal/extension
 * - Safe lock release with Lua script (prevents releasing other's locks)
 */

const Redis = require('../redis');
const { v4: uuidv4 } = require('crypto');

class DistributedLock {
  /**
   * Create a distributed lock instance
   * @param {Object} options - Lock options
   * @param {number} options.defaultTTL - Default time-to-live in milliseconds (default: 10000)
   * @param {number} options.retryDelay - Delay between retry attempts in ms (default: 100)
   * @param {number} options.maxRetries - Maximum retry attempts (default: 50)
   */
  constructor(options = {}) {
    this.defaultTTL = options.defaultTTL || 10000;
    this.retryDelay = options.retryDelay || 100;
    this.maxRetries = options.maxRetries || 50;
    this.redis = Redis;
    
    // Lua script for safe lock release
    // Only releases the lock if the value matches (prevents releasing other's lock)
    this.releaseScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    // Lua script for lock extension
    // Only extends if the value matches
    this.extendScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("pexpire", KEYS[1], ARGV[2])
      else
        return 0
      end
    `;
  }

  /**
   * Generate a unique lock identifier
   * @returns {string} Unique identifier
   */
  _generateLockId() {
    return `${process.pid}:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Acquire a distributed lock
   * @param {string} resource - Resource identifier to lock
   * @param {number} ttl - Time-to-live in milliseconds (optional)
   * @returns {Promise<Object>} Lock acquisition result
   */
  async acquire(resource, ttl = this.defaultTTL) {
    const lockId = this._generateLockId();
    const key = `lock:${resource}`;
    
    // SET key value NX PX ttl
    // NX - Only set if not exists
    // PX - Set expiration in milliseconds
    const result = await this.redis.client.set(key, lockId, {
      NX: true,
      PX: ttl
    });

    if (result === 'OK') {
      return {
        acquired: true,
        lockId,
        resource,
        key,
        ttl,
        acquiredAt: Date.now()
      };
    }

    return {
      acquired: false,
      lockId: null,
      resource,
      key,
      ttl: null,
      acquiredAt: null
    };
  }

  /**
   * Try to acquire a lock with retries
   * @param {string} resource - Resource identifier to lock
   * @param {Object} options - Options
   * @param {number} options.ttl - Time-to-live in milliseconds
   * @param {number} options.timeout - Total timeout in milliseconds
   * @param {number} options.retryDelay - Delay between retries
   * @returns {Promise<Object>} Lock acquisition result
   */
  async acquireWithRetry(resource, options = {}) {
    const ttl = options.ttl || this.defaultTTL;
    const timeout = options.timeout || 5000;
    const retryDelay = options.retryDelay || this.retryDelay;
    
    const startTime = Date.now();
    let attempts = 0;

    while (Date.now() - startTime < timeout) {
      const result = await this.acquire(resource, ttl);
      
      if (result.acquired) {
        return {
          ...result,
          attempts: attempts + 1
        };
      }

      attempts++;
      await this._sleep(retryDelay);
    }

    return {
      acquired: false,
      lockId: null,
      resource,
      attempts,
      timedOut: true
    };
  }

  /**
   * Release a distributed lock
   * @param {Object} lock - Lock object from acquire()
   * @returns {Promise<boolean>} Whether the lock was released
   */
  async release(lock) {
    if (!lock || !lock.lockId) {
      throw new Error('Invalid lock object');
    }

    // Use Lua script for atomic release
    const result = await this.redis.client.eval(
      this.releaseScript,
      {
        keys: [lock.key],
        arguments: [lock.lockId]
      }
    );

    return result === 1;
  }

  /**
   * Extend a lock's TTL
   * @param {Object} lock - Lock object from acquire()
   * @param {number} ttl - New time-to-live in milliseconds
   * @returns {Promise<boolean>} Whether the lock was extended
   */
  async extend(lock, ttl = this.defaultTTL) {
    if (!lock || !lock.lockId) {
      throw new Error('Invalid lock object');
    }

    const result = await this.redis.client.eval(
      this.extendScript,
      {
        keys: [lock.key],
        arguments: [lock.lockId, ttl.toString()]
      }
    );

    return result === 1;
  }

  /**
   * Check if a resource is locked
   * @param {string} resource - Resource identifier
   * @returns {Promise<boolean>} Whether the resource is locked
   */
  async isLocked(resource) {
    const key = `lock:${resource}`;
    const result = await this.redis.get(key);
    return result !== null;
  }

  /**
   * Execute a function with a distributed lock
   * Automatically acquires and releases the lock
   * @param {string} resource - Resource identifier
   * @param {Function} fn - Function to execute
   * @param {Object} options - Lock options
   * @returns {Promise<any>} Function result
   */
  async withLock(resource, fn, options = {}) {
    const lock = await this.acquireWithRetry(resource, options);
    
    if (!lock.acquired) {
      throw new Error(`Failed to acquire lock for resource: ${resource}`);
    }

    try {
      return await fn(lock);
    } finally {
      await this.release(lock);
    }
  }

  /**
   * Sleep helper
   * @param {number} ms - Milliseconds to sleep
   */
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = DistributedLock;