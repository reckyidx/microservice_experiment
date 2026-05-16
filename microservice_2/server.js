const http = require('http');
const { initializeCQRS } = require('./cqrs');
const Request = require('./routes/routes');

class Server {
  constructor() {
    this.port = 3001;
    this.server = http.createServer(this.handleServerCreation.bind(this));
    this.request = new Request();
  }

  handleServerCreation(req, res) {
    // Route handling
    const method = req.method;
    const path = req.url;
    this.request.routeHandler(path, method, req, res);
  }

  handleClientCreation() {
    console.log('called by default 2');
  }

  start() {
    this.server.listen(this.port, () => {
      // Initialize CQRS handlers
      initializeCQRS();
      console.log(`port is running on ${this.port}`);
    });
  }
}

const server = new Server();
server.start();
