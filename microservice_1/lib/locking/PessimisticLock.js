/**
 * Pessimistic Locking Implementation
 * 
 * Pessimistic locking assumes conflicts will happen and locks resources proactively.
 * It uses database-level locks (SELECT FOR UPDATE) to prevent concurrent access.
 * 
 * Features:
 * - Row-level locking with SELECT FOR UPDATE
 * - NOWAIT option for immediate failure if locked
 * - SKIP LOCKED option for queue-like processing
 * - Transaction-based locking
 * - Support for both PostgreSQL and Redis (using RedLock algorithm)
 */

const { pool } = require('../../config/database');
const Redis = require('../redis');

class PessimisticLock {
  /**
   * Create a pessimistic lock instance
   * @param {Object} options - Lock options
   * @param {string} options.backend - Backend to use: 'postgres' or 'redis' (default: 'postgres')
   * @param {number} options.lockTimeout - Lock timeout in milliseconds (default: 30000)
   */
  constructor(options = {}) {
    this.backend = options.backend || 'postgres';
    this.lockTimeout = options.lockTimeout || 30000;
    this.redis = Redis;
    this.pool = pool;
  }

  // ==================== PostgreSQL Pessimistic Locking ====================

  /**
   * Acquire a row-level lock on a specific record
   * Uses SELECT FOR UPDATE to lock the row
   * @param {string} table - Table name
   * @param {string} idColumn - ID column name
   * @param {any} id - Record ID
   * @param {Object} options - Lock options
   * @returns {Promise<Object>} Lock result with locked row data
   */
  async lockRow(table, idColumn, id, options = {}) {
    const client = await this.pool.connect();
    
    try {
      // Start transaction
      await client.query('BEGIN');
      
      // Set lock timeout
      const timeout = options.timeout || this.lockTimeout;
      await client.query(`SET LOCAL lock_timeout = ${timeout}`);
      
      // Build the lock query
      let query = `SELECT * FROM ${table} WHERE ${idColumn} = $1`;
      
      if (options.nowait) {
        // Fail immediately if row is locked
        query += ' FOR UPDATE NOWAIT';
      } else if (options.skipLocked) {
        // Skip locked rows (useful for queue processing)
        query += ' FOR UPDATE SKIP LOCKED';
      } else {
        // Wait for lock (default behavior)
        query += ' FOR UPDATE';
      }
      
      const result = await client.query(query, [id]);
      
      if (result.rows.length === 0) {
        await client.query('ROLLBACK');
        return {
          locked: false,
          notFound: true,
          message: 'Record not found'
        };
      }
      
      return {
        locked: true,
        data: result.rows[0],
        client, // Return client for transaction control
        release: async () => {
          try {
            await client.query('COMMIT');
          } finally {
            client.release();
          }
        },
        rollback: async () => {
          try {
            await client.query('ROLLBACK');
          } finally {
            client.release();
          }
        }
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      
      if (error.code === '55P03') {
        // Lock not available
        return {
          locked: false,
          timeout: true,
          message: 'Lock not available within timeout'
        };
      }
      
      throw error;
    }
  }

  /**
   * Lock multiple rows in a table
   * @param {string} table - Table name
   * @param {string} idColumn - ID column name
   * @param {Array} ids - Array of record IDs
   * @param {Object} options - Lock options
   * @returns {Promise<Object>} Lock result with locked rows
   */
  async lockRows(table, idColumn, ids, options = {}) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error('IDs must be a non-empty array');
    }
    
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const timeout = options.timeout || this.lockTimeout;
      await client.query(`SET LOCAL lock_timeout = ${timeout}`);
      
      const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
      let query = `SELECT * FROM ${table} WHERE ${idColumn} IN (${placeholders})`;
      
      if (options.nowait) {
        query += ' FOR UPDATE NOWAIT';
      } else if (options.skipLocked) {
        query += ' FOR UPDATE SKIP LOCKED';
      } else {
        query += ' FOR UPDATE';
      }
      
      const result = await client.query(query, ids);
      
      return {
        locked: true,
        rows: result.rows,
        lockedCount: result.rows.length,
        requestedCount: ids.length,
        client,
        release: async () => {
          try {
            await client.query('COMMIT');
          } finally {
            client.release();
          }
        },
        rollback: async () => {
          try {
            await client.query('ROLLBACK');
          } finally {
            client.release();
          }
        }
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      
      if (error.code === '55P03') {
        return {
          locked: false,
          timeout: true,
          message: 'Lock not available within timeout'
        };
      }
      
      throw error;
    }
  }

  /**
   * Lock rows matching a condition
   * @param {string} table - Table name
   * @param {string} whereClause - WHERE condition
   * @param {Array} params - Query parameters
   * @param {Object} options - Lock options
   * @returns {Promise<Object>} Lock result
   */
  async lockWhere(table, whereClause, params = [], options = {}) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const timeout = options.timeout || this.lockTimeout;
      await client.query(`SET LOCAL lock_timeout = ${timeout}`);
      
      let query = `SELECT * FROM ${table} WHERE ${whereClause}`;
      
      if (options.nowait) {
        query += ' FOR UPDATE NOWAIT';
      } else if (options.skipLocked) {
        query += ' FOR UPDATE SKIP LOCKED';
      } else {
        query += ' FOR UPDATE';
      }
      
      const result = await client.query(query, params);
      
      return {
        locked: true,
        rows: result.rows,
        client,
        release: async () => {
          try {
            await client.query('COMMIT');
          } finally {
            client.release();
          }
        },
        rollback: async () => {
          try {
            await client.query('ROLLBACK');
          } finally {
            client.release();
          }
        }
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      
      if (error.code === '55P03') {
        return {
          locked: false,
          timeout: true,
          message: 'Lock not available within timeout'
        };
      }
      
      throw error;
    }
  }

  /**
   * Execute a function with a locked row
   * @param {string} table - Table name
   * @param {string} idColumn - ID column name
   * @param {any} id - Record ID
   * @param {Function} fn - Function to execute with locked row
   * @param {Object} options - Lock options
   * @returns {Promise<any>} Function result
   */
  async withLockedRow(table, idColumn, id, fn, options = {}) {
    const lock = await this.lockRow(table, idColumn, id, options);
    
    if (!lock.locked) {
      throw new Error(`Failed to acquire lock: ${lock.message}`);
    }
    
    try {
      const result = await fn(lock.data, lock.client);
      await lock.release();
      return result;
    } catch (error) {
      await lock.rollback();
      throw error;
    }
  }

  /**
   * Advisory lock (application-level lock in PostgreSQL)
   * These are not tied to any table row
   * @param {number|string} key - Lock key (will be hashed if string)
   * @param {Object} options - Lock options
   * @returns {Promise<Object>} Lock result
   */
  async advisoryLock(key, options = {}) {
    const client = await this.pool.connect();
    
    try {
      // Convert string key to bigint hash
      let lockKey;
      if (typeof key === 'string') {
        // Simple hash function for string keys
        let hash = 0;
        for (let i = 0; i < key.length; i++) {
          const char = key.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash;
        }
        lockKey = Math.abs(hash);
      } else {
        lockKey = key;
      }
      
      const timeout = options.timeout || this.lockTimeout;
      await client.query(`SET LOCAL lock_timeout = ${timeout}`);
      
      let query;
      if (options.session) {
        // Session-level lock (held until session ends or released)
        query = `SELECT pg_advisory_lock(${lockKey})`;
      } else if (options.nowait) {
        // Try to acquire without waiting
        query = `SELECT pg_try_advisory_lock(${lockKey}) as acquired`;
      } else {
        // Transaction-level lock (released on commit/rollback)
        query = `SELECT pg_advisory_xact_lock(${lockKey})`;
      }
      
      const result = await client.query(query);
      
      const acquired = options.nowait ? result.rows[0].acquired : true;
      
      if (!acquired) {
        client.release();
        return {
          locked: false,
          message: 'Advisory lock not available'
        };
      }
      
      return {
        locked: true,
        key: lockKey,
        client,
        release: async () => {
          try {
            if (options.session) {
              await client.query(`SELECT pg_advisory_unlock(${lockKey})`);
            }
            await client.query('COMMIT');
          } finally {
            client.release();
          }
        }
      };
      
    } catch (error) {
      client.release();
      throw error;
    }
  }

  // ==================== Redis Pessimistic Locking ====================

  /**
   * Acquire a Redis-based pessimistic lock
   * Uses SET NX PX for atomic lock acquisition
   * @param {string} resource - Resource identifier
   * @param {Object} options - Lock options
   * @returns {Promise<Object>} Lock result
   */
  async acquireRedisLock(resource, options = {}) {
    const ttl = options.ttl || this.lockTimeout;
    const lockId = `${process.pid}:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`;
    const key = `plock:${resource}`;
    
    const result = await this.redis.client.set(key, lockId, {
      NX: true,
      PX: ttl
    });
    
    if (result === 'OK') {
      return {
        locked: true,
        lockId,
        resource,
        key,
        ttl,
        release: async () => {
          // Only release if we own the lock
          const script = `
            if redis.call("get", KEYS[1]) == ARGV[1] then
              return redis.call("del", KEYS[1])
            else
              return 0
            end
          `;
          await this.redis.client.eval(script, {
            keys: [key],
            arguments: [lockId]
          });
        }
      };
    }
    
    return {
      locked: false,
      message: 'Resource is already locked'
    };
  }

  /**
   * Execute a function with a Redis lock
   * @param {string} resource - Resource identifier
   * @param {Function} fn - Function to execute
   * @param {Object} options - Lock options
   * @returns {Promise<any>} Function result
   */
  async withRedisLock(resource, fn, options = {}) {
    const lock = await this.acquireRedisLock(resource, options);
    
    if (!lock.locked) {
      throw new Error(`Failed to acquire lock for resource: ${resource}`);
    }
    
    try {
      return await fn(lock);
    } finally {
      await lock.release();
    }
  }

  // ==================== Queue Processing with SKIP LOCKED ====================

  /**
   * Process items from a queue table with SKIP LOCKED
   * This is ideal for job queues where multiple workers compete for items
   * @param {string} table - Queue table name
   * @param {Object} options - Processing options
   * @returns {Promise<Object>} Processing result
   */
  async processQueueItem(table, options = {}) {
    const {
      idColumn = 'id',
      statusColumn = 'status',
      pendingStatus = 'pending',
      processingStatus = 'processing',
      limit = 1,
      processor = null
    } = options;
    
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Select and lock items with SKIP LOCKED
      const query = `
        SELECT * FROM ${table}
        WHERE ${statusColumn} = $1
        ORDER BY ${idColumn}
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `;
      
      const result = await client.query(query, [pendingStatus]);
      
      if (result.rows.length === 0) {
        await client.query('COMMIT');
        client.release();
        return {
          processed: false,
          message: 'No items available'
        };
      }
      
      const items = result.rows;
      const itemIds = items.map(item => item[idColumn]);
      
      // Mark items as processing
      const updateQuery = `
        UPDATE ${table}
        SET ${statusColumn} = $1
        WHERE ${idColumn} = ANY($2)
      `;
      await client.query(updateQuery, [processingStatus, itemIds]);
      
      // Commit to release locks but keep items marked as processing
      await client.query('COMMIT');
      client.release();
      
      // Process items outside transaction
      let results = [];
      if (processor) {
        for (const item of items) {
          try {
            const processResult = await processor(item);
            results.push({ item, success: true, result: processResult });
          } catch (error) {
            results.push({ item, success: false, error: error.message });
          }
        }
      }
      
      return {
        processed: true,
        count: items.length,
        items,
        results
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  /**
   * Update a locked row within a transaction
   * @param {Object} lock - Lock object from lockRow
   * @param {Object} updates - Fields to update
   * @returns {Promise<Object>} Updated row
   */
  async updateLocked(lock, updates) {
    if (!lock || !lock.client) {
      throw new Error('Invalid lock object');
    }
    
    const { data, client } = lock;
    const table = lock.table || options.table;
    
    if (!table) {
      throw new Error('Table name required');
    }
    
    const setClauses = [];
    const values = [];
    let paramIndex = 1;
    
    for (const [key, value] of Object.entries(updates)) {
      setClauses.push(`${key} = $${paramIndex}`);
      values.push(value);
      paramIndex++;
    }
    
    // Add WHERE clause parameter
    const idColumn = lock.idColumn || 'id';
    values.push(data[idColumn]);
    
    const query = `
      UPDATE ${table}
      SET ${setClauses.join(', ')}, updated_at = NOW()
      WHERE ${idColumn} = $${paramIndex}
      RETURNING *
    `;
    
    const result = await client.query(query, values);
    return result.rows[0];
  }
}

module.exports = PessimisticLock;