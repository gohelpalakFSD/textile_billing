import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import './GrayIssue.css';

const GrayIssueEntry = () => {
  const navigate = useNavigate();
  const [vendors, setVendors] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [availableLots, setAvailableLots] = useState([]);
  const [formData, setFormData] = useState({
    printingVendorId: '',
    supplierId: '',
    chalanNumber: '',
    issueDate: new Date().toISOString().split('T')[0],
    notes: '',
    issuedLots: []
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchVendors();
    fetchSuppliers();
  }, []);

  useEffect(() => {
    if (formData.supplierId) {
      fetchAvailableLots(formData.supplierId);
    } else {
      setAvailableLots([]);
    }
  }, [formData.supplierId]);

  const fetchVendors = async () => {
    try {
      const response = await api.get('/vendors?type=printing_vendor');
      setVendors(response.data);
    } catch (error) {
      toast.error('Failed to load printing vendors');
    }
  };

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/vendors?type=gray_supplier');
      setSuppliers(response.data);
    } catch (error) {
      toast.error('Failed to load suppliers');
    }
  };

  const fetchAvailableLots = async (supplierId) => {
    try {
      const response = await api.get(`/gray-issue/available-lots/${supplierId}`);
      setAvailableLots(response.data);
    } catch (error) {
      toast.error('Failed to load available lots');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'supplierId') {
      setFormData(prev => ({ ...prev, issuedLots: [] }));
    }
  };

  const addLot = (lot) => {
    const existingIndex = formData.issuedLots.findIndex(
      l => l.lotNumber === lot.lotNumber && l.grayPurchaseChalan === lot.grayPurchaseChalan
    );

    if (existingIndex >= 0) {
      toast.warning('Lot already added');
      return;
    }

    // Initialize with available takas if they exist
    const issuedTakas = lot.takas ? lot.takas.map(taka => ({
      takaNumber: taka.takaNumber,
      issuedMeters: taka.availableMeters
    })) : [];

    setFormData(prev => ({
      ...prev,
      issuedLots: [...prev.issuedLots, {
        lotNumber: lot.lotNumber,
        grayPurchaseId: lot.grayPurchaseId,
        grayPurchaseChalan: lot.grayPurchaseChalan,
        rate: lot.rate,
        issuedTakas: issuedTakas.length > 0 ? issuedTakas : undefined
      }]
    }));
  };

  const updateTakaMeters = (lotIndex, takaIndex, meters) => {
    const newLots = [...formData.issuedLots];
    const lot = newLots[lotIndex];
    
    if (lot.issuedTakas && lot.issuedTakas[takaIndex]) {
      const availableLot = availableLots.find(
        al => al.lotNumber === lot.lotNumber && al.grayPurchaseChalan === lot.grayPurchaseChalan
      );
      const taka = availableLot?.takas?.find(t => t.takaNumber === lot.issuedTakas[takaIndex].takaNumber);
      
      if (taka && parseFloat(meters) > taka.availableMeters) {
        toast.warning(`Maximum available: ${taka.availableMeters} meters`);
        return;
      }

      newLots[lotIndex].issuedTakas[takaIndex].issuedMeters = parseFloat(meters) || 0;
    } else {
      // Backward compatibility
      newLots[lotIndex].meters = parseFloat(meters) || 0;
    }
    
    setFormData(prev => ({ ...prev, issuedLots: newLots }));
  };

  const removeLot = (index) => {
    const newLots = formData.issuedLots.filter((_, i) => i !== index);
    setFormData(prev => ({ ...prev, issuedLots: newLots }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (formData.issuedLots.length === 0) {
        toast.error('Please add at least one lot');
        setLoading(false);
        return;
      }

      const payload = {
        printingVendorId: formData.printingVendorId,
        chalanNumber: formData.chalanNumber || undefined,
        issueDate: formData.issueDate,
        notes: formData.notes,
        issuedLots: formData.issuedLots.map(lot => ({
          lotNumber: lot.lotNumber,
          grayPurchaseId: lot.grayPurchaseId,
          grayPurchaseChalan: lot.grayPurchaseChalan,
          rate: lot.rate,
          issuedTakas: lot.issuedTakas && lot.issuedTakas.length > 0 ? lot.issuedTakas.map(t => ({
            takaNumber: t.takaNumber,
            issuedMeters: t.issuedMeters
          })) : undefined,
          totalIssuedMeters: lot.issuedTakas && lot.issuedTakas.length > 0 
            ? lot.issuedTakas.reduce((sum, t) => sum + (t.issuedMeters || 0), 0)
            : lot.meters || 0
        }))
      };

      await api.post('/gray-issue', payload);
      toast.success('Gray issue created successfully!');
      navigate('/gray-issue');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create gray issue');
    } finally {
      setLoading(false);
    }
  };

  const calculateTotalMeters = () => {
    return formData.issuedLots.reduce((sum, lot) => {
      if (lot.issuedTakas && lot.issuedTakas.length > 0) {
        return sum + lot.issuedTakas.reduce((tSum, t) => tSum + (t.issuedMeters || 0), 0);
      }
      return sum + (lot.meters || 0);
    }, 0);
  };

  return (
    <div className="gray-issue-entry">
      <div className="card">
        <div className="card-header">New Gray Issue to Printing (Lot & Taka Wise)</div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Printing Vendor *</label>
              <select
                className="form-control"
                name="printingVendorId"
                value={formData.printingVendorId}
                onChange={handleInputChange}
                required
              >
                <option value="">Select Printing Vendor</option>
                {vendors.map(vendor => (
                  <option key={vendor._id} value={vendor._id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Supplier (to view available lots)</label>
              <select
                className="form-control"
                name="supplierId"
                value={formData.supplierId}
                onChange={handleInputChange}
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
              <label className="form-label">Issue Date *</label>
              <input
                type="date"
                className="form-control"
                name="issueDate"
                value={formData.issueDate}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          {availableLots.length > 0 && (
            <div className="available-lots-section">
              <h3>Available Lots & Takas</h3>
              <div className="available-lots-grid">
                {availableLots.map((lot, index) => (
                  <div key={index} className="available-lot-card">
                    <div className="lot-info">
                      <strong>Lot: {lot.lotNumber}</strong>
                      <p>Chalan: {lot.grayPurchaseChalan}</p>
                      <p>Available: {lot.availableMeters.toFixed(2)} m</p>
                      <p>Rate: ₹{lot.rate.toFixed(2)}/m</p>
                      {lot.takas && lot.takas.length > 0 && (
                        <div className="takas-preview">
                          <small><strong>Takas:</strong> {lot.takas.length}</small>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => addLot(lot)}
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {formData.issuedLots.length > 0 && (
            <div className="issued-lots-section">
              <h3>Issued Lots ({calculateTotalMeters().toFixed(2)} meters)</h3>
              {formData.issuedLots.map((lot, lotIndex) => {
                const availableLot = availableLots.find(
                  al => al.lotNumber === lot.lotNumber && al.grayPurchaseChalan === lot.grayPurchaseChalan
                );
                
                return (
                  <div key={lotIndex} className="issued-lot-card">
                    <div className="lot-header">
                      <h4>Lot: {lot.lotNumber}</h4>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeLot(lotIndex)}
                      >
                        Remove
                      </button>
                    </div>

                    {lot.issuedTakas && lot.issuedTakas.length > 0 ? (
                      <div className="takas-table">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Taka Number</th>
                              <th>Available Meters</th>
                              <th>Issued Meters</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lot.issuedTakas.map((taka, takaIndex) => {
                              const availableTaka = availableLot?.takas?.find(t => t.takaNumber === taka.takaNumber);
                              return (
                                <tr key={takaIndex}>
                                  <td>{taka.takaNumber}</td>
                                  <td>{availableTaka?.availableMeters.toFixed(2) || '0.00'}</td>
                                  <td>
                                    <input
                                      type="number"
                                      className="form-control"
                                      value={taka.issuedMeters}
                                      onChange={(e) => updateTakaMeters(lotIndex, takaIndex, e.target.value)}
                                      step="0.01"
                                      min="0"
                                      max={availableTaka?.availableMeters || 0}
                                      style={{ width: '120px' }}
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="form-group">
                        <label className="form-label">Issued Meters</label>
                        <input
                          type="number"
                          className="form-control"
                          value={lot.meters || ''}
                          onChange={(e) => updateTakaMeters(lotIndex, 0, e.target.value)}
                          step="0.01"
                          min="0"
                          style={{ width: '200px' }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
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
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/gray-issue')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || formData.issuedLots.length === 0}>
              {loading ? 'Saving...' : 'Save Issue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GrayIssueEntry;
