const { Kafka } = require('kafkajs');

// Kafka configuration
const kafkaConfig = {
  clientId: 'microservice-1',
  brokers: ['localhost:9092'], // Default Kafka broker address
  connectionTimeout: 10000,
  requestTimeout: 30000,
};

// Create Kafka instance
const kafka = new Kafka(kafkaConfig);

// Producer configuration
const producer = kafka.producer({
  allowAutoTopicCreation: true,
  maxInFlightRequests: 1,
  idempotent: true,
  retry: {
    initialRetryTime: 100,
    retries: 8,
  },
});

// Consumer configuration
const consumer = kafka.consumer({
  groupId: 'microservice-1-group',
  allowAutoTopicCreation: true,
  sessionTimeout: 30000,
  heartbeatInterval: 3000,
  maxBytesPerPartition: 1048576, // 1MB
});

module.exports = {
  kafka,
  producer,
  consumer,
  kafkaConfig,
};