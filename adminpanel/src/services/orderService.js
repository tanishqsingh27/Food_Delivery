import apiClient from './apiClient';

export const getOrders = async () => {
  const response = await apiClient.get('/orders/all');
  return response.data;
};

export const updateOrderStatus = async (orderId, status) => {
  await apiClient.patch(`/orders/status/${orderId}`, null, { params: { status } });
};
