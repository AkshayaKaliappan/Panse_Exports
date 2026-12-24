import axios from 'axios';
import { toast } from 'sonner';

const baseURL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('panse_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for token expiry and error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response ? error.response.status : null;
    let message = error.response?.data?.message;

    if (!message) {
      if (status === 500) {
        message = 'Server encountered an issue. Please try again later.';
      } else if (status === 503) {
        message = 'Service temporarily unavailable. Please try again shortly.';
      } else if (!error.response) {
        message = 'Unable to connect to server. Please check your network connection.';
      } else {
        message = error.message || 'An unexpected error occurred.';
      }
    }

    if (status === 401) {
      // If on protected page, handle session expiration
      if (window.location.pathname !== '/login') {
        localStorage.removeItem('panse_auth_token');
        localStorage.removeItem('panse_user');
        toast.error('Session expired. Please log in again.');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
