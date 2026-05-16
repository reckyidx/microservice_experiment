/**
 * Locking Mechanisms Test Examples
 * 
 * This file demonstrates how to use the three locking implementations:
 * 1. DistributedLock - Redis-based distributed locking
 * 2. OptimisticLock - Version-based conflict detection
 * 3. PessimisticLock - Database-level row locking
 */

const {
  DistributedLock,
  OptimisticLock,
  PessimisticLock
} = require('../lib/locking');
const Redis = require('../lib/redis');

// ============================================================
// DISTRIBUTED LOCKING EXAMPLES
// ============================================================

/**
 * Example 1: Basic Distributed Lock
 * Acquire and release a distributed lock using Redis
 */
async function testBasicDistributedLock() {
  console.log('=== Example 1: Basic Distributed Lock ===\n');

  const lock = new DistributedLock({ defaultTTL: 5000 });
  
  try {
    await Redis.start();
    console.log('✅ Redis connected\n');
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    return;
  }

  const resource = 'user:123:profile';

  // Acquire lock
  console.log('Acquiring lock for resource:', resource);
  const lockResult = await lock.acquire(resource);
  
  if (lockResult.acquired) {
    console.log('✅ Lock acquired successfully');
    console.log('  Lock ID:', lockResult.lockId);
    console.log('  TTL:', lockResult.ttl, 'ms\n');

    // Simulate some work
    console.log('Performing work...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('Work completed\n');

    // Release lock
    const released = await lock.release(lockResult);
    console.log(released ? '✅ Lock released successfully' : '❌ Failed to release lock');
  } else {
    console.log('❌ Failed to acquire lock');
  }

  console.log('');
}

/**
 * Example 2: Distributed Lock with Retry
 * Try to acquire lock with timeout and retry logic
 */
async function testDistributedLockWithRetry() {
  console.log('=== Example 2: Distributed Lock with Retry ===\n');

  const lock = new DistributedLock();
  const resource = 'order:456:payment';

  console.log('Attempting to acquire lock with retry...');
  console.log('Resource:', resource);
  console.log('Timeout: 3000ms\n');

  const lockResult = await lock.acquireWithRetry(resource, {
    ttl: 5000,
    timeout: 3000,
    retryDelay: 200
  });

  if (lockResult.acquired) {
    console.log('✅ Lock acquired after', lockResult.attempts, 'attempt(s)');
    console.log('  Lock ID:', lockResult.lockId, '\n');

    // Release the lock
    await lock.release(lockResult);
    console.log('✅ Lock released');
  } else {
    console.log('❌ Failed to acquire lock after', lockResult.attempts, 'attempt(s)');
    if (lockResult.timedOut) {
      console.log('  Reason: Timed out');
    }
  }

  console.log('');
}

/**
 * Example 3: Execute Function with Lock
 * Automatically acquire lock, execute function, and release
 */
async function testWithLock() {
  console.log('=== Example 3: Execute Function with Lock ===\n');

  const lock = new DistributedLock();
  const resource = 'inventory:product:789';

  try {
    const result = await lock.withLock(
      resource,
      async (lockInfo) => {
        console.log('Inside locked section');
        console.log('Lock info:', lockInfo.lockId, '\n');

        // Simulate critical section work
        await new Promise(resolve => setTimeout(resolve, 500));
        
        return { success: true, message: 'Inventory updated' };
      },
      { ttl: 3000, timeout: 2000 }
    );

    console.log('✅ Function result:', result);
  } catch (error) {
    console.log('❌ Error:', error.message);
  }

  console.log('');
}

/**
 * Example 4: Lock Extension
 * Extend a lock's TTL while holding it
 */
async function testLockExtension() {
  console.log('=== Example 4: Lock Extension ===\n');

  const lock = new DistributedLock();
  const resource = 'batch:job:001';

  const lockResult = await lock.acquire(resource, 2000);
  
  if (lockResult.acquired) {
    console.log('✅ Lock acquired with TTL:', lockResult.ttl, 'ms');

    // Simulate work taking longer than expected
    console.log('Work taking longer than expected...');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Extend the lock
    const extended = await lock.extend(lockResult, 3000);
    console.log(extended ? '✅ Lock extended by 3000ms' : '❌ Failed to extend lock');

    // Continue work
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('Work completed\n');

    await lock.release(lockResult);
    console.log('✅ Lock released');
  }

  console.log('');
}

// ============================================================
// OPTIMISTIC LOCKING EXAMPLES
// ============================================================

/**
 * Example 5: Basic Optimistic Lock
 * Update a resource with version checking
 */
async function testBasicOptimisticLock() {
  console.log('=== Example 5: Basic Optimistic Lock ===\n');

  const optLock = new OptimisticLock({ backend: 'redis' });

  try {
    await Redis.start();
    console.log('✅ Redis connected\n');
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    return;
  }

  const key = 'product:123:stock';

  // Create initial resource
  console.log('Creating initial resource...');
  const createResult = await optLock.create(key, { quantity: 100, name: 'Widget' });
  
  if (createResult.success) {
    console.log('✅ Resource created with version:', createResult.version, '\n');
  }

  // Get current version
  const current = await optLock.getVersion(key);
  console.log('Current version:', current.version);
  console.log('Current data:', current.data, '\n');

  // Update with correct version
  console.log('Updating with correct version...');
  const updateResult = await optLock.update(
    key,
    { quantity: 95, name: 'Widget' },
    current.version
  );

  if (updateResult.success) {
    console.log('✅ Update successful');
    console.log('  New version:', updateResult.version);
    console.log('  Previous version:', updateResult.previousVersion, '\n');
  }

  // Try to update with old version (conflict)
  console.log('Trying to update with old version (should fail)...');
  const conflictResult = await optLock.update(
    key,
    { quantity: 90, name: 'Widget' },
    1 // Old version
  );

  if (!conflictResult.success && conflictResult.conflict) {
    console.log('❌ Update failed: Version conflict detected');
    console.log('  Expected version:', conflictResult.expectedVersion);
    console.log('  Current version:', conflictResult.currentVersion, '\n');
  }

  // Cleanup
  await Redis.del(key);
  console.log('✅ Cleanup done\n');
}

/**
 * Example 6: Optimistic Lock with Auto-Retry
 * Automatically retry on conflicts
 */
async function testOptimisticLockWithRetry() {
  console.log('=== Example 6: Optimistic Lock with Auto-Retry ===\n');

  const optLock = new OptimisticLock({ maxRetries: 3 });
  const key = 'counter:visits';

  // Initialize counter
  await optLock.create(key, { count: 0 });
  console.log('Counter initialized\n');

  // Simulate concurrent updates with retry
  console.log('Performing update with auto-retry...');
  
  const result = await optLock.withOptimisticLock(
    key,
    async (currentData) => {
      // This function receives current data and returns new data
      const currentCount = currentData?.count || 0;
      console.log('  Current count:', currentCount);
      
      // Simulate some processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      return { count: currentCount + 1 };
    },
    {
      maxRetries: 5,
      retryDelay: 50,
      onConflict: async (info) => {
        console.log(`  Conflict detected (attempt ${info.attempt}), retrying...`);
        return true; // Continue retrying
      }
    }
  );

  if (result.success) {
    console.log('\n✅ Update successful after', result.attempts, 'attempt(s)');
    console.log('  New version:', result.version);
    console.log('  New data:', result.data);
  } else {
    console.log('❌ Update failed:', result.message);
  }

  // Cleanup
  await Redis.del(key);
  console.log('\n✅ Cleanup done\n');
}

/**
 * Example 7: Delete with Version Check
 * Delete a resource only if version matches
 */
async function testDeleteWithVersionCheck() {
  console.log('=== Example 7: Delete with Version Check ===\n');

  const optLock = new OptimisticLock();
  const key = 'temp:resource:abc';

  // Create and update
  await optLock.create(key, { temp: true });
  const v1 = await optLock.getVersion(key);
  
  await optLock.update(key, { temp: false }, v1.version);
  const v2 = await optLock.getVersion(key);
  
  console.log('Resource created and updated');
  console.log('Current version:', v2.version, '\n');

  // Try to delete with old version
  console.log('Trying to delete with old version...');
  const deleteFail = await optLock.delete(key, 1);
  
  if (!deleteFail.success) {
    console.log('❌ Delete failed:', deleteFail.message);
    if (deleteFail.conflict) {
      console.log('  Version conflict detected\n');
    }
  }

  // Delete with correct version
  console.log('Deleting with correct version...');
  const deleteResult = await optLock.delete(key, v2.version);
  
  if (deleteResult.success) {
    console.log('✅ Resource deleted successfully');
    console.log('  Deleted version:', deleteResult.deletedVersion, '\n');
  }
}

// ============================================================
// PESSIMISTIC LOCKING EXAMPLES
// ============================================================

/**
 * Example 8: Redis-based Pessimistic Lock
 * Use Redis for pessimistic locking
 */
async function testRedisPessimisticLock() {
  console.log('=== Example 8: Redis-based Pessimistic Lock ===\n');

  const pessLock = new PessimisticLock({ backend: 'redis' });

  try {
    await Redis.start();
    console.log('✅ Redis connected\n');
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    return;
  }

  const resource = 'account:transfer:001';

  // Acquire lock
  console.log('Acquiring pessimistic lock...');
  const lockResult = await pessLock.acquireRedisLock(resource, { ttl: 5000 });

  if (lockResult.locked) {
    console.log('✅ Lock acquired');
    console.log('  Lock ID:', lockResult.lockId);
    console.log('  TTL:', lockResult.ttl, 'ms\n');

    // Simulate critical section
    console.log('Performing critical operation...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('Critical operation completed\n');

    // Release lock
    await lockResult.release();
    console.log('✅ Lock released');
  } else {
    console.log('❌ Failed to acquire lock:', lockResult.message);
  }

  console.log('');
}

/**
 * Example 9: Execute Function with Redis Pessimistic Lock
 */
async function testWithRedisLock() {
  console.log('=== Example 9: Execute Function with Redis Lock ===\n');

  const pessLock = new PessimisticLock();

  try {
    const result = await pessLock.withRedisLock(
      'shared:resource',
      async (lock) => {
        console.log('Inside locked section');
        console.log('Lock ID:', lock.lockId, '\n');

        // Simulate work
        await new Promise(resolve => setTimeout(resolve, 500));

        return { processed: true, timestamp: Date.now() };
      },
      { ttl: 3000 }
    );

    console.log('✅ Result:', result);
  } catch (error) {
    console.log('❌ Error:', error.message);
  }

  console.log('');
}

/**
 * Example 10: PostgreSQL Row Locking (requires database)
 * This example shows how to use pessimistic locking with PostgreSQL
 */
async function testPostgreSQLRowLock() {
  console.log('=== Example 10: PostgreSQL Row Locking ===\n');
  console.log('Note: This example requires a PostgreSQL database with a sample table.\n');

  const pessLock = new PessimisticLock({ backend: 'postgres' });

  // Example code (would work with actual table):
  /*
  try {
    // Lock a specific row
    const lock = await pessLock.lockRow('users', 'id', 1, {
      timeout: 5000,
      nowait: false
    });

    if (lock.locked) {
      console.log('Row locked:', lock.data);

      // Update the locked row
      await lock.client.query(
        'UPDATE users SET balance = balance - 10 WHERE id = $1',
        [1]
      );

      // Commit and release
      await lock.release();
      console.log('Transaction committed');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
  */

  console.log('PostgreSQL row locking example (commented out):');
  console.log('  - lockRow(table, idColumn, id, options)');
  console.log('  - lockRows(table, idColumn, ids, options)');
  console.log('  - lockWhere(table, whereClause, params, options)');
  console.log('  - withLockedRow(table, idColumn, id, fn, options)');
  console.log('  - advisoryLock(key, options)');
  console.log('');
}

/**
 * Example 11: Queue Processing with SKIP LOCKED
 * Process items from a queue table without blocking
 */
async function testQueueProcessing() {
  console.log('=== Example 11: Queue Processing with SKIP LOCKED ===\n');
  console.log('Note: This example requires a PostgreSQL queue table.\n');

  const pessLock = new PessimisticLock();

  // Example code (would work with actual queue table):
  /*
  const result = await pessLock.processQueueItem('job_queue', {
    idColumn: 'id',
    statusColumn: 'status',
    pendingStatus: 'pending',
    processingStatus: 'processing',
    limit: 5,
    processor: async (item) => {
      console.log('Processing item:', item.id);
      // Do work...
      return { success: true };
    }
  });

  if (result.processed) {
    console.log('Processed', result.count, 'items');
  }
  */

  console.log('Queue processing example (commented out):');
  console.log('  - processQueueItem(table, options)');
  console.log('  - Uses FOR UPDATE SKIP LOCKED');
  console.log('  - Ideal for job queues with multiple workers');
  console.log('');
}

// ============================================================
// COMPARISON EXAMPLES
// ============================================================

/**
 * Example 12: Comparing Lock Types
 * Show when to use each type of lock
 */
async function testLockComparison() {
  console.log('=== Example 12: When to Use Each Lock Type ===\n');

  console.log('DISTRIBUTED LOCK (Redis-based):');
  console.log('  ✅ Multiple servers/instances');
  console.log('  ✅ Microservices architecture');
  console.log('  ✅ Leader election');
  console.log('  ✅ Rate limiting across services');
  console.log('  ✅ Scheduled job coordination');
  console.log('');

  console.log('OPTIMISTIC LOCK (Version-based):');
  console.log('  ✅ Low contention scenarios');
  console.log('  ✅ Read-heavy workloads');
  console.log('  ✅ When conflicts are rare');
  console.log('  ✅ Shopping cart updates');
  console.log('  ✅ Document editing');
  console.log('  ❌ High contention (many retries)');
  console.log('');

  console.log('PESSIMISTIC LOCK (Database-level):');
  console.log('  ✅ High contention scenarios');
  console.log('  ✅ Financial transactions');
  console.log('  ✅ Inventory management');
  console.log('  ✅ Critical section protection');
  console.log('  ✅ Queue processing (SKIP LOCKED)');
  console.log('  ❌ Can cause deadlocks if not careful');
  console.log('');
}

/**
 * Example 13: Concurrent Access Simulation
 * Simulate concurrent access with different locking strategies
 */
async function testConcurrentAccess() {
  console.log('=== Example 13: Concurrent Access Simulation ===\n');

  const distributedLock = new DistributedLock();
  const optimisticLock = new OptimisticLock();
  const pessimisticLock = new PessimisticLock();

  const resource = 'concurrent:test';
  const operations = [];

  // Create initial resource
  await optimisticLock.create(resource, { value: 0 });

  console.log('Simulating 3 concurrent operations...\n');

  // Simulate 3 concurrent operations
  for (let i = 1; i <= 3; i++) {
    operations.push(
      (async () => {
        const opId = `Operation ${i}`;
        
        // Using distributed lock
        const result = await distributedLock.withLock(
          resource,
          async (lock) => {
            console.log(`${opId}: Acquired distributed lock`);
            
            // Get current value
            const current = await optimisticLock.getVersion(resource);
            const newValue = (current.data?.value || 0) + 1;
            
            // Update
            await optimisticLock.update(resource, { value: newValue }, current.version);
            
            console.log(`${opId}: Updated value to ${newValue}`);
            
            return { opId, newValue };
          },
          { ttl: 5000, timeout: 3000 }
        );
        
        return result;
      })()
    );
  }

  try {
    const results = await Promise.all(operations);
    console.log('\n✅ All operations completed');
    console.log('Results:', results);
  } catch (error) {
    console.log('❌ Error:', error.message);
  }

  // Cleanup
  await Redis.del(resource);
  console.log('\n✅ Cleanup done\n');
}

// ============================================================
// MAIN TEST RUNNER
// ============================================================

/**
 * Run all tests
 */
async function runAllTests() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║   Locking Mechanisms Test Suite                       ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  // Distributed Lock Tests
  await testBasicDistributedLock();
  await testDistributedLockWithRetry();
  await testWithLock();
  await testLockExtension();

  // Optimistic Lock Tests
  await testBasicOptimisticLock();
  await testOptimisticLockWithRetry();
  await testDeleteWithVersionCheck();

  // Pessimistic Lock Tests
  await testRedisPessimisticLock();
  await testWithRedisLock();
  await testPostgreSQLRowLock();
  await testQueueProcessing();

  // Comparison Tests
  await testLockComparison();
  await testConcurrentAccess();

  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║   All tests completed!                                 ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  testBasicDistributedLock,
  testDistributedLockWithRetry,
  testWithLock,
  testLockExtension,
  testBasicOptimisticLock,
  testOptimisticLockWithRetry,
  testDeleteWithVersionCheck,
  testRedisPessimisticLock,
  testWithRedisLock,
  testPostgreSQLRowLock,
  testQueueProcessing,
  testLockComparison,
  testConcurrentAccess
};