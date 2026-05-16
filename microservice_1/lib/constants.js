const Constants = {
  messageType: {
    private: 'private_message',
    broadcast: 'broadcast_message'
  },
  readyState: {
    0: 'CONNECTING',
    1: 'OPEN',
    2: 'CLOSING',
    3: 'CLOSED'
  }
}

module.exports = Constants;