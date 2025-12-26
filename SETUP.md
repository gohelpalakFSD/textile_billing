# Quick Setup Guide

## Step 1: Install MongoDB

### macOS (using Homebrew)
```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

### Windows
Download and install from: https://www.mongodb.com/try/download/community

### Linux
```bash
sudo apt-get install mongodb
sudo systemctl start mongodb
```

## Step 2: Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env file with your MongoDB URI
npm run seed  # Creates admin user and sample data
npm run dev   # Start backend server
```

## Step 3: Frontend Setup

```bash
cd frontend
npm install
npm start
```

## Step 4: Access the Application

1. Open browser: http://localhost:3000
2. Login with:
   - Email: `admin@textile.com`
   - Password: `admin123`

## Default Users (after seeding)

- **Admin**: admin@textile.com / admin123
- **Staff**: staff@textile.com / staff123

## Troubleshooting

### MongoDB Connection Error
- Ensure MongoDB is running: `mongod` or `brew services start mongodb-community`
- Check MongoDB URI in `.env` file

### Port Already in Use
- Backend: Change PORT in `.env` file
- Frontend: React will prompt to use a different port

### Module Not Found
- Delete `node_modules` and `package-lock.json`
- Run `npm install` again


