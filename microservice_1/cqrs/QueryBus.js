/**
 * Query Bus
 * Routes queries to their respective query handlers
 * Implements the Query pattern of CQRS
 */
class QueryBus {
  constructor() {
    this.handlers = new Map();
  }

  /**
   * Register a query handler for a specific query type
   * @param {string} queryType - Type of query
   * @param {Object} handler - Query handler instance
   */
  register(queryType, handler) {
    this.handlers.set(queryType, handler);
  }

  /**
   * Execute a query by routing it to the appropriate handler
   * @param {Object} query - Query object with type and payload
   * @returns {Promise<Object>} Result of query execution
   */
  async execute(query) {
    const { type, payload } = query;
    const handler = this.handlers.get(type);

    if (!handler) {
      throw new Error(`No handler registered for query type: ${type}`);
    }

    return await handler.handle(payload);
  }
}

module.exports = new QueryBus();