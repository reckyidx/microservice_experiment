# Microservices Architecture with CQRS

A comprehensive microservices implementation featuring **Command Query Responsibility Segregation (CQRS)** pattern, demonstrating scalable and maintainable distributed system architecture.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [CQRS Implementation](#cqrs-implementation)
- [Microservices](#microservices)
  - [Microservice 1](#microservice-1)
  - [Microservice 2](#microservice-2)
- [API Documentation](#api-documentation)
- [Development](#development)
- [Testing](#testing)
- [Deployment](#deployment)

## Overview

This project demonstrates a modern microservices architecture with CQRS pattern implementation. It consists of two independent services that communicate with each other while maintaining separation of concerns between read and write operations.

### Key Highlights

- **CQRS Pattern**: Separates command and query operations for better scalability
- **Microservices Architecture**: Independent, deployable services
- **RESTful APIs**: Standard HTTP-based communication
- **JWT Authentication**: Secure token-based authentication
- **Rate Limiting**: Multiple algorithms (LFU Cache, Sliding Window)
- **WebSocket Support**: Real-time communication
- **Redis Integration**: Caching and session management
- **PostgreSQL**: Persistent data storage

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Client Layer                        │
│                    (Web/Mobile Application)                  │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                    Load Balancer / API Gateway               │
└────┬──────────────────────────────┬─────────────────────────┘
     │                              │
     ▼                              ▼
┌──────────────────┐       ┌──────────────────┐
│  Microservice 1  │       │  Microservice 2  │
│  Port: 3000      │       │  Port: 3001      │
├──────────────────┤       ├──────────────────┤
│ - User Management│       │ - Feed Manager   │
│ - Authentication │       │ - Message Posting│
│ - Campaigns      │       │                  │
│ - WebSocket      │◄──────┤                  │
├──────────────────┤       ├──────────────────┤
│     CQRS         │       │     CQRS         │
│  - CommandBus    │       │  - CommandBus    │
│  - QueryBus      │       │  - QueryBus      │
├──────────────────┤       ├──────────────────┤
│   Middleware     │       │   Middleware     │
│  - Auth          │       │  - Logging       │
│  - Rate Limiter   │       │  - Error Handling│
└────┬─────────────┘       └────────┬─────────┘
     │                              │
     └──────────┬───────────────────┘
                │
     ┌──────────┴──────────┐
     │                     │
     ▼                     ▼
┌──────────┐        ┌──────────┐
│  Redis   │        │PostgreSQL │
│ (Cache)  │        │ (Database)│
└──────────┘        └──────────┘
```

## Features

### Microservice 1 (Port 3000)
- ✅ User Management (CRUD operations)
- ✅ JWT Authentication with refresh tokens
- ✅ Campaign Management
- ✅ Real-time WebSocket connections
- ✅ Server-Sent Events (SSE)
- ✅ Rate Limiting (Multiple Algorithms)
- ✅ Redis Caching
- ✅ CQRS Implementation

### Microservice 2 (Port 3001)
- ✅ Message Posting
- ✅ Feed Management
- ✅ CQRS Implementation
- ✅ Database Integration

### Cross-Service Features
- ✅ Service-to-Service Communication
- ✅ Webhook Support
- ✅ Distributed CQRS Architecture

## Prerequisites

- **Node.js**: v14 or higher
- **PostgreSQL**: v12 or higher
- **Redis**: v6 or higher
- **Yarn** or **npm**: Package managers

## Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd microservice
```

### 2. Install Dependencies

For Microservice 1:
```bash
cd microservice_1
yarn install
# or
npm install
```

For Microservice 2:
```bash
cd ../microservice_2
yarn install
# or
npm install
```

### 3. Configure Environment Variables

Create `.env` files in each service directory:

**Microservice 1 (.env)**:
```env
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/microservice_1
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key
JWT_REFRESH_SECRET=your-refresh-secret-key
```

**Microservice 2 (.env)**:
```env
PORT=3001
DATABASE_URL=postgresql://user:password@localhost:5432/microservice_2
```

### 4. Database Setup

```bash
# Create databases
createdb microservice_1
createdb microservice_2

# Run migrations (if any)
# Currently, tables are created programmatically
```

### 5. Start Redis

```bash
redis-server
```

### 6. Start the Services

In separate terminals:

**Terminal 1 - Microservice 1:**
```bash
cd microservice_1
yarn start
```

**Terminal 2 - Microservice 2:**
```bash
cd microservice_2
yarn start
```

### 7. Verify Services are Running

```bash
# Test Microservice 1
curl http://localhost:3000/

# Test Microservice 2
curl http://localhost:3001/
```

## Project Structure

```
microservice/
├── front-end/
│   └── index.html              # Simple frontend for testing
├── microservice_1/             # User Management Service
│   ├── cqrs/                   # CQRS Implementation
│   │   ├── CommandBus.js
│   │   ├── QueryBus.js
│   │   ├── index.js
│   │   ├── commands/           # Command Handlers
│   │   └── queries/            # Query Handlers
│   ├── config/
│   │   └── database.js         # Database configuration
│   ├── lib/                    # Utility libraries
│   │   ├── jwt.js             # JWT utilities
│   │   ├── redis.js           # Redis client
│   │   └── rateLimiters/      # Rate limiting algorithms
│   ├── middleware/             # Express middleware
│   │   ├── auth.js            # Authentication middleware
│   │   └── rateLimiter.js     # Rate limiting middleware
│   ├── processor/              # Business logic processors
│   │   ├── userInfo.js        # User operations
│   │   └── campaign.js        # Campaign operations
│   ├── routes/
│   │   ├── routes.js          # Main router
│   │   ├── handlers/          # HTTP method handlers
│   │   └── utils/             # Route utilities
│   ├── socket/                 # WebSocket implementation
│   ├── worker/                 # Background workers
│   ├── CQRS_README.md         # CQRS documentation
│   ├── package.json
│   └── server.js              # Application entry point
├── microservice_2/             # Feed/Message Service
│   ├── cqrs/                   # CQRS Implementation
│   │   ├── CommandBus.js
│   │   ├── QueryBus.js
│   │   ├── index.js
│   │   └── commands/           # Command Handlers
│   ├── config/
│   │   └── database.js         # Database configuration
│   ├── processor/              # Business logic processors
│   │   └── feed.js            # Feed operations
│   ├── routes/
│   │   └── routes.js          # Main router
│   ├── service/
│   │   └── index.js           # Service layer
│   ├── CQRS_README.md         # CQRS documentation
│   ├── package.json
│   └── server.js              # Application entry point
└── README.md                   # This file
```

## CQRS Implementation

### What is CQRS?

Command Query Responsibility Segregation (CQRS) is an architectural pattern that separates:

- **Commands**: Operations that modify system state (Create, Update, Delete)
- **Queries**: Operations that retrieve data without modifying state (Read)

### Benefits

1. **Independent Scaling**: Scale read and write operations separately
2. **Performance Optimization**: Optimize handlers for specific use cases
3. **Maintainability**: Clear separation of concerns
4. **Testability**: Easy to test individual handlers in isolation

### Implementation Details

Both microservices implement CQRS with:

- **CommandBus**: Routes commands to appropriate handlers
- **QueryBus**: Routes queries to appropriate handlers
- **Command Handlers**: Process write operations
- **Query Handlers**: Process read operations

#### Example: Creating a User

```javascript
// Command execution
const user = await CommandBus.execute({
  type: 'CreateUser',
  payload: { name: 'John Doe', email: 'john@example.com' }
});
```

#### Example: Getting All Users

```javascript
// Query execution
const users = await QueryBus.execute({
  type: 'GetAllUsers',
  payload: {}
});
```

For detailed CQRS documentation, see:
- [Microservice 1 CQRS Documentation](microservice_1/CQRS_README.md)
- [Microservice 2 CQRS Documentation](microservice_2/CQRS_README.md)

## Microservices

### Microservice 1

**Port**: 3000

**Responsibilities**:
- User Management (Create, Read, Update, Delete)
- Authentication & Authorization (JWT)
- Campaign Management
- Real-time Communication (WebSocket, SSE)
- Rate Limiting

**Key Features**:
- CQRS with Command/Query separation
- JWT-based authentication with refresh tokens
- Multiple rate limiting algorithms
- Redis caching integration
- WebSocket server for real-time updates
- Server-Sent Events (SSE) support

**Health Check**:
```bash
curl http://localhost:3000/
```

### Microservice 2

**Port**: 3001

**Responsibilities**:
- Message Posting
- Feed Management
- Cross-service communication

**Key Features**:
- CQRS implementation
- Message processing
- Database integration
- Webhook support

**Health Check**:
```bash
curl http://localhost:3001/
```

## API Documentation

### Microservice 1 API

#### Authentication

**Login**
```http
POST /login
Content-Type: application/json

{
  "username": "madhan",
  "password": "raj"
}
```

**Refresh Token**
```http
POST /refresh
Content-Type: application/json

{
  "refreshToken": "<your-refresh-token>"
}
```

#### User Management

**Get All Users**
```http
GET /users
Authorization: Bearer <access-token>
```

**Get User by ID**
```http
GET /users/:id
Authorization: Bearer <access-token>
```

**Create User**
```http
POST /users
Content-Type: application/json
Authorization: Bearer <access-token>

{
  "name": "John Doe",
  "email": "john@example.com"
}
```

**Update User**
```http
PUT /users/:id
Content-Type: application/json
Authorization: Bearer <access-token>

{
  "name": "Jane Doe",
  "email": "jane@example.com"
}
```

**Delete User**
```http
DELETE /users/:id
Authorization: Bearer <access-token>
```

#### Messages

**Get Messages**
```http
GET /getmessages
Authorization: Bearer <access-token>
```

**Add Message**
```http
PUT /add-message
Content-Type: application/json
Authorization: Bearer <access-token>

{
  "message": "Hello, World!"
}
```

#### Campaigns

**Publish Campaign**
```http
GET /publish-campaign
Authorization: Bearer <access-token>
```

#### Server-Sent Events

**Connect to SSE**
```http
GET /events-source
Authorization: Bearer <access-token>
```

### Microservice 2 API

#### Messages

**Post Message**
```http
POST /post-message
Content-Type: application/json

{
  "message": "Hello, World!"
}
```

## Development

### Adding New Features

1. **Create Command Handler** (for write operations):
   ```javascript
   // microservice_1/cqrs/commands/NewCommand.js
   class NewCommand {
     async handle(payload) {
       // Implementation
     }
   }
   ```

2. **Register Command** in `cqrs/index.js`:
   ```javascript
   CommandBus.register('NewCommand', new NewCommand());
   ```

3. **Use Command** in handlers:
   ```javascript
   await CommandBus.execute({
     type: 'NewCommand',
     payload: { /* data */ }
   });
   ```

### Code Style

- Use ES6+ features
- Follow async/await patterns
- Implement proper error handling
- Write meaningful comments
- Follow existing naming conventions

### Testing

```bash
# Run tests (when implemented)
cd microservice_1
npm test

cd ../microservice_2
npm test
```

## Deployment

### Docker Deployment

Create `Dockerfile` for each service:

**microservice_1/Dockerfile**:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN yarn install
COPY . .
EXPOSE 3000
CMD ["yarn", "start"]
```

**microservice_2/Dockerfile**:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN yarn install
COPY . .
EXPOSE 3001
CMD ["yarn", "start"]
```

**docker-compose.yml**:
```yaml
version: '3.8'
services:
  microservice-1:
    build: ./microservice_1
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://...
      - REDIS_URL=redis://redis:6379
    depends_on:
      - postgres
      - redis
  
  microservice-2:
    build: ./microservice_2
    ports:
      - "3001:3001"
    environment:
      - DATABASE_URL=postgresql://...
    depends_on:
      - postgres
  
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: microservices
      POSTGRES_USER: user
      POSTGRES_PASSWORD: password
    ports:
      - "5432:5432"
  
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
```

Run with:
```bash
docker-compose up -d
```

## Monitoring and Logging

### Application Logs

Both services log important events:
- Service startup
- CQRS handler registration
- Request handling
- Errors and exceptions

### Health Checks

Monitor service health:
```bash
# Microservice 1
curl http://localhost:3000/

# Microservice 2
curl http://localhost:3001/
```

## Troubleshooting

### Common Issues

**Service won't start**
- Check if port is already in use
- Verify environment variables are set
- Ensure PostgreSQL and Redis are running

**Database connection errors**
- Verify DATABASE_URL is correct
- Check PostgreSQL is running
- Ensure database exists

**Redis connection errors**
- Verify Redis is running
- Check REDIS_URL configuration

**CQRS handler not found**
- Ensure handler is registered in `cqrs/index.js`
- Check handler file exists
- Verify handler is exported

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Write tests
5. Submit a pull request

## License

ISC License

## Support

For issues, questions, or contributions, please refer to:
- Microservice 1: [CQRS_README.md](microservice_1/CQRS_README.md)
- Microservice 2: [CQRS_README.md](microservice_2/CQRS_README.md)

---

**Built with ❤️ using Node.js, PostgreSQL, Redis, and CQRS pattern**