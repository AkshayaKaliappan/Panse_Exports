import api from './axios';

// Auth APIs
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  changePassword: (data) => api.post('/auth/change-password', data)
};

// Customer APIs
export const customerAPI = {
  getAll: (params) => api.get('/customers', { params }),
  getById: (id) => api.get(`/customers/${id}`),
  create: (data) => api.post('/customers', data),
  update: (id, data) => api.put(`/customers/${id}`, data),
  delete: (id) => api.delete(`/customers/${id}`)
};

// Employee APIs
export const employeeAPI = {
  getAll: (params) => api.get('/employees', { params }),
  getById: (id) => api.get(`/employees/${id}`),
  create: (data) => api.post('/employees', data),
  update: (id, data) => api.put(`/employees/${id}`, data),
  delete: (id) => api.delete(`/employees/${id}`)
};

// Installation APIs
export const installationAPI = {
  getAll: (params) => api.get('/installations', { params }),
  getById: (id) => api.get(`/installations/${id}`),
  create: (data) => api.post('/installations', data),
  update: (id, data) => api.put(`/installations/${id}`, data),
  delete: (id) => api.delete(`/installations/${id}`)
};

// Billing APIs
export const billingAPI = {
  getAll: (params) => api.get('/billing', { params }),
  getById: (id) => api.get(`/billing/${id}`),
  getByInstallationId: (installationId) => api.get(`/billing/by-installation/${installationId}`),
  create: (data) => api.post('/billing', data),
  addPayment: (id, data) => api.post(`/billing/${id}/payments`, data),
  delete: (id) => api.delete(`/billing/${id}`)
};

// Service Request APIs
export const serviceRequestAPI = {
  getAll: (params) => api.get('/service-requests', { params }),
  getById: (id) => api.get(`/service-requests/${id}`),
  create: (data) => api.post('/service-requests', data),
  update: (id, data) => api.put(`/service-requests/${id}`, data),
  complete: (id, data) => api.post(`/service-requests/${id}/complete`, data),
  reopen: (id) => api.post(`/service-requests/${id}/reopen`),
  delete: (id) => api.delete(`/service-requests/${id}`)
};

// Follow-Up APIs
export const followUpAPI = {
  getAll: (params) => api.get('/follow-ups', { params }),
  updateStatus: (id, data) => api.put(`/follow-ups/${id}/status`, data),
  addNote: (id, data) => api.post(`/follow-ups/${id}/notes`, data),
  clearAll: () => api.delete('/follow-ups')
};

// Dashboard APIs
export const dashboardAPI = {
  getData: () => api.get('/dashboard')
};

// Global Search APIs
export const searchAPI = {
  globalSearch: (q) => api.get('/search', { params: { q } })
};

// Notification APIs
export const notificationAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/mark-all-read'),
  clearAll: () => api.delete('/notifications')
};

// Report APIs
export const reportAPI = {
  getData: (params) => api.get('/reports', { params }),
  exportExcelUrl: (params) => {
    const qs = new URLSearchParams(params).toString();
    return `/api/reports/export/excel?${qs}`;
  }
};

// User Management APIs
export const userAPI = {
  getAll: (params) => api.get('/users', { params }),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  deactivateAndDelete: (id) => api.delete(`/users/${id}`)
};

// Settings APIs
export const settingsAPI = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data)
};

// Activity APIs
export const activityAPI = {
  getAll: (params) => api.get('/activity', { params }),
  clearAll: () => api.delete('/activity')
};

// Purchase Details APIs
export const purchaseAPI = {
  getAll: (params) => api.get('/purchases', { params }),
  createShop: (data) => api.post('/purchases/shops', data),
  updateShop: (shopId, data) => api.put(`/purchases/shops/${shopId}`, data),
  deleteShop: (shopId) => api.delete(`/purchases/shops/${shopId}`),
  createItem: (data) => api.post('/purchases/items', data),
  updateItem: (itemId, data) => api.put(`/purchases/items/${itemId}`, data),
  deleteItem: (itemId) => api.delete(`/purchases/items/${itemId}`)
};

