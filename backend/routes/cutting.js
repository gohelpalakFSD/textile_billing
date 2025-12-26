const express = require('express');
const router = express.Router();
const Cutting = require('../models/Cutting');
const PrintingReturn = require('../models/PrintingReturn');
const GrayIssue = require('../models/GrayIssue');
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');
const { generateChalanNumber } = require('../utils/chalanGenerator');

// @route   GET /api/cutting/available-returns
// @desc    Get available printing returns for cutting
// @access  Private
router.get('/available-returns', auth, async (req, res) => {
  try {
    // Get all printing returns
    const printingReturns = await PrintingReturn.find();
    
    // Sort by returnDate descending
    printingReturns.sort((a, b) => {
      const aData = a.toJSON ? a.toJSON() : a;
      const bData = b.toJSON ? b.toJSON() : b;
      return new Date(bData.returnDate) - new Date(aData.returnDate);
    });

    // Get all cuttings to calculate what's already been used
    const allCuttings = await Cutting.find();
    
    // Map to track how much has been cut from each printing return
    const cuttingUsageMap = new Map();
    
    allCuttings.forEach(cutting => {
      const cuttingData = cutting.toJSON ? cutting.toJSON() : cutting;
      const cuttingItems = cuttingData.cuttingItems || [];
      cuttingItems.forEach(item => {
        const key = `${item.printingReturnChalan}-${item.lotNumber}-${item.takaNumber}`;
        cuttingUsageMap.set(key, (cuttingUsageMap.get(key) || 0) + item.cuttingMeters);
      });
    });

    // Calculate available items for cutting
    const availableReturns = [];
    
    for (const printingReturn of printingReturns) {
      const returnData = printingReturn.toJSON ? printingReturn.toJSON() : printingReturn;
      const availableItems = [];
      let returnTotalAvailable = 0;
      const returnedLots = returnData.returnedLots || [];

      returnedLots.forEach(lot => {
        if (lot.returnedTakas && lot.returnedTakas.length > 0) {
          lot.returnedTakas.forEach(taka => {
            const key = `${returnData.chalanNumber}-${lot.lotNumber}-${taka.takaNumber}`;
            const alreadyCut = cuttingUsageMap.get(key) || 0;
            const availableMeters = (parseFloat(taka.returnedMeters) || 0) - alreadyCut;

            if (availableMeters > 0) {
              const returnId = returnData.id || returnData._id;
              availableItems.push({
                lotNumber: lot.lotNumber,
                takaNumber: taka.takaNumber,
                returnedMeters: parseFloat(taka.returnedMeters) || 0,
                alreadyCut: alreadyCut,
                availableMeters: availableMeters,
                printingReturnId: returnId,
                printingReturnChalan: returnData.chalanNumber,
                grayIssueId: returnData.grayIssueId,
                grayIssueChalan: returnData.grayIssueChalan
              });
              returnTotalAvailable += availableMeters;
            }
          });
        }
      });

      if (availableItems.length > 0) {
        const returnId = returnData.id || returnData._id;
        availableReturns.push({
          printingReturn: {
            _id: returnId,
            id: returnId,
            billNumber: returnData.billNumber,
            chalanNumber: returnData.chalanNumber,
            grayIssueChalan: returnData.grayIssueChalan,
            printingVendorName: returnData.printingVendorName,
            printingVendorId: returnData.printingVendorId,
            returnDate: returnData.returnDate,
            totalReturnedMeters: parseFloat(returnData.totalReturnedMeters) || 0
          },
          availableItems,
          totalAvailable: returnTotalAvailable
        });
      }
    }

    res.json(availableReturns);
  } catch (error) {
    console.error('Get available returns error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/cutting
// @desc    Create new cutting entry
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const {
      printingVendorId,
      printingVendorName,
      cuttingItems,
      cuttingDate,
      notes
    } = req.body;

    // Validate
    if (!cuttingItems || cuttingItems.length === 0) {
      return res.status(400).json({ message: 'At least one cutting item is required' });
    }

    // Calculate totals
    let totalReturnedMeters = 0;
    let totalCuttingMeters = 0;

    cuttingItems.forEach(item => {
      totalReturnedMeters += item.returnedMeters || 0;
      totalCuttingMeters += item.cuttingMeters || 0;
    });

    // Generate chalan number
    const chalanNumber = await generateChalanNumber('CT');

    // Create cutting entry
    const cutting = new Cutting({
      chalanNumber,
      printingVendorId,
      printingVendorName,
      totalReturnedMeters,
      totalCuttingMeters,
      cuttingItems,
      cuttingDate: cuttingDate || new Date(),
      notes,
      createdBy: req.user.id
    });

    await cutting.save();

    const populatedCutting = await Cutting.findById(cutting.id);
    res.status(201).json(populatedCutting.toJSON());
  } catch (error) {
    console.error('Create cutting error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Cutting chalan number already exists' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/cutting
// @desc    Get all cutting entries
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { printingVendorId, status } = req.query;
    const query = {};

    if (printingVendorId) query.printingVendorId = printingVendorId;
    if (status) query.status = status;

    const cuttings = await Cutting.find(query);
    
    // Sort by cuttingDate descending
    cuttings.sort((a, b) => {
      const aData = a.toJSON ? a.toJSON() : a;
      const bData = b.toJSON ? b.toJSON() : b;
      return new Date(bData.cuttingDate) - new Date(aData.cuttingDate);
    });

    res.json(cuttings.map(c => c.toJSON ? c.toJSON() : c));
  } catch (error) {
    console.error('Get cuttings error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/cutting/:id
// @desc    Get single cutting entry
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const cutting = await Cutting.findById(req.params.id);

    if (!cutting) {
      return res.status(404).json({ message: 'Cutting entry not found' });
    }

    res.json(cutting.toJSON ? cutting.toJSON() : cutting);
  } catch (error) {
    console.error('Get cutting error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/cutting/:id/status
// @desc    Update cutting status
// @access  Private
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['pending', 'in_progress', 'completed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const cutting = await Cutting.findById(req.params.id);
    
    if (!cutting) {
      return res.status(404).json({ message: 'Cutting entry not found' });
    }
    
    cutting.status = status;
    await cutting.save();

    res.json(cutting.toJSON ? cutting.toJSON() : cutting);
  } catch (error) {
    console.error('Update cutting status error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/cutting/:id
// @desc    Delete cutting entry
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const cutting = await Cutting.findByIdAndDelete(req.params.id);

    if (!cutting) {
      return res.status(404).json({ message: 'Cutting entry not found' });
    }

    res.json({ message: 'Cutting entry deleted successfully' });
  } catch (error) {
    console.error('Delete cutting error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;




