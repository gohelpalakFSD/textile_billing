// Generate unique chalan numbers
const generateChalanNumber = (prefix = 'CH') => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return `${prefix}-${timestamp}-${random}`;
};

// Generate bill number
const generateBillNumber = (prefix = 'BILL') => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000);
  return `${prefix}-${year}${month}${day}-${random}`;
};

module.exports = {
  generateChalanNumber,
  generateBillNumber
};


