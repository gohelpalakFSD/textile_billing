import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './GrayIssue.css';

const GrayIssueList = () => {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    printingVendorId: '',
    status: ''
  });
  const [vendors, setVendors] = useState([]);

  useEffect(() => {
    fetchVendors();
    fetchIssues();
  }, []);

  useEffect(() => {
    fetchIssues();
  }, [filters]);

  const fetchVendors = async () => {
    try {
      const response = await api.get('/vendors?type=printing_vendor');
      setVendors(response.data);
    } catch (error) {
      console.error('Failed to load vendors');
    }
  };

  const fetchIssues = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.printingVendorId) params.append('printingVendorId', filters.printingVendorId);
      if (filters.status) params.append('status', filters.status);

      const response = await api.get(`/gray-issue?${params.toString()}`);
      setIssues(response.data);
    } catch (error) {
      toast.error('Failed to load issues');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading issues...</div>;
  }

  return (
    <div className="gray-issue-list">
      <div className="list-header">
        <Link to="/gray-issue/new" className="btn btn-primary">
          + New Issue
        </Link>
      </div>

      <div style={{ 
        backgroundColor: '#e3f2fd', 
        padding: '15px', 
        borderRadius: '8px', 
        marginBottom: '20px',
        border: '1px solid #90caf9'
      }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#1976d2' }}>📋 Gray Issue Status Guide</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '10px', fontSize: '13px' }}>
          <div>
            <strong style={{ color: '#0288d1' }}>📤 Issued:</strong> Gray has been issued to printing vendor. Ready to receive return.
          </div>
          <div>
            <strong style={{ color: '#f57c00' }}>⏳ Partial:</strong> Some gray has been returned, more is pending.
          </div>
          <div>
            <strong style={{ color: '#388e3c' }}>✅ Returned:</strong> All gray has been returned from vendor.
          </div>
        </div>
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
              <option value="issued">Issued</option>
              <option value="partial">Partial</option>
              <option value="returned">Returned</option>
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
        <div className="card-header">Gray Issues</div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Chalan Number</th>
                <th>Printing Vendor</th>
                <th>Date</th>
                <th>Issued Meters</th>
                <th>Returned Meters</th>
                <th>Pending Return</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {issues.length > 0 ? (
                issues.map(issue => {
                  const totalMeters = parseFloat(issue.totalMeters) || 0;
                  const returnedMeters = parseFloat(issue.returnedMeters) || 0;
                  const pendingMeters = totalMeters - returnedMeters;
                  const isFullyReturned = issue.status === 'returned' || pendingMeters <= 0;
                  const hasPartialReturn = returnedMeters > 0 && !isFullyReturned;
                  
                  return (
                    <tr key={issue._id} style={{ 
                      backgroundColor: isFullyReturned ? '#e8f5e9' : hasPartialReturn ? '#fff8e1' : 'transparent',
                      opacity: isFullyReturned ? 0.85 : 1 
                    }}>
                      <td>
                        <strong>{issue.chalanNumber}</strong>
                        {isFullyReturned && (
                          <div style={{ 
                            display: 'inline-block',
                            marginLeft: '8px',
                            padding: '2px 8px',
                            backgroundColor: '#28a745',
                            color: 'white',
                            borderRadius: '10px',
                            fontSize: '10px',
                            fontWeight: 'bold'
                          }}>
                            ✓ COMPLETE
                          </div>
                        )}
                      </td>
                      <td>
                        <div>
                          <strong>{issue.printingVendorId?.name || issue.printingVendorName}</strong>
                          {!isFullyReturned && returnedMeters === 0 && (
                            <div style={{ fontSize: '12px', color: '#0066cc', marginTop: '4px' }}>
                              ✓ Gray issued to vendor
                            </div>
                          )}
                          {hasPartialReturn && (
                            <div style={{ fontSize: '12px', color: '#f57c00', marginTop: '4px', fontWeight: 'bold' }}>
                              ⚠ {returnedMeters.toFixed(2)} m returned, {pendingMeters.toFixed(2)} m pending
                            </div>
                          )}
                          {isFullyReturned && (
                            <div style={{ fontSize: '12px', color: '#388e3c', marginTop: '4px', fontWeight: 'bold' }}>
                              ✓ All gray returned from vendor
                            </div>
                          )}
                        </div>
                      </td>
                      <td>{format(new Date(issue.issueDate), 'dd/MM/yyyy')}</td>
                      <td>
                        <strong style={{ fontSize: '14px' }}>{totalMeters.toFixed(2)}</strong> m
                      </td>
                      <td>
                        <span style={{ 
                          color: returnedMeters > 0 ? '#28a745' : '#999',
                          fontWeight: returnedMeters > 0 ? 'bold' : 'normal',
                          fontSize: returnedMeters > 0 ? '14px' : '13px'
                        }}>
                          {returnedMeters.toFixed(2)} m
                        </span>
                        {returnedMeters > 0 && (
                          <div style={{ fontSize: '11px', color: '#388e3c', marginTop: '2px' }}>
                            ✓ Received
                          </div>
                        )}
                      </td>
                      <td>
                        <span style={{ 
                          color: pendingMeters > 0 ? '#dc3545' : '#28a745',
                          fontWeight: 'bold',
                          fontSize: '14px'
                        }}>
                          {pendingMeters.toFixed(2)} m
                        </span>
                        {pendingMeters > 0 && (
                          <div style={{ fontSize: '11px', color: '#dc3545', marginTop: '2px' }}>
                            Awaiting return
                          </div>
                        )}
                        {pendingMeters <= 0 && (
                          <div style={{ fontSize: '11px', color: '#28a745', marginTop: '2px' }}>
                            ✓ Complete
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`badge badge-${isFullyReturned ? 'success' : hasPartialReturn ? 'warning' : 'info'}`}>
                          {isFullyReturned ? '✅ Returned' : 
                           hasPartialReturn ? '⏳ Partial' : 
                           '📤 Issued'}
                        </span>
                        {!isFullyReturned && returnedMeters === 0 && (
                          <div style={{ fontSize: '11px', color: '#666', marginTop: '4px' }}>
                            Ready to receive
                          </div>
                        )}
                        {hasPartialReturn && (
                          <div style={{ fontSize: '11px', color: '#f57c00', marginTop: '4px', fontWeight: 'bold' }}>
                            {totalMeters > 0 ? ((returnedMeters / totalMeters) * 100).toFixed(0) : 0}% returned
                          </div>
                        )}
                      </td>
                      <td>
                        {!isFullyReturned ? (
                          <Link
                            to={`/printing-return/new?grayIssueId=${issue.id || issue._id}`}
                            className="btn btn-sm btn-primary"
                            style={{ whiteSpace: 'nowrap' }}
                          >
                            {returnedMeters === 0 ? '📥 Receive Return' : '📥 Receive More'}
                          </Link>
                        ) : (
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ 
                              color: '#28a745', 
                              fontSize: '13px',
                              fontWeight: 'bold',
                              marginBottom: '4px'
                            }}>
                              ✅ Fully Returned
                            </div>
                            <div style={{ 
                              fontSize: '11px',
                              color: '#666',
                              fontStyle: 'italic'
                            }}>
                              {returnedMeters.toFixed(2)} m received
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '20px' }}>
                    No issues found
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

export default GrayIssueList;


