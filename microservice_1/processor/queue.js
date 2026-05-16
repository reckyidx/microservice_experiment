class LocalQueue {
  constructor() {
    this.list = [];
    this.maxSize = 200;
  }

  /**
   * Add an item to the queue
   * @param {*} item - The item to add
   */
  enqueue(item) {
    if (item === undefined || item === null) {
      throw new Error('Cannot enqueue undefined or null item');
    }
    if (this.list.length >= this.maxSize) {
      // fail-fast to avoid memory blowup; caller should handle backpressure
      throw new Error('Queue has reached maximum capacity');
    }
    this.list.push(item);
  }

  dequeue() {
    return this.list.length > 0 ? this.list.shift() : null;
  }

  getList() {
    return [...this.list];
  }

  size() {
    return this.list.length;
  }


  isEmpty() {
    return this.list.length === 0;
  }

  clear() {
    this.list = [];
  }
}

// Shared single instance across the application (singleton pattern)
module.exports.queueInstance = new LocalQueue();
