const db = require('../config/database');

// Helper function to execute queries
const query = async (sql, params = []) => {
  try {
    const [results] = await db.execute(sql, params);
    return results;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
};

// Helper function to get a single row
const queryOne = async (sql, params = []) => {
  const results = await query(sql, params);
  return results[0] || null;
};

// Helper function to insert and get inserted ID
const insert = async (sql, params = []) => {
  const result = await query(sql, params);
  return result.insertId;
};

module.exports = {
  query,
  queryOne,
  insert,
  db
};

