# LFU Cache Implementation Guide

## Table of Contents
1. [What is LFU Cache?](#what-is-lfu-cache)
2. [How LFU Cache Works](#how-lfu-cache-works)
3. [Data Structures Used](#data-structures-used)
4. [Implementation](#implementation)
5. [Time and Space Complexity](#time-and-space-complexity)
6. [Usage Examples](#usage-examples)
7. [Test Cases](#test-cases)
8. [LFU vs LRU Cache](#lfu-vs-lru-cache)

---

## What is LFU Cache?

**LFU (Least Frequently Used)** is a caching algorithm that evicts the least frequently used item when the cache reaches its capacity. 

**Key Characteristics:**
- Tracks access frequency for each cached item
- When cache is full and a new item needs to be added, the item with the lowest access count is evicted
- If multiple items have the same lowest frequency, typically uses LRU to break the tie

**Use Cases:**
- Web application caching where frequently accessed data should remain in cache
- Database query result caching
- API response caching
- Any scenario where access patterns are stable over time

---

## How LFU Cache Works

### Basic Operations:

1. **PUT(key, value)**: Insert or update a key-value pair
   - If key exists: update value and increment frequency
   - If key doesn't exist:
     - If cache is full: evict least frequently used item
     - Add new item with frequency = 1

2. **GET(key)**: Retrieve value by key
   - If key exists: return value and increment frequency
   - If key doesn't exist: return -1 or null

### Frequency Tracking:

- Each time a key is accessed (get or put), its frequency counter increments
- Keys are organized by frequency levels
- When eviction is needed, remove from the lowest frequency level

---

## Data Structures Used

### 1. Hash Map (Key → Node)
```
Purpose: O(1) access to cached items by key
Maps: key → {value, frequency, prev, next}
```

### 2. Frequency Map (Frequency → Linked List of Nodes)
```
Purpose: Group nodes by their access frequency
Maps: frequency → doubly linked list of nodes
Each frequency level maintains insertion order for tie-breaking
```

### 3. Min Frequency Tracker
```
Purpose: Track the minimum frequency in the cache
Used for O(1) eviction of least frequently used item
```

---

## Implementation

### Complete LFU Cache Implementation (JavaScript)

```javascript
class LFUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.size = 0;
    this.minFrequency = 0;
    
    // Hash map: key → node
    this.keyToNode = new Map();
    
    // Hash map: frequency → doubly linked list
    this.frequencyToList = new Map();
  }

  /**
   * Get value by key
   * Time Complexity: O(1)
   */
  get(key) {
    if (!this.keyToNode.has(key)) {
      return -1;
    }

    const node = this.keyToNode.get(key);
    this.updateNode(node);
    return node.value;
  }

  /**
   * Put key-value pair
   * Time Complexity: O(1)
   */
  put(key, value) {
    if (this.capacity === 0) {
      return;
    }

    // Key exists - update value and frequency
    if (this.keyToNode.has(key)) {
      const node = this.keyToNode.get(key);
      node.value = value;
      this.updateNode(node);
      return;
    }

    // Evict if cache is full
    if (this.size >= this.capacity) {
      this.evict();
    }

    // Create new node with frequency = 1
    const newNode = {
      key,
      value,
      frequency: 1,
      prev: null,
      next: null
    };

    // Add to key map
    this.keyToNode.set(key, newNode);

    // Add to frequency list
    this.addNodeToList(1, newNode);

    // Update min frequency
    this.minFrequency = 1;

    // Increment size
    this.size++;
  }

  /**
   * Update node frequency
   */
  updateNode(node) {
    const oldFrequency = node.frequency;
    const newFrequency = oldFrequency + 1;

    // Remove from old frequency list
    this.removeNodeFromList(oldFrequency, node);

    // Add to new frequency list
    node.frequency = newFrequency;
    this.addNodeToList(newFrequency, node);

    // Update min frequency if needed
    if (oldFrequency === this.minFrequency && 
        this.getListSize(oldFrequency) === 0) {
      this.minFrequency = newFrequency;
    }
  }

  /**
   * Add node to frequency list (at the end for FIFO/LRU order)
   */
  addNodeToList(frequency, node) {
    if (!this.frequencyToList.has(frequency)) {
      // Initialize new list with dummy head and tail
      const head = { key: null, value: null, prev: null, next: null };
      const tail = { key: null, value: null, prev: head, next: null };
      head.next = tail;
      this.frequencyToList.set(frequency, { head, tail });
    }

    const list = this.frequencyToList.get(frequency);
    const tail = list.tail;
    const prevNode = tail.prev;

    // Insert before tail
    prevNode.next = node;
    node.prev = prevNode;
    node.next = tail;
    tail.prev = node;
  }

  /**
   * Remove node from frequency list
   */
  removeNodeFromList(frequency, node) {
    const list = this.frequencyToList.get(frequency);
    const prevNode = node.prev;
    const nextNode = node.next;

    prevNode.next = nextNode;
    nextNode.prev = prevNode;
    node.prev = null;
    node.next = null;
  }

  /**
   * Evict least frequently used node
   */
  evict() {
    const list = this.frequencyToList.get(this.minFrequency);
    const nodeToRemove = list.head.next; // First node in list

    // Remove from key map
    this.keyToNode.delete(nodeToRemove.key);

    // Remove from frequency list
    this.removeNodeFromList(this.minFrequency, nodeToRemove);

    // Decrement size
    this.size--;
  }

  /**
   * Get size of frequency list (excluding dummy nodes)
   */
  getListSize(frequency) {
    const list = this.frequencyToList.get(frequency);
    if (!list) return 0;

    let count = 0;
    let current = list.head.next;
    while (current !== list.tail) {
      count++;
      current = current.next;
    }
    return count;
  }

  /**
   * Get current cache size
   */
  getSize() {
    return this.size;
  }

  /**
   * Clear the cache
   */
  clear() {
    this.keyToNode.clear();
    this.frequencyToList.clear();
    this.size = 0;
    this.minFrequency = 0;
  }

  /**
   * Print cache contents (for debugging)
   */
  printCache() {
    console.log('Cache contents:');
    for (const [key, node] of this.keyToNode) {
      console.log(`  Key: ${key}, Value: ${node.value}, Frequency: ${node.frequency}`);
    }
    console.log(`Min Frequency: ${this.minFrequency}`);
    console.log(`Size: ${this.size}/${this.capacity}`);
  }
}
```

---

## Time and Space Complexity

### Time Complexity:

| Operation | Complexity | Explanation |
|-----------|------------|-------------|
| `get(key)` | O(1) | Hash map lookup + list update |
| `put(key, value)` | O(1) | Hash map operations + list updates |
| `evict()` | O(1) | Direct access to min frequency list |
| `updateNode()` | O(1) | Constant time list operations |

### Space Complexity:

| Component | Complexity | Explanation |
|-----------|------------|-------------|
| Overall | O(n) | Where n is cache capacity |
| `keyToNode` | O(n) | Stores n nodes max |
| `frequencyToList` | O(n) | Sum of all list sizes = n |

---

## Usage Examples

### Example 1: Basic Operations

```javascript
// Create LFU cache with capacity 3
const cache = new LFUCache(3);

// Put items
cache.put(1, 'one');
cache.put(2, 'two');
cache.put(3, 'three');

console.log(cache.get(1)); // Output: 'one', frequency of key 1 becomes 2
console.log(cache.get(2)); // Output: 'two', frequency of key 2 becomes 2

// Cache is now:
// Key 1: value='one', frequency=2
// Key 2: value='two', frequency=2
// Key 3: value='three', frequency=1

// Adding new item will evict key 3 (frequency=1)
cache.put(4, 'four');

console.log(cache.get(3)); // Output: -1 (evicted)
console.log(cache.get(4)); // Output: 'four'
```

### Example 2: Same Frequency Eviction (LRU Tie-breaker)

```javascript
const cache = new LFUCache(2);

cache.put(1, 'one');
cache.put(2, 'two');

// Both have frequency 1
console.log(cache.get(1)); // Output: 'one', key 1 frequency becomes 2
console.log(cache.get(2)); // Output: 'two', key 2 frequency becomes 2

// Update existing key
cache.put(1, 'ONE'); // key 1 frequency becomes 3

// Add new item - key 2 will be evicted (frequency=2 < frequency=3)
cache.put(3, 'three');

console.log(cache.get(2)); // Output: -1 (evicted)
console.log(cache.get(1)); // Output: 'ONE'
console.log(cache.get(3)); // Output: 'three'
```

### Example 3: Update Value

```javascript
const cache = new LFUCache(2);

cache.put(1, 'one');
cache.put(2, 'two');

// Update value of existing key
cache.put(1, 'ONE UPDATED');

console.log(cache.get(1)); // Output: 'ONE UPDATED', frequency becomes 2
```

### Example 4: Edge Cases

```javascript
// Cache with zero capacity
const emptyCache = new LFUCache(0);
emptyCache.put(1, 'one'); // No effect
console.log(emptyCache.get(1)); // Output: -1

// Access non-existent key
const cache = new LFUCache(2);
console.log(cache.get(999)); // Output: -1
```

---

## Test Cases

### Test Suite

```javascript
function testLFUCache() {
  console.log('Running LFU Cache Tests...\n');

  let testsPassed = 0;
  let totalTests = 0;

  // Test 1: Basic Get and Put
  {
    totalTests++;
    const cache = new LFUCache(2);
    cache.put(1, 1);
    cache.put(2, 2);
    const result = cache.get(1);
    if (result === 1) {
      console.log('✓ Test 1 Passed: Basic Get');
      testsPassed++;
    } else {
      console.log('✗ Test 1 Failed: Expected 1, got', result);
    }
  }

  // Test 2: Eviction
  {
    totalTests++;
    const cache = new LFUCache(2);
    cache.put(1, 1);
    cache.put(2, 2);
    cache.get(1); // frequency of 1 becomes 2
    cache.put(3, 3); // evicts key 2
    const result = cache.get(2);
    if (result === -1) {
      console.log('✓ Test 2 Passed: Eviction works');
      testsPassed++;
    } else {
      console.log('✗ Test 2 Failed: Expected -1, got', result);
    }
  }

  // Test 3: Update existing key
  {
    totalTests++;
    const cache = new LFUCache(2);
    cache.put(1, 1);
    cache.put(1, 10);
    const result = cache.get(1);
    if (result === 10) {
      console.log('✓ Test 3 Passed: Update key');
      testsPassed++;
    } else {
      console.log('✗ Test 3 Failed: Expected 10, got', result);
    }
  }

  // Test 4: Zero capacity
  {
    totalTests++;
    const cache = new LFUCache(0);
    cache.put(1, 1);
    const result = cache.get(1);
    if (result === -1) {
      console.log('✓ Test 4 Passed: Zero capacity');
      testsPassed++;
    } else {
      console.log('✗ Test 4 Failed: Expected -1, got', result);
    }
  }

  // Test 5: Multiple accesses
  {
    totalTests++;
    const cache = new LFUCache(3);
    cache.put(1, 'a');
    cache.put(2, 'b');
    cache.put(3, 'c');
    cache.get(1);
    cache.get(1);
    cache.get(2);
    cache.put(4, 'd'); // evicts key 3
    if (cache.get(3) === -1 && cache.get(1) === 'a') {
      console.log('✓ Test 5 Passed: Multiple accesses');
      testsPassed++;
    } else {
      console.log('✗ Test 5 Failed: Incorrect eviction');
    }
  }

  // Test 6: Get non-existent key
  {
    totalTests++;
    const cache = new LFUCache(2);
    cache.put(1, 1);
    const result = cache.get(999);
    if (result === -1) {
      console.log('✓ Test 6 Passed: Non-existent key');
      testsPassed++;
    } else {
      console.log('✗ Test 6 Failed: Expected -1, got', result);
    }
  }

  // Test 7: Cache size tracking
  {
    totalTests++;
    const cache = new LFUCache(3);
    cache.put(1, 1);
    cache.put(2, 2);
    if (cache.getSize() === 2) {
      console.log('✓ Test 7 Passed: Size tracking');
      testsPassed++;
    } else {
      console.log('✗ Test 7 Failed: Expected size 2, got', cache.getSize());
    }
  }

  // Test 8: Clear cache
  {
    totalTests++;
    const cache = new LFUCache(2);
    cache.put(1, 1);
    cache.put(2, 2);
    cache.clear();
    const result = cache.get(1);
    if (result === -1 && cache.getSize() === 0) {
      console.log('✓ Test 8 Passed: Clear cache');
      testsPassed++;
    } else {
      console.log('✗ Test 8 Failed: Clear did not work');
    }
  }

  console.log(`\nTests Passed: ${testsPassed}/${totalTests}`);
  return testsPassed === totalTests;
}

// Run tests
testLFUCache();
```

---

## LFU vs LRU Cache

| Aspect | LFU (Least Frequently Used) | LRU (Least Recently Used) |
|--------|----------------------------|---------------------------|
| **Eviction Strategy** | Evicts item with lowest access count | Evicts least recently accessed item |
| **Access Tracking** | Tracks frequency count | Tracks access timestamp |
| **Best For** | Stable access patterns | Temporal locality patterns |
| **Time Complexity** | O(1) for all operations | O(1) for all operations |
| **Space Complexity** | O(n) | O(n) |
| **Cold Data Problem** | Can suffer from "one-time hit" problem | Better at handling one-time access |
| **Data Structures** | Hash map + frequency-level lists | Hash map + doubly linked list |
| **Example Scenario** | Popular articles that are accessed repeatedly | Recently viewed products in e-commerce |

### When to Use LFU vs LRU:

**Use LFU when:**
- Access patterns are stable over time
- You want to keep frequently accessed items
- One-time access should not permanently occupy cache
- Data follows a "popularity" distribution

**Use LRU when:**
- Access patterns show temporal locality
- Recently accessed items are likely to be accessed again
- You need to handle time-based access patterns
- Data shows "recency" bias

---

## Advanced Topics

### 1. LFU with Expiration

```javascript
// Extend LFU to support TTL (Time To Live)
class LFUCacheWithTTL extends LFUCache {
  constructor(capacity, ttl) {
    super(capacity);
    this.ttl = ttl; // TTL in milliseconds
    this.expiryMap = new Map();
  }

  put(key, value, customTTL) {
    const expiry = Date.now() + (customTTL || this.ttl);
    this.expiryMap.set(key, expiry);
    super.put(key, value);
  }

  get(key) {
    if (this.expiryMap.has(key)) {
      const expiry = this.expiryMap.get(key);
      if (Date.now() > expiry) {
        this.removeExpired(key);
        return -1;
      }
    }
    return super.get(key);
  }

  removeExpired(key) {
    this.keyToNode.delete(key);
    this.expiryMap.delete(key);
    this.size--;
  }
}
```

### 2. LFU with Max Frequency Reset

```javascript
// Reset frequencies periodically to prevent cache pollution
class LFUCacheWithReset extends LFUCache {
  constructor(capacity, resetInterval) {
    super(capacity);
    this.resetInterval = resetInterval;
    this.lastReset = Date.now();
  }

  put(key, value) {
    this.checkAndReset();
    super.put(key, value);
  }

  get(key) {
    this.checkAndReset();
    return super.get(key);
  }

  checkAndReset() {
    const now = Date.now();
    if (now - this.lastReset > this.resetInterval) {
      this.resetFrequencies();
      this.lastReset = now;
    }
  }

  resetFrequencies() {
    // Reset all frequencies to 1
    for (const node of this.keyToNode.values()) {
      node.frequency = 1;
    }
    this.minFrequency = 1;
    // Rebuild frequency lists
    this.frequencyToList.clear();
    for (const node of this.keyToNode.values()) {
      this.addNodeToList(1, node);
    }
  }
}
```

---

## Summary

**Key Takeaways:**

1. **O(1) Operations**: LFU cache provides constant time get and put operations
2. **Dual Hash Map Design**: Uses two hash maps for O(1) access to keys and frequency lists
3. **Frequency Tracking**: Maintains access frequency for each cached item
4. **Efficient Eviction**: Quickly evicts least frequently used items when cache is full
5. **LRU Tie-breaker**: Uses insertion order within same frequency level
6. **Space Efficient**: O(n) space complexity where n is cache capacity

**Common Interview Questions:**
- Design an LFU cache with O(1) get and put operations
- Compare LFU and LRU caching strategies
- Implement LFU cache with TTL support
- Optimize LFU for memory-constrained environments

---

## References

- [LeetCode 460: LFU Cache](https://leetcode.com/problems/lfu-cache/)
- [System Design: Caching Strategies](https://github.com/donnemartin/system-design-primer#cache)
- [Computer Architecture: Cache Replacement Policies](https://en.wikipedia.org/wiki/Cache_replacement_policies)
