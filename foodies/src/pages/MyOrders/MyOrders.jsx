import { useContext, useEffect, useState } from 'react';
import { StoreContext } from '../../context/StoreContext';
import { api, authHeaders, errorMessage } from '../../service/api';
import { assets } from '../../assets/assets';
import './MyOrders.css';

const MyOrders = () => {
  const { token } = useContext(StoreContext);
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    api.get('/orders', authHeaders(token)).then(({ data }) => {
      if (active) setResult({ token, refresh, data });
    }).catch((error) => {
      if (active) setResult({ token, refresh, error: errorMessage(error, 'Unable to load your orders. Please try again.') });
    });
    return () => { active = false; };
  }, [token, refresh]);

  const loading = !result || result.token !== token || result.refresh !== refresh;

  return (
    <div className="container py-5">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1>My orders</h1>
        <button className="btn btn-sm btn-warning" onClick={() => setRefresh((value) => value + 1)} disabled={loading}>Refresh orders</button>
      </div>
      {loading ? <p role="status">Loading orders...</p> : result.error ? <p className="alert alert-danger" role="alert">{result.error}</p> :
        result.data.length === 0 ? <p>You have no orders yet.</p> : (
          <div className="card table-responsive">
            <table className="table align-middle mb-0">
              <thead><tr><th>Delivery</th><th>Food</th><th>Total</th><th>Items</th><th>Status</th><th>Payment</th></tr></thead>
              <tbody>
                {result.data.map((order) => (
                  <tr key={order.id}>
                    <td><img src={assets.delivery} alt="" height={48} width={48} /></td>
                    <td>{order.orderedItems.map((item) => `${item.name} x ${item.quantity}`).join(', ')}</td>
                    <td>&#8377;{Number(order.amount).toFixed(2)}</td>
                    <td>{order.orderedItems.reduce((sum, item) => sum + item.quantity, 0)}</td>
                    <td className="fw-bold text-capitalize">{order.orderStatus}</td>
                    <td>{order.paymentStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
};

export default MyOrders;
