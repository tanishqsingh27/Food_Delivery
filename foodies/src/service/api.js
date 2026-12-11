import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const api = axios.create({ baseURL: API_BASE_URL, timeout: 90000 });

export const authHeaders = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

export const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

export const imageUrl = (path) => {
  if (!path || !path.startsWith('/uploads/')) return path;
  return `${API_BASE_URL.replace(/\/api$/, '')}${path}`;
};
