/**
 * Locking Module Index
 * 
 * This module provides three types of locking mechanisms:
 * 
 * 1. DistributedLock - For distributed systems using Redis
 *    - Use when multiple servers need to coordinate access to shared resources
 *    - Ideal for microservices architecture
 *    - Uses Redis SET NX PX for atomic lock acquisition
 * 
 * 2. OptimisticLock - For conflict detection without actual locking
 *    - Use when conflicts are rare
 *    - Better performance under low contention
 *    - Uses version numbers to detect conflicts
 * 
 * 3. PessimisticLock - For proactive locking
 *    - Use when conflicts are frequent
 *    - Locks resources before modification
 *    - Uses SELECT FOR UPDATE (PostgreSQL) or Redis locks
 */

const DistributedLock = require('./DistributedLock');
const OptimisticLock = require('./OptimisticLock');
const PessimisticLock = require('./PessimisticLock');

module.exports = {
  DistributedLock,
  OptimisticLock,
  PessimisticLock,
  
  // Factory functions for convenience
  createDistributedLock: (options = {}) => new DistributedLock(options),
  createOptimisticLock: (options = {}) => new OptimisticLock(options),
  createPessimisticLock: (options = {}) => new PessimisticLock(options)
};