import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import './ListFood.css';
import { getFoodList, deleteFood } from '../../services/foodService';
import { getErrorMessage, getImageUrl } from '../../services/apiClient';

const ListFood = () => {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    getFoodList()
      .then(foods => { if (active) setList(foods); })
      .catch(error => { if (active) setErrorMessage(getErrorMessage(error, 'Unable to load foods. Check that the API is running.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const retry = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      setList(await getFoodList());
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to load foods. Check that the API is running.'));
    } finally {
      setLoading(false);
    }
  };

  const removeFood = async (foodId) => {
    if (deletingId) return;
    setDeletingId(foodId);
    try {
      await deleteFood(foodId);
      setList(previous => previous.filter(food => food.id !== foodId));
      toast.success('Food deleted successfully.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to delete food. Please try again.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="py-5 row justify-content-center">
      <div className="col-12 col-lg-10 mx-auto card p-3">
        <h2>Food List</h2>
        {errorMessage && <div role="alert" className="alert alert-danger">{errorMessage} <button className="btn btn-sm btn-outline-danger ms-2" onClick={retry}>Retry</button></div>}
        <div className="table-responsive">
          <table className="table align-middle">
            <thead><tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Action</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5}>Loading foods...</td></tr>}
              {!loading && !errorMessage && list.length === 0 && <tr><td colSpan={5}>No foods yet. Add a food to get started.</td></tr>}
              {!loading && list.map(item => (
                <tr key={item.id}>
                  <td><img src={getImageUrl(item.imageUrl)} alt={item.name} height={48} width={48} style={{ objectFit: 'cover' }} /></td>
                  <td>{item.name}</td><td>{item.category}</td><td>₹{Number(item.price).toFixed(2)}</td>
                  <td><button type="button" className="btn btn-outline-danger btn-sm" aria-label={`Delete ${item.name}`} disabled={Boolean(deletingId)} onClick={() => removeFood(item.id)}>{deletingId === item.id ? 'Deleting...' : <i className="bi bi-x-circle-fill" />}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ListFood;
