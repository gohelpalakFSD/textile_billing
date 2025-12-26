import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './Cutting.css';

const CuttingList = () => {
  const [cuttings, setCuttings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    printingVendorId: '',
    status: ''
  });
  const [vendors, setVendors] = useState([]);

  useEffect(() => {
    fetchVendors();
    fetchCuttings();
  }, []);

  useEffect(() => {
    fetchCuttings();
  }, [filters]);

  const fetchVendors = async () => {
    try {
      const response = await api.get('/vendors?type=printing_vendor');
      setVendors(response.data);
    } catch (error) {
      console.error('Failed to load vendors');
    }
  };

  const fetchCuttings = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.printingVendorId) params.append('printingVendorId', filters.printingVendorId);
      if (filters.status) params.append('status', filters.status);

      const response = await api.get(`/cutting?${params.toString()}`);
      setCuttings(response.data);
    } catch (error) {
      toast.error('Failed to load cutting entries');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (cuttingId, newStatus) => {
    try {
      await api.put(`/cutting/${cuttingId}/status`, { status: newStatus });
      toast.success(`Status updated to ${newStatus}`);
      fetchCuttings();
    } catch (error) {
      toast.error('Failed to update status');
      console.error(error);
    }
  };

  const deleteCutting = async (cuttingId) => {
    if (!window.confirm('Are you sure you want to delete this cutting entry?')) {
      return;
    }

    try {
      await api.delete(`/cutting/${cuttingId}`);
      toast.success('Cutting entry deleted');
      fetchCuttings();
    } catch (error) {
      toast.error('Failed to delete cutting entry');
      console.error(error);
    }
  };

  const calculateTotalPieces = (cutting) => {
    // cuttingMeters in each item represents meter per piece (sadi size)
    // returnedMeters / cuttingMeters = pieces per taka
    let totalPieces = 0;
    cutting.cuttingItems.forEach(item => {
      const cuttingMeters = parseFloat(item.cuttingMeters) || 0;
      const returnedMeters = parseFloat(item.returnedMeters) || 0;
      if (cuttingMeters > 0 && returnedMeters > 0) {
        totalPieces += Math.floor(returnedMeters / cuttingMeters);
      }
    });
    return totalPieces;
  };

  if (loading) {
    return <div className="loading">Loading cutting entries...</div>;
  }

  return (
    <div className="cutting-list">
      <div className="list-header">
        <Link to="/cutting/new" className="btn btn-primary">
          + New Cutting Entry
        </Link>
      </div>

      <div style={{
        backgroundColor: '#e3f2fd',
        padding: '15px',
        borderRadius: '8px',
        marginBottom: '20px',
        border: '1px solid #90caf9'
      }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#1976d2' }}>✂️ Cutting Process</h4>
        <p style={{ margin: 0, fontSize: '13px', color: '#555' }}>
          Track gray fabric that has been returned from printing and sent for cutting process.
          Monitor the cutting progress and completion status.
        </p>
      </div>

      <div className="card">
        <div className="card-header">Filters</div>
        <div className="filters">
          <div className="form-group">
            <label className="form-label">Printing Vendor</label>
            <select
              className="form-control"
              value={filters.printingVendorId}
              onChange={(e) => setFilters({ ...filters, printingVendorId: e.target.value })}
            >
              <option value="">All Vendors</option>
              {vendors.map(vendor => (
                <option key={vendor._id} value={vendor._id}>
                  {vendor.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-control"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => setFilters({ printingVendorId: '', status: '' })}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Cutting Entries</div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Chalan Number</th>
                <th>Printing Vendor</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total Returned</th>
                <th>Total Cutting</th>
                <th>Total Pieces (Sadi)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {cuttings.length > 0 ? (
                cuttings.map(cutting => {
                  const totalPieces = calculateTotalPieces(cutting);
                  const totalReturnedMeters = parseFloat(cutting.totalReturnedMeters) || 0;
                  const totalCuttingMeters = parseFloat(cutting.totalCuttingMeters) || 0;
                  const cuttingId = cutting.id || cutting._id;
                  return (
                    <tr key={cuttingId}>
                      <td>
                        <strong>{cutting.chalanNumber}</strong>
                        {cutting.notes && (
                          <div style={{ fontSize: '11px', color: '#666', marginTop: '4px' }}>
                            📝 {cutting.notes}
                          </div>
                        )}
                      </td>
                      <td>{cutting.printingVendorName}</td>
                      <td>{format(new Date(cutting.cuttingDate), 'dd/MM/yyyy')}</td>
                      <td>
                        <strong>{cutting.cuttingItems.length}</strong> items
                        <div style={{ fontSize: '11px', color: '#666', marginTop: '4px' }}>
                          {cutting.cuttingItems.slice(0, 2).map((item, idx) => (
                            <div key={idx}>Lot {item.lotNumber}-T{item.takaNumber}</div>
                          ))}
                          {cutting.cuttingItems.length > 2 && (
                            <div>+{cutting.cuttingItems.length - 2} more</div>
                          )}
                        </div>
                      </td>
                      <td>
                        <strong>{totalReturnedMeters.toFixed(2)}</strong> m
                      </td>
                      <td>
                        <strong style={{ color: '#2196f3' }}>{totalCuttingMeters.toFixed(2)}</strong> m
                      </td>
                      <td>
                        <strong style={{ color: '#28a745', fontSize: '16px' }}>
                          {totalPieces > 0 ? `${totalPieces} pcs` : '-'}
                        </strong>
                      </td>
                      <td>
                        <span className={`status-badge ${cutting.status}`}>
                          {cutting.status === 'pending' && '⏳ Pending'}
                          {cutting.status === 'in_progress' && '🔄 In Progress'}
                          {cutting.status === 'completed' && '✅ Completed'}
                        </span>
                        <div style={{ marginTop: '8px' }}>
                          <select
                            className="form-control"
                            value={cutting.status}
                            onChange={(e) => updateStatus(cuttingId, e.target.value)}
                            style={{ fontSize: '12px', padding: '4px 8px' }}
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexDirection: 'column' }}>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => deleteCutting(cuttingId)}
                            style={{ fontSize: '12px', padding: '4px 8px' }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '40px 20px' }}>
                    <div className="empty-state">
                      <div style={{ fontSize: '48px', marginBottom: '15px' }}>✂️</div>
                      <h3>No Cutting Entries Found</h3>
                      <p>Start by creating a new cutting entry from printing returns.</p>
                      <Link to="/cutting/new" className="btn btn-primary" style={{ marginTop: '15px' }}>
                        + Create New Entry
                      </Link>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {cuttings.length > 0 && (
        <div className="cutting-summary" style={{ marginTop: '20px' }}>
          <h4>📊 Summary</h4>
          <div className="summary-row">
            <label>Total Entries:</label>
            <strong>{cuttings.length}</strong>
          </div>
          <div className="summary-row">
            <label>Total Cutting Meters:</label>
            <strong style={{ color: '#2196f3' }}>
              {cuttings.reduce((sum, c) => sum + (parseFloat(c.totalCuttingMeters) || 0), 0).toFixed(2)} m
            </strong>
          </div>
          <div className="summary-row">
            <label>Total Pieces (Sadi):</label>
            <strong style={{ color: '#28a745', fontSize: '18px' }}>
              {cuttings.reduce((sum, c) => sum + calculateTotalPieces(c), 0)} pcs
            </strong>
          </div>
          <div className="summary-row">
            <label>Pending:</label>
            <strong style={{ color: '#f57c00' }}>
              {cuttings.filter(c => c.status === 'pending').length}
            </strong>
          </div>
          <div className="summary-row">
            <label>In Progress:</label>
            <strong style={{ color: '#2196f3' }}>
              {cuttings.filter(c => c.status === 'in_progress').length}
            </strong>
          </div>
          <div className="summary-row">
            <label>Completed:</label>
            <strong style={{ color: '#28a745' }}>
              {cuttings.filter(c => c.status === 'completed').length}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
};

export default CuttingList;




