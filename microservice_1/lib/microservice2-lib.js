require('dotenv').config();

class Microservice2 {
  constructor() {
    this.host = process.env.MICROSERVICE2_HOST || 'http://localhost:3001';
    this.timeout = parseInt(process.env.REQUEST_TIMEOUT) || 10000; // 10 seconds default
  }

  /**
   * Send message to microservice 2
   * @param {*} message - The message to send
   * @returns {Promise<Object>} Response from microservice 2
   */
  async sendMessage(message) {
    try {
      if (!message) {
        throw new Error('Message is required');
      }

      const url = `${this.host}/post-message`;
      
      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const request = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
        signal: controller.signal
      };

      let response;
      try {
        response = await fetch(url, request);
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
        }

        const data = await response.json();
        return data;
      } finally {
        // ensure timer is cleared in all code paths to avoid leaking timers
        clearTimeout(timeoutId);
      }
    } catch (error) {
      console.error('Send message to microservice 2 failed:', error);
      
      if (error.name === 'AbortError') {
        throw new Error('Request timeout - microservice 2 did not respond in time');
      }
      
      throw new Error(`Failed to send message: ${error.message}`);
    }
  }
}

module.exports = Microservice2;
