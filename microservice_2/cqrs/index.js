const CommandBus = require('./CommandBus');
const QueryBus = require('./QueryBus');

// Import Command Handlers
const PostMessageCommand = require('./commands/PostMessageCommand');

/**
 * CQRS Configuration
 * Registers all command and query handlers with their respective buses
 */
function initializeCQRS() {
  // Register Command Handlers
  CommandBus.register('PostMessage', new PostMessageCommand());

  console.log('CQRS handlers registered successfully');
}

module.exports = {
  CommandBus,
  QueryBus,
  initializeCQRS
};