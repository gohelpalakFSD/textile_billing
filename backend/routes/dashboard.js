const express = require('express');
const router = express.Router();
const GrayPurchase = require('../models/GrayPurchase');
const GrayIssue = require('../models/GrayIssue');
const PrintingReturn = require('../models/PrintingReturn');
const Payment = require('../models/Payment');
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');

// @route   GET /api/dashboard/summary
// @desc    Get dashboard summary
// @access  Private
router.get('/summary', auth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateQuery = {};
    
    if (startDate || endDate) {
      if (startDate) dateQuery.$gte = new Date(startDate);
      if (endDate) dateQuery.$lte = new Date(endDate);
    }

    // Gray Purchase Summary
    const grayPurchaseQuery = dateQuery.$gte || dateQuery.$lte 
      ? { purchaseDate: dateQuery } 
      : {};
    const grayPurchases = await GrayPurchase.find(grayPurchaseQuery);
    let totalGrayPurchased = 0;
    let totalGrayAmount = 0;
    grayPurchases.forEach(p => {
      const purchase = p.toJSON ? p.toJSON() : p;
      totalGrayPurchased += parseFloat(purchase.totalMeters) || 0;
      totalGrayAmount += parseFloat(purchase.totalAmount) || 0;
    });

    // Gray Issued Summary
    const grayIssueQuery = dateQuery.$gte || dateQuery.$lte 
      ? { issueDate: dateQuery } 
      : {};
    const grayIssues = await GrayIssue.find(grayIssueQuery);
    let totalGrayIssued = 0;
    grayIssues.forEach(i => {
      const issue = i.toJSON ? i.toJSON() : i;
      totalGrayIssued += parseFloat(issue.totalMeters) || 0;
    });

    // Printing Return Summary
    const printingReturnQuery = dateQuery.$gte || dateQuery.$lte 
      ? { returnDate: dateQuery } 
      : {};
    const printingReturns = await PrintingReturn.find(printingReturnQuery);
    let totalPrintedMeters = 0;
    let totalPrintingAmount = 0;
    printingReturns.forEach(r => {
      const ret = r.toJSON ? r.toJSON() : r;
      totalPrintedMeters += parseFloat(ret.totalReturnedMeters) || 0;
      totalPrintingAmount += parseFloat(ret.printingAmount) || 0;
    });

    // Payment Summary
    const paymentQuery = dateQuery.$gte || dateQuery.$lte 
      ? { paymentDate: dateQuery } 
      : {};
    const payments = await Payment.find(paymentQuery);
    let totalPayments = 0;
    payments.forEach(p => {
      const payment = p.toJSON ? p.toJSON() : p;
      totalPayments += parseFloat(payment.amount) || 0;
    });

    // Pending Balances
    const allGrayPurchases = await GrayPurchase.find();
    const allPrintingReturns = await PrintingReturn.find();
    const allPayments = await Payment.find();

    let totalGrayPayable = 0;
    allGrayPurchases.forEach(p => {
      const purchase = p.toJSON ? p.toJSON() : p;
      totalGrayPayable += parseFloat(purchase.totalAmount) || 0;
    });

    let totalPrintingPayable = 0;
    allPrintingReturns.forEach(r => {
      const ret = r.toJSON ? r.toJSON() : r;
      totalPrintingPayable += parseFloat(ret.printingAmount) || 0;
    });

    let totalPaid = 0;
    allPayments.forEach(p => {
      const payment = p.toJSON ? p.toJSON() : p;
      totalPaid += parseFloat(payment.amount) || 0;
    });

    const totalPendingBalance = (totalGrayPayable + totalPrintingPayable) - totalPaid;

    // Recent Activities
    const allPurchases = await GrayPurchase.find();
    const recentPurchases = allPurchases
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map(p => p.toJSON ? p.toJSON() : p);

    const allIssues = await GrayIssue.find();
    const recentIssues = allIssues
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map(i => i.toJSON ? i.toJSON() : i);

    const allReturns = await PrintingReturn.find();
    const recentReturns = allReturns
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map(r => r.toJSON ? r.toJSON() : r);

    res.json({
      summary: {
        totalGrayPurchased,
        totalGrayAmount,
        totalGrayIssued,
        totalPrintedMeters,
        totalPrintingAmount,
        totalPayments,
        totalPendingBalance
      },
      recentActivities: {
        purchases: recentPurchases,
        issues: recentIssues,
        returns: recentReturns
      }
    });
  } catch (error) {
    console.error('Get dashboard summary error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/dashboard/stock
// @desc    Get stock balance
// @access  Private
router.get('/stock', auth, async (req, res) => {
  try {
    const purchases = await GrayPurchase.find();
    const issues = await GrayIssue.find();

    // Calculate stock by lot
    const stockMap = new Map();

    // Add all purchased lots
    purchases.forEach(purchase => {
      const p = purchase.toJSON ? purchase.toJSON() : purchase;
      if (p.lots && Array.isArray(p.lots)) {
        p.lots.forEach(lot => {
          const key = `${p.chalanNumber}-${lot.lotNumber}`;
          const lotMeters = lot.takas ? lot.takas.reduce((sum, t) => sum + (parseFloat(t.meters) || 0), 0) : (parseFloat(lot.totalMeters) || 0);
          stockMap.set(key, {
            grayPurchaseId: p.id || p._id,
            grayPurchaseChalan: p.chalanNumber,
            lotNumber: lot.lotNumber,
            purchasedMeters: lotMeters,
            issuedMeters: 0,
            availableMeters: lotMeters,
            rate: parseFloat(lot.rate) || 0,
            supplierName: p.supplierName
          });
        });
      }
    });

    // Subtract issued lots
    issues.forEach(issue => {
      const i = issue.toJSON ? issue.toJSON() : issue;
      if (i.issuedLots && Array.isArray(i.issuedLots)) {
        i.issuedLots.forEach(lot => {
          const key = `${lot.grayPurchaseChalan}-${lot.lotNumber}`;
          const stock = stockMap.get(key);
          if (stock) {
            const issuedMeters = parseFloat(lot.totalIssuedMeters) || 0;
            stock.issuedMeters += issuedMeters;
            stock.availableMeters = stock.purchasedMeters - stock.issuedMeters;
          }
        });
      }
    });

    const stockBalance = Array.from(stockMap.values()).filter(s => s.availableMeters > 0);

    res.json({
      stockBalance,
      totalAvailableMeters: stockBalance.reduce((sum, s) => sum + s.availableMeters, 0)
    });
  } catch (error) {
    console.error('Get stock balance error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


