# Kafka Integration Guide

This document explains the Kafka integration implemented in this microservice, demonstrating event-driven architecture using Apache Kafka for order processing.

## Table of Contents

1. [What is Apache Kafka?](#what-is-apache-kafka)
2. [Architecture Overview](#architecture-overview)
3. [Implementation Details](#implementation-details)
4. [Setup Instructions](#setup-instructions)
5. [API Endpoints](#api-endpoints)
6. [Testing the Implementation](#testing-the-implementation)
7. [Key Concepts](#key-concepts)
8. [Best Practices](#best-practices)

---

## What is Apache Kafka?

Apache Kafka is a distributed event streaming platform capable of handling trillions of events a day. It's designed for:

- **High throughput**: Process millions of messages per second
- **Low latency**: Real-time message delivery
- **Scalability**: Distribute across multiple servers
- **Durability**: Messages are persisted to disk
- **Fault tolerance**: Replication ensures data reliability

### Why Use Kafka?

1. **Decoupling**: Producers and consumers don't need to know about each other
2. **Asynchronous Processing**: Handle events in the background
3. **Event Sourcing**: Maintain a log of all events
4. **Scalability**: Add more consumers as needed
5. **Reliability**: Messages are guaranteed to be delivered

---

## Architecture Overview

### Event-Driven Order Processing

Our implementation demonstrates a complete order processing system using Kafka:

```
┌─────────────┐       Kafka Topic        ┌─────────────┐
│             │  orders-topic            │             │
│   Client    │─────────────────────────▶│  Producer   │
│   (HTTP)    │                          │             │
└─────────────┘                          └──────┬──────┘
                                               │
                                               │ Publishes
                                               │
┌─────────────┐       Kafka Topic        ┌──────▼──────┐
│             │  order-updates-topic     │             │
│   Client    │◀─────────────────────────│   Consumer  │
│   (HTTP)    │                          │             │
└─────────────┘                          └──────┬──────┘
                                               │
                                               │ Subscribes &
                                               │ Processes
                                               │
                                    ┌──────────▼──────────┐
                                    │   Order Handler      │
                                    │                      │
                                    │ • Process Payment    │
                                    │ • Ship Order         │
                                    │ • Send Notifications │
                                    │ • Complete Order     │
                                    └─────────────────────┘
```

### Topics

1. **orders-topic**: New orders are published here
2. **order-updates-topic**: Order status updates are published here

---

## Implementation Details

### Project Structure

```
kafka/
├── config.js                 # Kafka configuration (producer, consumer)
├── producer.js               # Producer service for publishing messages
├── consumer.js               # Consumer service for consuming messages
└── handlers/
    └── orderHandler.js       # Order processing business logic

routes/handlers/
└── kafkaHandler.js           # HTTP API handlers for Kafka endpoints
```

### Core Components

#### 1. Kafka Producer (`kafka/producer.js`)

The producer is responsible for sending messages to Kafka topics:

```javascript
const kafkaProducer = require('./kafka/producer');

// Send a single message
await kafkaProducer.sendMessage('orders-topic', orderData, orderId);

// Send multiple messages (batch)
await kafkaProducer.sendBatch('orders-topic', messages);
```

**Features:**
- Automatic connection management
- Idempotent writes (prevents duplicates)
- Retry mechanism for failed sends
- Automatic topic creation

#### 2. Kafka Consumer (`kafka/consumer.js`)

The consumer subscribes to topics and processes messages:

```javascript
const kafkaConsumer = require('./kafka/consumer');

// Subscribe to a topic
await kafkaConsumer.subscribe('order-updates-topic');

// Register a message handler
kafkaConsumer.onMessage('order-updates-topic', async (message, key) => {
  // Process the message
});

// Start consuming
await kafkaConsumer.start();
```

**Features:**
- Message handlers per topic
- Automatic deserialization
- Error handling
- Graceful shutdown

#### 3. Order Handler (`kafka/handlers/orderHandler.js`)

Implements the business logic for order processing:

```javascript
const kafkaOrderHandler = require('./kafka/handlers/orderHandler');

// Create a new order
const order = await kafkaOrderHandler.createOrder({
  customerId: 'customer-123',
  items: [{ productId: 'prod-1', quantity: 2 }],
  totalAmount: 99.99
});

// Update order status
await kafkaOrderHandler.updateOrderStatus('order-123', 'PROCESSING');
```

**Order Status Flow:**
```
PENDING → PAID → PROCESSING → SHIPPED → DELIVERED
          ↓
       CANCELLED
```

---

## Setup Instructions

### Prerequisites

1. **Docker**: Required to run Kafka locally
2. **Node.js**: v14 or higher
3. **npm or yarn**: Package manager

### Step 1: Install Dependencies

```bash
npm install
```

This installs `kafkajs`, the Node.js client for Apache Kafka.

### Step 2: Start Kafka with Docker

Create a `docker-compose.yml` file:

```yaml
version: '3'
services:
  zookeeper:
    image: confluentinc/cp-zookeeper:latest
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
      ZOOKEEPER_TICK_TIME: 2000
    ports:
      - "2181:2181"

  kafka:
    image: confluentinc/cp-kafka:latest
    depends_on:
      - zookeeper
    ports:
      - "9092:9092"
      - "9101:9101"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: PLAINTEXT:PLAINTEXT
      KAFKA_INTER_BROKER_LISTENER_NAME: PLAINTEXT
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
      KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: 1
      KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: 1
```

Start Kafka:

```bash
docker-compose up -d
```

Verify Kafka is running:

```bash
docker ps
```

### Step 3: Configure Kafka

The Kafka configuration is in `kafka/config.js`:

```javascript
const kafkaConfig = {
  clientId: 'microservice-1',
  brokers: ['localhost:9092'],  // Kafka broker address
  connectionTimeout: 10000,
  requestTimeout: 30000,
};
```

### Step 4: Start the Microservice

```bash
npm start
```

The server will automatically:
1. Connect to Kafka producer
2. Subscribe to topics
3. Start the consumer
4. Begin processing messages

---

## API Endpoints

All order endpoints use Kafka for event-driven processing:

### 1. Create Order

**POST** `/api/orders`

Create a new order and publish it to Kafka.

**Request Body:**
```json
{
  "customerId": "customer-123",
  "items": [
    {
      "productId": "prod-1",
      "name": "Laptop",
      "quantity": 1,
      "price": 999.99
    }
  ],
  "totalAmount": 999.99
}
```

**Response:**
```json
{
  "success": true,
  "message": "Order created successfully and published to Kafka",
  "data": {
    "orderId": "order-1679234567890-abc123",
    "customerId": "customer-123",
    "items": [...],
    "totalAmount": 999.99,
    "status": "PENDING",
    "createdAt": "2024-03-19T08:00:00.000Z"
  }
}
```

### 2. Get All Orders

**GET** `/api/orders`

Retrieve all orders from local storage.

**Response:**
```json
{
  "success": true,
  "message": "Orders retrieved successfully",
  "count": 2,
  "data": [
    {
      "orderId": "order-1679234567890-abc123",
      "status": "PROCESSING",
      ...
    }
  ]
}
```

### 3. Get Specific Order

**GET** `/api/orders/:orderId`

Retrieve a specific order by ID.

**Response:**
```json
{
  "success": true,
  "message": "Order retrieved successfully",
  "data": {
    "orderId": "order-1679234567890-abc123",
    "status": "SHIPPED",
    ...
  }
}
```

### 4. Cancel Order

**PUT** `/api/orders/cancel`

Cancel an order by publishing cancellation event to Kafka.

**Request Body:**
```json
{
  "orderId": "order-1679234567890-abc123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Order cancellation request published to Kafka",
  "data": {
    "orderId": "order-1679234567890-abc123",
    "status": "CANCELLING"
  }
}
```

### 5. Process Order Manually

**POST** `/api/orders/process`

Manually update order status (for demo/testing purposes).

**Request Body:**
```json
{
  "orderId": "order-1679234567890-abc123",
  "status": "PROCESSING"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Order status updated to PROCESSING and published to Kafka",
  "data": {
    "orderId": "order-1679234567890-abc123",
    "status": "PROCESSING"
  }
}
```

---

## Testing the Implementation

### Test with cURL

#### 1. Create an Order

```bash
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "customer-123",
    "items": [
      {
        "productId": "prod-1",
        "name": "Laptop",
        "quantity": 1,
        "price": 999.99
      }
    ],
    "totalAmount": 999.99
  }'
```

#### 2. Get All Orders

```bash
curl http://localhost:3000/api/orders
```

#### 3. Process an Order

```bash
curl -X POST http://localhost:3000/api/orders/process \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "order-1679234567890-abc123",
    "status": "PROCESSING"
  }'
```

#### 4. Cancel an Order

```bash
curl -X PUT http://localhost:3000/api/orders/cancel \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "order-1679234567890-abc123"
  }'
```

### Test with Postman

1. Import the following collection:

```json
{
  "info": {
    "name": "Kafka Order API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Create Order",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": {
          "raw": "http://localhost:3000/api/orders",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "orders"]
        },
        "body": {
          "mode": "raw",
          "raw": "{\n  \"customerId\": \"customer-123\",\n  \"items\": [{\n    \"productId\": \"prod-1\",\n    \"name\": \"Laptop\",\n    \"quantity\": 1,\n    \"price\": 999.99\n  }],\n  \"totalAmount\": 999.99\n}"
        }
      }
    },
    {
      "name": "Get All Orders",
      "request": {
        "method": "GET",
        "url": {
          "raw": "http://localhost:3000/api/orders",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "orders"]
        }
      }
    },
    {
      "name": "Process Order",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": {
          "raw": "http://localhost:3000/api/orders/process",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "orders", "process"]
        },
        "body": {
          "mode": "raw",
          "raw": "{\n  \"orderId\": \"order-1679234567890-abc123\",\n  \"status\": \"PROCESSING\"\n}"
        }
      }
    }
  ]
}
```

### Observe Kafka Messages

Watch the console to see Kafka messages being produced and consumed:

```
✅ Kafka producer connected successfully
✅ Subscribed to topic 'order-updates-topic'
📦 Order order-1679234567890-abc123 published to Kafka
📨 Received message from topic 'order-updates-topic': { ... }
🔄 Processing order update: order-1679234567890-abc123 -> PROCESSING
```

---

## Key Concepts

### Topics

A topic is a category or feed name to which records are published.

- **orders-topic**: New orders are published here
- **order-updates-topic**: Order status updates are published here

### Partitions

Topics are divided into partitions for parallelism. Messages with the same key always go to the same partition.

### Consumer Groups

Consumers can join a consumer group. Each partition is consumed by only one consumer in the group.

Our configuration:
```javascript
groupId: 'microservice-1-group'
```

### Offsets

Each message in a partition has a sequential offset. Consumers track which offsets they've processed.

### Idempotent Producer

Ensures messages aren't duplicated, even if retries occur.

```javascript
idempotent: true
```

---

## Best Practices

### 1. Error Handling

Always handle errors when producing/consuming:

```javascript
try {
  await kafkaProducer.sendMessage('topic', message);
} catch (error) {
  console.error('Failed to send message:', error);
  // Implement retry logic or dead letter queue
}
```

### 2. Message Schema

Use consistent message schemas:

```javascript
{
  "eventId": "unique-id",
  "eventType": "ORDER_CREATED",
  "timestamp": "2024-03-19T08:00:00.000Z",
  "data": { /* event data */ }
}
```

### 3. Backpressure

Handle high message volumes:

```javascript
const maxMessages = 1000;
let processedMessages = 0;

kafkaConsumer.onMessage('topic', async (message) => {
  if (processedMessages >= maxMessages) {
    // Implement throttling
  }
  processedMessages++;
  await processMessage(message);
});
```

### 4. Graceful Shutdown

Close connections properly:

```javascript
process.on('SIGINT', async () => {
  await kafkaProducer.disconnect();
  await kafkaConsumer.disconnect();
  process.exit(0);
});
```

### 5. Monitoring

Monitor Kafka metrics:

- Message throughput
- Consumer lag
- Broker health
- Disk usage

### 6. Data Persistence

For production, replace in-memory storage with a database:

```javascript
// Instead of:
this.orderStore = new Map();

// Use:
this.orderStore = new Database('orders');
```

---

## Troubleshooting

### Kafka Connection Refused

**Error:** `Connection refused`

**Solution:** 
1. Verify Kafka is running: `docker ps`
2. Check broker address in `kafka/config.js`
3. Ensure port 9092 is not blocked

### Topic Not Found

**Error:** `This server does not host this topic`

**Solution:**
- Enable `allowAutoTopicCreation: true` in config
- Or create topic manually:
  ```bash
  docker exec -it <kafka-container> kafka-topics --create \
    --bootstrap-server localhost:9092 \
    --topic orders-topic \
    --partitions 3 \
    --replication-factor 1
  ```

### Consumer Lag

**Symptom:** Messages are produced but not consumed

**Solution:**
1. Check consumer is running
2. Verify consumer group ID
3. Increase consumer instances
4. Check consumer logs for errors

### High Memory Usage

**Symptom:** Application consumes excessive memory

**Solution:**
1. Reduce `maxBytesPerPartition` in consumer config
2. Implement message batching
3. Add backpressure handling

---

## Next Steps

### Production Enhancements

1. **Database Integration**: Replace in-memory storage with PostgreSQL
2. **Authentication**: Add JWT authentication to Kafka endpoints
3. **Dead Letter Queue**: Handle failed messages
4. **Schema Registry**: Use Avro or Protobuf for message schemas
5. **Monitoring**: Integrate Prometheus/Grafana
6. **Multiple Consumers**: Scale out consumer instances
7. **Exactly-Once Semantics**: Implement transactional processing
8. **Message Encryption**: Encrypt sensitive data in messages

### Additional Features

- Order history tracking
- Customer notifications (email, SMS)
- Inventory management
- Payment gateway integration
- Analytics dashboard

---

## Resources

- [Apache Kafka Documentation](https://kafka.apache.org/documentation/)
- [kafkajs Documentation](https://kafka.js.org/docs)
- [Kafka Concepts](https://www.confluent.io/blog/apache-kafka/)
- [Event-Driven Architecture](https://martinfowler.com/articles/201701-event-driven.html)

---

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review Kafka logs: `docker logs <kafka-container>`
3. Check application console output
4. Verify network connectivity to Kafka broker

---

**Happy Streaming! 🚀**