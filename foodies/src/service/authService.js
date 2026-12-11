import { api } from './api';

export const registerUser = (data) => api.post('/register', data);
export const login = (data) => api.post('/login', data);
