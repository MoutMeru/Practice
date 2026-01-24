import axios from 'axios';
import { User, Product, Movement } from '../types';

const API_URL = '/api';

const api = axios.create({
  baseURL: API_URL,
});

// Add a request interceptor to attach the token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const authService = {
  login: async (credentials: any) => {
    const response = await api.post('/auth/login', credentials);
    return response.data; // Expected: { success: boolean, user: User, token: string, message?: string }
  },
};

export const productService = {
  getAllProducts: async () => {
    const response = await api.get('/products');
    return response.data;
  },
  addProduct: async (product: Omit<Product, 'id'>) => {
    const response = await api.post('/products', product);
    return response.data;
  },
  updateProduct: async (product: Product) => {
    const response = await api.put(`/products/${product.id}`, product);
    return response.data;
  },
  deleteProduct: async (id: number) => {
    const response = await api.delete(`/products/${id}`);
    return response.data;
  },
};

export const movementService = {
  createMovement: async (data: any) => {
    const response = await api.post('/movements', data);
    return response.data;
  },
  getMovementLogs: async () => {
    const response = await api.get('/movements');
    return response.data;
  },
  exchangeProduct: async (data: any) => {
    const response = await api.post('/movements/exchange', data);
    return response.data;
  },
};

export const reportService = {
  getReports: async () => {
    const response = await api.get('/reports');
    return response.data;
  },
  getDashboardStats: async () => {
    const response = await api.get('/reports/dashboard');
    return response.data;
  },
  getMovementAnalytics: async (range: 'week' | 'month' | 'year' = 'week') => {
    const response = await api.get(`/reports/analytics?range=${range}`);
    return response.data;
  },
  getMovementTrends: async (period: 'day' | 'week' | 'month' | 'year') => {
    const response = await api.get(`/reports/trends?period=${period}`);
    return response.data;
  }
};

export const userService = {
  getUsers: async () => {
    const response = await api.get('/users');
    return response.data;
  },
  getUserHistory: async (id: number) => {
    const response = await api.get(`/users/${id}/history`);
    return response.data;
  },
  getUserDetails: async (id: number) => {
    // Reusing getUserHistory to get movements, but we might need a specific user endpoint
    // For now we can fetch the user list and find the user + their history
    // Ideally backend should have GET /users/:id
    return api.get(`/users/${id}/history`).then(res => res.data);
  },
  createUser: async (user: any) => {
    const response = await api.post('/users', user);
    return response.data;
  },
  updateUser: async (id: number, data: any) => {
    const response = await api.put(`/users/${id}`, data);
    return response.data;
  },
  deleteUser: async (id: number) => {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },
};

// Unified export to match previous window.api structure if needed,
// or prefer named exports for better tree shaking.
// The prompt asks to "Implement the following functions matching the previous window.api signature"
// So I will create a default object that mimics the old API structure.

export default {
  login: authService.login,
  getAllProducts: productService.getAllProducts,
  addProduct: productService.addProduct,
  updateProduct: productService.updateProduct,
  deleteProduct: productService.deleteProduct,
  createMovement: movementService.createMovement,
  getMovementLogs: movementService.getMovementLogs,
  getReports: reportService.getReports,
  getDashboardStats: reportService.getDashboardStats,
  getMovementAnalytics: reportService.getMovementAnalytics,
  getMovementTrends: reportService.getMovementTrends,
  exchangeProduct: movementService.exchangeProduct,
  getUsers: userService.getUsers,
  getUserHistory: userService.getUserHistory,
  getUserDetails: userService.getUserDetails,
  createUser: userService.createUser,
  updateUser: userService.updateUser,
  deleteUser: userService.deleteUser,
};
