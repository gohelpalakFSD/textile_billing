# MySQL Conversion Guide

This document outlines the conversion from MongoDB (Mongoose) to MySQL (mysql2).

## Completed Conversions

1. ✅ **Package.json** - Updated to use mysql2 instead of mongoose
2. ✅ **Database Connection** - Created `backend/config/database.js` with MySQL connection pool
3. ✅ **SQL Schema** - Created `backend/database/schema.sql` with all table definitions
4. ✅ **User Model & Auth Routes** - Fully converted to MySQL
5. ✅ **Vendor Model & Routes** - Fully converted to MySQL
6. ✅ **Auth Middleware** - Updated to use MySQL User model
7. ✅ **Server.js** - Updated to use MySQL connection

## Remaining Conversions

The following models and routes still need to be converted:

### Models to Convert:
- [ ] GrayPurchase (with nested lots and takas)
- [ ] GrayIssue (with nested lots and takas)
- [ ] PrintingReturn (with nested lots and takas)
- [ ] Cutting (with cutting items)
- [ ] Payment

### Routes to Convert:
- [ ] grayPurchase.js
- [ ] grayIssue.js
- [ ] printingReturn.js
- [ ] cutting.js
- [ ] billing.js
- [ ] invoices.js
- [ ] dashboard.js

## Database Setup

1. Create MySQL database:
```sql
CREATE DATABASE textile_billing;
```

2. Run the schema file:
```bash
mysql -u root -p textile_billing < backend/database/schema.sql
```

3. Update `.env` file:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=textile_billing
```

## Key Changes

### Model Pattern
- Old: Mongoose schemas with `mongoose.model()`
- New: ES6 classes with static methods for queries

### Query Pattern
- Old: `Model.find()`, `Model.findById()`, `Model.findOne()`
- New: `Model.find()`, `Model.findById()`, `Model.findByEmail()` (static methods)

### ID Handling
- Old: `_id` (MongoDB ObjectId)
- New: `id` (MySQL INT AUTO_INCREMENT)
- Both `id` and `_id` are provided in JSON for compatibility

### Nested Documents
- Old: Embedded documents in MongoDB
- New: Separate tables with foreign keys in MySQL

## Helper Functions

All models use `backend/utils/dbHelpers.js`:
- `query(sql, params)` - Execute query and return results
- `queryOne(sql, params)` - Execute query and return first row
- `insert(sql, params)` - Insert and return insertId

## Next Steps

1. Convert remaining models following the User/Vendor pattern
2. Convert routes to use new model methods
3. Handle nested data (lots/takas) with separate table inserts
4. Update all populate() calls to use JOIN queries
5. Test all endpoints

