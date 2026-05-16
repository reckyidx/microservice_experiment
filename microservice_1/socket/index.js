const { WebSocketServer } = require('ws');
const Constants = require('../lib/constants');
const Helper = require('./utils/helper');
const redis = require('../lib/redis');

class Socket {
  constructor() {
    this.wss = null;
    this.clients = new Map();
    this.port = 8080;
    this.redisClient = redis;
  }


  _socketHandlers() {
    //update redis connection details
    this.wss.on('connection', (ws, req) => {
      const username = "" + Helper._getUserId(req);

      this.clients.set(username, ws);

      // mark user online (use wrapper)
      this.redisClient.sAdd(username).catch(err => console.error('sAdd failed', err));

      ws.clientId = username; // attach client id to track ws

      // retrieve any offline messages for this socket
      this.retrieveOfflineMessage(ws, username).catch(err => console.error('retrieveOfflineMessage failed', err));

      ws.send(JSON.stringify({
        type: "connection",
        message: "socket connection established",
        clientId: username
      }));

      ws.on('message', (message) => {
        this._handleMessage(ws, message);
      });

      ws.on('error', (error) => {
        console.error('websocket connection error:', error);
        this.redisClient.sRem(username).catch(err => console.error('sRem failed', err));
      });

      ws.on('close', () => {
        console.log(`Client ${username} closed`);
        this.clients.delete(username);
        ws.removeAllListeners();
        this.redisClient.sRem(username).catch(err => console.error('sRem failed', err));
      });
    })
  }

  _handleMessage(ws, SenderMessage) {
    try {
      const { type, message } = JSON.parse(SenderMessage);
      if (type === Constants.messageType.private) {
        const { receiverId, content } = message;
        if (!receiverId) {
          // receiver was not in the online 
          // TODO: design the fallback
        }

        const receiverWS = this.clients.get(parseInt(receiverId));

        if (receiverWS && receiverWS.readyState === Constants.readyState[1]) {
          receiverWS.send(
            JSON.stringify(
              {
                type: Constants.messageType.private,
                senderId: ws.clientId,
                content: content,
                timestamp: new Date().toISOString()
              }
            )
          )
        } else {
          // receiver was not in the online. store the message in redis for later delivery (use wrapper)
          const messageKey = `offline:${receiverId}`;
          this.redisClient.rPush(messageKey, JSON.stringify({
            senderId: ws.clientId,
            content: content,
            timestamp: new Date().toISOString()
          })).catch(err => console.error('failed to store offline message', err));
        }
      } else {
        // TODO: notify to all user
      }
    } catch (error) {
      console.error('Handle parsing message failed', error);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Message acknowledgement failed'
      }));
    }
  }

  async retrieveOfflineMessage(ws, username) {
    try {
      const messageKey = `offline:${username}`;
      const payload = await this.redisClient.get(messageKey);
      if (!payload) return;

      const parsed = JSON.parse(payload);
      ws.send(JSON.stringify({
        type: Constants.messageType.private,
        senderId: parsed.senderId,
        content: parsed.content,
        timestamp: parsed.timestamp
      }));

      // remove after delivering
      await this.redisClient.del(messageKey).catch(err => console.error('failed to del offline key', err));
    } catch (err) {
      console.error('retrieveOfflineMessage error', err);
    }
  }

  start() {
    this.wss = new WebSocketServer({ port: this.port });
    this._socketHandlers();
  }
}

module.exports = new Socket();