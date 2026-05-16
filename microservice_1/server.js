const http = require('http');
// require('dotenv').config();
const { initializeCQRS } = require('./cqrs');
const Request = require('./routes/routes');
const Socket = require('./socket/index');
const Redis = require('./lib/redis');
const kafkaOrderHandler = require('./kafka/handlers/orderHandler');
const kafkaConsumer = require('./kafka/consumer');
const kafkaProducer = require('./kafka/producer');

class Server {
  constructor() {
    this.port = parseInt(process.env.PORT) || 3000;
    this.server = http.createServer(this.handleServerCreation.bind(this));
    this.request = new Request();
  }

  handleServerCreation(req, res) {
    const method = req.method;
    const path = req.url;

    try {
      this.request.routeHandler(path, method, req, res);
    } catch (error) {
      console.error('Server error:', error);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          error: 'Internal server error',
          message: error.message
        }));
      }
    }
  }

  /*
  initialize web socket
  */
  async initializeWebSocket() {
    return Socket.start();
  }

  /*
    Start Redis Server (awaitable)
  */
  async initializeRedis() {
    return Redis.start();
  }

  /*
    Initialize Kafka Producer and Consumer
  */
  async initializeKafka() {
    try {
      // Connect Kafka producer
      await kafkaProducer.connect();
      
      // Initialize order handler and subscribe to topics
      await kafkaOrderHandler.initialize();
      
      // Start Kafka consumer
      await kafkaConsumer.start();
      
      console.log('✅ Kafka initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Kafka:', error);
      throw error;
    }
  }

  /*
    Start the server, ensure Redis is started before websocket
  */
  async start() {
    this.server.listen(this.port, async () => {
      try {
        // Initialize CQRS handlers
        initializeCQRS();
        
        await this.initializeRedis();
        await this.initializeWebSocket();
        await this.initializeKafka();
        console.log(`Server is running on port ${this.port}`);
      } catch (err) {
        console.error('Failed to start services:', err);
        process.exit(1);
      }
    });

    // Graceful shutdown handlers to avoid resource leaks
    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      try {
        // close HTTP server (stop accepting new connections)
        this.server.close(() => console.log('HTTP server closed'));

        // stop Redis client
        const Redis = require('./lib/redis');
        await Redis.stop();

        // stop WebSocket server if running
        const Socket = require('./socket/index');
        if (Socket && typeof Socket.stop === 'function') {
          await Socket.stop();
          console.log('WebSocket server stopped');
        }

        // stop Kafka producer and consumer
        try {
          await kafkaProducer.disconnect();
          await kafkaConsumer.disconnect();
          console.log('Kafka connections closed');
        } catch (error) {
          console.error('Error closing Kafka connections:', error);
        }
      } catch (err) {
        console.error('Error during shutdown:', err);
      } finally {
        process.exit(0);
      }
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  }
}

// Start the server
const server = new Server();
server.start();
