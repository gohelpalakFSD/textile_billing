const express = require('express');
const router = express.Router();
const GrayIssue = require('../models/GrayIssue');
const GrayPurchase = require('../models/GrayPurchase');
const PrintingReturn = require('../models/PrintingReturn');
const Vendor = require('../models/Vendor');
const { auth } = require('../middleware/auth');
const { generateChalanNumber } = require('../utils/chalanGenerator');

// @route   GET /api/gray-issue
// @desc    Get all gray issues
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { printingVendorId, status } = req.query;
    const query = {};
    
    if (printingVendorId) query.printingVendorId = printingVendorId;
    if (status) query.status = status;

    const issues = await GrayIssue.find(query);
    
    // Sort by issueDate descending
    issues.sort((a, b) => new Date(b.issueDate) - new Date(a.issueDate));
    
    // Calculate returned meters for each issue
    const issuesWithReturns = await Promise.all(issues.map(async (issue) => {
      const issueData = issue.toJSON ? issue.toJSON() : issue;
      const issueId = issueData.id || issueData._id;
      
      // Get all printing returns for this gray issue
      const returns = await PrintingReturn.find({ grayIssueId: issueId });
      
      // Calculate total returned meters
      const returnedMeters = returns.reduce((sum, ret) => {
        const retData = ret.toJSON ? ret.toJSON() : ret;
        return sum + (parseFloat(retData.totalReturnedMeters) || 0);
      }, 0);
      
      // Add returnedMeters to issue object
      issueData.returnedMeters = returnedMeters;
      
      return issueData;
    }));
    
    res.json(issuesWithReturns);
  } catch (error) {
    console.error('Get gray issues error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/gray-issue/:id
// @desc    Get single gray issue
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const issue = await GrayIssue.findById(req.params.id);
    
    if (!issue) {
      return res.status(404).json({ message: 'Gray issue not found' });
    }
    
    const issueData = issue.toJSON ? issue.toJSON() : issue;
    const issueId = issueData.id || issueData._id;
    
    // Calculate returned meters
    const returns = await PrintingReturn.find({ grayIssueId: issueId });
    const returnedMeters = returns.reduce((sum, ret) => {
      const retData = ret.toJSON ? ret.toJSON() : ret;
      return sum + (parseFloat(retData.totalReturnedMeters) || 0);
    }, 0);
    
    issueData.returnedMeters = returnedMeters;
    
    res.json(issueData);
  } catch (error) {
    console.error('Get gray issue error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/gray-issue/available-lots/:supplierId
// @desc    Get available lots and takas from gray purchases for a supplier
// @access  Private
router.get('/available-lots/:supplierId', auth, async (req, res) => {
  try {
    const purchases = await GrayPurchase.find({ supplierId: req.params.supplierId });
    
    // Sort by purchaseDate descending
    purchases.sort((a, b) => {
      const aData = a.toJSON ? a.toJSON() : a;
      const bData = b.toJSON ? b.toJSON() : b;
      return new Date(bData.purchaseDate) - new Date(aData.purchaseDate);
    });
    
    // Get all issued lots to calculate available
    const allIssues = await GrayIssue.find();
    const takaIssuedMap = new Map(); // Track issued meters per taka
    
    allIssues.forEach(issue => {
      const issueData = issue.toJSON ? issue.toJSON() : issue;
      const issuedLots = issueData.issuedLots || [];
      issuedLots.forEach(lot => {
        if (lot.issuedTakas && lot.issuedTakas.length > 0) {
          lot.issuedTakas.forEach(taka => {
            const key = `${lot.grayPurchaseChalan}-${lot.lotNumber}-${taka.takaNumber}`;
            takaIssuedMap.set(key, (takaIssuedMap.get(key) || 0) + taka.issuedMeters);
          });
        } else {
          // Backward compatibility
          const key = `${lot.grayPurchaseChalan}-${lot.lotNumber}`;
          takaIssuedMap.set(key, (takaIssuedMap.get(key) || 0) + (lot.totalIssuedMeters || lot.meters || 0));
        }
      });
    });

    // Calculate available lots with taka details
    const availableLots = [];
    purchases.forEach(purchase => {
      const purchaseData = purchase.toJSON ? purchase.toJSON() : purchase;
      const lots = purchaseData.lots || [];
      lots.forEach(lot => {
        const lotTotalMeters = lot.totalMeters || lot.meters || 0;
        let lotIssuedMeters = 0;
        const availableTakas = [];
        
        if (lot.takas && lot.takas.length > 0) {
          // Taka-wise tracking
          lot.takas.forEach(taka => {
            const key = `${purchase.chalanNumber}-${lot.lotNumber}-${taka.takaNumber}`;
            const issued = takaIssuedMap.get(key) || 0;
            const available = taka.meters - issued;
            lotIssuedMeters += issued;
            
            if (available > 0) {
              availableTakas.push({
                takaNumber: taka.takaNumber,
                totalMeters: taka.meters,
                issuedMeters: issued,
                availableMeters: available
              });
            }
          });
        } else {
          // Backward compatibility: no taka data
          const key = `${purchase.chalanNumber}-${lot.lotNumber}`;
          lotIssuedMeters = takaIssuedMap.get(key) || 0;
        }
        
        const lotAvailableMeters = lotTotalMeters - lotIssuedMeters;
        
        if (lotAvailableMeters > 0 || (availableTakas && availableTakas.length > 0)) {
          const purchaseId = purchaseData.id || purchaseData._id;
          availableLots.push({
            grayPurchaseId: purchaseId,
            grayPurchaseChalan: purchaseData.chalanNumber,
            lotNumber: lot.lotNumber,
            totalMeters: lotTotalMeters,
            totalTaka: lot.totalTaka || (lot.takas ? lot.takas.length : 1),
            issuedMeters: lotIssuedMeters,
            availableMeters: lotAvailableMeters,
            rate: parseFloat(lot.rate) || 0,
            takas: availableTakas.length > 0 ? availableTakas : undefined
          });
        }
      });
    });

    res.json(availableLots);
  } catch (error) {
    console.error('Get available lots error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/gray-issue
// @desc    Create new gray issue to printing
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { printingVendorId, chalanNumber, issuedLots, issueDate, notes } = req.body;

    // Validate printing vendor
    const vendor = await Vendor.findById(printingVendorId);
    if (!vendor || vendor.type !== 'printing_vendor') {
      return res.status(400).json({ message: 'Invalid printing vendor' });
    }

    // Validate and check available lots and takas
    let totalMeters = 0;
    const processedIssuedLots = [];
    
    for (const lot of issuedLots) {
      const purchase = await GrayPurchase.findById(lot.grayPurchaseId);
      if (!purchase) {
        return res.status(400).json({ message: `Gray purchase not found for lot ${lot.lotNumber}` });
      }

      const purchaseData = purchase.toJSON ? purchase.toJSON() : purchase;
      const purchaseLots = purchaseData.lots || [];
      const purchaseLot = purchaseLots.find(l => l.lotNumber === lot.lotNumber);
      if (!purchaseLot) {
        return res.status(400).json({ message: `Lot ${lot.lotNumber} not found in purchase` });
      }

      // Get all previous issues for this purchase
      const allIssues = await GrayIssue.find();
      const takaIssuedMap = new Map(); // Track issued meters per taka
      
      allIssues.forEach(issue => {
        const issueData = issue.toJSON ? issue.toJSON() : issue;
        const issuedLots = issueData.issuedLots || [];
        issuedLots.forEach(il => {
          if (il.grayPurchaseChalan === purchase.chalanNumber && il.lotNumber === lot.lotNumber) {
            if (il.issuedTakas && il.issuedTakas.length > 0) {
              il.issuedTakas.forEach(taka => {
                const key = `${lot.lotNumber}-${taka.takaNumber}`;
                takaIssuedMap.set(key, (takaIssuedMap.get(key) || 0) + taka.issuedMeters);
              });
            } else {
              // Backward compatibility
              const key = `${lot.lotNumber}-T1`;
              takaIssuedMap.set(key, (takaIssuedMap.get(key) || 0) + (il.totalIssuedMeters || il.meters || 0));
            }
          }
        });
      });

      // Process issued takas
      let lotTotalIssued = 0;
      const issuedTakas = [];
      
      if (lot.issuedTakas && lot.issuedTakas.length > 0) {
        // Taka-wise issuance
        for (const taka of lot.issuedTakas) {
          // Find the taka in purchase
          const purchaseTaka = purchaseLot.takas?.find(t => t.takaNumber === taka.takaNumber);
          if (!purchaseTaka) {
            return res.status(400).json({ 
              message: `Taka ${taka.takaNumber} not found in lot ${lot.lotNumber}` 
            });
          }

          const key = `${lot.lotNumber}-${taka.takaNumber}`;
          const alreadyIssued = takaIssuedMap.get(key) || 0;
          const available = purchaseTaka.meters - alreadyIssued;

          if (taka.issuedMeters > available) {
            return res.status(400).json({ 
              message: `Insufficient quantity for taka ${taka.takaNumber} in lot ${lot.lotNumber}. Available: ${available}, Requested: ${taka.issuedMeters}` 
            });
          }

          issuedTakas.push({
            takaNumber: taka.takaNumber,
            issuedMeters: taka.issuedMeters
          });
          lotTotalIssued += taka.issuedMeters;
        }
      } else {
        // Backward compatibility: if no takas specified, issue entire lot
        const lotTotalMeters = purchaseLot.totalMeters || purchaseLot.meters || 0;
        const key = `${lot.lotNumber}`;
        let alreadyIssued = 0;
        allIssues.forEach(issue => {
          const issueData = issue.toJSON ? issue.toJSON() : issue;
          const issuedLots = issueData.issuedLots || [];
          issuedLots.forEach(il => {
            if (il.grayPurchaseChalan === purchaseData.chalanNumber && il.lotNumber === lot.lotNumber) {
              alreadyIssued += (parseFloat(il.totalIssuedMeters) || parseFloat(il.meters) || 0);
            }
          });
        });
        const available = lotTotalMeters - alreadyIssued;
        const requested = lot.totalIssuedMeters || lot.meters || 0;
        
        if (requested > available) {
          return res.status(400).json({ 
            message: `Insufficient quantity for lot ${lot.lotNumber}. Available: ${available}, Requested: ${requested}` 
          });
        }
        lotTotalIssued = requested;
      }

      processedIssuedLots.push({
        lotNumber: lot.lotNumber,
        totalIssuedMeters: lotTotalIssued,
        issuedTakas: issuedTakas.length > 0 ? issuedTakas : undefined,
        rate: purchaseLot.rate,
        grayPurchaseId: lot.grayPurchaseId,
        grayPurchaseChalan: purchaseData.chalanNumber
      });

      totalMeters += lotTotalIssued;
    }

    // Generate chalan number if not provided
    const finalChalanNumber = chalanNumber || generateChalanNumber('PI-CH');

    const issue = new GrayIssue({
      chalanNumber: finalChalanNumber,
      printingVendorId,
      printingVendorName: vendor.name,
      totalMeters,
      issuedLots: processedIssuedLots,
      issueDate: issueDate || new Date(),
      notes,
      createdBy: req.user.id
    });

    await issue.save();
    
    const populatedIssue = await GrayIssue.findById(issue.id);
    res.status(201).json(populatedIssue.toJSON());
  } catch (error) {
    console.error('Create gray issue error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Chalan number already exists' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


