const express = require('express');
const router = express.Router();
const PDFDocument = require('pdfkit');
const GrayPurchase = require('../models/GrayPurchase');
const PrintingReturn = require('../models/PrintingReturn');
const { auth } = require('../middleware/auth');

// @route   GET /api/invoices/gray-purchase/:id
// @desc    Generate PDF invoice for gray purchase
// @access  Private
router.get('/gray-purchase/:id', auth, async (req, res) => {
  try {
    const purchase = await GrayPurchase.findById(req.params.id);

    if (!purchase) {
      return res.status(404).json({ message: 'Gray purchase not found' });
    }

    // Get supplier details if needed
    const Vendor = require('../models/Vendor');
    const supplier = await Vendor.findById(purchase.supplierId);
    const purchaseData = purchase.toJSON ? purchase.toJSON() : purchase;

    // Set headers before creating PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="GrayPurchase-${purchaseData.billNumber}.pdf"`);
    
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    // Header
    doc.fontSize(20).text('Gray Purchase Bill', { align: 'center' });
    doc.moveDown();

    // Bill Details
    doc.fontSize(12);
    doc.text(`Bill Number: ${purchaseData.billNumber}`, 50, 100);
    doc.text(`Chalan Number: ${purchaseData.chalanNumber}`, 50, 120);
    doc.text(`Date: ${new Date(purchaseData.purchaseDate).toLocaleDateString()}`, 50, 140);
    doc.text(`Supplier: ${purchaseData.supplierName}`, 50, 160);
    
    if (supplier && supplier.phone) {
      doc.text(`Phone: ${supplier.phone}`, 50, 180);
    }

    // Start with lot details - MUST show individual taka meters
    let y = 220;
    let grandTotalMeters = 0;
    let grandTotalAmount = 0;
    
    const lots = purchaseData.lots || [];
    lots.forEach((lot, lotIndex) => {
      // Calculate lot totals from individual takas
      let lotMeters = 0;
      let lotAmount = 0;
      
      // Lot Header - Clear separation
      if (lotIndex > 0) {
        y += 20; // More space between lots
      }
      doc.fontSize(14).font('Helvetica-Bold');
      doc.text(`Lot ${lotIndex + 1}: ${lot.lotNumber}`, 50, y);
      y += 20;
      
      // Taka Details Table Header
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Taka Number', 50, y);
      doc.text('Meters', 180, y);
      doc.text('Rate/Meter', 280, y);
      doc.text('Amount', 380, y);
      y += 12;
      
      // Draw line under header
      doc.moveTo(50, y).lineTo(500, y).stroke();
      y += 10;
      
      // Taka Rows - Show each individual taka with its meter value
      const lotRate = parseFloat(lot.rate) || 0;
      if (lot.takas && lot.takas.length > 0) {
        lot.takas.forEach((taka, takaIndex) => {
          const takaMeters = parseFloat(taka.meters) || 0;
          const takaAmount = takaMeters * lotRate;
          
          // Add to lot totals
          lotMeters += takaMeters;
          lotAmount += takaAmount;
          
          // Print each taka individually
          doc.fontSize(9).font('Helvetica');
          doc.text(taka.takaNumber, 50, y);
          doc.text(`${takaMeters.toFixed(2)} meters`, 180, y);
          doc.text(`₹${lotRate.toFixed(2)}`, 280, y);
          doc.text(`₹${takaAmount.toFixed(2)}`, 380, y);
          y += 15;
          
          // Check if we need a new page
          if (y > 700) {
            doc.addPage();
            y = 50;
            // Re-print header on new page
            doc.fontSize(10).font('Helvetica-Bold');
            doc.text('Taka Number', 50, y);
            doc.text('Meters', 180, y);
            doc.text('Rate/Meter', 280, y);
            doc.text('Amount', 380, y);
            y += 12;
            doc.moveTo(50, y).lineTo(500, y).stroke();
            y += 10;
          }
        });
      } else {
        // Backward compatibility: if no takas, show lot total
        lotMeters = parseFloat(lot.totalMeters) || parseFloat(lot.meters) || 0;
        lotAmount = lotMeters * lotRate;
        doc.fontSize(9).font('Helvetica');
        doc.text('N/A', 50, y);
        doc.text(`${lotMeters.toFixed(2)} meters`, 180, y);
        doc.text(`₹${lotRate.toFixed(2)}`, 280, y);
        doc.text(`₹${lotAmount.toFixed(2)}`, 380, y);
        y += 15;
      }
      
      // Add to grand totals
      grandTotalMeters += lotMeters;
      grandTotalAmount += lotAmount;
      
      // Lot Total Row
      y += 8;
      doc.moveTo(50, y).lineTo(500, y).stroke();
      y += 10;
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text(`Lot ${lotIndex + 1} Total:`, 50, y);
      doc.text(`${lotMeters.toFixed(2)} meters`, 180, y);
      doc.text(`₹${lotRate.toFixed(2)}`, 280, y);
      doc.text(`₹${lotAmount.toFixed(2)}`, 380, y);
      y += 20;
      
      // Check if we need a new page before next lot
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
    });

    // Grand Total Section (sum of all individual taka meters)
    y += 10;
    doc.moveTo(50, y).lineTo(500, y).stroke();
    y += 15;
    doc.fontSize(14).font('Helvetica-Bold');
    doc.text('GRAND TOTAL', 50, y);
    y += 25;
    doc.fontSize(12).font('Helvetica-Bold');
    doc.text(`Total Meters: ${grandTotalMeters.toFixed(2)}`, 50, y);
    y += 20;
    doc.text(`Total Amount: ₹${grandTotalAmount.toFixed(2)}`, 50, y);

    if (purchaseData.notes) {
      y += 30;
      doc.fontSize(10).font('Helvetica');
      doc.text(`Notes: ${purchaseData.notes}`, 50, y);
    }

    doc.end();
  } catch (error) {
    console.error('Generate invoice error:', error);
    // If response hasn't been sent yet, send error
    if (!res.headersSent) {
      res.status(500).json({ message: 'Server error', error: error.message });
    }
  }
});

// @route   GET /api/invoices/printing-return/:id
// @desc    Generate PDF invoice for printing return
// @access  Private
router.get('/printing-return/:id', auth, async (req, res) => {
  try {
    const returnEntry = await PrintingReturn.findById(req.params.id);

    if (!returnEntry) {
      return res.status(404).json({ message: 'Printing return not found' });
    }

    // Get vendor details if needed
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findById(returnEntry.printingVendorId);
    const returnData = returnEntry.toJSON ? returnEntry.toJSON() : returnEntry;

    // Set headers before creating PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="PrintingReturn-${returnData.billNumber}.pdf"`);
    
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    // Header
    doc.fontSize(20).text('Printing Return Bill', { align: 'center' });
    doc.moveDown();

    // Bill Details
    doc.fontSize(12);
    doc.text(`Bill Number: ${returnData.billNumber}`, 50, 100);
    doc.text(`Chalan Number: ${returnData.chalanNumber}`, 50, 120);
    doc.text(`Date: ${new Date(returnData.returnDate).toLocaleDateString()}`, 50, 140);
    doc.text(`Vendor: ${returnData.printingVendorName}`, 50, 160);
    doc.text(`Gray Issue Chalan: ${returnData.grayIssueChalan}`, 50, 180);
    
    if (vendor && vendor.phone) {
      doc.text(`Phone: ${vendor.phone}`, 50, 200);
    }

    // Start with lot details
    let y = 240;
    
    const returnedLots = returnData.returnedLots || [];
    returnedLots.forEach((lot, lotIndex) => {
      const lotIssuedMeters = parseFloat(lot.totalIssuedMeters) || parseFloat(lot.issuedMeters) || 0;
      const lotReturnedMeters = parseFloat(lot.totalReturnedMeters) || parseFloat(lot.returnedMeters) || 0;
      const lotWastage = parseFloat(lot.totalWastage) || parseFloat(lot.wastage) || 0;
      
      // Lot Header
      if (lotIndex > 0) {
        y += 10; // Space between lots
      }
      doc.fontSize(12).font('Helvetica-Bold');
      doc.text(`Lot ${lotIndex + 1}: ${lot.lotNumber}`, 50, y);
      y += 20;
      
      // Taka Details Table Header
      doc.fontSize(10).font('Helvetica');
      doc.text('Taka Number', 50, y);
      doc.text('Gross Meters', 150, y);
      doc.text('Finished Meters', 220, y);
      doc.text('Wastage', 290, y);
      y += 15;
      
      // Draw line under header
      doc.moveTo(50, y).lineTo(500, y).stroke();
      y += 10;
      
      // Taka Rows
      if (lot.returnedTakas && lot.returnedTakas.length > 0) {
        lot.returnedTakas.forEach(taka => {
          const grossMeters = parseFloat(taka.issuedMeters) || 0;
          const finishedMeters = parseFloat(taka.returnedMeters) || 0;
          const wastage = parseFloat(taka.wastage) || 0;
          doc.fontSize(9);
          doc.text(taka.takaNumber, 50, y);
          doc.text(grossMeters.toFixed(2), 150, y);
          doc.text(finishedMeters.toFixed(2), 220, y);
          doc.text(wastage.toFixed(2), 290, y);
          y += 15;
        });
      } else {
        // Backward compatibility: if no takas, show lot totals
        doc.fontSize(9);
        doc.text('N/A', 50, y);
        doc.text(lotIssuedMeters.toFixed(2), 150, y);
        doc.text(lotReturnedMeters.toFixed(2), 220, y);
        doc.text(lotWastage.toFixed(2), 290, y);
        y += 15;
      }
      
      // Lot Total
      y += 5;
      doc.moveTo(50, y).lineTo(500, y).stroke();
      y += 10;
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text(`Lot ${lotIndex + 1} Total:`, 50, y);
      doc.text(`${lotIssuedMeters.toFixed(2)}`, 150, y);
      doc.text(`${lotReturnedMeters.toFixed(2)}`, 220, y);
      doc.text(`${lotWastage.toFixed(2)}`, 290, y);
      y += 20;
      
      // Check if we need a new page
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
    });

    // Grand Total Summary
    y += 10;
    doc.moveTo(50, y).lineTo(500, y).stroke();
    y += 15;
    doc.fontSize(14).font('Helvetica-Bold');
    doc.text('GRAND TOTAL', 50, y);
    y += 20;
    doc.fontSize(12);
    doc.text(`Total Gross Meters: ${(parseFloat(returnData.totalIssuedMeters) || 0).toFixed(2)}`, 50, y);
    y += 20;
    doc.text(`Total Finished Meters: ${(parseFloat(returnData.totalReturnedMeters) || 0).toFixed(2)}`, 50, y);
    y += 20;
    doc.text(`Total Wastage: ${(parseFloat(returnData.totalWastage) || 0).toFixed(2)}`, 50, y);
    y += 20;
    doc.text(`Printing Rate: ₹${(parseFloat(returnData.printingRate) || 0).toFixed(2)}/meter`, 50, y);
    y += 20;
    doc.fontSize(14).font('Helvetica-Bold');
    doc.text(`Total Printing Amount: ₹${(parseFloat(returnData.printingAmount) || 0).toFixed(2)}`, 50, y);

    if (returnData.notes) {
      y += 30;
      doc.fontSize(10).font('Helvetica');
      doc.text(`Notes: ${returnData.notes}`, 50, y);
    }

    doc.end();
  } catch (error) {
    console.error('Generate invoice error:', error);
    // If response hasn't been sent yet, send error
    if (!res.headersSent) {
      res.status(500).json({ message: 'Server error', error: error.message });
    }
  }
});

module.exports = router;


