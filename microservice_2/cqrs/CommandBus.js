/**
 * Command Bus
 * Routes commands to their respective command handlers
 * Implements the Command pattern of CQRS
 */
class CommandBus {
  constructor() {
    this.handlers = new Map();
  }

  /**
   * Register a command handler for a specific command type
   * @param {string} commandType - Type of command
   * @param {Object} handler - Command handler instance
   */
  register(commandType, handler) {
    this.handlers.set(commandType, handler);
  }

  /**
   * Execute a command by routing it to the appropriate handler
   * @param {Object} command - Command object with type and payload
   * @returns {Promise<Object>} Result of command execution
   */
  async execute(command) {
    const { type, payload } = command;
    const handler = this.handlers.get(type);

    if (!handler) {
      throw new Error(`No handler registered for command type: ${type}`);
    }

    return await handler.handle(payload);
  }
}

module.exports = new CommandBus();