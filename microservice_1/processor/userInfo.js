const db = require('../config/database');

class UserInfo {
  async getAllUsers() {
    try {
      const result = await db.query('SELECT * FROM microservice_1 ORDER BY created_date DESC');
      return result.rows;
    } catch (error) {
      console.error('Error getting all users:', error);
      throw new Error('Failed to fetch users');
    }
  }

  async getUserById(id) {
    try {
      if (!id) {
        throw new Error('User ID is required');
      }
      
      const result = await db.query('SELECT * FROM users WHERE id = $1', [id]);
      return result.rows[0];
    } catch (error) {
      console.error('Error getting user by ID:', error);
      throw new Error('Failed to fetch user');
    }
  }

  async getUserByEmail(email) {
    try {
      if (!email) {
        throw new Error('Email is required');
      }
      
      const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
      return result.rows[0];
    } catch (error) {
      console.error('Error getting user by email:', error);
      throw new Error('Failed to fetch user by email');
    }
  }

  async createUser(name, email) {
    try {
      if (!name || !email) {
        throw new Error('Name and email are required');
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Invalid email format');
      }

      // Check if email already exists
      const existingUser = await this.getUserByEmail(email);
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      const result = await db.query(
        'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *',
        [name, email]
      );
      return result.rows[0];
    } catch (error) {
      console.error('Error creating user:', error);
      if (error.message === 'User with this email already exists' || 
          error.message === 'Invalid email format') {
        throw error;
      }
      throw new Error('Failed to create user');
    }
  }

  async updateUser(id, name, email) {
    try {
      if (!id || !name || !email) {
        throw new Error('ID, name, and email are required');
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Invalid email format');
      }

      // Check if user exists
      const existingUser = await this.getUserById(id);
      if (!existingUser) {
        throw new Error('User not found');
      }

      const result = await db.query(
        'UPDATE users SET name = $1, email = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 RETURNING *',
        [name, email, id]
      );
      return result.rows[0];
    } catch (error) {
      console.error('Error updating user:', error);
      if (error.message === 'User not found' || 
          error.message === 'Invalid email format') {
        throw error;
      }
      throw new Error('Failed to update user');
    }
  }

  async deleteUser(id) {
    try {
      if (!id) {
        throw new Error('User ID is required');
      }

      // Check if user exists
      const existingUser = await this.getUserById(id);
      if (!existingUser) {
        throw new Error('User not found');
      }

      const result = await db.query('DELETE FROM users WHERE id = $1 RETURNING *', [id]);
      return result.rows[0];
    } catch (error) {
      console.error('Error deleting user:', error);
      if (error.message === 'User not found') {
        throw error;
      }
      throw new Error('Failed to delete user');
    }
  }
}

module.exports = UserInfo;
