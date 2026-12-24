import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { Toaster } from 'sonner';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import Employees from './pages/Employees';
import Installations from './pages/Installations';
import PurchaseDetails from './pages/PurchaseDetails';
import ServiceRequests from './pages/ServiceRequests';
import FollowUps from './pages/FollowUps';
import Billing from './pages/Billing';
import GlobalSearch from './pages/GlobalSearch';
import Notifications from './pages/Notifications';
import Reports from './pages/Reports';
import UserManagement from './pages/UserManagement';
import Settings from './pages/Settings';
import ActivityHistory from './pages/ActivityHistory';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster richColors position="top-right" closeButton />
          <Routes>
            {/* Public route */}
            <Route path="/login" element={<Login />} />

            {/* Protected SaaS Layout routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />

              {/* Customers (Owner/Admin) */}
              <Route
                path="customers"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <Customers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="customers/:id"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <CustomerDetail />
                  </ProtectedRoute>
                }
              />

              {/* Employees (Owner/Admin) */}
              <Route
                path="employees"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <Employees />
                  </ProtectedRoute>
                }
              />

              {/* Installations (Owner/Admin) */}
              <Route
                path="installations"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <Installations />
                  </ProtectedRoute>
                }
              />

              {/* Purchase Details (Owner/Admin) */}
              <Route
                path="purchases"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <PurchaseDetails />
                  </ProtectedRoute>
                }
              />

              {/* Billing (Owner/Admin) */}
              <Route
                path="billing"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <Billing />
                  </ProtectedRoute>
                }
              />

              {/* Service Requests (All three roles) */}
              <Route path="service-requests" element={<ServiceRequests />} />

              {/* Follow-ups (All three roles) */}
              <Route path="follow-ups" element={<FollowUps />} />

              {/* Global Search (All three roles) */}
              <Route path="search" element={<GlobalSearch />} />

              {/* Notifications (All three roles) */}
              <Route path="notifications" element={<Notifications />} />

              {/* Reports (Owner/Admin) */}
              <Route
                path="reports"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <Reports />
                  </ProtectedRoute>
                }
              />

              {/* User Management (Owner only) */}
              <Route
                path="users"
                element={
                  <ProtectedRoute allowedRoles={['OWNER']}>
                    <UserManagement />
                  </ProtectedRoute>
                }
              />

              {/* Activity History (Owner/Admin) */}
              <Route
                path="activity"
                element={
                  <ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}>
                    <ActivityHistory />
                  </ProtectedRoute>
                }
              />

              {/* Settings (All roles) */}
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

