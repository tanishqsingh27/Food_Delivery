import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000,
});

apiClient.interceptors.request.use(config => {
  const token = sessionStorage.getItem('adminToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
apiClient.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 || error.response?.status === 403) {
    sessionStorage.removeItem('adminToken');
    window.dispatchEvent(new Event('admin-session-expired'));
  }
  return Promise.reject(error);
});

export const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

export const getImageUrl = (url) => {
  if (!url) return '';
  const apiUrl = new URL(API_BASE_URL, window.location.origin);
  return new URL(url, apiUrl.origin).href;
};

export default apiClient;
