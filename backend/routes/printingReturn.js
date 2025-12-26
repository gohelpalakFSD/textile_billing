const express = require('express');
const router = express.Router();
const PrintingReturn = require('../models/PrintingReturn');
const GrayIssue = require('../models/GrayIssue');
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');
const { generateBillNumber, generateChalanNumber } = require('../utils/chalanGenerator');

// @route   GET /api/printing-return
// @desc    Get all printing returns
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { printingVendorId, grayIssueId, startDate, endDate } = req.query;
    const query = {};
    
    if (printingVendorId) query.printingVendorId = printingVendorId;
    if (grayIssueId) query.grayIssueId = grayIssueId;
    if (startDate || endDate) {
      query.returnDate = {};
      if (startDate) query.returnDate.$gte = new Date(startDate);
      if (endDate) query.returnDate.$lte = new Date(endDate);
    }

    const returns = await PrintingReturn.find(query);
    
    // Sort by returnDate descending
    returns.sort((a, b) => {
      const aData = a.toJSON ? a.toJSON() : a;
      const bData = b.toJSON ? b.toJSON() : b;
      return new Date(bData.returnDate) - new Date(aData.returnDate);
    });
    
    res.json(returns.map(r => r.toJSON ? r.toJSON() : r));
  } catch (error) {
    console.error('Get printing returns error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/printing-return/:id
// @desc    Get single printing return
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const returnEntry = await PrintingReturn.findById(req.params.id);
    
    if (!returnEntry) {
      return res.status(404).json({ message: 'Printing return not found' });
    }
    
    res.json(returnEntry.toJSON ? returnEntry.toJSON() : returnEntry);
  } catch (error) {
    console.error('Get printing return error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/printing-return/pending/:grayIssueId
// @desc    Get pending return details for a gray issue
// @access  Private
router.get('/pending/:grayIssueId', auth, async (req, res) => {
  try {
    const grayIssueId = req.params.grayIssueId;
    
    // Validate grayIssueId
    if (!grayIssueId || grayIssueId === 'undefined' || grayIssueId.trim() === '') {
      return res.status(400).json({ message: 'Invalid Gray Issue ID' });
    }
    
    const grayIssue = await GrayIssue.findById(grayIssueId);
    if (!grayIssue) {
      return res.status(404).json({ message: 'Gray issue not found' });
    }

    // Get all returns for this issue
    const returns = await PrintingReturn.find({ grayIssueId: req.params.grayIssueId });
    
    // Calculate returned quantities per taka
    const takaReturnedMap = new Map();
    returns.forEach(ret => {
      const retData = ret.toJSON ? ret.toJSON() : ret;
      const returnedLots = retData.returnedLots || [];
      returnedLots.forEach(lot => {
        if (lot.returnedTakas && lot.returnedTakas.length > 0) {
          lot.returnedTakas.forEach(taka => {
            const key = `${lot.grayIssueChalan}-${lot.lotNumber}-${taka.takaNumber}`;
            takaReturnedMap.set(key, (takaReturnedMap.get(key) || 0) + taka.returnedMeters);
          });
        } else {
          // Backward compatibility
          const key = `${lot.grayIssueChalan}-${lot.lotNumber}`;
          takaReturnedMap.set(key, (takaReturnedMap.get(key) || 0) + lot.totalReturnedMeters);
        }
      });
    });

    // Calculate pending for each lot and taka
    const grayIssueData = grayIssue.toJSON ? grayIssue.toJSON() : grayIssue;
    const issuedLots = grayIssueData.issuedLots || [];
    const pendingLots = issuedLots.map(lot => {
      const lotIssuedMeters = lot.totalIssuedMeters || lot.meters || 0;
      let lotReturnedMeters = 0;
      const pendingTakas = [];

      if (lot.issuedTakas && lot.issuedTakas.length > 0) {
        // Taka-wise tracking
        lot.issuedTakas.forEach(taka => {
          const key = `${grayIssueData.chalanNumber}-${lot.lotNumber}-${taka.takaNumber}`;
          const returned = takaReturnedMap.get(key) || 0;
          const pending = (parseFloat(taka.issuedMeters) || 0) - returned;
          lotReturnedMeters += returned;

          pendingTakas.push({
            takaNumber: taka.takaNumber,
            issuedMeters: parseFloat(taka.issuedMeters) || 0,
            returnedMeters: returned,
            pendingMeters: pending
          });
        });
      } else {
        // Backward compatibility
        const key = `${grayIssueData.chalanNumber}-${lot.lotNumber}`;
        lotReturnedMeters = takaReturnedMap.get(key) || 0;
      }

      const pending = lotIssuedMeters - lotReturnedMeters;
      
      return {
        lotNumber: lot.lotNumber,
        issuedMeters: lotIssuedMeters,
        returnedMeters: lotReturnedMeters,
        pendingMeters: pending,
        rate: lot.rate,
        takas: pendingTakas.length > 0 ? pendingTakas : undefined
      };
    });

    const grayIssueIdFromData = grayIssueData.id || grayIssueData._id;
    const vendor = await Vendor.findById(grayIssueData.printingVendorId);
    
    res.json({
      grayIssue: {
        id: grayIssueIdFromData,
        chalanNumber: grayIssueData.chalanNumber,
        totalMeters: grayIssueData.totalMeters
      },
      pendingLots,
      vendor: vendor ? vendor.toJSON() : null
    });
  } catch (error) {
    console.error('Get pending return error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/printing-return
// @desc    Create new printing return
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { grayIssueId, chalanNumber, billNumber, returnedLots, returnDate, printingRate, notes } = req.body;

    // Validate gray issue
    const grayIssue = await GrayIssue.findById(grayIssueId);
    if (!grayIssue) {
      return res.status(400).json({ message: 'Gray issue not found' });
    }

    // Validate printing vendor
    const vendor = await Vendor.findById(grayIssue.printingVendorId);
    if (!vendor) {
      return res.status(400).json({ message: 'Printing vendor not found' });
    }

    // Convert grayIssue to JSON format once, outside the loop
    const grayIssueData = grayIssue.toJSON ? grayIssue.toJSON() : grayIssue;

    // Validate returned lots and takas
    let totalIssuedMeters = 0;
    let totalReturnedMeters = 0;
    let totalWastage = 0;
    const processedReturnedLots = [];

    // Get existing returns to track already returned quantities
    const existingReturns = await PrintingReturn.find({ grayIssueId });
    const takaReturnedMap = new Map();
    
    existingReturns.forEach(ret => {
      const retData = ret.toJSON ? ret.toJSON() : ret;
      const returnedLots = retData.returnedLots || [];
      returnedLots.forEach(rl => {
        if (rl.returnedTakas && rl.returnedTakas.length > 0) {
          rl.returnedTakas.forEach(taka => {
            const key = `${rl.grayIssueChalan}-${rl.lotNumber}-${taka.takaNumber}`;
            takaReturnedMap.set(key, (takaReturnedMap.get(key) || 0) + taka.returnedMeters);
          });
        } else {
          // Backward compatibility
          const key = `${rl.grayIssueChalan}-${rl.lotNumber}`;
          takaReturnedMap.set(key, (takaReturnedMap.get(key) || 0) + rl.totalReturnedMeters);
        }
      });
    });

    for (const lot of returnedLots) {
      // Normalize lot numbers for comparison (trim and handle case)
      const normalizedLotNumber = (lot.lotNumber || '').trim();
      
      const issuedLots = grayIssueData.issuedLots || [];
      const issuedLot = issuedLots.find(
        il => (il.lotNumber || '').trim() === normalizedLotNumber
      );
      
      if (!issuedLot) {
        // Provide more detailed error message
        const availableLots = issuedLots.map(il => il.lotNumber).join(', ');
        console.error(`Lot validation failed:`, {
          requestedLot: normalizedLotNumber,
          availableLots: issuedLots.map(il => il.lotNumber),
          grayIssueId: grayIssueData.id || grayIssueData._id,
          grayIssueChalan: grayIssueData.chalanNumber
        });
        return res.status(400).json({ 
          message: `Lot "${normalizedLotNumber}" not found in gray issue ${grayIssueData.chalanNumber}. Available lots: ${availableLots || 'none'}` 
        });
      }

      let lotIssuedMeters = issuedLot.totalIssuedMeters || issuedLot.meters || 0;
      let lotReturnedMeters = 0;
      let lotWastage = 0;
      const returnedTakas = [];

      if (lot.returnedTakas && lot.returnedTakas.length > 0) {
        // Taka-wise return
        for (const taka of lot.returnedTakas) {
          // Find issued taka
          const issuedTaka = issuedLot.issuedTakas?.find(it => it.takaNumber === taka.takaNumber);
          if (!issuedTaka) {
            return res.status(400).json({ 
              message: `Taka ${taka.takaNumber} not found in issued lot ${lot.lotNumber}` 
            });
          }

          const key = `${grayIssueData.chalanNumber}-${lot.lotNumber}-${taka.takaNumber}`;
          const alreadyReturned = takaReturnedMap.get(key) || 0;
          const maxReturnable = parseFloat(issuedTaka.issuedMeters) || 0 - alreadyReturned;

          if (parseFloat(taka.returnedMeters) > maxReturnable) {
            return res.status(400).json({ 
              message: `Returned meters exceed issued for taka ${taka.takaNumber} in lot ${lot.lotNumber}. Max returnable: ${maxReturnable}, Requested: ${taka.returnedMeters}` 
            });
          }

          const wastage = issuedTaka.issuedMeters - taka.returnedMeters - alreadyReturned;
          returnedTakas.push({
            takaNumber: taka.takaNumber,
            issuedMeters: issuedTaka.issuedMeters,
            returnedMeters: taka.returnedMeters,
            wastage: wastage
          });
          lotReturnedMeters += taka.returnedMeters;
          lotWastage += wastage;
        }
      } else {
        // Backward compatibility: lot-wise return
        const key = `${grayIssueData.chalanNumber}-${lot.lotNumber}`;
        const alreadyReturned = takaReturnedMap.get(key) || 0;
        const maxReturnable = lotIssuedMeters - alreadyReturned;

        if ((parseFloat(lot.returnedMeters) || 0) + alreadyReturned > lotIssuedMeters) {
          return res.status(400).json({ 
            message: `Returned meters exceed issued for lot ${lot.lotNumber}. Max returnable: ${maxReturnable}, Requested: ${lot.returnedMeters}` 
          });
        }

        lotReturnedMeters = lot.returnedMeters;
        lotWastage = lot.wastage || (lotIssuedMeters - lotReturnedMeters - alreadyReturned);
      }

      processedReturnedLots.push({
        lotNumber: lot.lotNumber,
        totalIssuedMeters: lotIssuedMeters,
        totalReturnedMeters: lotReturnedMeters,
        totalWastage: lotWastage,
        returnedTakas: returnedTakas.length > 0 ? returnedTakas : undefined,
        grayIssueId: grayIssueData.id || grayIssueData._id,
        grayIssueChalan: grayIssueData.chalanNumber
      });

      totalIssuedMeters += lotIssuedMeters;
      totalReturnedMeters += lotReturnedMeters;
      totalWastage += lotWastage;
    }

    // Calculate printing amount
    const finalPrintingRate = printingRate || vendor.printingRate || 0;
    const printingAmount = totalReturnedMeters * finalPrintingRate;

    // Generate bill and chalan numbers if not provided
    const finalBillNumber = billNumber || generateBillNumber('PR');
    const finalChalanNumber = chalanNumber || generateChalanNumber('PR-CH');

    const returnEntry = new PrintingReturn({
      billNumber: finalBillNumber,
      chalanNumber: finalChalanNumber,
      grayIssueId,
      grayIssueChalan: grayIssueData.chalanNumber,
      printingVendorId: grayIssue.printingVendorId,
      printingVendorName: vendor.name,
      totalIssuedMeters,
      totalReturnedMeters,
      totalWastage,
      returnedLots: processedReturnedLots,
      returnDate: returnDate || new Date(),
      printingRate: finalPrintingRate,
      printingAmount,
      notes,
      createdBy: req.user.id
    });

    await returnEntry.save();

    // Update gray issue status (grayIssueData already declared earlier)
    if (totalReturnedMeters >= totalIssuedMeters) {
      grayIssue.status = 'returned';
    } else if (totalReturnedMeters > 0) {
      grayIssue.status = 'partial';
    }
    await grayIssue.save();
    
    const populatedReturn = await PrintingReturn.findById(returnEntry.id);
    res.status(201).json(populatedReturn.toJSON());
  } catch (error) {
    console.error('Create printing return error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Bill number or chalan number already exists' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


