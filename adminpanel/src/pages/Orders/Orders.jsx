import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { assets } from '../../assets/assets';
import { getOrders, updateOrderStatus } from '../../services/orderService';
import { getErrorMessage } from '../../services/apiClient';

const Orders = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let active = true;
    getOrders()
      .then(orders => { if (active) setData(orders); })
      .catch(error => { if (active) setErrorMessage(getErrorMessage(error, 'Unable to load orders. Check that the API is running.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const retry = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      setData(await getOrders());
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to load orders. Check that the API is running.'));
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (status, orderId) => {
    if (updatingId) return;
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, status);
      setData(previous => previous.map(order => order.id === orderId ? { ...order, orderStatus: status } : order));
      toast.success('Order status updated.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to update order status. Please try again.'));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="container">
      <div className="py-5 row justify-content-center">
        <div className="col-12 card p-3">
          <h2>Orders</h2>
          {errorMessage && <div role="alert" className="alert alert-danger">{errorMessage} <button className="btn btn-sm btn-outline-danger ms-2" onClick={retry}>Retry</button></div>}
          <div className="table-responsive">
            <table className="table align-middle">
              <thead><tr><th scope="col">Delivery</th><th scope="col">Order</th><th scope="col">Amount</th><th scope="col">Items</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {loading && <tr><td colSpan={5}>Loading orders...</td></tr>}
                {!loading && !errorMessage && data.length === 0 && <tr><td colSpan={5}>No orders yet.</td></tr>}
                {!loading && data.map(order => (
                  <tr key={order.id}>
                    <td><img src={assets.parcel} alt="Delivery" height={48} width={48} /></td>
                    <td>
                      <div>{order.orderedItems.map(item => `${item.name} x ${item.quantity}`).join(', ')}</div>
                      <div>{order.userAddress}</div>
                      <div className="small fw-semibold">Payment: {order.paymentStatus}</div>
                    </td>
                    <td>₹{Number(order.amount).toFixed(2)}</td>
                    <td>{order.orderedItems.reduce((sum, item) => sum + Number(item.quantity), 0)}</td>
                    <td>
                      <select className="form-select" aria-label={`Status for order ${order.id}`} disabled={Boolean(updatingId) || order.paymentStatus === 'Pending'} onChange={event => updateStatus(event.target.value, order.id)} value={order.paymentStatus === 'Pending' ? 'Awaiting payment' : order.orderStatus === 'Preparing' ? 'Food Preparing' : order.orderStatus}>
                        {order.paymentStatus === 'Pending' && <option value="Awaiting payment">Awaiting payment</option>}
                        <option value="Food Preparing">Food Preparing</option>
                        <option value="Out for delivery">Out for delivery</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Orders;
