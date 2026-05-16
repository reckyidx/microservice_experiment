/**
 * Optimistic Locking Implementation
 * 
 * Optimistic locking doesn't actually lock resources. Instead, it uses version numbers
 * to detect conflicts. When updating, it checks if the version hasn't changed.
 * If it has, the update fails and the operation must be retried.
 * 
 * Features:
 * - Version-based conflict detection
 * - Supports both Redis and PostgreSQL backends
 * - Automatic retry mechanism
 * - Conflict resolution callbacks
 */

const Redis = require('../redis');
const { pool } = require('../../config/database');

class OptimisticLock {
  /**
   * Create an optimistic lock instance
   * @param {Object} options - Lock options
   * @param {string} options.backend - Backend to use: 'redis' or 'postgres' (default: 'redis')
   * @param {number} options.maxRetries - Maximum retry attempts (default: 3)
   */
  constructor(options = {}) {
    this.backend = options.backend || 'redis';
    this.maxRetries = options.maxRetries || 3;
    this.redis = Redis;
    this.pool = pool;
  }

  /**
   * Get the current version of a resource (Redis backend)
   * @param {string} key - Resource key
   * @returns {Promise<Object>} Object with version and data
   */
  async _getRedisVersion(key) {
    const data = await this.redis.get(key);
    if (data === null) {
      return { version: 0, data: null, exists: false };
    }
    
    try {
      const parsed = JSON.parse(data);
      return {
        version: parsed._version || 1,
        data: parsed._data,
        exists: true
      };
    } catch (e) {
      // Legacy data without version
      return { version: 1, data, exists: true };
    }
  }

  /**
   * Set a resource with version control (Redis backend)
   * Uses WATCH/MULTI/EXEC for atomic update
   * @param {string} key - Resource key
   * @param {any} data - Data to store
   * @param {number} expectedVersion - Expected current version
   * @returns {Promise<Object>} Update result
   */
  async _setRedisVersion(key, data, expectedVersion) {
    const client = this.redis.client;
    
    // Use Redis WATCH for optimistic locking
    // WATCH monitors a key for changes. If the key changes before EXEC,
    // the transaction will fail.
    
    try {
      // Start watching the key
      await client.watch(key);
      
      // Get current value
      const current = await client.get(key);
      
      let currentVersion = 0;
      let currentData = null;
      
      if (current) {
        try {
          const parsed = JSON.parse(current);
          currentVersion = parsed._version || 1;
          currentData = parsed._data;
        } catch (e) {
          currentVersion = 1;
          currentData = current;
        }
      }
      
      // Check version match
      if (currentVersion !== expectedVersion) {
        await client.unwatch();
        return {
          success: false,
          conflict: true,
          currentVersion,
          expectedVersion,
          message: 'Version conflict detected'
        };
      }
      
      // Prepare new version
      const newVersion = currentVersion + 1;
      const newData = JSON.stringify({
        _version: newVersion,
        _data: data,
        _updatedAt: Date.now()
      });
      
      // Execute atomic transaction
      const results = await client
        .multi()
        .set(key, newData)
        .exec();
      
      if (!results || results.length === 0) {
        return {
          success: false,
          conflict: true,
          message: 'Transaction aborted due to concurrent modification'
        };
      }
      
      return {
        success: true,
        version: newVersion,
        previousVersion: currentVersion,
        data
      };
      
    } catch (error) {
      await client.unwatch();
      throw error;
    }
  }

  /**
   * Get the current version of a resource (PostgreSQL backend)
   * @param {string} table - Table name
   * @param {string} idColumn - ID column name
   * @param {any} id - Resource ID
   * @returns {Promise<Object>} Object with version and data
   */
  async _getPostgresVersion(table, idColumn, id) {
    const query = `SELECT * FROM ${table} WHERE ${idColumn} = $1`;
    const result = await this.pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return { version: 0, data: null, exists: false };
    }
    
    const row = result.rows[0];
    return {
      version: row.version || 1,
      data: row,
      exists: true
    };
  }

  /**
   * Update a resource with version check (PostgreSQL backend)
   * @param {string} table - Table name
   * @param {string} idColumn - ID column name
   * @param {any} id - Resource ID
   * @param {Object} updates - Fields to update
   * @param {number} expectedVersion - Expected current version
   * @returns {Promise<Object>} Update result
   */
  async _updatePostgresVersion(table, idColumn, id, updates, expectedVersion) {
    // Build UPDATE query with version check
    const setClauses = [];
    const values = [expectedVersion, id];
    let paramIndex = 3;
    
    for (const [key, value] of Object.entries(updates)) {
      setClauses.push(`${key} = $${paramIndex}`);
      values.push(value);
      paramIndex++;
    }
    
    // Increment version in the update
    setClauses.push('version = version + 1');
    
    const query = `
      UPDATE ${table}
      SET ${setClauses.join(', ')}
      WHERE ${idColumn} = $2 AND version = $1
      RETURNING *
    `;
    
    const result = await this.pool.query(query, values);
    
    if (result.rows.length === 0) {
      // Check if the record exists at all
      const checkQuery = `SELECT version FROM ${table} WHERE ${idColumn} = $1`;
      const checkResult = await this.pool.query(checkQuery, [id]);
      
      if (checkResult.rows.length === 0) {
        return {
          success: false,
          notFound: true,
          message: 'Record not found'
        };
      }
      
      return {
        success: false,
        conflict: true,
        currentVersion: checkResult.rows[0].version,
        expectedVersion,
        message: 'Version conflict detected'
      };
    }
    
    return {
      success: true,
      version: result.rows[0].version,
      previousVersion: expectedVersion,
      data: result.rows[0]
    };
  }

  /**
   * Get the current version of a resource
   * @param {string} key - Resource key or ID
   * @param {Object} options - Additional options for PostgreSQL
   * @returns {Promise<Object>} Object with version and data
   */
  async getVersion(key, options = {}) {
    if (this.backend === 'postgres') {
      return this._getPostgresVersion(
        options.table,
        options.idColumn || 'id',
        key
      );
    }
    return this._getRedisVersion(key);
  }

  /**
   * Update a resource with optimistic locking
   * @param {string} key - Resource key or ID
   * @param {any} data - New data
   * @param {number} expectedVersion - Expected current version
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Update result
   */
  async update(key, data, expectedVersion, options = {}) {
    if (this.backend === 'postgres') {
      return this._updatePostgresVersion(
        options.table,
        options.idColumn || 'id',
        key,
        data,
        expectedVersion
      );
    }
    return this._setRedisVersion(key, data, expectedVersion);
  }

  /**
   * Execute a function with optimistic locking and automatic retry
   * @param {string} key - Resource key
   * @param {Function} updateFn - Function that receives current data and returns new data
   * @param {Object} options - Options
   * @returns {Promise<Object>} Result of the operation
   */
  async withOptimisticLock(key, updateFn, options = {}) {
    const maxRetries = options.maxRetries || this.maxRetries;
    let attempts = 0;
    
    while (attempts < maxRetries) {
      attempts++;
      
      // Get current version
      const current = await this.getVersion(key, options);
      
      if (!current.exists) {
        // Resource doesn't exist, create it
        const initialData = await updateFn(null);
        const createResult = await this.update(key, initialData, 0, options);
        
        if (createResult.success) {
          return {
            success: true,
            attempts,
            ...createResult
          };
        }
        
        // Someone else created it, retry
        continue;
      }
      
      // Apply update function to get new data
      const newData = await updateFn(current.data);
      
      // Try to update with version check
      const result = await this.update(key, newData, current.version, options);
      
      if (result.success) {
        return {
          ...result,
          attempts
        };
      }
      
      if (result.notFound) {
        return {
          success: false,
          notFound: true,
          attempts,
          message: 'Resource not found'
        };
      }
      
      // Version conflict, retry
      if (options.onConflict) {
        const shouldRetry = await options.onConflict({
          attempt: attempts,
          currentVersion: result.currentVersion,
          expectedVersion: result.expectedVersion
        });
        
        if (!shouldRetry) {
          return {
            success: false,
            cancelled: true,
            attempts,
            message: 'Conflict resolution cancelled'
          };
        }
      }
      
      // Add small delay before retry to avoid thundering herd
      if (options.retryDelay) {
        await this._sleep(options.retryDelay);
      }
    }
    
    return {
      success: false,
      exhausted: true,
      attempts,
      message: `Failed after ${maxRetries} attempts due to conflicts`
    };
  }

  /**
   * Create a new resource with initial version
   * @param {string} key - Resource key
   * @param {any} data - Initial data
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Creation result
   */
  async create(key, data, options = {}) {
    if (this.backend === 'redis') {
      const newData = JSON.stringify({
        _version: 1,
        _data: data,
        _createdAt: Date.now()
      });
      
      // Use NX to only create if not exists
      const result = await this.redis.client.set(key, newData, { NX: true });
      
      if (result === 'OK') {
        return {
          success: true,
          version: 1,
          data
        };
      }
      
      return {
        success: false,
        conflict: true,
        message: 'Resource already exists'
      };
    }
    
    // For PostgreSQL, assume the insert will handle version
    // This would need to be customized based on your schema
    throw new Error('PostgreSQL create requires custom implementation');
  }

  /**
   * Delete a resource with version check
   * @param {string} key - Resource key
   * @param {number} expectedVersion - Expected current version
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Deletion result
   */
  async delete(key, expectedVersion, options = {}) {
    if (this.backend === 'redis') {
      // Use WATCH for atomic delete with version check
      const client = this.redis.client;
      
      await client.watch(key);
      
      const current = await client.get(key);
      
      if (!current) {
        await client.unwatch();
        return {
          success: false,
          notFound: true,
          message: 'Resource not found'
        };
      }
      
      let currentVersion;
      try {
        const parsed = JSON.parse(current);
        currentVersion = parsed._version || 1;
      } catch (e) {
        currentVersion = 1;
      }
      
      if (currentVersion !== expectedVersion) {
        await client.unwatch();
        return {
          success: false,
          conflict: true,
          currentVersion,
          expectedVersion,
          message: 'Version conflict detected'
        };
      }
      
      const results = await client.multi().del(key).exec();
      
      if (!results || results.length === 0) {
        return {
          success: false,
          conflict: true,
          message: 'Delete aborted due to concurrent modification'
        };
      }
      
      return {
        success: true,
        deletedVersion: expectedVersion
      };
    }
    
    // PostgreSQL delete with version check
    const query = `
      DELETE FROM ${options.table}
      WHERE ${options.idColumn || 'id'} = $1 AND version = $2
      RETURNING *
    `;
    
    const result = await this.pool.query(query, [key, expectedVersion]);
    
    if (result.rows.length === 0) {
      return {
        success: false,
        notFound: true,
        message: 'Resource not found or version mismatch'
      };
    }
    
    return {
      success: true,
      deletedVersion: expectedVersion,
      data: result.rows[0]
    };
  }

  /**
   * Sleep helper
   * @param {number} ms - Milliseconds to sleep
   */
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = OptimisticLock;