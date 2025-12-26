import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './Vendor.css';

const VendorLedger = () => {
  const { id } = useParams();
  const [vendor, setVendor] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentForm, setPaymentForm] = useState({
    referenceId: '',
    referenceNumber: '',
    amount: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: 'cash',
    transactionId: '',
    notes: ''
  });
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);

  useEffect(() => {
    fetchVendor();
    fetchLedger();
  }, [id]);

  const fetchVendor = async () => {
    try {
      const response = await api.get(`/vendors/${id}`);
      setVendor(response.data);
    } catch (error) {
      toast.error('Failed to load vendor');
    }
  };

  const fetchLedger = async () => {
    try {
      if (vendor?.type === 'gray_supplier') {
        const response = await api.get(`/billing/gray-supplier/${id}`);
        console.log('=== FRONTEND: Gray Supplier Ledger Response ===');
        console.log('Total Amount:', response.data.totalAmount);
        console.log('Total Paid:', response.data.totalPaid);
        console.log('Pending Balance:', response.data.pendingBalance);
        console.log('\nPurchase Details:');
        response.data.purchaseDetails?.forEach(p => {
          console.log(`  ${p.billNumber}: Amount=₹${p.amount} | Paid=₹${p.paidAmount || 0} | Pending=₹${p.pendingBalance || p.amount}`);
        });
        console.log('\nPayments:');
        response.data.payments?.forEach(p => {
          console.log(`  ${p.reference}: ₹${p.amount}`);
        });
        console.log('=== END FRONTEND RESPONSE ===\n');
        setLedger(response.data);
      } else if (vendor?.type === 'printing_vendor') {
        const response = await api.get(`/billing/printing-vendor/${id}`);
        console.log('=== FRONTEND: Printing Vendor Ledger Response ===');
        console.log('Total Amount:', response.data.totalPrintingAmount);
        console.log('Total Paid:', response.data.totalPaid);
        console.log('Pending Balance:', response.data.pendingBalance);
        console.log('\nReturn Details:');
        response.data.returnDetails?.forEach(r => {
          console.log(`  ${r.billNumber}: Amount=₹${r.amount} | Paid=₹${r.paidAmount || 0} | Pending=₹${r.pendingBalance || r.amount}`);
        });
        console.log('\nPayments:');
        response.data.payments?.forEach(p => {
          console.log(`  ${p.reference}: ₹${p.amount}`);
        });
        console.log('=== END FRONTEND RESPONSE ===\n');
        setLedger(response.data);
      }
    } catch (error) {
      toast.error('Failed to load ledger');
      console.error('Failed to load ledger:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (vendor) {
      fetchLedger();
    }
  }, [vendor]);

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    try {
      if (!paymentForm.referenceId) {
        toast.error('Please select a bill to pay against');
        return;
      }

      const paymentData = {
        vendorId: id,
        vendorType: vendor.type,
        paymentType: vendor.type === 'gray_supplier' ? 'gray_purchase' : 'printing',
        referenceId: paymentForm.referenceId,
        referenceNumber: paymentForm.referenceNumber,
        amount: parseFloat(paymentForm.amount),
        paymentDate: paymentForm.paymentDate,
        paymentMethod: paymentForm.paymentMethod,
        transactionId: paymentForm.transactionId,
        notes: paymentForm.notes
      };

      console.log('=== FRONTEND: Submitting Payment ===');
      console.log('Bill Number:', paymentForm.referenceNumber);
      console.log('Reference ID:', paymentForm.referenceId);
      console.log('Reference ID Type:', typeof paymentForm.referenceId);
      console.log('Amount:', paymentForm.amount);
      console.log('Full Payment Data:', paymentData);

      const response = await api.post('/billing/payment', paymentData);
      console.log('Payment Created Successfully!');
      console.log('Response:', response.data);
      console.log('=== END PAYMENT SUBMISSION ===\n');

      toast.success('Payment recorded successfully!');
      setShowPaymentForm(false);
      setSelectedBill(null);
      setPaymentForm({
        referenceId: '',
        referenceNumber: '',
        amount: '',
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMethod: 'cash',
        transactionId: '',
        notes: ''
      });
      
      console.log('Fetching updated ledger...');
      await fetchLedger();
    } catch (error) {
      console.error('Payment error:', error);
      toast.error(error.response?.data?.message || 'Failed to record payment');
    }
  };

  const handleBillSelect = (bill) => {
    console.log('=== FRONTEND: Bill Selected ===');
    console.log('Bill Number:', bill.billNumber);
    console.log('Bill ID:', bill.id);
    console.log('Bill ID Type:', typeof bill.id);
    console.log('Bill Amount:', bill.amount);
    console.log('Paid Amount:', bill.paidAmount || 0);
    console.log('Pending Balance:', bill.pendingBalance || bill.amount);
    console.log('=== END BILL SELECTION ===\n');
    
    setSelectedBill(bill);
    setPaymentForm({
      ...paymentForm,
      referenceId: bill.id,
      referenceNumber: bill.billNumber
    });
  };

  if (loading || !vendor || !ledger) {
    return <div className="loading">Loading ledger...</div>;
  }

  return (
    <div className="vendor-ledger">
      <div className="ledger-header">
        <Link to="/vendors" className="btn btn-secondary">← Back to Vendors</Link>
        <button className="btn btn-primary" onClick={() => setShowPaymentForm(!showPaymentForm)}>
          {showPaymentForm ? 'Cancel' : '+ Record Payment'}
        </button>
      </div>

      <div className="card">
        <div className="card-header">Vendor Information</div>
        <div className="vendor-info">
          <div>
            <strong>{vendor.name}</strong>
            <p>{vendor.type === 'gray_supplier' ? 'Gray Supplier' : 'Printing Vendor'}</p>
          </div>
          <div>
            <p><strong>Contact:</strong> {vendor.contactPerson || '-'}</p>
            <p><strong>Phone:</strong> {vendor.phone || '-'}</p>
            <p><strong>Email:</strong> {vendor.email || '-'}</p>
          </div>
        </div>
      </div>

      {showPaymentForm && (
        <div className="card">
          <div className="card-header">Record Payment</div>
          <form onSubmit={handlePaymentSubmit}>
            <div className="form-group">
              <label className="form-label">Select Bill to Pay *</label>
              <select
                className="form-control"
                value={paymentForm.referenceId}
                onChange={(e) => {
                  const billId = e.target.value;
                  const bills = vendor.type === 'gray_supplier' ? ledger.purchaseDetails : ledger.returnDetails;
                  const selected = bills.find(b => b.id === billId);
                  if (selected) {
                    handleBillSelect(selected);
                  }
                }}
                required
              >
                <option value="">-- Select Bill --</option>
                {(vendor.type === 'gray_supplier' ? ledger.purchaseDetails : ledger.returnDetails)?.map(bill => {
                  const pendingBalance = bill.pendingBalance || (bill.amount - (bill.paidAmount || 0));
                  const isFullyPaid = pendingBalance <= 0.01;
                  
                  return (
                    <option 
                      key={bill.id} 
                      value={bill.id}
                      disabled={isFullyPaid}
                      style={{ color: isFullyPaid ? '#6c757d' : 'inherit' }}
                    >
                      {bill.billNumber} - Amount: ₹{bill.amount?.toFixed(2)} | Pending: ₹{pendingBalance.toFixed(2)} {isFullyPaid ? '(Fully Paid)' : ''}
                    </option>
                  );
                })}
              </select>
              {selectedBill && (
                <div className="bill-info" style={{ marginTop: '10px', padding: '10px', backgroundColor: '#f0f0f0', borderRadius: '4px' }}>
                  <strong>Bill Details:</strong>
                  <p>Bill Number: {selectedBill.billNumber}</p>
                  <p>Bill Amount: ₹{selectedBill.amount?.toFixed(2)}</p>
                  <p>Paid Amount: ₹{selectedBill.paidAmount?.toFixed(2) || 0}</p>
                  <p>Pending Balance: ₹{selectedBill.pendingBalance?.toFixed(2) || selectedBill.amount?.toFixed(2)}</p>
                </div>
              )}
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Amount (₹) *</label>
                <input
                  type="number"
                  className="form-control"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  step="0.01"
                  min="0"
                  max={selectedBill?.pendingBalance || undefined}
                  required
                />
                {selectedBill && (
                  <small className="form-text">Maximum: ₹{selectedBill.pendingBalance?.toFixed(2) || selectedBill.amount?.toFixed(2)}</small>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Payment Date *</label>
                <input
                  type="date"
                  className="form-control"
                  value={paymentForm.paymentDate}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Payment Method *</label>
                <select
                  className="form-control"
                  value={paymentForm.paymentMethod}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                  required
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Transaction ID</label>
                <input
                  type="text"
                  className="form-control"
                  value={paymentForm.transactionId}
                  onChange={(e) => setPaymentForm({ ...paymentForm, transactionId: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea
                className="form-control"
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                rows="3"
              />
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowPaymentForm(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Record Payment
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="ledger-summary">
        <div className="summary-card">
          <h3>Summary</h3>
          {vendor.type === 'gray_supplier' ? (
            <>
              <div className="summary-item">
                <label>Total Purchased:</label>
                <strong>{ledger.totalPurchased?.toFixed(2) || 0} meters</strong>
              </div>
              <div className="summary-item">
                <label>Total Amount:</label>
                <strong>₹{ledger.totalAmount?.toFixed(2) || 0}</strong>
              </div>
            </>
          ) : (
            <>
              <div className="summary-item">
                <label>Total Printed:</label>
                <strong>{ledger.totalPrintedMeters?.toFixed(2) || 0} meters</strong>
              </div>
              <div className="summary-item">
                <label>Total Printing Amount:</label>
                <strong>₹{ledger.totalPrintingAmount?.toFixed(2) || 0}</strong>
              </div>
            </>
          )}
          <div className="summary-item">
            <label>Total Paid:</label>
            <strong>₹{ledger.totalPaid?.toFixed(2) || 0}</strong>
          </div>
          <div className="summary-item highlight">
            <label>Pending Balance:</label>
            <strong>₹{ledger.pendingBalance?.toFixed(2) || 0}</strong>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          {vendor.type === 'gray_supplier' ? 'Purchase History' : 'Return History'}
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                {vendor.type === 'gray_supplier' ? (
                  <>
                    <th>Bill Number</th>
                    <th>Chalan</th>
                    <th>Date</th>
                    <th>Meters</th>
                    <th>Bill Amount</th>
                    <th>Paid Amount</th>
                    <th>Pending Balance</th>
                    <th>Actions</th>
                  </>
                ) : (
                  <>
                    <th>Bill Number</th>
                    <th>Chalan</th>
                    <th>Gray Issue Chalan</th>
                    <th>Date</th>
                    <th>Printed Meters</th>
                    <th>Bill Amount</th>
                    <th>Paid Amount</th>
                    <th>Pending Balance</th>
                    <th>Actions</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {(vendor.type === 'gray_supplier' ? ledger.purchaseDetails : ledger.returnDetails)?.length > 0 ? (
                (vendor.type === 'gray_supplier' ? ledger.purchaseDetails : ledger.returnDetails).map(item => {
                  const pendingBalance = item.pendingBalance || (item.amount - (item.paidAmount || 0));
                  const isFullyPaid = pendingBalance <= 0.01; // Consider fully paid if balance is less than 1 paisa
                  
                  return (
                    <tr 
                      key={item.id}
                      style={{
                        opacity: isFullyPaid ? 0.6 : 1,
                        backgroundColor: isFullyPaid ? '#f5f5f5' : 'transparent'
                      }}
                    >
                      <td>
                        {item.billNumber}
                        {isFullyPaid && (
                          <span style={{
                            marginLeft: '8px',
                            padding: '2px 8px',
                            backgroundColor: '#28a745',
                            color: 'white',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 'bold'
                          }}>
                            PAID
                          </span>
                        )}
                      </td>
                      <td>{item.chalanNumber || '-'}</td>
                      {vendor.type === 'printing_vendor' && <td>{item.grayIssueChalan || '-'}</td>}
                      <td>{format(new Date(item.date), 'dd/MM/yyyy')}</td>
                      <td>{(vendor.type === 'gray_supplier' ? item.meters : item.printedMeters)?.toFixed(2)}</td>
                      <td>₹{item.amount?.toFixed(2)}</td>
                      <td>₹{item.paidAmount?.toFixed(2) || 0}</td>
                      <td>
                        <span style={{ 
                          color: isFullyPaid ? '#28a745' : '#dc3545',
                          fontWeight: 'bold'
                        }}>
                          ₹{pendingBalance.toFixed(2)}
                        </span>
                      </td>
                      <td>
                        {isFullyPaid ? (
                          <span style={{ 
                            color: '#6c757d',
                            fontStyle: 'italic',
                            fontSize: '12px'
                          }}>
                            Fully Paid
                          </span>
                        ) : (
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              handleBillSelect(item);
                              setShowPaymentForm(true);
                            }}
                          >
                            Pay
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={vendor.type === 'gray_supplier' ? 8 : 9} style={{ textAlign: 'center', padding: '20px' }}>
                    No records found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Payment History</div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Transaction ID</th>
              </tr>
            </thead>
            <tbody>
              {ledger.payments?.length > 0 ? (
                ledger.payments.map(payment => (
                  <tr key={payment.id}>
                    <td>{format(new Date(payment.date), 'dd/MM/yyyy')}</td>
                    <td>₹{payment.amount?.toFixed(2)}</td>
                    <td>
                      {payment.method === 'cash' ? 'Cash' :
                       payment.method === 'bank' ? 'Bank Transfer' :
                       payment.method === 'upi' ? 'UPI' :
                       payment.method === 'cheque' ? 'Cheque' :
                       payment.method === 'other' ? 'Other' : payment.method}
                    </td>
                    <td>{payment.reference}</td>
                    <td>{payment.transactionId || '-'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>
                    No payments found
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

export default VendorLedger;


