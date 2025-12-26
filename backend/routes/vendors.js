const express = require('express');
const router = express.Router();
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');

// @route   GET /api/vendors
// @desc    Get all vendors
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { type } = req.query;
    const query = type ? { type, isActive: true } : { isActive: true };
    const vendors = await Vendor.find(query);
    res.json(vendors.map(v => v.toJSON ? v.toJSON() : v));
  } catch (error) {
    console.error('Get vendors error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/vendors/:id
// @desc    Get single vendor
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }
    res.json(vendor.toJSON());
  } catch (error) {
    console.error('Get vendor error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/vendors
// @desc    Create new vendor
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const vendor = new Vendor(req.body);
    await vendor.save();
    res.status(201).json(vendor.toJSON());
  } catch (error) {
    console.error('Create vendor error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Vendor already exists' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/vendors/:id
// @desc    Update vendor
// @access  Private
router.put('/:id', auth, async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }
    
    // Update vendor properties
    Object.assign(vendor, req.body);
    await vendor.save();
    
    res.json(vendor.toJSON());
  } catch (error) {
    console.error('Update vendor error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/vendors/:id
// @desc    Delete vendor (soft delete)
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }
    
    vendor.isActive = false;
    await vendor.save();
    
    res.json({ message: 'Vendor deleted successfully' });
  } catch (error) {
    console.error('Delete vendor error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


