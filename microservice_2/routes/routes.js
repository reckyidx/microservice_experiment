const { CommandBus } = require('../cqrs');
const Service = require('../service/index');

class Request {
  constructor() {
    this.service = new Service();
  }

  routeHandler(path, method, req, res) {
    try {
      // Set content type header once
      res.setHeader('Content-Type', 'application/json');

      switch (method) {
        case 'GET':
          this.handleGetRequest(path, req, res);
          break;
        case 'POST':
          this.handlePostRequest(path, req, res);
          break;
        default:
          this.handleNotFound(res);
      }
    } catch (error) {
      console.error('Error handling request:', error);
      this.handleServerError(res, error);
    }
  }

  async handleGetRequest(path, req, res) {
    try {
      switch (path) {
        case '/':
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: "Hello from microservice_2 - GET request" }));
          break;
        default:
          this.handleNotFound(res);
      }
    } catch (error) {
      console.error('GET request error:', error);
      this.handleServerError(res, error);
    }
  }

  async handlePostRequest(path, req, res) {
    try {
      switch (path) {
        case '/post-message':
          let body = '';
          req.on('data', chunk => {
            body += chunk.toString();
          });
          req.on('end', async () => {
            try {
              const data = JSON.parse(body);
              await CommandBus.execute({
                type: 'PostMessage',
                payload: { message: data.message }
              });
              res.writeHead(201, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                success: true,
                message: "message published"
              }));
            } catch (parseError) {
              console.error('JSON parse error:', parseError);
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                success: false,
                error: "Insertion failed"
              }));
            }
          });
          break;
        default:
          this.handleNotFound(res);
      }
    } catch (error) {
      console.error('POST request error:', error);
      this.handleServerError(res, error);
    }
  }

  handleNotFound(res) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: false,
      error: "Route not found"
    }));
  }

  handleServerError(res, error) {
    console.error('Server error:', error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: false,
      error: "Internal server error",
      details: error.message
    }));
  }
}

module.exports = Request;
