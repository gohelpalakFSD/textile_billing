import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import './PrintingReturn.css';

const PrintingReturnEntry = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [pendingData, setPendingData] = useState(null);
  const [numberOfLots, setNumberOfLots] = useState(1);
  const [formData, setFormData] = useState({
    grayIssueId: searchParams.get('grayIssueId') || searchParams.get('graylssueld') || '',
    chalanNumber: '',
    billNumber: '',
    returnDate: new Date().toISOString().split('T')[0],
    printingRate: '',
    notes: '',
    returnedLots: []
  });
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    const grayIssueId = formData.grayIssueId;
    if (grayIssueId && grayIssueId !== 'undefined' && grayIssueId.trim() !== '') {
      fetchPendingData();
    }
  }, [formData.grayIssueId]);

  // Auto-generate lots and takas when numberOfLots changes
  useEffect(() => {
    if (numberOfLots > 0) {
      generateLots(numberOfLots);
    }
  }, [numberOfLots]);

  const fetchPendingData = async () => {
    if (!formData.grayIssueId || formData.grayIssueId === 'undefined' || formData.grayIssueId.trim() === '') {
      toast.error('Please enter a valid Gray Issue ID');
      setFetching(false);
      return;
    }
    
    setFetching(true);
    try {
      const response = await api.get(`/printing-return/pending/${formData.grayIssueId}`);
      setPendingData(response.data);
      if (response.data.vendor?.printingRate) {
        setFormData(prev => ({ ...prev, printingRate: response.data.vendor.printingRate }));
      }
      
      // Populate lots from pending data with actual lot numbers
      if (response.data.pendingLots && response.data.pendingLots.length > 0) {
        const lots = response.data.pendingLots.map((pendingLot, lotIndex) => {
          const takas = [];
          let takaCounter = 1;
          const lotPendingMeters = parseFloat(pendingLot.pendingMeters) || 0;
          const metersPerTaka = pendingLot.takas && pendingLot.takas.length > 0 
            ? 0 
            : (lotPendingMeters / 12); // Distribute pending meters across 12 takas if no taka data
          
          // Use taka data from pending data if available, otherwise generate
          if (pendingLot.takas && pendingLot.takas.length > 0) {
            pendingLot.takas.forEach((pendingTaka) => {
              const issuedMeters = parseFloat(pendingTaka.issuedMeters) || 0;
              const pendingMeters = parseFloat(pendingTaka.pendingMeters) || 0;
              // Use pending meters if available, otherwise use issued meters
              const grossMeters = pendingMeters > 0 ? pendingMeters : issuedMeters;
              takas.push({
                takaNumber: pendingTaka.takaNumber,
                grossMeters: grossMeters > 0 ? grossMeters : '',
                finishedMeters: '',
                wastage: 0
              });
            });
          } else {
            // Generate 12 takas if no taka data available, distribute pending meters
            for (let takaIndex = 0; takaIndex < 12; takaIndex++) {
              takas.push({
                takaNumber: `T-${String(takaCounter).padStart(3, '0')}`,
                grossMeters: metersPerTaka > 0 ? parseFloat(metersPerTaka.toFixed(2)) : '',
                finishedMeters: '',
                wastage: 0
              });
              takaCounter++;
            }
          }
          
          return {
            lotNumber: pendingLot.lotNumber, // Use actual lot number from gray issue
            returnedTakas: takas
          };
        });
        
        setFormData(prev => ({ ...prev, returnedLots: lots }));
        setNumberOfLots(lots.length);
      }
    } catch (error) {
      console.error('Failed to load pending return data:', error);
      if (error.response?.status === 404) {
        toast.error('Gray issue not found. Please check the Gray Issue ID.');
      } else {
        toast.error(error.response?.data?.message || 'Failed to load pending return data');
      }
    } finally {
      setFetching(false);
    }
  };

  const generateLots = (numLots) => {
    const lots = [];
    let takaCounter = 1;

    // Use pending data lot numbers if available, otherwise generate
    const pendingLots = pendingData?.pendingLots || [];
    
    for (let lotIndex = 0; lotIndex < numLots; lotIndex++) {
      const takas = [];
      
      // Get lot number from pending data if available
      const pendingLot = pendingLots[lotIndex];
      const lotNumber = pendingLot?.lotNumber || `LOT-${String(lotIndex + 1).padStart(3, '0')}`;
      
      // Use taka data from pending data if available
      if (pendingLot?.takas && pendingLot.takas.length > 0) {
        pendingLot.takas.forEach((pendingTaka) => {
          const issuedMeters = parseFloat(pendingTaka.issuedMeters) || 0;
          takas.push({
            takaNumber: pendingTaka.takaNumber,
            grossMeters: issuedMeters > 0 ? issuedMeters : '',
            finishedMeters: '',
            wastage: 0
          });
        });
      } else {
        // Generate 12 takas if no taka data available
        for (let takaIndex = 0; takaIndex < 12; takaIndex++) {
          takas.push({
            takaNumber: `T-${String(takaCounter).padStart(3, '0')}`,
            grossMeters: '',
            finishedMeters: '',
            wastage: 0
          });
          takaCounter++;
        }
      }
      
      lots.push({
        lotNumber: lotNumber, // Use actual lot number from pending data or generated
        returnedTakas: takas
      });
    }

    setFormData(prev => ({ ...prev, returnedLots: lots }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleNumberOfLotsChange = (e) => {
    const numLots = parseInt(e.target.value) || 1;
    if (numLots < 1) {
      setNumberOfLots(1);
    } else {
      setNumberOfLots(numLots);
    }
  };

  const handleTakaChange = (lotIndex, takaIndex, field, value) => {
    const newLots = [...formData.returnedLots];
    const taka = newLots[lotIndex].returnedTakas[takaIndex];
    
    if (field === 'takaNumber') {
      taka.takaNumber = value;
    } else if (field === 'grossMeters') {
      taka.grossMeters = value;
      // Auto-calculate wastage
      const gross = parseFloat(value) || 0;
      const finished = parseFloat(taka.finishedMeters) || 0;
      taka.wastage = Math.max(0, gross - finished);
    } else if (field === 'finishedMeters') {
      taka.finishedMeters = value;
      // Auto-calculate wastage
      const gross = parseFloat(taka.grossMeters) || 0;
      const finished = parseFloat(value) || 0;
      taka.wastage = Math.max(0, gross - finished);
    }

    setFormData(prev => ({ ...prev, returnedLots: newLots }));
  };

  const calculateLotTotals = (lot) => {
    const totals = lot.returnedTakas.reduce((acc, taka) => {
      const gross = parseFloat(taka.grossMeters) || 0;
      const finished = parseFloat(taka.finishedMeters) || 0;
      const wastage = parseFloat(taka.wastage) || 0;
      
      return {
        gross: acc.gross + gross,
        finished: acc.finished + finished,
        wastage: acc.wastage + wastage
      };
    }, { gross: 0, finished: 0, wastage: 0 });

    return totals;
  };

  const calculateGrandTotals = () => {
    return formData.returnedLots.reduce((acc, lot) => {
      const lotTotals = calculateLotTotals(lot);
      return {
        gross: acc.gross + lotTotals.gross,
        finished: acc.finished + lotTotals.finished,
        wastage: acc.wastage + lotTotals.wastage
      };
    }, { gross: 0, finished: 0, wastage: 0 });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (formData.returnedLots.length === 0) {
        toast.error('Please add return lots');
        setLoading(false);
        return;
      }

      // Validate that all takas have required data
      let hasInvalidData = false;
      formData.returnedLots.forEach((lot, lotIndex) => {
        lot.returnedTakas.forEach((taka, takaIndex) => {
          if (!taka.takaNumber || !taka.grossMeters || !taka.finishedMeters) {
            hasInvalidData = true;
          }
        });
      });

      if (hasInvalidData) {
        toast.error('Please fill all taka details (Taka Number, Gross Meters, Finished Meters)');
        setLoading(false);
        return;
      }

      // Format data for backend
      const returnedLots = formData.returnedLots.map(lot => {
        const lotTotals = calculateLotTotals(lot);
        return {
          lotNumber: lot.lotNumber,
          totalIssuedMeters: lotTotals.gross, // Gross meters as issued
          totalReturnedMeters: lotTotals.finished, // Finished meters as returned
          totalWastage: lotTotals.wastage,
          returnedTakas: lot.returnedTakas.map(taka => ({
            takaNumber: taka.takaNumber,
            issuedMeters: parseFloat(taka.grossMeters) || 0,
            returnedMeters: parseFloat(taka.finishedMeters) || 0,
            wastage: parseFloat(taka.wastage) || 0
          })),
          grayIssueId: formData.grayIssueId,
          grayIssueChalan: pendingData?.grayIssue?.chalanNumber || ''
        };
      });

      const grandTotals = calculateGrandTotals();

      const payload = {
        grayIssueId: formData.grayIssueId,
        chalanNumber: formData.chalanNumber || undefined,
        billNumber: formData.billNumber || undefined,
        returnDate: formData.returnDate,
        printingRate: parseFloat(formData.printingRate) || 0,
        notes: formData.notes,
        returnedLots
      };

      await api.post('/printing-return', payload);
      toast.success('Printing return created successfully!');
      navigate('/printing-return');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create printing return');
    } finally {
      setLoading(false);
    }
  };

  const grandTotals = calculateGrandTotals();
  const printingAmount = grandTotals.finished * (parseFloat(formData.printingRate) || 0);

  return (
    <div className="printing-return-entry">
      <div className="card">
        <div className="card-header">New Printing Return Entry (Lot & Taka Wise)</div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Gray Issue ID *</label>
              <input
                type="text"
                className="form-control"
                name="grayIssueId"
                value={formData.grayIssueId}
                onChange={handleInputChange}
                placeholder="Enter Gray Issue ID"
                required
              />
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={fetchPendingData}
                disabled={!formData.grayIssueId || fetching}
                style={{ marginTop: '5px' }}
              >
                {fetching ? 'Loading...' : 'Load Pending Lots'}
              </button>
            </div>

            <div className="form-group">
              <label className="form-label">Number of Lots *</label>
              <input
                type="number"
                className="form-control"
                value={numberOfLots}
                onChange={handleNumberOfLotsChange}
                min="1"
                required
                placeholder="Enter number of lots"
              />
              <small className="form-text">Each lot contains 12 takas (fabric rolls)</small>
            </div>

            <div className="form-group">
              <label className="form-label">Bill Number (Auto if empty)</label>
              <input
                type="text"
                className="form-control"
                name="billNumber"
                value={formData.billNumber}
                onChange={handleInputChange}
                placeholder="Leave empty for auto-generation"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Chalan Number (Auto if empty)</label>
              <input
                type="text"
                className="form-control"
                name="chalanNumber"
                value={formData.chalanNumber}
                onChange={handleInputChange}
                placeholder="Leave empty for auto-generation"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Return Date *</label>
              <input
                type="date"
                className="form-control"
                name="returnDate"
                value={formData.returnDate}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Printing Rate per Meter (₹) *</label>
              <input
                type="number"
                className="form-control"
                name="printingRate"
                value={formData.printingRate}
                onChange={handleInputChange}
                step="0.01"
                min="0"
                required
              />
            </div>
          </div>

          {pendingData && (
            <div className="pending-info">
              <h3>Gray Issue: {pendingData.grayIssue.chalanNumber}</h3>
              <p>Vendor: {pendingData.vendor?.name}</p>
            </div>
          )}

          {formData.returnedLots.length > 0 && (
            <div className="returned-lots-section">
              <div className="section-header">
                <h3>Printing Return Details ({numberOfLots} lot{numberOfLots > 1 ? 's' : ''} × 12 takas = {numberOfLots * 12} total takas)</h3>
              </div>

              {formData.returnedLots.map((lot, lotIndex) => {
                const lotTotals = calculateLotTotals(lot);
                return (
                  <div key={lotIndex} className="lot-card">
                    <div className="lot-header">
                      <h4>Lot {lotIndex + 1}: {lot.lotNumber}</h4>
                      <div className="lot-summary">
                        <span>Gross: {lotTotals.gross.toFixed(2)}m | </span>
                        <span>Finished: {lotTotals.finished.toFixed(2)}m | </span>
                        <span>Wastage: {lotTotals.wastage.toFixed(2)}m</span>
                      </div>
                    </div>

                    <div className="takas-table">
                      <table className="table">
                        <thead>
                          <tr>
                            <th style={{ width: '150px' }}>Taka Number</th>
                            <th style={{ width: '200px' }}>Gross Meters</th>
                            <th style={{ width: '200px' }}>Finished Meters</th>
                            <th style={{ width: '150px' }}>Wastage</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lot.returnedTakas.map((taka, takaIndex) => (
                            <tr key={takaIndex}>
                              <td>
                                <input
                                  type="text"
                                  className="form-control"
                                  value={taka.takaNumber}
                                  onChange={(e) => handleTakaChange(lotIndex, takaIndex, 'takaNumber', e.target.value)}
                                  required
                                  placeholder="e.g., T-001"
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="form-control"
                                  value={taka.grossMeters}
                                  onChange={(e) => handleTakaChange(lotIndex, takaIndex, 'grossMeters', e.target.value)}
                                  step="0.01"
                                  min="0"
                                  required
                                  placeholder="Enter gross meters"
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="form-control"
                                  value={taka.finishedMeters}
                                  onChange={(e) => handleTakaChange(lotIndex, takaIndex, 'finishedMeters', e.target.value)}
                                  step="0.01"
                                  min="0"
                                  max={parseFloat(taka.grossMeters) || 0}
                                  required
                                  placeholder="Enter finished meters"
                                />
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="form-control"
                                  value={taka.wastage.toFixed(2)}
                                  readOnly
                                  disabled
                                  style={{ backgroundColor: '#f5f5f5' }}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr>
                            <th>Lot Total</th>
                            <th>{lotTotals.gross.toFixed(2)}</th>
                            <th>{lotTotals.finished.toFixed(2)}</th>
                            <th>{lotTotals.wastage.toFixed(2)}</th>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                );
              })}

              <div className="summary-box">
                <div className="summary-item">
                  <label>Total Gross Meters:</label>
                  <strong>{grandTotals.gross.toFixed(2)}</strong>
                </div>
                <div className="summary-item">
                  <label>Total Finished Meters:</label>
                  <strong>{grandTotals.finished.toFixed(2)}</strong>
                </div>
                <div className="summary-item">
                  <label>Total Wastage:</label>
                  <strong>{grandTotals.wastage.toFixed(2)}</strong>
                </div>
                <div className="summary-item">
                  <label>Printing Rate:</label>
                  <strong>₹{parseFloat(formData.printingRate || 0).toFixed(2)}/meter</strong>
                </div>
                <div className="summary-item highlight">
                  <label>Total Printing Amount:</label>
                  <strong>₹{printingAmount.toFixed(2)}</strong>
                </div>
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea
              className="form-control"
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows="3"
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/printing-return')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || formData.returnedLots.length === 0}>
              {loading ? 'Saving...' : 'Save Return'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PrintingReturnEntry;
