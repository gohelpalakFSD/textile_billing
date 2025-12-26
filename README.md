# Textile Gray–Printing Billing & Chalan Management System

A complete web-based ERP system for textile businesses to manage gray fabric purchases, printing job work, returns, and billing.

## Features

- ✅ **Gray Purchase Entry** - Record gray fabric purchases from suppliers
- ✅ **Gray Issue to Printing** - Track gray fabric sent to printing vendors
- ✅ **Printing Return Entry** - Record processed fabric returns with wastage tracking
- ✅ **Automatic Billing** - Auto-calculate payable amounts for suppliers and vendors
- ✅ **Vendor Ledgers** - Complete vendor-wise transaction history
- ✅ **Stock Management** - Real-time stock balance tracking
- ✅ **PDF Invoices** - Generate and download invoices
- ✅ **Dashboard** - Summary statistics and recent activities
- ✅ **Role-based Access** - Admin and Staff roles
- ✅ **Modern UI** - Clean, professional interface

## Technology Stack

### Backend
- Node.js + Express.js
- MongoDB (Mongoose)
- JWT Authentication
- PDFKit for invoice generation

### Frontend
- React.js
- React Router
- Axios
- React Toastify
- Date-fns

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud)

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file:
```bash
cp .env.example .env
```

4. Update `.env` with your configuration:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/textile_billing
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
NODE_ENV=development
```

5. Start MongoDB (if running locally):
```bash
mongod
```

6. Run the backend server:
```bash
npm run dev
```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file (optional, defaults to localhost:5000):
```
REACT_APP_API_URL=http://localhost:5000/api
```

4. Start the frontend:
```bash
npm start
```

The frontend will run on `http://localhost:3000`

## Initial Setup

### Create Admin User

You can create an admin user using the API or by running a seed script. For now, you can use the registration endpoint (requires admin access) or create a user directly in MongoDB.

To create the first admin user, you can use MongoDB shell or a tool like MongoDB Compass:

```javascript
// In MongoDB shell or Compass
use textile_billing
db.users.insertOne({
  name: "Admin User",
  email: "admin@textile.com",
  password: "$2a$10$...", // Use bcrypt to hash "admin123"
  role: "admin",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date()
})
```

Or use the registration API endpoint after creating the first admin manually.

## Usage Guide

### 1. Login
- Default credentials: `admin@textile.com` / `admin123` (if seeded)
- Or use the credentials you created

### 2. Add Vendors
- Go to **Vendors** section
- Add Gray Suppliers and Printing Vendors
- Set printing rates for printing vendors

### 3. Gray Purchase Entry
- Navigate to **Gray Purchase** → **New Purchase**
- Select supplier
- Add lot details (lot number, meters, rate)
- System auto-generates bill and chalan numbers

### 4. Gray Issue to Printing
- Go to **Gray Issue** → **New Issue**
- Select printing vendor
- Select supplier to view available lots
- Add lots to issue
- System generates unique chalan number

### 5. Printing Return Entry
- Navigate to **Printing Return** → **New Return**
- Enter Gray Issue ID and load pending lots
- Enter returned meters (wastage auto-calculated)
- System calculates printing amount automatically

### 6. View Ledgers
- Go to **Vendors** → Select vendor → **Ledger**
- View purchase/return history
- Record payments
- Track pending balances

### 7. Dashboard
- View summary statistics
- See recent activities
- Quick access to common actions

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register (Admin only)
- `GET /api/auth/me` - Get current user

### Gray Purchase
- `GET /api/gray-purchase` - List purchases
- `POST /api/gray-purchase` - Create purchase
- `GET /api/gray-purchase/:id` - Get purchase details

### Gray Issue
- `GET /api/gray-issue` - List issues
- `POST /api/gray-issue` - Create issue
- `GET /api/gray-issue/available-lots/:supplierId` - Get available lots

### Printing Return
- `GET /api/printing-return` - List returns
- `POST /api/printing-return` - Create return
- `GET /api/printing-return/pending/:grayIssueId` - Get pending return data

### Billing
- `GET /api/billing/gray-supplier/:id` - Gray supplier ledger
- `GET /api/billing/printing-vendor/:id` - Printing vendor ledger
- `POST /api/billing/payment` - Record payment

### Dashboard
- `GET /api/dashboard/summary` - Dashboard summary
- `GET /api/dashboard/stock` - Stock balance

### Invoices
- `GET /api/invoices/gray-purchase/:id` - Download gray purchase PDF
- `GET /api/invoices/printing-return/:id` - Download printing return PDF

## Project Structure

```
palak_task/
├── backend/
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Auth middleware
│   ├── utils/           # Utility functions
│   └── server.js        # Express server
├── frontend/
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── context/     # React context
│   │   ├── services/    # API services
│   │   └── App.js       # Main app component
│   └── public/
└── README.md
```

## Development

### Backend Development
```bash
cd backend
npm run dev  # Uses nodemon for auto-reload
```

### Frontend Development
```bash
cd frontend
npm start  # Runs on http://localhost:3000
```

## Production Build

### Frontend
```bash
cd frontend
npm run build
```

The build folder contains the production-ready static files.

### Backend
```bash
cd backend
npm start  # Uses node (not nodemon)
```

## License

ISC

## Support

For issues or questions, please contact the development team.


