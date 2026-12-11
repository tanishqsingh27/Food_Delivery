import { useContext, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchFoodDetails } from '../../service/foodService';
import { errorMessage } from '../../service/api';
import { StoreContext } from '../../context/StoreContext';

const FoodDetails = () => {
  const { id } = useParams();
  const { increaseQty } = useContext(StoreContext);
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    fetchFoodDetails(id).then((food) => {
      if (active) setResult({ id, food });
    }).catch((error) => {
      if (active) setResult({ id, error: errorMessage(error, 'Unable to load this food. It may no longer be available.') });
    });
    return () => { active = false; };
  }, [id]);

  const addToCart = async () => {
    if (!result?.food?.id || adding) return;
    setAdding(true);
    try {
      if (await increaseQty(result.food.id)) navigate('/cart');
    } finally {
      setAdding(false);
    }
  };

  if (result?.id !== id) return <p className="container py-5" role="status">Loading food...</p>;
  if (result.error) return <p className="container alert alert-danger mt-4" role="alert">{result.error}</p>;
  const data = result.food;

  return (
    <section className="py-5">
      <div className="container px-4 px-lg-5 my-5">
        <div className="row gx-4 gx-lg-5 align-items-center">
          <div className="col-md-6"><img className="card-img-top mb-5 mb-md-0" src={data.imageUrl} alt={data.name} /></div>
          <div className="col-md-6">
            <div className="fs-5 mb-1">Category: <span className="badge text-bg-warning">{data.category}</span></div>
            <h1 className="display-5 fw-bolder">{data.name}</h1>
            <div className="fs-5 mb-2"><span>&#8377;{Number(data.price).toFixed(2)}</span></div>
            <p className="lead">{data.description}</p>
            <button className="btn btn-outline-dark" type="button" onClick={addToCart} disabled={adding}>
              <i className="bi-cart-fill me-1"></i>{adding ? 'Adding...' : 'Add to cart'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FoodDetails;
