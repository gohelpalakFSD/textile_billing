-- Textile ERP Database Schema for MySQL
-- Create database first: CREATE DATABASE textile_billing;

USE textile_billing;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'staff') DEFAULT 'staff',
  isActive BOOLEAN DEFAULT TRUE,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Vendors table
CREATE TABLE IF NOT EXISTS vendors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  type ENUM('gray_supplier', 'printing_vendor') NOT NULL,
  contactPerson VARCHAR(255),
  phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  gstNumber VARCHAR(100),
  printingRate DECIMAL(10, 2) DEFAULT 0,
  isActive BOOLEAN DEFAULT TRUE,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_type (type),
  INDEX idx_isActive (isActive)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gray Purchase table
CREATE TABLE IF NOT EXISTS gray_purchases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  billNumber VARCHAR(255) NOT NULL UNIQUE,
  chalanNumber VARCHAR(255) NOT NULL,
  supplierId INT NOT NULL,
  supplierName VARCHAR(255) NOT NULL,
  totalMeters DECIMAL(10, 2) NOT NULL,
  totalAmount DECIMAL(10, 2) NOT NULL,
  purchaseDate DATE NOT NULL,
  notes TEXT,
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (supplierId) REFERENCES vendors(id),
  FOREIGN KEY (createdBy) REFERENCES users(id),
  INDEX idx_supplier_date (supplierId, purchaseDate),
  INDEX idx_chalan (chalanNumber)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gray Purchase Lots table
CREATE TABLE IF NOT EXISTS gray_purchase_lots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  grayPurchaseId INT NOT NULL,
  lotNumber VARCHAR(100) NOT NULL,
  totalTaka INT NOT NULL,
  totalMeters DECIMAL(10, 2) NOT NULL,
  rate DECIMAL(10, 2) NOT NULL,
  FOREIGN KEY (grayPurchaseId) REFERENCES gray_purchases(id) ON DELETE CASCADE,
  INDEX idx_grayPurchaseId (grayPurchaseId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gray Purchase Takas table
CREATE TABLE IF NOT EXISTS gray_purchase_takas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lotId INT NOT NULL,
  takaNumber VARCHAR(100) NOT NULL,
  meters DECIMAL(10, 2) NOT NULL,
  FOREIGN KEY (lotId) REFERENCES gray_purchase_lots(id) ON DELETE CASCADE,
  INDEX idx_lotId (lotId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gray Issues table
CREATE TABLE IF NOT EXISTS gray_issues (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chalanNumber VARCHAR(255) NOT NULL UNIQUE,
  printingVendorId INT NOT NULL,
  printingVendorName VARCHAR(255) NOT NULL,
  totalMeters DECIMAL(10, 2) NOT NULL,
  issueDate DATE NOT NULL,
  status ENUM('issued', 'returned', 'partial') DEFAULT 'issued',
  notes TEXT,
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (printingVendorId) REFERENCES vendors(id),
  FOREIGN KEY (createdBy) REFERENCES users(id),
  INDEX idx_vendor_date (printingVendorId, issueDate),
  INDEX idx_chalan (chalanNumber)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gray Issue Lots table
CREATE TABLE IF NOT EXISTS gray_issue_lots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  grayIssueId INT NOT NULL,
  lotNumber VARCHAR(100) NOT NULL,
  totalIssuedMeters DECIMAL(10, 2) NOT NULL,
  rate DECIMAL(10, 2) NOT NULL,
  grayPurchaseId INT NOT NULL,
  grayPurchaseChalan VARCHAR(255) NOT NULL,
  FOREIGN KEY (grayIssueId) REFERENCES gray_issues(id) ON DELETE CASCADE,
  INDEX idx_grayIssueId (grayIssueId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gray Issue Takas table
CREATE TABLE IF NOT EXISTS gray_issue_takas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lotId INT NOT NULL,
  takaNumber VARCHAR(100) NOT NULL,
  issuedMeters DECIMAL(10, 2) NOT NULL,
  FOREIGN KEY (lotId) REFERENCES gray_issue_lots(id) ON DELETE CASCADE,
  INDEX idx_lotId (lotId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Printing Returns table
CREATE TABLE IF NOT EXISTS printing_returns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  billNumber VARCHAR(255) NOT NULL UNIQUE,
  chalanNumber VARCHAR(255) NOT NULL,
  grayIssueId INT NOT NULL,
  grayIssueChalan VARCHAR(255) NOT NULL,
  printingVendorId INT NOT NULL,
  printingVendorName VARCHAR(255) NOT NULL,
  totalIssuedMeters DECIMAL(10, 2) NOT NULL,
  totalReturnedMeters DECIMAL(10, 2) NOT NULL,
  totalWastage DECIMAL(10, 2) DEFAULT 0,
  returnDate DATE NOT NULL,
  printingRate DECIMAL(10, 2) NOT NULL,
  printingAmount DECIMAL(10, 2) NOT NULL,
  notes TEXT,
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (grayIssueId) REFERENCES gray_issues(id),
  FOREIGN KEY (printingVendorId) REFERENCES vendors(id),
  FOREIGN KEY (createdBy) REFERENCES users(id),
  INDEX idx_vendor_date (printingVendorId, returnDate),
  INDEX idx_grayIssueId (grayIssueId),
  INDEX idx_chalan (chalanNumber)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Printing Return Lots table
CREATE TABLE IF NOT EXISTS printing_return_lots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  printingReturnId INT NOT NULL,
  lotNumber VARCHAR(100) NOT NULL,
  totalIssuedMeters DECIMAL(10, 2) NOT NULL,
  totalReturnedMeters DECIMAL(10, 2) NOT NULL,
  totalWastage DECIMAL(10, 2) DEFAULT 0,
  grayIssueId INT NOT NULL,
  grayIssueChalan VARCHAR(255) NOT NULL,
  FOREIGN KEY (printingReturnId) REFERENCES printing_returns(id) ON DELETE CASCADE,
  INDEX idx_printingReturnId (printingReturnId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Printing Return Takas table
CREATE TABLE IF NOT EXISTS printing_return_takas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lotId INT NOT NULL,
  takaNumber VARCHAR(100) NOT NULL,
  issuedMeters DECIMAL(10, 2) NOT NULL,
  returnedMeters DECIMAL(10, 2) NOT NULL,
  wastage DECIMAL(10, 2) DEFAULT 0,
  FOREIGN KEY (lotId) REFERENCES printing_return_lots(id) ON DELETE CASCADE,
  INDEX idx_lotId (lotId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cuttings table
CREATE TABLE IF NOT EXISTS cuttings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chalanNumber VARCHAR(255) NOT NULL UNIQUE,
  printingVendorId INT NOT NULL,
  printingVendorName VARCHAR(255) NOT NULL,
  totalReturnedMeters DECIMAL(10, 2) NOT NULL,
  totalCuttingMeters DECIMAL(10, 2) NOT NULL,
  cuttingDate DATE NOT NULL,
  status ENUM('pending', 'in_progress', 'completed') DEFAULT 'pending',
  notes TEXT,
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (printingVendorId) REFERENCES vendors(id),
  FOREIGN KEY (createdBy) REFERENCES users(id),
  INDEX idx_vendor_date (printingVendorId, cuttingDate),
  INDEX idx_chalan (chalanNumber),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cutting Items table
CREATE TABLE IF NOT EXISTS cutting_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cuttingId INT NOT NULL,
  lotNumber VARCHAR(100) NOT NULL,
  takaNumber VARCHAR(100) NOT NULL,
  returnedMeters DECIMAL(10, 2) NOT NULL,
  cuttingMeters DECIMAL(10, 2) NOT NULL,
  printingReturnId INT NOT NULL,
  printingReturnChalan VARCHAR(255) NOT NULL,
  grayIssueId INT NOT NULL,
  grayIssueChalan VARCHAR(255) NOT NULL,
  FOREIGN KEY (cuttingId) REFERENCES cuttings(id) ON DELETE CASCADE,
  INDEX idx_cuttingId (cuttingId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Payments table
CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  vendorId INT NOT NULL,
  vendorName VARCHAR(255) NOT NULL,
  vendorType ENUM('gray_supplier', 'printing_vendor') NOT NULL,
  paymentType ENUM('gray_purchase', 'printing') NOT NULL,
  referenceId INT NOT NULL,
  referenceNumber VARCHAR(255) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  paymentDate DATE NOT NULL,
  paymentMethod ENUM('cash', 'bank', 'upi', 'cheque', 'other') DEFAULT 'cash',
  transactionId VARCHAR(255),
  notes TEXT,
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (vendorId) REFERENCES vendors(id),
  FOREIGN KEY (createdBy) REFERENCES users(id),
  INDEX idx_vendor_date (vendorId, paymentDate),
  INDEX idx_referenceId (referenceId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

