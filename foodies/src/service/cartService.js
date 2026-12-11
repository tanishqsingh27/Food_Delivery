import { api, authHeaders } from './api';

export const addToCart = async (foodId, token) => {
  const { data } = await api.post('/cart', { foodId }, authHeaders(token));
  return data.items || {};
};

export const removeQtyFromCart = async (foodId, token) => {
  const { data } = await api.post('/cart/remove', { foodId }, authHeaders(token));
  return data.items || {};
};

export const removeCartItem = async (foodId, token) => {
  const { data } = await api.delete(`/cart/items/${encodeURIComponent(foodId)}`, authHeaders(token));
  return data.items || {};
};

export const getCartData = async (token) => {
  const { data } = await api.get('/cart', authHeaders(token));
  return data.items || {};
};
