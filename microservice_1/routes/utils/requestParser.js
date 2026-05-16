
async function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    const MAX_BODY = parseInt(process.env.MAX_BODY_BYTES, 10) || 1_048_576; // 1 MB default

    function cleanup() {
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
    }

    function onData(chunk) {
      body += chunk.toString();
      if (body.length > MAX_BODY) {
        cleanup();
        reject(new Error('Request body too large'));
        // consume the rest by destroying the socket to free resources
        if (req.socket && !req.socket.destroyed) req.socket.destroy();
      }
    }

    function onEnd() {
      cleanup();
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error('Invalid JSON data'));
      }
    }

    function onError(err) {
      cleanup();
      reject(err);
    }

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

async function callMicroservice2() {
  const microservice2Host = process.env.MICROSERVICE2_HOST || 'http://localhost:3001';
  const response = await fetch(microservice2Host);
  return response.json();
}

module.exports = {
  parseRequestBody,
  callMicroservice2
};
