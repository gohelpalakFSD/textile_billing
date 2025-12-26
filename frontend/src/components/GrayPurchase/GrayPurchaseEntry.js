import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import './GrayPurchase.css';

const GrayPurchaseEntry = () => {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [numberOfLots, setNumberOfLots] = useState(1);
  const [formData, setFormData] = useState({
    supplierId: '',
    chalanNumber: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    notes: '',
    lots: []
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSuppliers();
    generateLots(1); // Initialize with 1 lot
  }, []);

  // Auto-generate lots and takas when numberOfLots changes
  useEffect(() => {
    generateLots(numberOfLots);
  }, [numberOfLots]);

  const generateLots = (numLots) => {
    const lots = [];
    let takaCounter = 1;

    for (let lotIndex = 0; lotIndex < numLots; lotIndex++) {
      const takas = [];
      for (let takaIndex = 0; takaIndex < 12; takaIndex++) {
        takas.push({
          takaNumber: `T-${String(takaCounter).padStart(3, '0')}`,
          meters: ''
        });
        takaCounter++;
      }
      lots.push({
        lotNumber: `LOT-${String(lotIndex + 1).padStart(3, '0')}`,
        rate: '',
        takas: takas
      });
    }

    setFormData(prev => ({ ...prev, lots }));
  };

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/vendors?type=gray_supplier');
      setSuppliers(response.data);
    } catch (error) {
      toast.error('Failed to load suppliers');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleLotChange = (lotIndex, field, value) => {
    const newLots = [...formData.lots];
    newLots[lotIndex][field] = value;
    setFormData(prev => ({ ...prev, lots: newLots }));
  };

  const handleTakaChange = (lotIndex, takaIndex, field, value) => {
    const newLots = [...formData.lots];
    newLots[lotIndex].takas[takaIndex][field] = value;
    setFormData(prev => ({ ...prev, lots: newLots }));
  };

  const handleNumberOfLotsChange = (e) => {
    const numLots = parseInt(e.target.value) || 1;
    if (numLots < 1) {
      setNumberOfLots(1);
    } else {
      setNumberOfLots(numLots);
    }
  };


  const calculateLotTotal = (lot) => {
    return lot.takas.reduce((sum, taka) => sum + (parseFloat(taka.meters) || 0), 0);
  };

  const calculateLotAmount = (lot) => {
    const totalMeters = calculateLotTotal(lot);
    const rate = parseFloat(lot.rate) || 0;
    return totalMeters * rate;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate and format lots with taka data
      // Filter out empty takas (takas with no meter length)
      const processedLots = formData.lots.map(lot => {
        // Filter out takas that don't have meter length entered
        const validTakas = lot.takas
          .filter(taka => taka.meters && parseFloat(taka.meters) > 0)
          .map(taka => ({
            takaNumber: taka.takaNumber,
            meters: parseFloat(taka.meters) || 0
          }));

        return {
          lotNumber: lot.lotNumber,
          validTakas: validTakas,
          hasValidTakas: validTakas.length > 0
        };
      });

      // Check if any lot has valid takas
      const lotsWithValidTakas = processedLots.filter(lot => lot.hasValidTakas);
      if (lotsWithValidTakas.length === 0) {
        toast.error('At least one lot must have at least one taka with meter length');
        setLoading(false);
        return;
      }

      // Format final lots data
      const lots = lotsWithValidTakas.map(lot => {
        const totalMeters = lot.validTakas.reduce((sum, t) => sum + t.meters, 0);
        return {
          lotNumber: lot.lotNumber,
          totalTaka: lot.validTakas.length,
          takas: lot.validTakas,
          totalMeters: totalMeters,
          rate: parseFloat(formData.lots.find(l => l.lotNumber === lot.lotNumber)?.rate) || 0
        };
      });

      const payload = {
        supplierId: formData.supplierId,
        chalanNumber: formData.chalanNumber || undefined,
        purchaseDate: formData.purchaseDate,
        notes: formData.notes,
        lots
      };

      await api.post('/gray-purchase', payload);
      toast.success('Gray purchase created successfully!');
      navigate('/gray-purchase');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create gray purchase');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gray-purchase-entry">
      <div className="card">
        <div className="card-header">New Gray Purchase Entry (Lot & Taka Wise)</div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Supplier *</label>
              <select
                className="form-control"
                name="supplierId"
                value={formData.supplierId}
                onChange={handleInputChange}
                required
              >
                <option value="">Select Supplier</option>
                {suppliers.map(supplier => (
                  <option key={supplier._id} value={supplier._id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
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
              <label className="form-label">Purchase Date *</label>
              <input
                type="date"
                className="form-control"
                name="purchaseDate"
                value={formData.purchaseDate}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="lots-section">
            <div className="section-header">
              <h3>Lot Details ({numberOfLots} lot{numberOfLots > 1 ? 's' : ''} × 12 takas = {numberOfLots * 12} total takas)</h3>
            </div>

            {formData.lots.map((lot, lotIndex) => (
              <div key={lotIndex} className="lot-card">
                <div className="lot-header">
                  <h4>Lot {lotIndex + 1}: {lot.lotNumber}</h4>
                </div>

                <div className="lot-form-row">
                  <div className="form-group">
                    <label className="form-label">Lot Number *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={lot.lotNumber}
                      onChange={(e) => handleLotChange(lotIndex, 'lotNumber', e.target.value)}
                      required
                      placeholder="e.g., LOT-001"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Rate per Meter (₹) *</label>
                    <input
                      type="number"
                      className="form-control"
                      value={lot.rate}
                      onChange={(e) => handleLotChange(lotIndex, 'rate', e.target.value)}
                      step="0.01"
                      min="0"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Total Meters</label>
                    <input
                      type="text"
                      className="form-control"
                      value={calculateLotTotal(lot).toFixed(2)}
                      readOnly
                      disabled
                      style={{ backgroundColor: '#f5f5f5' }}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Lot Amount</label>
                    <input
                      type="text"
                      className="form-control"
                      value={`₹${calculateLotAmount(lot).toFixed(2)}`}
                      readOnly
                      disabled
                      style={{ backgroundColor: '#f5f5f5' }}
                    />
                  </div>
                </div>

                <div className="takas-section">
                  <div className="takas-header">
                    <h5>Taka Details (Fabric Rolls) - {lot.takas.length} takas</h5>
                  </div>

                  <div className="takas-table">
                    <table className="table">
                      <thead>
                        <tr>
                          <th style={{ width: '150px' }}>Taka Number</th>
                          <th style={{ width: '200px' }}>Meter Length</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lot.takas.map((taka, takaIndex) => (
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
                                value={taka.meters}
                                onChange={(e) => handleTakaChange(lotIndex, takaIndex, 'meters', e.target.value)}
                                step="0.01"
                                min="0"
                                placeholder="Enter meter length"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))}
          </div>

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
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/gray-purchase')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : 'Save Purchase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GrayPurchaseEntry;
