# Locking Mechanisms Implementation

This module provides three types of locking mechanisms for handling concurrent access to shared resources in a microservices architecture.

## Table of Contents

- [Overview](#overview)
- [Installation](#installation)
- [Distributed Lock](#distributed-lock)
- [Optimistic Lock](#optimistic-lock)
- [Pessimistic Lock](#pessimistic-lock)
- [When to Use Each Lock Type](#when-to-use-each-lock-type)
- [API Reference](#api-reference)
- [Examples](#examples)

## Overview

| Lock Type | Backend | Use Case | Performance |
|-----------|---------|----------|-------------|
| **Distributed Lock** | Redis | Multi-server coordination | High |
| **Optimistic Lock** | Redis/PostgreSQL | Low contention, read-heavy | Very High |
| **Pessimistic Lock** | PostgreSQL/Redis | High contention, critical sections | Medium |

## Installation

The locking module requires Redis for distributed and optimistic locking, and optionally PostgreSQL for pessimistic locking.

```bash
# Ensure Redis is running
redis-cli ping

# Ensure PostgreSQL is running (for pessimistic lock)
psql -U postgres -c "SELECT 1"
```

## Distributed Lock

Distributed locking uses Redis to provide mutual exclusion across multiple servers/processes. It's ideal for microservices architectures where multiple instances need to coordinate access to shared resources.

### Features

- ✅ Atomic lock acquisition with `SET NX PX`
- ✅ Automatic lock expiration (prevents deadlocks)
- ✅ Lock renewal/extension
- ✅ Safe lock release with Lua scripts
- ✅ Retry mechanism with timeout

### Basic Usage

```javascript
const { DistributedLock } = require('./lib/locking');
const Redis = require('./lib/redis');

// Initialize
await Redis.start();
const lock = new DistributedLock({ defaultTTL: 10000 });

// Acquire lock
const lockResult = await lock.acquire('resource:123');

if (lockResult.acquired) {
  try {
    // Critical section - do work here
    await doSomething();
  } finally {
    // Always release the lock
    await lock.release(lockResult);
  }
}
```

### With Retry

```javascript
const lockResult = await lock.acquireWithRetry('resource:123', {
  ttl: 5000,        // Lock expires after 5 seconds
  timeout: 3000,    // Wait up to 3 seconds to acquire
  retryDelay: 100   // Retry every 100ms
});

if (lockResult.acquired) {
  // Lock acquired after lockResult.attempts tries
  await lock.release(lockResult);
}
```

### Execute with Lock

```javascript
// Automatically acquires lock, executes function, and releases
const result = await lock.withLock('resource:123', async (lockInfo) => {
  // Critical section
  return await doWork();
}, { ttl: 5000, timeout: 3000 });
```

### Extend Lock

```javascript
const lockResult = await lock.acquire('resource:123', 2000);

// Work taking longer than expected...
const extended = await lock.extend(lockResult, 5000); // Add 5 more seconds
```

## Optimistic Lock

Optimistic locking doesn't actually lock resources. Instead, it uses version numbers to detect conflicts. When updating, it checks if the version hasn't changed. If it has, the update fails and must be retried.

### Features

- ✅ Version-based conflict detection
- ✅ Supports Redis and PostgreSQL backends
- ✅ Automatic retry mechanism
- ✅ Conflict resolution callbacks
- ✅ No blocking - better for read-heavy workloads

### Basic Usage

```javascript
const { OptimisticLock } = require('./lib/locking');

const optLock = new OptimisticLock({ backend: 'redis' });

// Create a resource
await optLock.create('product:123', { quantity: 100, name: 'Widget' });

// Get current version
const current = await optLock.getVersion('product:123');
// { version: 1, data: { quantity: 100, name: 'Widget' }, exists: true }

// Update with version check
const result = await optLock.update('product:123', { quantity: 95 }, current.version);

if (result.success) {
  console.log('Updated to version:', result.version);
} else if (result.conflict) {
  console.log('Conflict! Current version:', result.currentVersion);
}
```

### With Auto-Retry

```javascript
const result = await optLock.withOptimisticLock('product:123', 
  async (currentData) => {
    // This function receives current data and returns new data
    return { quantity: (currentData?.quantity || 0) + 1 };
  },
  {
    maxRetries: 5,
    retryDelay: 50,
    onConflict: async (info) => {
      console.log(`Conflict on attempt ${info.attempt}`);
      return true; // Continue retrying
    }
  }
);
```

### PostgreSQL Backend

```javascript
const optLock = new OptimisticLock({ backend: 'postgres' });

// Update a database row with version check
const result = await optLock.update(
  userId,                           // Row ID
  { balance: 500, status: 'active' }, // Updates
  currentVersion,                   // Expected version
  { table: 'users', idColumn: 'id' }
);
```

## Pessimistic Lock

Pessimistic locking assumes conflicts will happen and locks resources proactively. It uses database-level locks (`SELECT FOR UPDATE`) to prevent concurrent access.

### Features

- ✅ Row-level locking with `SELECT FOR UPDATE`
- ✅ `NOWAIT` option for immediate failure if locked
- ✅ `SKIP LOCKED` option for queue processing
- ✅ Advisory locks (application-level locks)
- ✅ Transaction-based locking
- ✅ Redis backend support

### PostgreSQL Row Locking

```javascript
const { PessimisticLock } = require('./lib/locking');

const pessLock = new PessimisticLock({ backend: 'postgres' });

// Lock a specific row
const lock = await pessLock.lockRow('users', 'id', 123, {
  timeout: 5000,  // Wait up to 5 seconds
  nowait: false    // Wait for lock (true = fail immediately)
});

if (lock.locked) {
  // Row is locked - perform updates
  await lock.client.query('UPDATE users SET balance = balance - 10 WHERE id = $1', [123]);
  
  // Commit and release
  await lock.release();
}
```

### Execute with Locked Row

```javascript
const result = await pessLock.withLockedRow('users', 'id', 123, 
  async (rowData, client) => {
    // Row is locked - safe to update
    await client.query('UPDATE users SET balance = $1 WHERE id = $2', [rowData.balance - 10, 123]);
    return { success: true };
  },
  { timeout: 5000 }
);
```

### Queue Processing (SKIP LOCKED)

Ideal for job queues where multiple workers compete for items:

```javascript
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
```

### Advisory Locks

Application-level locks not tied to any table row:

```javascript
// Transaction-level lock (released on commit/rollback)
const lock = await pessLock.advisoryLock('my-resource');

// Session-level lock (held until explicitly released)
const lock = await pessLock.advisoryLock('my-resource', { session: true });

// Try without waiting
const lock = await pessLock.advisoryLock('my-resource', { nowait: true });
```

### Redis Pessimistic Lock

```javascript
const pessLock = new PessimisticLock({ backend: 'redis' });

const lock = await pessLock.acquireRedisLock('resource:123', { ttl: 5000 });

if (lock.locked) {
  // Critical section
  await lock.release();
}
```

## When to Use Each Lock Type

### Use Distributed Lock when:
- ✅ Multiple servers/instances need coordination
- ✅ Microservices architecture
- ✅ Leader election
- ✅ Rate limiting across services
- ✅ Scheduled job coordination

### Use Optimistic Lock when:
- ✅ Low contention scenarios
- ✅ Read-heavy workloads
- ✅ Conflicts are rare
- ✅ Shopping cart updates
- ✅ Document editing
- ❌ Avoid for high contention (many retries)

### Use Pessimistic Lock when:
- ✅ High contention scenarios
- ✅ Financial transactions
- ✅ Inventory management
- ✅ Critical section protection
- ✅ Queue processing (SKIP LOCKED)
- ❌ Be careful of potential deadlocks

## API Reference

### DistributedLock

| Method | Description |
|--------|-------------|
| `acquire(resource, ttl)` | Acquire a lock |
| `acquireWithRetry(resource, options)` | Acquire with retry logic |
| `release(lock)` | Release a lock |
| `extend(lock, ttl)` | Extend lock TTL |
| `isLocked(resource)` | Check if resource is locked |
| `withLock(resource, fn, options)` | Execute function with lock |

### OptimisticLock

| Method | Description |
|--------|-------------|
| `getVersion(key, options)` | Get current version and data |
| `update(key, data, expectedVersion, options)` | Update with version check |
| `create(key, data, options)` | Create with initial version |
| `delete(key, expectedVersion, options)` | Delete with version check |
| `withOptimisticLock(key, fn, options)` | Execute with auto-retry |

### PessimisticLock

| Method | Description |
|--------|-------------|
| `lockRow(table, idColumn, id, options)` | Lock a single row |
| `lockRows(table, idColumn, ids, options)` | Lock multiple rows |
| `lockWhere(table, whereClause, params, options)` | Lock rows matching condition |
| `withLockedRow(table, idColumn, id, fn, options)` | Execute with locked row |
| `advisoryLock(key, options)` | Application-level lock |
| `processQueueItem(table, options)` | Process queue with SKIP LOCKED |
| `acquireRedisLock(resource, options)` | Redis-based lock |
| `withRedisLock(resource, fn, options)` | Execute with Redis lock |

## Examples

Run the test examples:

```bash
# Make sure Redis is running
redis-cli ping

# Run the test suite
node examples/testLocking.js
```

## Error Handling

```javascript
try {
  const result = await lock.withLock('resource', async () => {
    // Work
  });
} catch (error) {
  if (error.message.includes('Failed to acquire lock')) {
    // Handle lock timeout
  }
}
```

## Best Practices

1. **Always release locks** - Use try/finally blocks
2. **Set appropriate TTLs** - Long enough for work, short enough to prevent deadlocks
3. **Handle conflicts gracefully** - Implement retry logic for optimistic locking
4. **Avoid long transactions** - Keep critical sections short
5. **Use the right lock type** - Match lock type to your use case

## License

MIT