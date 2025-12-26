const bcrypt = require('bcryptjs');
const { query, queryOne, insert } = require('../utils/dbHelpers');

class User {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.email = data.email;
    this.password = data.password;
    this.role = data.role || 'staff';
    this.isActive = data.isActive !== undefined ? data.isActive : true;
  }

  // Hash password before saving
  static async hashPassword(password) {
    return await bcrypt.hash(password, 10);
  }

  // Compare password
  async comparePassword(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
  }

  // Find user by email
  static async findByEmail(email) {
    const sql = 'SELECT * FROM users WHERE email = ?';
    const user = await queryOne(sql, [email]);
    return user ? new User(user) : null;
  }

  // Find user by ID
  static async findById(id) {
    const sql = 'SELECT * FROM users WHERE id = ?';
    const user = await queryOne(sql, [id]);
    return user ? new User(user) : null;
  }

  // Create new user
  async save() {
    if (this.id) {
      // Update existing user
      const sql = `UPDATE users SET 
        name = ?, 
        email = ?, 
        password = ?, 
        role = ?, 
        isActive = ?,
        updatedAt = NOW()
        WHERE id = ?`;
      await query(sql, [
        this.name,
        this.email,
        this.password,
        this.role,
        this.isActive,
        this.id
      ]);
      return this;
    } else {
      // Insert new user
      const hashedPassword = await User.hashPassword(this.password);
      const sql = `INSERT INTO users (name, email, password, role, isActive) 
        VALUES (?, ?, ?, ?, ?)`;
      const insertId = await insert(sql, [
        this.name,
        this.email,
        hashedPassword,
        this.role,
        this.isActive
      ]);
      this.id = insertId;
      return this;
    }
  }

  // Convert to JSON (exclude password)
  toJSON() {
    return {
      id: this.id,
      _id: this.id, // For compatibility
      name: this.name,
      email: this.email,
      role: this.role,
      isActive: this.isActive
    };
  }
}

module.exports = User;
