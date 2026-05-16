const CommandBus = require('./CommandBus');
const QueryBus = require('./QueryBus');

// Import Command Handlers
const CreateUserCommand = require('./commands/CreateUserCommand');
const UpdateUserCommand = require('./commands/UpdateUserCommand');
const DeleteUserCommand = require('./commands/DeleteUserCommand');
const AddMessageCommand = require('./commands/AddMessageCommand');

// Import Query Handlers
const GetAllUsersQuery = require('./queries/GetAllUsersQuery');
const GetUserByIdQuery = require('./queries/GetUserByIdQuery');
const GetMessagesQuery = require('./queries/GetMessagesQuery');

/**
 * CQRS Configuration
 * Registers all command and query handlers with their respective buses
 */
function initializeCQRS() {
  // Register Command Handlers
  CommandBus.register('CreateUser', new CreateUserCommand());
  CommandBus.register('UpdateUser', new UpdateUserCommand());
  CommandBus.register('DeleteUser', new DeleteUserCommand());
  CommandBus.register('AddMessage', new AddMessageCommand());

  // Register Query Handlers
  QueryBus.register('GetAllUsers', new GetAllUsersQuery());
  QueryBus.register('GetUserById', new GetUserByIdQuery());
  QueryBus.register('GetMessages', new GetMessagesQuery());

  console.log('CQRS handlers registered successfully');
}

module.exports = {
  CommandBus,
  QueryBus,
  initializeCQRS
};