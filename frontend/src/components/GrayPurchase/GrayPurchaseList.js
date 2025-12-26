import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './GrayPurchase.css';

const GrayPurchaseList = () => {
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    supplierId: '',
    startDate: '',
    endDate: ''
  });
  const [suppliers, setSuppliers] = useState([]);

  useEffect(() => {
    fetchSuppliers();
    fetchPurchases();
  }, []);

  useEffect(() => {
    fetchPurchases();
  }, [filters]);

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/vendors?type=gray_supplier');
      setSuppliers(response.data);
    } catch (error) {
      console.error('Failed to load suppliers');
    }
  };

  const fetchPurchases = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.supplierId) params.append('supplierId', filters.supplierId);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);

      const response = await api.get(`/gray-purchase?${params.toString()}`);
      setPurchases(response.data);
    } catch (error) {
      toast.error('Failed to load purchases');
    } finally {
      setLoading(false);
    }
  };

  const downloadInvoice = async (id) => {
    try {
      toast.info('Generating PDF...');
      const response = await api.get(`/invoices/gray-purchase/${id}`, {
        responseType: 'blob',
        headers: {
          'Accept': 'application/pdf'
        }
      });
      
      if (response.data instanceof Blob) {
        const url = window.URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `GrayPurchase-${id}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        toast.success('PDF downloaded successfully!');
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Download error:', error);
      toast.error(error.response?.data?.message || 'Failed to download invoice');
    }
  };

  if (loading) {
    return <div className="loading">Loading purchases...</div>;
  }

  return (
    <div className="gray-purchase-list">
      <div className="list-header">
        <Link to="/gray-purchase/new" className="btn btn-primary">
          + New Purchase
        </Link>
      </div>

      <div className="card">
        <div className="card-header">Filters</div>
        <div className="filters">
          <div className="form-group">
            <label className="form-label">Supplier</label>
            <select
              className="form-control"
              value={filters.supplierId}
              onChange={(e) => setFilters({ ...filters, supplierId: e.target.value })}
            >
              <option value="">All Suppliers</option>
              {suppliers.map(supplier => (
                <option key={supplier._id} value={supplier._id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Start Date</label>
            <input
              type="date"
              className="form-control"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">End Date</label>
            <input
              type="date"
              className="form-control"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => setFilters({ supplierId: '', startDate: '', endDate: '' })}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Gray Purchases</div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Bill Number</th>
                <th>Chalan</th>
                <th>Supplier</th>
                <th>Date</th>
                <th>Total Meters</th>
                <th>Total Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {purchases.length > 0 ? (
                purchases.map(purchase => {
                  const purchaseId = purchase.id || purchase._id;
                  return (
                    <tr key={purchaseId}>
                      <td>{purchase.billNumber}</td>
                      <td>{purchase.chalanNumber}</td>
                      <td>{purchase.supplierId?.name || purchase.supplierName}</td>
                      <td>{format(new Date(purchase.purchaseDate), 'dd/MM/yyyy')}</td>
                      <td>{(parseFloat(purchase.totalMeters) || 0).toFixed(2)}</td>
                      <td>₹{(parseFloat(purchase.totalAmount) || 0).toFixed(2)}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => downloadInvoice(purchaseId)}
                        >
                          Download PDF
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>
                    No purchases found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default GrayPurchaseList;


