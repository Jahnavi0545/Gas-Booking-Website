// src/services/api.js - API Service

import axios from 'axios';

// Base URL of your backend
const API_URL = 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ========================================
// AUTH APIs
// ========================================
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
};

// ========================================
// PRODUCTS APIs
// ========================================
export const productsAPI = {
  getAll: () => api.get('/products'),
  getById: (id) => api.get(`/products/${id}`),
  getByCategory: (category) => api.get(`/products/category/${category}`),
};

// ========================================
// ADDRESSES APIs
// ========================================
export const addressesAPI = {
  getAll: () => api.get('/addresses'),
  add: (data) => api.post('/addresses', data),
  update: (id, data) => api.put(`/addresses/${id}`, data),
  delete: (id) => api.delete(`/addresses/${id}`),
  setDefault: (id) => api.patch(`/addresses/${id}/default`),
};

// ========================================
// ORDERS APIs
// ========================================
export const ordersAPI = {
  getAll: () => api.get('/orders'),
  getById: (id) => api.get(`/orders/${id}`),
  create: (data) => api.post('/orders', data),
  cancel: (id, reason) => api.put(`/orders/${id}/cancel`, { reason }),
  track: (id) => api.get(`/orders/${id}/track`),
  getStats: () => api.get('/orders/stats/summary'),
};

// ========================================
// ADMIN APIs
// ========================================
export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getAllOrders: (params) => api.get('/admin/orders', { params }),
  updateOrderStatus: (id, data) => api.put(`/admin/orders/${id}/status`, data),
  assignAgent: (id, agentId) => api.put(`/admin/orders/${id}/assign-agent`, { agent_id: agentId }),
  getAllUsers: () => api.get('/admin/users'),
  getAgents: () => api.get('/admin/agents'),
};

// ========================================
// PAYMENT APIs
// ========================================
export const paymentAPI = {
  createOrder: (orderId) => api.post('/payment/create-order', { order_id: orderId }),
  simulateSuccess: (orderId) => api.post('/payment/simulate-success', { order_id: orderId }),
  getHistory: () => api.get('/payment/history'),
};

export default api;