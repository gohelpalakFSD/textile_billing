const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Get MySQL credentials from environment variables
// Note: If DB_PASSWORD is not set or empty string, it will be undefined (no password)
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : undefined,
  database: process.env.DB_NAME || 'textile_billing',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
};

// Debug: Show what config is being used (without showing password)
console.log('📋 MySQL Configuration:');
console.log(`   Host: ${dbConfig.host}`);
console.log(`   User: ${dbConfig.user}`);
console.log(`   Password: ${dbConfig.password ? '***' : '(not set - will try without password)'}`);
console.log(`   Database: ${dbConfig.database}`);

// Create MySQL connection pool
const pool = mysql.createPool(dbConfig);

// Test connection
pool.getConnection()
  .then(connection => {
    console.log('✅ MySQL connected successfully');
    console.log(`   Database: ${dbConfig.database}`);
    console.log(`   Host: ${dbConfig.host}`);
    connection.release();
  })
  .catch(err => {
    console.error('❌ MySQL connection error:', err.message);
    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\n⚠️  MySQL Access Denied Error!');
      console.error('Please check your MySQL credentials in .env file.');
      console.error('\nYour .env file should have:');
      console.error('DB_HOST=localhost');
      console.error('DB_USER=root');
      console.error('DB_PASSWORD=your_mysql_password_here');
      console.error('DB_NAME=textile_billing');
      console.error('\n💡 If your MySQL root user has no password, you can either:');
      console.error('   1. Set DB_PASSWORD= (empty) in .env');
      console.error('   2. Or set a password for MySQL root user');
      console.error('\n📝 Current .env values being read:');
      console.error(`   DB_HOST: ${process.env.DB_HOST || '(not set)'}`);
      console.error(`   DB_USER: ${process.env.DB_USER || '(not set)'}`);
      console.error(`   DB_PASSWORD: ${process.env.DB_PASSWORD !== undefined ? '(set)' : '(NOT SET)'}`);
      console.error(`   DB_NAME: ${process.env.DB_NAME || '(not set)'}`);
    } else if (err.code === 'ER_BAD_DB_ERROR') {
      console.error('\n⚠️  Database does not exist!');
      console.error(`Please create the database: ${dbConfig.database}`);
      console.error('Run: mysql -u root -p -e "CREATE DATABASE textile_billing;"');
    }
  });

module.exports = pool;

