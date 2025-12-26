import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import Dashboard from './components/Dashboard/Dashboard';
import GrayPurchaseEntry from './components/GrayPurchase/GrayPurchaseEntry';
import GrayPurchaseList from './components/GrayPurchase/GrayPurchaseList';
import GrayIssueEntry from './components/GrayIssue/GrayIssueEntry';
import GrayIssueList from './components/GrayIssue/GrayIssueList';
import PrintingReturnEntry from './components/PrintingReturn/PrintingReturnEntry';
import PrintingReturnList from './components/PrintingReturn/PrintingReturnList';
import CuttingEntry from './components/Cutting/CuttingEntry';
import CuttingList from './components/Cutting/CuttingList';
import VendorList from './components/Vendors/VendorList';
import VendorLedger from './components/Vendors/VendorLedger';
import Layout from './components/Layout/Layout';
import './App.css';

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <div className="loading">Loading...</div>;
  }
  
  return user ? children : <Navigate to="/login" />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/"
              element={
                <PrivateRoute>
                  <Layout />
                </PrivateRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="gray-purchase/new" element={<GrayPurchaseEntry />} />
              <Route path="gray-purchase" element={<GrayPurchaseList />} />
              <Route path="gray-issue/new" element={<GrayIssueEntry />} />
              <Route path="gray-issue" element={<GrayIssueList />} />
              <Route path="printing-return/new" element={<PrintingReturnEntry />} />
              <Route path="printing-return" element={<PrintingReturnList />} />
              <Route path="cutting/new" element={<CuttingEntry />} />
              <Route path="cutting" element={<CuttingList />} />
              <Route path="vendors" element={<VendorList />} />
              <Route path="vendors/:id/ledger" element={<VendorLedger />} />
            </Route>
          </Routes>
          <ToastContainer position="top-right" autoClose={3000} />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;

