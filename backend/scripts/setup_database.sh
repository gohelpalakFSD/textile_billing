#!/bin/bash

# Database setup script
# This script creates the database and runs the schema

echo "Setting up MySQL database..."

# Database credentials from .env or defaults
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD:-}"
DB_NAME="${DB_NAME:-textile_billing}"

# Create database
if [ -z "$DB_PASSWORD" ]; then
    mysql -u "$DB_USER" -e "CREATE DATABASE IF NOT EXISTS $DB_NAME;"
    mysql -u "$DB_USER" "$DB_NAME" < database/schema.sql
else
    mysql -u "$DB_USER" -p"$DB_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS $DB_NAME;"
    mysql -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < database/schema.sql
fi

echo "✅ Database setup complete!"

