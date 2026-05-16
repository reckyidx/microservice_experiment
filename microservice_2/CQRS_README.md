# CQRS Implementation in Microservice 2

## Table of Contents
- [Overview](#overview)
- [What is CQRS?](#what-is-cqrs)
- [Architecture](#architecture)
- [Benefits](#benefits)
- [Implementation Details](#implementation-details)
- [Directory Structure](#directory-structure)
- [Usage Examples](#usage-examples)
- [API Endpoints](#api-endpoints)
- [Adding New Commands and Queries](#adding-new-commands-and-queries)

## Overview

This microservice implements the **Command Query Responsibility Segregation (CQRS)** pattern to separate read and write operations, providing better scalability, maintainability, and performance for complex business logic.

## What is CQRS?

CQRS is an architectural pattern that separates the responsibility of:

- **Commands**: Operations that modify the system state (Create, Update, Delete)
- **Queries**: Operations that retrieve data without modifying the system state (Read)

This separation allows for:
- Independent scaling of read and write operations
- Optimized data models for different use cases
- Improved performance through specialized handlers
- Better testability and maintainability

## Architecture

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │ HTTP Request
       ▼
┌─────────────┐
│   Routes    │
└──────┬──────┘
       │
       ├──────────────┬──────────────┐
       │              │              │
       ▼              ▼              ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ CommandBus  │ │ QueryBus    │ │   Service   │
└──────┬──────┘ └──────┬──────┘ └──────┬──────┘
       │                │                │
       ▼                ▼                ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│   Command   │ │    Query    │ │  Business   │
│  Handlers   │ │  Handlers   │ │   Logic     │
└──────┬──────┘ └──────┬──────┘ └──────┬──────┘
       │                │                │
       └────────────────┴────────────────┘
                        │
                        ▼
               ┌─────────────┐
               │   Database  │
               └─────────────┘
```

## Benefits

### 1. **Separation of Concerns**
- Read operations are isolated from write operations
- Each handler has a single, well-defined responsibility

### 2. **Scalability**
- Read and write operations can be scaled independently
- Heavy read operations don't impact write performance and vice versa

### 3. **Performance Optimization**
- Query handlers can be optimized for fast data retrieval
- Command handlers can focus on data integrity and validation

### 4. **Maintainability**
- Clear separation makes code easier to understand and modify
- Changes to read logic don't affect write logic

### 5. **Testability**
- Each command and query handler can be tested in isolation
- Easier to write unit tests for specific operations

## Implementation Details

### Command Bus
The `CommandBus` is responsible for routing commands to their respective handlers. Commands represent operations that modify the system state.

**File**: `cqrs/CommandBus.js`

```javascript
await CommandBus.execute({
  type: 'PostMessage',
  payload: { message: 'Hello, World!' }
});
```

### Query Bus
The `QueryBus` is responsible for routing queries to their respective handlers. Queries represent operations that retrieve data.

**File**: `cqrs/QueryBus.js`

```javascript
const result = await QueryBus.execute({
  type: 'CustomQuery',
  payload: { filter: 'some-filter' }
});
```

## Directory Structure

```
microservice_2/
├── cqrs/
│   ├── CommandBus.js              # Command routing mechanism
│   ├── QueryBus.js                # Query routing mechanism
│   ├── index.js                   # CQRS initialization and configuration
│   └── commands/                  # Command handlers
│       └── PostMessageCommand.js
├── routes/
│   └── routes.js                  # Main router
├── processor/                     # Business logic processors
│   └── feed.js
└── server.js                      # Application entry point
```

## Usage Examples

### Posting a Message (Command)

```bash
POST /post-message
Content-Type: application/json

{
  "message": "Hello, World!"
}
```

**Flow**:
1. Request reaches router
2. Router sends `PostMessage` command to `CommandBus`
3. `CommandBus` routes to `PostMessageCommand` handler
4. Handler processes the command and returns result
5. Response sent back to client

## API Endpoints

### Message Management

#### Commands (Write Operations)
- `POST /post-message` - Post a message to the feed

## Adding New Commands and Queries

### Adding a New Command

1. **Create the command handler** in `cqrs/commands/`:

```javascript
// cqrs/commands/CustomCommand.js
const SomeProcessor = require('../../processor/someProcessor');

class CustomCommand {
  constructor() {
    this.processor = new SomeProcessor();
  }

  async handle(payload) {
    const { param1, param2 } = payload;
    // Validate payload
    // Process command
    return await this.processor.executeOperation(param1, param2);
  }
}

module.exports = CustomCommand;
```

2. **Register the command** in `cqrs/index.js`:

```javascript
const CustomCommand = require('./commands/CustomCommand');

function initializeCQRS() {
  CommandBus.register('CustomCommand', new CustomCommand());
  // ... other registrations
}
```

3. **Use the command** in your handler:

```javascript
await CommandBus.execute({
  type: 'CustomCommand',
  payload: { param1: 'value1', param2: 'value2' }
});
```

### Adding a New Query

1. **Create the query handler** in `cqrs/queries/`:

```javascript
// cqrs/queries/CustomQuery.js
const SomeProcessor = require('../../processor/someProcessor');

class CustomQuery {
  constructor() {
    this.processor = new SomeProcessor();
  }

  async handle(payload) {
    const { filter } = payload;
    // Process query
    return await this.processor.getData(filter);
  }
}

module.exports = CustomQuery;
```

2. **Register the query** in `cqrs/index.js`:

```javascript
const CustomQuery = require('./queries/CustomQuery');

function initializeCQRS() {
  QueryBus.register('CustomQuery', new CustomQuery());
  // ... other registrations
}
```

3. **Use the query** in your handler:

```javascript
const result = await QueryBus.execute({
  type: 'CustomQuery',
  payload: { filter: 'some-filter' }
});
```

## Best Practices

1. **Single Responsibility**: Each command/query handler should do one thing well
2. **Validation**: Validate payloads in handlers before processing
3. **Error Handling**: Handle errors gracefully and return meaningful error messages
4. **Immutability**: Commands should not return modified state; queries should not modify state
5. **Clear Naming**: Use descriptive names for commands and queries
6. **Documentation**: Document command/query payloads and return values

## Performance Considerations

- **Query Optimization**: Consider adding database indexes for frequently queried fields
- **Caching**: Implement caching for read-heavy queries to reduce database load
- **Async Processing**: For long-running commands, consider implementing async processing with event queues
- **Batching**: For bulk operations, create batch commands/queries instead of multiple single operations

## Testing

### Testing Commands

```javascript
const { CommandBus } = require('../cqrs');

describe('PostMessageCommand', () => {
  it('should post a message', async () => {
    const result = await CommandBus.execute({
      type: 'PostMessage',
      payload: { message: 'Test message' }
    });
    expect(result).toHaveProperty('success');
  });
});
```

### Testing Queries

```javascript
const { QueryBus } = require('../cqrs');

describe('CustomQuery', () => {
  it('should return expected data', async () => {
    const result = await QueryBus.execute({
      type: 'CustomQuery',
      payload: { filter: 'some-filter' }
    });
    expect(result).toBeDefined();
  });
});
```

## Integration with Microservice 1

This microservice works in conjunction with Microservice 1 to provide a distributed system architecture:

- **Microservice 1**: Handles user management, campaigns, and authentication
- **Microservice 2**: Handles feed and message posting

Communication between services can occur via:
- HTTP REST API calls
- Webhooks (Microservice 1 can call Microservice 2)
- Event-driven architecture (using message queues)

## Conclusion

The CQRS implementation in this microservice provides a solid foundation for building scalable and maintainable applications. By separating read and write operations, you can optimize each independently and adapt to changing requirements more easily.

For questions or contributions, please refer to the project repository or contact the development team.