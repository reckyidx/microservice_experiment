# Microservice 2

A simplified microservice with only one GET route, cloned from microservice_1 structure.

## Structure

```
microservice_2/
├── package.json
├── server.js
├── routes/
│   └── routes.js
├── .env.example
└── README.md
```

## Features

- Single GET endpoint at `/`
- Runs on port 3001
- Simple HTTP server using Node.js built-in modules
- No database dependencies (simplified from microservice_1)

## Installation

```bash
npm install
```

## Usage

Start the server:
```bash
npm start
```

The server will run on `http://localhost:3001`

## API Endpoint

### GET /

Returns a simple JSON response:

```json
{
  "message": "Hello from microservice_2 - GET request"
}
```

## Differences from microservice_1

- Only one GET route (`/`) instead of multiple routes
- No database configuration or dependencies
- No service layer or processor layer
- Simplified routing logic
- Port changed to 3001 to avoid conflicts
