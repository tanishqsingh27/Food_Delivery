import apiClient from './apiClient';

export const addFood = async (foodData, image) => {
  const formData = new FormData();
  formData.append('food', JSON.stringify(foodData));
  formData.append('file', image);
  const response = await apiClient.post('/foods', formData);
  return response.data;
};

export const getFoodList = async () => {
  const response = await apiClient.get('/foods');
  return response.data;
};

export const deleteFood = async (foodId) => {
  await apiClient.delete(`/foods/${foodId}`);
};
