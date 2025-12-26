const express = require('express');
const router = express.Router();
const GrayPurchase = require('../models/GrayPurchase');
const PrintingReturn = require('../models/PrintingReturn');
const Payment = require('../models/Payment');
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');

// @route   GET /api/billing/gray-supplier/:supplierId
// @desc    Get billing summary for gray supplier
// @access  Private
router.get('/gray-supplier/:supplierId', auth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { supplierId: req.params.supplierId };
    
    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) query.purchaseDate.$lte = new Date(endDate);
    }

    const purchases = await GrayPurchase.find(query).sort({ purchaseDate: -1 });
    console.log(`\n=== GRAY SUPPLIER BILLING: ${req.params.supplierId} ===`);
    console.log(`Found ${purchases.length} purchases`);
    
    // Calculate totals
    let totalPurchased = 0;
    let totalAmount = 0;
    const purchaseDetails = [];

    purchases.forEach(purchase => {
      totalPurchased += purchase.totalMeters;
      totalAmount += purchase.totalAmount;
      const purchaseId = purchase._id.toString();
      console.log(`  Purchase: ${purchase.billNumber} | ID: ${purchaseId} | Amount: ₹${purchase.totalAmount}`);
      purchaseDetails.push({
        id: purchase._id,
        billNumber: purchase.billNumber,
        chalanNumber: purchase.chalanNumber,
        date: purchase.purchaseDate,
        meters: purchase.totalMeters,
        amount: purchase.totalAmount
      });
    });

    // Get payments and calculate bill-wise balances
    const payments = await Payment.find({
      vendorId: req.params.supplierId,
      vendorType: 'gray_supplier',
      paymentType: 'gray_purchase'
    }).sort({ paymentDate: -1 });

    console.log(`\nFound ${payments.length} payments`);

    let totalPaid = 0;
    const billPaymentsMap = new Map();
    
    payments.forEach(payment => {
      totalPaid += payment.amount;
      const paymentRefId = payment.referenceId.toString();
      console.log(`  Payment: ${payment.referenceNumber} | RefID: ${paymentRefId} | Amount: ₹${payment.amount}`);
      
      if (!billPaymentsMap.has(paymentRefId)) {
        billPaymentsMap.set(paymentRefId, []);
      }
      billPaymentsMap.get(paymentRefId).push({
        id: payment._id,
        amount: payment.amount,
        date: payment.paymentDate,
        method: payment.paymentMethod,
        transactionId: payment.transactionId,
        reference: payment.referenceNumber
      });
    });

    console.log(`\nMatching payments to purchases:`);

    // Calculate bill-wise balances
    const purchaseDetailsWithBalance = purchaseDetails.map(purchase => {
      const purchaseId = purchase.id.toString();
      const billPayments = billPaymentsMap.get(purchaseId) || [];
      const billPaid = billPayments.reduce((sum, p) => sum + p.amount, 0);
      const billPending = purchase.amount - billPaid;
      
      console.log(`  ${purchase.billNumber} (${purchaseId}):`);
      console.log(`    Bill Amount: ₹${purchase.amount} | Paid: ₹${billPaid} | Pending: ₹${billPending} | Payments: ${billPayments.length}`);
      
      return {
        ...purchase,
        paidAmount: billPaid,
        pendingBalance: billPending
      };
    });

    console.log(`\nTotals: Amount=₹${totalAmount} | Paid=₹${totalPaid} | Pending=₹${totalAmount - totalPaid}`);
    console.log(`=== END BILLING REQUEST ===\n`);

    const pendingBalance = totalAmount - totalPaid;

    res.json({
      supplierId: req.params.supplierId,
      totalPurchased,
      totalAmount,
      totalPaid,
      pendingBalance,
      purchaseDetails: purchaseDetailsWithBalance,
      payments: payments.map(p => ({
        id: p._id,
        amount: p.amount,
        date: p.paymentDate,
        method: p.paymentMethod,
        reference: p.referenceNumber,
        transactionId: p.transactionId
      }))
    });
  } catch (error) {
    console.error('Get gray supplier billing error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/billing/printing-vendor/:vendorId
// @desc    Get billing summary for printing vendor
// @access  Private
router.get('/printing-vendor/:vendorId', auth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { printingVendorId: req.params.vendorId };
    
    if (startDate || endDate) {
      query.returnDate = {};
      if (startDate) query.returnDate.$gte = new Date(startDate);
      if (endDate) query.returnDate.$lte = new Date(endDate);
    }

    const returns = await PrintingReturn.find(query).sort({ returnDate: -1 });
    console.log(`\n=== PRINTING VENDOR BILLING: ${req.params.vendorId} ===`);
    console.log(`Found ${returns.length} returns`);
    
    // Calculate totals
    let totalPrintedMeters = 0;
    let totalPrintingAmount = 0;
    const returnDetails = [];

    returns.forEach(returnEntry => {
      totalPrintedMeters += returnEntry.totalReturnedMeters;
      totalPrintingAmount += returnEntry.printingAmount;
      const returnId = returnEntry._id.toString();
      console.log(`  Return: ${returnEntry.billNumber} | ID: ${returnId} | Amount: ₹${returnEntry.printingAmount}`);
      returnDetails.push({
        id: returnEntry._id,
        billNumber: returnEntry.billNumber,
        chalanNumber: returnEntry.chalanNumber,
        date: returnEntry.returnDate,
        printedMeters: returnEntry.totalReturnedMeters,
        amount: returnEntry.printingAmount,
        grayIssueChalan: returnEntry.grayIssueChalan
      });
    });

    // Get payments and calculate bill-wise balances
    const payments = await Payment.find({
      vendorId: req.params.vendorId,
      vendorType: 'printing_vendor',
      paymentType: 'printing'
    }).sort({ paymentDate: -1 });

    console.log(`\nFound ${payments.length} payments`);

    let totalPaid = 0;
    const billPaymentsMap = new Map();
    
    payments.forEach(payment => {
      totalPaid += payment.amount;
      const paymentRefId = payment.referenceId.toString();
      console.log(`  Payment: ${payment.referenceNumber} | RefID: ${paymentRefId} | Amount: ₹${payment.amount}`);
      
      if (!billPaymentsMap.has(paymentRefId)) {
        billPaymentsMap.set(paymentRefId, []);
      }
      billPaymentsMap.get(paymentRefId).push({
        id: payment._id,
        amount: payment.amount,
        date: payment.paymentDate,
        method: payment.paymentMethod,
        transactionId: payment.transactionId,
        reference: payment.referenceNumber
      });
    });

    console.log(`\nMatching payments to returns:`);

    // Calculate bill-wise balances
    const returnDetailsWithBalance = returnDetails.map(returnEntry => {
      const returnId = returnEntry.id.toString();
      const billPayments = billPaymentsMap.get(returnId) || [];
      const billPaid = billPayments.reduce((sum, p) => sum + p.amount, 0);
      const billPending = returnEntry.amount - billPaid;
      
      console.log(`  ${returnEntry.billNumber} (${returnId}):`);
      console.log(`    Bill Amount: ₹${returnEntry.amount} | Paid: ₹${billPaid} | Pending: ₹${billPending} | Payments: ${billPayments.length}`);
      
      return {
        ...returnEntry,
        paidAmount: billPaid,
        pendingBalance: billPending
      };
    });

    console.log(`\nTotals: Amount=₹${totalPrintingAmount} | Paid=₹${totalPaid} | Pending=₹${totalPrintingAmount - totalPaid}`);
    console.log(`=== END BILLING REQUEST ===\n`);

    const pendingBalance = totalPrintingAmount - totalPaid;

    res.json({
      vendorId: req.params.vendorId,
      totalPrintedMeters,
      totalPrintingAmount,
      totalPaid,
      pendingBalance,
      returnDetails: returnDetailsWithBalance,
      payments: payments.map(p => ({
        id: p._id,
        amount: p.amount,
        date: p.paymentDate,
        method: p.paymentMethod,
        reference: p.referenceNumber,
        transactionId: p.transactionId
      }))
    });
  } catch (error) {
    console.error('Get printing vendor billing error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/billing/payment
// @desc    Record a payment
// @access  Private
router.post('/payment', auth, async (req, res) => {
  try {
    const {
      vendorId,
      vendorType,
      paymentType,
      referenceId,
      referenceNumber,
      amount,
      paymentDate,
      paymentMethod,
      transactionId,
      notes
    } = req.body;

    // Fetch vendor to get vendor name
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    console.log('\n=== CREATE PAYMENT ===');
    console.log('Vendor:', vendor.name, `(${vendorId})`);
    console.log('Reference Bill:', referenceNumber);
    console.log('Reference ID (incoming):', referenceId, '| Type:', typeof referenceId);
    console.log('Amount:', amount);

    const payment = new Payment({
      vendorId,
      vendorName: vendor.name,
      vendorType,
      paymentType,
      referenceId,
      referenceNumber,
      amount,
      paymentDate: paymentDate || new Date(),
      paymentMethod: paymentMethod || 'cash',
      transactionId,
      notes,
      createdBy: req.user._id
    });

    await payment.save();
    console.log('Payment saved successfully!');
    console.log('Payment ID:', payment._id.toString());
    console.log('Reference ID (saved):', payment.referenceId.toString());
    console.log('=== END CREATE PAYMENT ===\n');
    
    const populatedPayment = await Payment.findById(payment._id)
      .populate('vendorId', 'name')
      .populate('createdBy', 'name email');

    res.status(201).json(populatedPayment);
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/billing/debug/:supplierId
// @desc    Debug billing data for a supplier
// @access  Private
router.get('/debug/:supplierId', auth, async (req, res) => {
  try {
    const purchases = await GrayPurchase.find({ supplierId: req.params.supplierId });
    const payments = await Payment.find({
      vendorId: req.params.supplierId,
      vendorType: 'gray_supplier',
      paymentType: 'gray_purchase'
    });

    const debug = {
      purchases: purchases.map(p => ({
        _id: p._id.toString(),
        billNumber: p.billNumber,
        amount: p.totalAmount
      })),
      payments: payments.map(p => ({
        _id: p._id.toString(),
        referenceId: p.referenceId.toString(),
        referenceNumber: p.referenceNumber,
        amount: p.amount
      })),
      matches: {}
    };

    // Check which payments match which purchases
    purchases.forEach(purchase => {
      const matchingPayments = payments.filter(p => p.referenceId.toString() === purchase._id.toString());
      debug.matches[purchase.billNumber] = {
        purchaseId: purchase._id.toString(),
        matchingPayments: matchingPayments.map(p => ({
          paymentId: p._id.toString(),
          amount: p.amount
        })),
        totalPaid: matchingPayments.reduce((sum, p) => sum + p.amount, 0)
      };
    });

    res.json(debug);
  } catch (error) {
    console.error('Debug error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/billing/payments
// @desc    Get all payments
// @access  Private
router.get('/payments', auth, async (req, res) => {
  try {
    const { vendorId, paymentType, startDate, endDate, referenceId } = req.query;
    const query = {};
    
    if (vendorId) query.vendorId = vendorId;
    if (paymentType) query.paymentType = paymentType;
    if (referenceId) query.referenceId = referenceId;
    if (startDate || endDate) {
      query.paymentDate = {};
      if (startDate) query.paymentDate.$gte = new Date(startDate);
      if (endDate) query.paymentDate.$lte = new Date(endDate);
    }

    const payments = await Payment.find(query)
      .populate('vendorId', 'name type')
      .populate('createdBy', 'name email')
      .sort({ paymentDate: -1 });
    
    res.json(payments);
  } catch (error) {
    console.error('Get payments error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/billing/bill-payments/:referenceId
// @desc    Get payments for a specific bill (Gray Purchase or Printing Return)
// @access  Private
router.get('/bill-payments/:referenceId', auth, async (req, res) => {
  try {
    const payments = await Payment.find({ referenceId: req.params.referenceId })
      .populate('vendorId', 'name type')
      .populate('createdBy', 'name email')
      .sort({ paymentDate: -1 });
    
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    
    res.json({
      payments,
      totalPaid
    });
  } catch (error) {
    console.error('Get bill payments error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/billing/bill-balance/:referenceId/:paymentType
// @desc    Get balance details for a specific bill
// @access  Private
router.get('/bill-balance/:referenceId/:paymentType', auth, async (req, res) => {
  try {
    const { referenceId, paymentType } = req.params;
    let billAmount = 0;
    let billNumber = '';
    
    if (paymentType === 'gray_purchase') {
      const purchase = await GrayPurchase.findById(referenceId);
      if (!purchase) {
        return res.status(404).json({ message: 'Gray purchase not found' });
      }
      billAmount = purchase.totalAmount;
      billNumber = purchase.billNumber;
    } else if (paymentType === 'printing') {
      const returnEntry = await PrintingReturn.findById(referenceId);
      if (!returnEntry) {
        return res.status(404).json({ message: 'Printing return not found' });
      }
      billAmount = returnEntry.printingAmount;
      billNumber = returnEntry.billNumber;
    } else {
      return res.status(400).json({ message: 'Invalid payment type' });
    }
    
    const payments = await Payment.find({ referenceId });
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    const pendingBalance = billAmount - totalPaid;
    
    res.json({
      billNumber,
      billAmount,
      totalPaid,
      pendingBalance,
      payments: payments.map(p => ({
        id: p._id,
        amount: p.amount,
        date: p.paymentDate,
        method: p.paymentMethod,
        transactionId: p.transactionId,
        notes: p.notes
      }))
    });
  } catch (error) {
    console.error('Get bill balance error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


