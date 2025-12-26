const express = require('express');
const router = express.Router();
const GrayPurchase = require('../models/GrayPurchase');
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');
const { generateChalanNumber, generateBillNumber } = require('../utils/chalanGenerator');

// @route   GET /api/gray-purchase
// @desc    Get all gray purchases
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { supplierId, startDate, endDate } = req.query;
    const query = {};
    
    if (supplierId) query.supplierId = supplierId;
    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) query.purchaseDate.$lte = new Date(endDate);
    }

    const purchases = await GrayPurchase.find(query);
    res.json(purchases.map(p => p.toJSON ? p.toJSON() : p));
  } catch (error) {
    console.error('Get gray purchases error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/gray-purchase/:id
// @desc    Get single gray purchase
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const purchase = await GrayPurchase.findById(req.params.id);
    
    if (!purchase) {
      return res.status(404).json({ message: 'Gray purchase not found' });
    }
    
    res.json(purchase.toJSON());
  } catch (error) {
    console.error('Get gray purchase error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/gray-purchase
// @desc    Create new gray purchase
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { supplierId, chalanNumber, lots, purchaseDate, notes } = req.body;

    // Validate supplier
    const supplier = await Vendor.findById(supplierId);
    if (!supplier || supplier.type !== 'gray_supplier') {
      return res.status(400).json({ message: 'Invalid gray supplier' });
    }

    // Calculate total meters and amount from taka data
    let totalMeters = 0;
    let totalAmount = 0;
    
    lots.forEach(lot => {
      // Calculate lot total meters from takas
      let lotMeters = 0;
      if (lot.takas && lot.takas.length > 0) {
        lotMeters = lot.takas.reduce((sum, taka) => sum + (taka.meters || 0), 0);
        lot.totalMeters = lotMeters;
        lot.totalTaka = lot.takas.length;
      } else {
        // Backward compatibility: if no takas, use direct meters
        lotMeters = lot.meters || lot.totalMeters || 0;
        lot.totalMeters = lotMeters;
        lot.totalTaka = 1;
      }
      totalMeters += lotMeters;
      totalAmount += lotMeters * lot.rate;
    });

    // Generate bill number and chalan if not provided
    const billNumber = generateBillNumber('GP');
    const finalChalanNumber = chalanNumber || generateChalanNumber('GP-CH');

    const purchase = new GrayPurchase({
      billNumber,
      chalanNumber: finalChalanNumber,
      supplierId,
      supplierName: supplier.name,
      totalMeters,
      lots,
      totalAmount,
      purchaseDate: purchaseDate || new Date(),
      notes,
      createdBy: req.user.id
    });

    await purchase.save();
    
    const populatedPurchase = await GrayPurchase.findById(purchase.id);
    res.status(201).json(populatedPurchase.toJSON());
  } catch (error) {
    console.error('Create gray purchase error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Bill number or chalan number already exists' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/gray-purchase/:id
// @desc    Update gray purchase
// @access  Private
router.put('/:id', auth, async (req, res) => {
  try {
    const { lots, purchaseDate, notes } = req.body;

    const purchase = await GrayPurchase.findById(req.params.id);
    if (!purchase) {
      return res.status(404).json({ message: 'Gray purchase not found' });
    }

    // Recalculate if lots are updated
    if (lots) {
      let totalMeters = 0;
      let totalAmount = 0;
      
      lots.forEach(lot => {
        // Calculate lot total meters from takas
        let lotMeters = 0;
        if (lot.takas && lot.takas.length > 0) {
          lotMeters = lot.takas.reduce((sum, taka) => sum + (taka.meters || 0), 0);
          lot.totalMeters = lotMeters;
          lot.totalTaka = lot.takas.length;
        } else {
          // Backward compatibility
          lotMeters = lot.meters || lot.totalMeters || 0;
          lot.totalMeters = lotMeters;
          lot.totalTaka = 1;
        }
        totalMeters += lotMeters;
        totalAmount += lotMeters * lot.rate;
      });

      purchase.lots = lots;
      purchase.totalMeters = totalMeters;
      purchase.totalAmount = totalAmount;
    }

    if (purchaseDate) purchase.purchaseDate = purchaseDate;
    if (notes !== undefined) purchase.notes = notes;

    await purchase.save();
    
    const updatedPurchase = await GrayPurchase.findById(purchase.id);
    res.json(updatedPurchase.toJSON());
  } catch (error) {
    console.error('Update gray purchase error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


