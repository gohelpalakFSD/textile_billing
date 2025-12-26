import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import './Vendor.css';

const VendorList = () => {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    type: 'gray_supplier',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gstNumber: '',
    printingRate: ''
  });
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    fetchVendors();
  }, []);

  const fetchVendors = async () => {
    try {
      const response = await api.get('/vendors');
      setVendors(response.data);
    } catch (error) {
      toast.error('Failed to load vendors');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData };
      if (payload.type === 'gray_supplier') {
        delete payload.printingRate;
      } else {
        payload.printingRate = parseFloat(payload.printingRate) || 0;
      }

      if (editingId) {
        await api.put(`/vendors/${editingId}`, payload);
        toast.success('Vendor updated successfully!');
      } else {
        await api.post('/vendors', payload);
        toast.success('Vendor created successfully!');
      }
      
      setShowForm(false);
      setEditingId(null);
      setFormData({
        name: '',
        type: 'gray_supplier',
        contactPerson: '',
        phone: '',
        email: '',
        address: '',
        gstNumber: '',
        printingRate: ''
      });
      fetchVendors();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save vendor');
    }
  };

  const handleEdit = (vendor) => {
    setFormData({
      name: vendor.name,
      type: vendor.type,
      contactPerson: vendor.contactPerson || '',
      phone: vendor.phone || '',
      email: vendor.email || '',
      address: vendor.address || '',
      gstNumber: vendor.gstNumber || '',
      printingRate: vendor.printingRate || ''
    });
    setEditingId(vendor._id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this vendor?')) {
      try {
        await api.delete(`/vendors/${id}`);
        toast.success('Vendor deleted successfully!');
        fetchVendors();
      } catch (error) {
        toast.error('Failed to delete vendor');
      }
    }
  };

  const graySuppliers = vendors.filter(v => v.type === 'gray_supplier');
  const printingVendors = vendors.filter(v => v.type === 'printing_vendor');

  if (loading) {
    return <div className="loading">Loading vendors...</div>;
  }

  return (
    <div className="vendor-list">
      <div className="list-header">
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Vendor'}
        </button>
      </div>

      {showForm && (
        <div className="card">
          <div className="card-header">{editingId ? 'Edit Vendor' : 'New Vendor'}</div>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Name *</label>
                <input
                  type="text"
                  className="form-control"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Type *</label>
                <select
                  className="form-control"
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  required
                >
                  <option value="gray_supplier">Gray Supplier</option>
                  <option value="printing_vendor">Printing Vendor</option>
                </select>
              </div>

              {formData.type === 'printing_vendor' && (
                <div className="form-group">
                  <label className="form-label">Printing Rate per Meter (₹)</label>
                  <input
                    type="number"
                    className="form-control"
                    name="printingRate"
                    value={formData.printingRate}
                    onChange={handleInputChange}
                    step="0.01"
                    min="0"
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Contact Person</label>
                <input
                  type="text"
                  className="form-control"
                  name="contactPerson"
                  value={formData.contactPerson}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone</label>
                <input
                  type="text"
                  className="form-control"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-control"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label">GST Number</label>
                <input
                  type="text"
                  className="form-control"
                  name="gstNumber"
                  value={formData.gstNumber}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Address</label>
              <textarea
                className="form-control"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                rows="3"
              />
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setFormData({
                  name: '',
                  type: 'gray_supplier',
                  contactPerson: '',
                  phone: '',
                  email: '',
                  address: '',
                  gstNumber: '',
                  printingRate: ''
                });
              }}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {editingId ? 'Update' : 'Save'} Vendor
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="vendors-grid">
        <div className="card">
          <div className="card-header">Gray Suppliers</div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact Person</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {graySuppliers.length > 0 ? (
                  graySuppliers.map(vendor => (
                    <tr key={vendor._id}>
                      <td>{vendor.name}</td>
                      <td>{vendor.contactPerson || '-'}</td>
                      <td>{vendor.phone || '-'}</td>
                      <td>{vendor.email || '-'}</td>
                      <td>
                        <Link
                          to={`/vendors/${vendor._id}/ledger`}
                          className="btn btn-sm btn-primary"
                          style={{ marginRight: '5px' }}
                        >
                          Ledger
                        </Link>
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleEdit(vendor)}
                          style={{ marginRight: '5px' }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(vendor._id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>
                      No gray suppliers found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">Printing Vendors</div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact Person</th>
                  <th>Phone</th>
                  <th>Printing Rate</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {printingVendors.length > 0 ? (
                  printingVendors.map(vendor => (
                    <tr key={vendor._id}>
                      <td>{vendor.name}</td>
                      <td>{vendor.contactPerson || '-'}</td>
                      <td>{vendor.phone || '-'}</td>
                      <td>₹{(parseFloat(vendor.printingRate) || 0).toFixed(2)}/meter</td>
                      <td>
                        <Link
                          to={`/vendors/${vendor._id}/ledger`}
                          className="btn btn-sm btn-primary"
                          style={{ marginRight: '5px' }}
                        >
                          Ledger
                        </Link>
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleEdit(vendor)}
                          style={{ marginRight: '5px' }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(vendor._id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>
                      No printing vendors found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VendorList;


