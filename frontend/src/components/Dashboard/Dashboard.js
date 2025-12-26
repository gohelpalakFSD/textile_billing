import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import './Dashboard.css';

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [recentActivities, setRecentActivities] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await api.get('/dashboard/summary');
      setSummary(response.data.summary);
      setRecentActivities(response.data.recentActivities);
    } catch (error) {
      toast.error('Failed to load dashboard data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading dashboard...</div>;
  }

  return (
    <div className="dashboard">
      <div className="dashboard-grid">
        <div className="stat-card">
          <div className="stat-icon">📦</div>
          <div className="stat-content">
            <h3>Gray Purchased</h3>
            <p className="stat-value">{(parseFloat(summary?.totalGrayPurchased) || 0).toFixed(2)} meters</p>
            <p className="stat-amount">₹{(parseFloat(summary?.totalGrayAmount) || 0).toFixed(2)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📤</div>
          <div className="stat-content">
            <h3>Gray Issued</h3>
            <p className="stat-value">{(parseFloat(summary?.totalGrayIssued) || 0).toFixed(2)} meters</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📥</div>
          <div className="stat-content">
            <h3>Printed Meters</h3>
            <p className="stat-value">{(parseFloat(summary?.totalPrintedMeters) || 0).toFixed(2)} meters</p>
            <p className="stat-amount">₹{(parseFloat(summary?.totalPrintingAmount) || 0).toFixed(2)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <div className="stat-content">
            <h3>Pending Balance</h3>
            <p className="stat-value stat-pending">₹{(parseFloat(summary?.totalPendingBalance) || 0).toFixed(2)}</p>
          </div>
        </div>
      </div>

      <div className="dashboard-actions">
        <Link to="/gray-purchase/new" className="action-btn">
          <span>➕</span> New Gray Purchase
        </Link>
        <Link to="/gray-issue/new" className="action-btn">
          <span>📤</span> Issue Gray to Printing
        </Link>
        <Link to="/printing-return/new" className="action-btn">
          <span>📥</span> Printing Return
        </Link>
      </div>

      <div className="recent-activities">
        <div className="activity-section">
          <h3>Recent Purchases</h3>
          <div className="activity-list">
            {recentActivities?.purchases?.length > 0 ? (
              recentActivities.purchases.map(purchase => (
                <div key={purchase.id || purchase._id} className="activity-item">
                  <div>
                    <strong>{purchase.billNumber}</strong>
                    <p>{purchase.supplierId?.name || purchase.supplierName}</p>
                  </div>
                  <div className="activity-meta">
                    <span>{(parseFloat(purchase.totalMeters) || 0).toFixed(2)} m</span>
                    <span>₹{(parseFloat(purchase.totalAmount) || 0).toFixed(2)}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="no-data">No recent purchases</p>
            )}
          </div>
        </div>

        <div className="activity-section">
          <h3>Recent Issues</h3>
          <div className="activity-list">
            {recentActivities?.issues?.length > 0 ? (
              recentActivities.issues.map(issue => (
                <div key={issue.id || issue._id} className="activity-item">
                  <div>
                    <strong>{issue.chalanNumber}</strong>
                    <p>{issue.printingVendorId?.name || issue.printingVendorName}</p>
                  </div>
                  <div className="activity-meta">
                    <span>{(parseFloat(issue.totalMeters) || 0).toFixed(2)} m</span>
                    <span className={`badge badge-${issue.status === 'returned' ? 'success' : 'warning'}`}>
                      {issue.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="no-data">No recent issues</p>
            )}
          </div>
        </div>

        <div className="activity-section">
          <h3>Recent Returns</h3>
          <div className="activity-list">
            {recentActivities?.returns?.length > 0 ? (
              recentActivities.returns.map(returnEntry => (
                <div key={returnEntry.id || returnEntry._id} className="activity-item">
                  <div>
                    <strong>{returnEntry.billNumber}</strong>
                    <p>{returnEntry.printingVendorId?.name || returnEntry.printingVendorName}</p>
                  </div>
                  <div className="activity-meta">
                    <span>{(parseFloat(returnEntry.totalReturnedMeters) || 0).toFixed(2)} m</span>
                    <span>₹{(parseFloat(returnEntry.printingAmount) || 0).toFixed(2)}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="no-data">No recent returns</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;


