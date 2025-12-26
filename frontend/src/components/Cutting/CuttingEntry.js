import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import './Cutting.css';

const CuttingEntry = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [availableReturns, setAvailableReturns] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [cuttingForm, setCuttingForm] = useState({
    cuttingDate: new Date().toISOString().split('T')[0],
    notes: ''
  });

  useEffect(() => {
    fetchAvailableReturns();
  }, []);

  const fetchAvailableReturns = async () => {
    try {
      const response = await api.get('/cutting/available-returns');
      setAvailableReturns(response.data);
    } catch (error) {
      toast.error('Failed to load available returns');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleItemSelect = (returnData, item) => {
    const itemKey = `${item.printingReturnChalan}-${item.lotNumber}-${item.takaNumber}`;
    
    const existingIndex = selectedItems.findIndex(
      si => `${si.printingReturnChalan}-${si.lotNumber}-${si.takaNumber}` === itemKey
    );

    if (existingIndex >= 0) {
      // Remove if already selected
      setSelectedItems(selectedItems.filter((_, index) => index !== existingIndex));
    } else {
      // Add to selected
      setSelectedItems([
        ...selectedItems,
        {
          ...item,
          cuttingMeters: '', // Start empty, user will enter meter per piece
          printingVendorId: returnData.printingReturn.printingVendorId._id || returnData.printingReturn.printingVendorId,
          printingVendorName: returnData.printingReturn.printingVendorName
        }
      ]);
    }
  };

  const isItemSelected = (item) => {
    const itemKey = `${item.printingReturnChalan}-${item.lotNumber}-${item.takaNumber}`;
    return selectedItems.some(
      si => `${si.printingReturnChalan}-${si.lotNumber}-${si.takaNumber}` === itemKey
    );
  };

  const handleCuttingMetersChange = (index, value) => {
    const updatedItems = [...selectedItems];
    const meters = parseFloat(value) || 0;
    
    if (meters <= 0) {
      updatedItems[index].cuttingMeters = '';
      setSelectedItems(updatedItems);
      return;
    }
    
    updatedItems[index].cuttingMeters = meters;
    setSelectedItems(updatedItems);
  };

  const removeSelectedItem = (index) => {
    setSelectedItems(selectedItems.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    const totalReturned = selectedItems.reduce((sum, item) => sum + item.returnedMeters, 0);
    const totalPieces = selectedItems.reduce((sum, item) => {
      const pieces = calculatePiecesPerTaka(item.returnedMeters, item.cuttingMeters);
      return sum + pieces;
    }, 0);
    return { totalReturned, totalPieces };
  };

  const calculatePiecesPerTaka = (returnedMeters, cuttingMeters) => {
    // cuttingMeters = meter per piece (sadi size)
    // returnedMeters / cuttingMeters = total pieces
    if (!cuttingMeters || cuttingMeters <= 0 || !returnedMeters || returnedMeters <= 0) {
      return 0;
    }
    return Math.floor(returnedMeters / cuttingMeters);
  };

  const getLotWiseSummary = () => {
    const lotGroups = {};

    selectedItems.forEach(item => {
      const lotKey = item.lotNumber;
      if (!lotGroups[lotKey]) {
        lotGroups[lotKey] = {
          lotNumber: lotKey,
          items: [],
          totalPieces: 0
        };
      }

      const pieces = calculatePiecesPerTaka(item.returnedMeters, item.cuttingMeters || 0);
      lotGroups[lotKey].items.push({
        ...item,
        pieces
      });
      lotGroups[lotKey].totalPieces += pieces;
    });

    return Object.values(lotGroups);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (selectedItems.length === 0) {
      toast.error('Please select at least one item for cutting');
      return;
    }

    // Check if all items have valid cutting meters (meter per piece)
    const invalidItems = selectedItems.filter(item => !item.cuttingMeters || item.cuttingMeters <= 0);
    if (invalidItems.length > 0) {
      toast.error('Please enter meter per piece (sadi) for all selected items');
      return;
    }

    // Get vendor info from first item (all should be from same vendor ideally)
    const printingVendorId = selectedItems[0].printingVendorId;
    const printingVendorName = selectedItems[0].printingVendorName;

    const cuttingData = {
      printingVendorId,
      printingVendorName,
      cuttingItems: selectedItems.map(item => ({
        lotNumber: item.lotNumber,
        takaNumber: item.takaNumber,
        returnedMeters: item.returnedMeters,
        cuttingMeters: item.cuttingMeters,
        printingReturnId: item.printingReturnId,
        printingReturnChalan: item.printingReturnChalan,
        grayIssueId: item.grayIssueId,
        grayIssueChalan: item.grayIssueChalan
      })),
      cuttingDate: cuttingForm.cuttingDate,
      notes: cuttingForm.notes
    };

    try {
      await api.post('/cutting', cuttingData);
      toast.success('Cutting entry created successfully!');
      navigate('/cutting');
    } catch (error) {
      console.error('Cutting creation error:', error);
      toast.error(error.response?.data?.message || 'Failed to create cutting entry');
    }
  };

  if (loading) {
    return <div className="loading">Loading available returns...</div>;
  }

  const { totalReturned, totalPieces } = calculateTotals();

  return (
    <div className="cutting-entry">
      <h2>Create Cutting Entry</h2>

      {availableReturns.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div style={{ fontSize: '64px', marginBottom: '20px' }}>📦</div>
            <h3>No Returns Available</h3>
            <p>There are no printing returns available for cutting at the moment.</p>
            <p style={{ marginTop: '10px' }}>
              <button className="btn btn-secondary" onClick={() => navigate('/printing-return')}>
                View Printing Returns
              </button>
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="available-returns-section">
            <h3>📦 Available Printing Returns for Cutting</h3>
            <p style={{ color: '#666', fontSize: '14px', marginBottom: '15px' }}>
              Select the items you want to send for cutting. Click on an item to select/deselect it.
            </p>

            {availableReturns.map((returnData, idx) => (
              <div key={idx} className="available-return-card">
                <div className="return-header">
                  <div className="return-info">
                    <h4>
                      Printing Return: {returnData.printingReturn.chalanNumber}
                      <span style={{ marginLeft: '10px', fontSize: '13px', color: '#666' }}>
                        (Gray Issue: {returnData.printingReturn.grayIssueChalan})
                      </span>
                    </h4>
                    <p><strong>Vendor:</strong> {returnData.printingReturn.printingVendorName}</p>
                    <p><strong>Return Date:</strong> {new Date(returnData.printingReturn.returnDate).toLocaleDateString()}</p>
                  </div>
                  <div className="return-stats">
                    <div className="total-available">{returnData.totalAvailable.toFixed(2)} m</div>
                    <div className="label">Available for Cutting</div>
                  </div>
                </div>

                <div className="available-items-grid">
                  {returnData.availableItems.map((item, itemIdx) => {
                    const selected = isItemSelected(item);
                    return (
                      <div
                        key={itemIdx}
                        className={`available-item ${selected ? 'selected' : ''}`}
                        onClick={() => handleItemSelect(returnData, item)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div className="item-header">
                          <strong>Lot {item.lotNumber} - Taka {item.takaNumber}</strong>
                          {selected && <span style={{ color: '#2196f3', fontSize: '18px' }}>✓</span>}
                        </div>
                        <div className="item-meters">
                          <div>
                            <label>Returned</label>
                            <strong>{item.returnedMeters.toFixed(2)} m</strong>
                          </div>
                          <div>
                            <label>Already Cut</label>
                            <strong style={{ color: item.alreadyCut > 0 ? '#f57c00' : '#999' }}>
                              {item.alreadyCut.toFixed(2)} m
                            </strong>
                          </div>
                        </div>
                        <div style={{ borderTop: '1px solid #dee2e6', paddingTop: '8px', marginTop: '8px' }}>
                          <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '4px' }}>
                            Available for Cutting
                          </label>
                          <strong style={{ color: '#28a745', fontSize: '15px' }}>
                            {item.availableMeters.toFixed(2)} m
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {selectedItems.length > 0 && (
            <>
              <div className="selected-items-section">
                <h3>✂️ Selected Items for Cutting ({selectedItems.length})</h3>
                <p style={{ color: '#666', fontSize: '13px', marginBottom: '15px' }}>
                  Enter meter per piece (sadi size) for each selected item. The system will calculate total pieces from returned meters.
                </p>

                {selectedItems.map((item, index) => {
                  const cuttingMeters = parseFloat(item.cuttingMeters) || 0;
                  const pieces = calculatePiecesPerTaka(item.returnedMeters, cuttingMeters);
                  
                  return (
                    <div key={index} className="selected-item-card">
                      <div className="selected-item-info">
                        <strong>
                          Lot {item.lotNumber} - Taka {item.takaNumber}
                          <span style={{ marginLeft: '10px', fontSize: '12px', color: '#666' }}>
                            (Return: {item.printingReturnChalan})
                          </span>
                        </strong>
                        <div style={{ marginTop: '8px' }}>
                          <span style={{ marginRight: '15px' }}><strong>Total Returned:</strong> {item.returnedMeters.toFixed(2)} m</span>
                          <span style={{ marginRight: '15px' }}><strong>Available:</strong> {item.availableMeters.toFixed(2)} m</span>
                        </div>
                        <div style={{ marginTop: '10px', display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                          <div style={{ maxWidth: '200px' }}>
                            <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>
                              Meter Per Piece (Sadi) *
                            </label>
                            <input
                              type="number"
                              className="form-control"
                              value={item.cuttingMeters || ''}
                              onChange={(e) => handleCuttingMetersChange(index, e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              step="0.01"
                              min="0.01"
                              placeholder="e.g., 5.5"
                              required
                              style={{ fontSize: '14px' }}
                            />
                            <small style={{ color: '#666', fontSize: '11px', marginTop: '2px', display: 'block' }}>
                              {item.returnedMeters.toFixed(2)} m ÷ {cuttingMeters > 0 ? cuttingMeters.toFixed(2) : '?'} m = {pieces} pieces
                            </small>
                          </div>
                          {cuttingMeters > 0 && (
                            <div style={{ minWidth: '150px' }}>
                              <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>
                                Total Sadi (Pieces)
                              </label>
                              <div style={{ 
                                fontSize: '18px', 
                                fontWeight: 'bold', 
                                color: '#28a745',
                                padding: '8px 12px',
                                background: '#e8f5e9',
                                borderRadius: '4px',
                                display: 'inline-block',
                                minWidth: '100px',
                                textAlign: 'center'
                              }}>
                                {pieces} pcs
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => removeSelectedItem(index)}
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="cutting-summary">
                <h4>📊 Cutting Summary</h4>
                <div className="summary-row">
                  <label>Selected Items:</label>
                  <strong>{selectedItems.length} items</strong>
                </div>
                <div className="summary-row">
                  <label>Total Returned Meters:</label>
                  <strong>{totalReturned.toFixed(2)} m</strong>
                </div>
                {getLotWiseSummary().map((lotSummary) => (
                  <div key={lotSummary.lotNumber} className="summary-row" style={{ 
                    background: '#f5f5f5', 
                    padding: '12px', 
                    borderRadius: '6px',
                    marginTop: '8px'
                  }}>
                    <label>Lot {lotSummary.lotNumber} - Total Sadi:</label>
                    <strong style={{ color: '#28a745', fontSize: '18px' }}>
                      {lotSummary.totalPieces} pcs
                    </strong>
                  </div>
                ))}
                {totalPieces > 0 && (
                  <div className="summary-row" style={{ 
                    marginTop: '15px',
                    paddingTop: '15px',
                    borderTop: '2px solid #bbdefb'
                  }}>
                    <label style={{ fontSize: '16px', fontWeight: 'bold' }}>Total Sadi (All Lots):</label>
                    <strong style={{ color: '#1976d2', fontSize: '22px' }}>
                      {totalPieces} pcs
                    </strong>
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmit}>
                <div className="card">
                  <div className="card-header">Cutting Details</div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Cutting Date *</label>
                      <input
                        type="date"
                        className="form-control"
                        value={cuttingForm.cuttingDate}
                        onChange={(e) => setCuttingForm({ ...cuttingForm, cuttingDate: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Notes</label>
                      <textarea
                        className="form-control"
                        value={cuttingForm.notes}
                        onChange={(e) => setCuttingForm({ ...cuttingForm, notes: e.target.value })}
                        rows="3"
                        placeholder="Any additional notes..."
                      />
                    </div>
                  </div>

                  <div className="form-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => navigate('/cutting')}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary">
                      Create Cutting Entry
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default CuttingEntry;



