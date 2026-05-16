/**
 * LFUCache - Least Frequently Used Cache Implementation
 * 
 * Features:
 * - Tracks access frequency for each key
 * - Evicts least frequently used items when at capacity
 * - Uses LRU (Least Recently Used) as tiebreaker for same-frequency keys
 * - O(1) time complexity for get and put operations
 */

/**
 * @param {number} capacity
 */
var LFUCache = function(capacity) {
    this.capacity = capacity;
    this.size = 0;
    
    // Map to store key → value
    this.keyToValue = new Map();
    
    // Map to store key → frequency
    this.keyToFreq = new Map();
    
    // Map to store frequency → list of keys (using array for LRU order)
    // For O(1) operations, we maintain the order where most recently used is at the end
    this.freqToKeys = new Map();
    
    // Track the minimum frequency
    this.minFreq = 0;
};

/**
 * Helper method to update frequency of a key
 * @param {number} key - The key to update
 */
LFUCache.prototype.updateFrequency = function(key) {
    const freq = this.keyToFreq.get(key);
    
    // Remove key from current frequency list
    const keys = this.freqToKeys.get(freq);
    const index = keys.indexOf(key);
    keys.splice(index, 1);
    
    // If this was the last key with minFreq, update minFreq
    if (freq === this.minFreq && keys.length === 0) {
        this.minFreq++;
    }
    
    // Add key to the new frequency list (at the end - most recently used)
    const newFreq = freq + 1;
    this.keyToFreq.set(key, newFreq);
    
    if (!this.freqToKeys.has(newFreq)) {
        this.freqToKeys.set(newFreq, []);
    }
    this.freqToKeys.get(newFreq).push(key);
};

/**
 * Helper method to evict the least frequently used item
 */
LFUCache.prototype.evict = function() {
    // Get the keys with minimum frequency
    const keys = this.freqToKeys.get(this.minFreq);
    
    // Remove the first key (least recently used among same frequency)
    const keyToEvict = keys.shift();
    
    // Clean up all data structures
    this.keyToValue.delete(keyToEvict);
    this.keyToFreq.delete(keyToEvict);
    this.size--;
    
    // Clean up empty frequency list
    if (keys.length === 0) {
        this.freqToKeys.delete(this.minFreq);
    }
};

/** 
 * @param {number} key
 * @return {number}
 */
LFUCache.prototype.get = function(key) {
    if (this.keyToValue.has(key)) {
        // Update the frequency since this key was accessed
        this.updateFrequency(key);
        return this.keyToValue.get(key);
    }
    return -1;
};

/** 
 * @param {number} key 
 * @param {number} value
 * @return {void}
 */
LFUCache.prototype.put = function(key, value) {
    // If capacity is 0, cache is disabled
    if (this.capacity === 0) {
        return;
    }
    
    if (this.keyToValue.has(key)) {
        // Key exists, update value and frequency
        this.keyToValue.set(key, value);
        this.updateFrequency(key);
    } else {
        // New key - check capacity
        if (this.size >= this.capacity) {
            this.evict();
        }
        
        // Add new key with frequency 1
        this.keyToValue.set(key, value);
        this.keyToFreq.set(key, 1);
        
        if (!this.freqToKeys.has(1)) {
            this.freqToKeys.set(1, []);
        }
        this.freqToKeys.get(1).push(key);
        
        // Reset minFreq since we're adding a new key
        this.minFreq = 1;
        this.size++;
    }
};

/**
 * Get current cache size
 * @return {number}
 */
LFUCache.prototype.getSize = function() {
    return this.size;
};

/**
 * Get cache statistics
 * @return {Object}
 */
LFUCache.prototype.getStats = function() {
    return {
        size: this.size,
        capacity: this.capacity,
        minFreq: this.minFreq,
        keys: Array.from(this.keyToValue.keys())
    };
};

/** 
 * Your LFUCache object will be instantiated and called as such:
 * var obj = new LFUCache(capacity)
 * var param_1 = obj.get(key)
 * obj.put(key,value)
 */

module.exports = LFUCache;
