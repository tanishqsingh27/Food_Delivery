import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { StoreContext } from './StoreContext';
import { fetchFoodList } from '../service/foodService';
import { addToCart, getCartData, removeCartItem, removeQtyFromCart } from '../service/cartService';
import { errorMessage } from '../service/api';

export const StoreContextProvider = ({ children }) => {
  const [foodList, setFoodList] = useState([]);
  const [foodsLoading, setFoodsLoading] = useState(true);
  const [foodError, setFoodError] = useState('');
  const [quantities, setQuantities] = useState({});
  const [token, updateToken] = useState(() => localStorage.getItem('token') || '');
  const currentToken = useRef(token);
  const cartQueue = useRef(Promise.resolve());

  const setToken = (nextToken) => {
    currentToken.current = nextToken;
    if (nextToken) localStorage.setItem('token', nextToken);
    else localStorage.removeItem('token');
    setQuantities({});
    updateToken(nextToken);
  };

  useEffect(() => {
    let active = true;
    fetchFoodList().then((foods) => {
      if (active) setFoodList(foods);
    }).catch((error) => {
      if (active) setFoodError(errorMessage(error, 'Unable to load the menu. Please try again later.'));
    }).finally(() => {
      if (active) setFoodsLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const loadCart = async () => {
      try {
        const items = await getCartData(token);
        if (active && currentToken.current === token) setQuantities(items);
      } catch (error) {
        if (!active || currentToken.current !== token) return;
        if (error.response?.status === 401 || error.response?.status === 403) {
          currentToken.current = '';
          localStorage.removeItem('token');
          updateToken('');
          setQuantities({});
          toast.info('Your session has expired. Please sign in again.');
        } else {
          toast.error(errorMessage(error, 'Unable to load your cart. Please try again.'));
        }
      }
    };
    cartQueue.current = cartQueue.current.then(loadCart, loadCart);
    return () => { active = false; };
  }, [token]);

  // Serialize cart changes so rapid clicks cannot overwrite newer quantities.
  const updateCart = (operation, foodId) => {
    if (!token) {
      toast.info('Please sign in to add food to your cart.');
      return Promise.resolve(false);
    }
    if (!foodId) return Promise.resolve(false);
    const change = async () => {
      if (currentToken.current !== token) return false;
      try {
        const items = await operation(foodId, token);
        if (currentToken.current !== token) return false;
        setQuantities(items);
        return true;
      } catch (error) {
        if (currentToken.current === token) {
          if (error.response?.status === 401 || error.response?.status === 403) setToken('');
          toast.error(errorMessage(error, 'Unable to update your cart. Please try again.'));
        }
        return false;
      }
    };
    cartQueue.current = cartQueue.current.then(change, change);
    return cartQueue.current;
  };

  return (
    <StoreContext.Provider value={{
      foodList, foodsLoading, foodError, quantities, token, setToken, setQuantities,
      increaseQty: (id) => updateCart(addToCart, id),
      decreaseQty: (id) => updateCart(removeQtyFromCart, id),
      removeFromCart: (id) => updateCart(removeCartItem, id),
    }}>
      {children}
    </StoreContext.Provider>
  );
};
