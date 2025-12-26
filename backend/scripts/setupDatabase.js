const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function setupDatabase() {
  const config = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  };

  try {
    console.log('🔌 Connecting to MySQL...');
    const connection = await mysql.createConnection(config);

    // Create database
    const dbName = process.env.DB_NAME || 'textile_billing';
    console.log(`📦 Creating database: ${dbName}...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    console.log(`✅ Database '${dbName}' created or already exists!`);

    // Use the database
    await connection.query(`USE \`${dbName}\``);

    // Read and execute schema
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    console.log('📄 Reading schema file...');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Remove the USE statement if present (we already used it)
    const schemaWithoutUse = schema.replace(/USE\s+textile_billing\s*;/i, '');

    console.log('🔨 Executing schema...');
    await connection.query(schemaWithoutUse);
    console.log('✅ Schema executed successfully!');

    await connection.end();
    console.log('\n🎉 Database setup complete!');
    console.log('You can now start your server.');
  } catch (error) {
    console.error('❌ Error setting up database:', error.message);
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\n⚠️  MySQL Access Denied!');
      console.error('Please check your .env file credentials.');
    }
    process.exit(1);
  }
}

setupDatabase();

