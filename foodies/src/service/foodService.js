import { api, imageUrl } from './api';

const withImage = (food) => ({ ...food, imageUrl: imageUrl(food.imageUrl) });

export const fetchFoodList = async () => {
  const { data } = await api.get('/foods');
  return data.map(withImage);
};

export const fetchFoodDetails = async (id) => {
  const { data } = await api.get(`/foods/${encodeURIComponent(id)}`);
  return withImage(data);
};
