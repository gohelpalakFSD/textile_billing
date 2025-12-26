import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './PrintingReturn.css';

const PrintingReturnList = () => {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    printingVendorId: '',
    startDate: '',
    endDate: ''
  });
  const [vendors, setVendors] = useState([]);

  useEffect(() => {
    fetchVendors();
    fetchReturns();
  }, []);

  useEffect(() => {
    fetchReturns();
  }, [filters]);

  const fetchVendors = async () => {
    try {
      const response = await api.get('/vendors?type=printing_vendor');
      setVendors(response.data);
    } catch (error) {
      console.error('Failed to load vendors');
    }
  };

  const fetchReturns = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.printingVendorId) params.append('printingVendorId', filters.printingVendorId);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);

      const response = await api.get(`/printing-return?${params.toString()}`);
      setReturns(response.data);
    } catch (error) {
      toast.error('Failed to load returns');
    } finally {
      setLoading(false);
    }
  };

  const downloadInvoice = async (id) => {
    try {
      toast.info('Generating PDF...');
      const response = await api.get(`/invoices/printing-return/${id}`, {
        responseType: 'blob',
        headers: {
          'Accept': 'application/pdf'
        }
      });
      
      if (response.data instanceof Blob) {
        const url = window.URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `PrintingReturn-${id}.pdf`);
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
    return <div className="loading">Loading returns...</div>;
  }

  return (
    <div className="printing-return-list">
      <div className="list-header">
        <Link to="/printing-return/new" className="btn btn-primary">
          + New Return
        </Link>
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
            onClick={() => setFilters({ printingVendorId: '', startDate: '', endDate: '' })}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Printing Returns</div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Bill Number</th>
                <th>Chalan</th>
                <th>Vendor</th>
                <th>Gray Issue Chalan</th>
                <th>Date</th>
                <th>Returned Meters</th>
                <th>Printing Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {returns.length > 0 ? (
                returns.map(returnEntry => {
                  const returnId = returnEntry.id || returnEntry._id;
                  return (
                    <tr key={returnId}>
                      <td>{returnEntry.billNumber}</td>
                      <td>{returnEntry.chalanNumber}</td>
                      <td>{returnEntry.printingVendorId?.name || returnEntry.printingVendorName}</td>
                      <td>{returnEntry.grayIssueChalan}</td>
                      <td>{format(new Date(returnEntry.returnDate), 'dd/MM/yyyy')}</td>
                      <td>{(parseFloat(returnEntry.totalReturnedMeters) || 0).toFixed(2)}</td>
                      <td>₹{(parseFloat(returnEntry.printingAmount) || 0).toFixed(2)}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => downloadInvoice(returnId)}
                        >
                          Download PDF
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '20px' }}>
                    No returns found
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

export default PrintingReturnList;


