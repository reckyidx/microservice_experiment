class Helper {
  static sequence = 0
  constructor() {
    this.sequence = 0;
  }
  static _getUserId(req) {
    const auth = req.headers['authorization'];
    if(!auth){
      throw new error('Not a authorized user')
    }
    const token = auth.split(' ').pop();
    const credentials = new Buffer(token, 'base64').toString();
    const [username] = credentials.split(':');
    return username;
  }
}

module.exports = Helper;