import { useContext, useEffect, useState } from "react";
import "./PlaceOrder.css";
import { assets } from "../../assets/assets";
import { StoreContext } from "../../context/StoreContext";
import { calculateCartTotals } from "../../util/cartUtils";
import { api, authHeaders, errorMessage } from "../../service/api";
import { toast } from "react-toastify";
import { loadRazorpay } from "../../service/paymentService";
import { useNavigate } from "react-router-dom";

const PlaceOrder = () => {
  const { foodList, quantities, setQuantities, token } = useContext(StoreContext);
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [configError, setConfigError] = useState('');
  const [configAttempt, setConfigAttempt] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('COD');

  useEffect(() => {
    let active = true;
    api.get('/orders/payment-config', authHeaders(token)).then(({ data }) => {
      if (active) setPaymentConfig(data);
    }).catch(error => {
      if (active) setConfigError(errorMessage(error, 'Unable to check payment availability. Please retry.'));
    });
    return () => { active = false; };
  }, [token, configAttempt]);
  const [data, setData] = useState({
    firstName: '', lastName: '', email: '', phoneNumber: '',
    address: '', state: '', city: '', zip: ''
  });

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((previous) => ({ ...previous, [name]: value }));
  };

  const cartItems = foodList.filter((food) => quantities[food.id] > 0);
  const { subtotal, shipping, tax, total } = calculateCartTotals(cartItems, quantities);

  const verifyPayment = async (paymentData) => {
    try {
      await api.post('/orders/verify', paymentData, authHeaders(token));
    } catch (error) {
      toast.error(errorMessage(error, 'Unable to verify your payment. Check your orders before paying again.'));
      setSubmitting(false);
      return;
    }
    toast.success('Payment successful!');
    setQuantities({});
    navigate('/myorders');
  };

  const initiateRazorpayPayment = (order) => {
    let paymentSubmitted = false;
    const checkout = new window.Razorpay({
      key: order.razorpayKeyId,
      amount: Math.round(Number(order.amount) * 100),
      currency: 'INR',
      name: 'Food Land',
      description: 'Food Order Payment',
      order_id: order.razorpayOrderId,
      handler: async (payment) => {
        paymentSubmitted = true;
        await verifyPayment({
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_order_id: payment.razorpay_order_id,
          razorpay_signature: payment.razorpay_signature
        });
      },
      prefill: { name: `${data.firstName} ${data.lastName}`, email: data.email, contact: data.phoneNumber },
      theme: { color: '#3399cc' },
      modal: {
        ondismiss: async () => {
          if (paymentSubmitted) return;
          toast.info('Payment cancelled. Your cart has been kept.');
          // A dismissed window can still have a payment in flight. Keep its record.
          setSubmitting(false);
        }
      }
    });
    checkout.on('payment.failed', () => toast.error('Payment failed. You can retry in the checkout window.'));
    checkout.open();
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (submitting || cartItems.length === 0) return;
    if (paymentMethod === 'ONLINE' && !paymentConfig?.onlineAvailable) {
      toast.error('Online payment is not configured. Please contact the restaurant.');
      return;
    }
    setSubmitting(true);
    const orderData = {
      userAddress: `${data.firstName} ${data.lastName}, ${data.address}, ${data.city}, ${data.state} - ${data.zip}`,
      phoneNumber: data.phoneNumber,
      email: data.email,
      paymentMethod,
      orderedItems: cartItems.map((item) => ({ foodId: item.id, quantity: quantities[item.id] })),
      amount: Number(total.toFixed(2))
    };
    try {
      if (paymentMethod === 'ONLINE') await loadRazorpay();
      const { data: order } = await api.post('/orders/create', orderData, authHeaders(token));
      if (paymentMethod === 'COD') {
        toast.success('Order placed! Pay cash on delivery.');
        setQuantities({});
        navigate('/myorders');
        return;
      }
      if (!order.razorpayOrderId || !order.razorpayKeyId) throw new Error('Missing payment order configuration');
      initiateRazorpayPayment(order);
    } catch (error) {
      toast.error(errorMessage(error, error.message || 'Unable to place the order. Please try again.'));
      setSubmitting(false);
    }
  };

  return (
    <div className="container mt-4">
        <main>
          <div className="py-5 text-center">
            <img className="d-block mx-auto" src={assets.logo} alt="" width="98" height="98" />
          </div>
          <div className="row g-5">

            {/* RIGHT SIDE CART */}
            <div className="col-md-5 col-lg-4 order-md-last">
              <h4 className="d-flex justify-content-between align-items-center mb-3">
                <span className="text-primary">Your cart</span>
                <span className="badge bg-primary rounded-pill">{cartItems.length}</span>
              </h4>

              <ul className="list-group mb-3">

                {cartItems.map(item=>(
                  <li key={item.id} className="list-group-item d-flex justify-content-between lh-sm"> 
                  <div>
                    <h6 className="my-0">{item.name}</h6>
                    <small className="text-body-secondary">Qty: {quantities[item.id]}</small>
                  </div>
                  <span className="text-body-secondary">&#8377;{(item.price * quantities[item.id]).toFixed(2)}</span>
                </li>
                ))}

                <li className="list-group-item d-flex justify-content-between">
                  <div>
                    <span>Shipping</span>
                  </div>
                  <span className="text-body-secondary">&#8377;{subtotal===0?0.0:shipping.toFixed(2)}</span>
                </li>

                <li className="list-group-item d-flex justify-content-between">
                  <div>
                    <span>Tax (10%)</span>
                  </div>
                  <span className="text-body-secondary">&#8377;{tax.toFixed(2)}</span>
                </li>

                

                <li className="list-group-item d-flex justify-content-between">
                  <span>Total (INR)</span>
                  <strong>&#8377;{total.toFixed(2)}</strong>
                </li>

              </ul>

            </div>

            {/* LEFT SIDE BILLING */}
            <div className="col-md-7 col-lg-8">
              <h4 className="mb-3">Billing address</h4>

              <form className="needs-validation" onSubmit={onSubmitHandler}>
                <div className="row g-3">

                  <div className="col-sm-6">
                    <label htmlFor="firstName" className="form-label">First name</label>
                    <input type="text" className="form-control" id="firstName" placeholder="John" required name="firstName" onChange={onChangeHandler} value={data.firstName} />
                  </div>

                  <div className="col-sm-6">
                    <label htmlFor="lastName" className="form-label">Last name</label>
                    <input type="text" className="form-control" id="lastName" placeholder="Doe" required name="lastName" onChange={onChangeHandler} value={data.lastName} />
                  </div>

                  <div className="col-12">
                    <label htmlFor="email" className="form-label">Email</label>
                    <div className="input-group has-validation">
                      <span className="input-group-text">@</span>
                      <input type="email" className="form-control" id="email" placeholder="Email" required name="email" onChange={onChangeHandler} value={data.email} />
                    </div>
                  </div>

                  
                  <div className="col-12">
                    <label htmlFor="phone" className="form-label">Phone Number</label>
                    <input type="tel" className="form-control" id="phone" placeholder="9876543210" required name="phoneNumber" onChange={onChangeHandler} value={data.phoneNumber} />
                  </div>
                  
                  <div className="col-12">
                    <label htmlFor="address" className="form-label">Address</label>
                    <input type="text" className="form-control" id="address" placeholder="1234 Main St" required name="address" onChange={onChangeHandler} value={data.address} />
                  </div>


                  <div className="col-md-5">
                    <label htmlFor="state" className="form-label">State</label>
                    <input className="form-control" id="state" required name="state" onChange={onChangeHandler} value={data.state} />
                  </div>

                  <div className="col-md-4">
                    <label htmlFor="city" className="form-label">City</label>
                    <input className="form-control" id="city" required name="city" onChange={onChangeHandler} value={data.city} />
                  </div>

                  <div className="col-md-3">
                    <label htmlFor="zip" className="form-label">Zip</label>
                    <input type="text" inputMode="numeric" pattern="[0-9]{6}" className="form-control" id="zip" placeholder="570008" required name="zip" onChange={onChangeHandler} value={data.zip} />
                  </div>

                </div>

                <hr className="my-4" />

                <fieldset className="mb-4" disabled={submitting}>
                  <legend className="h5">Payment method</legend>
                  <div className="form-check">
                    <input className="form-check-input" type="radio" name="paymentMethod" id="cod" value="COD"
                      checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
                    <label className="form-check-label" htmlFor="cod">Cash on delivery</label>
                  </div>
                  <p className="text-body-secondary small">Pay ₹{total.toFixed(2)} in cash when your order arrives.</p>
                  <div className="form-check">
                    <input className="form-check-input" type="radio" name="paymentMethod" id="online" value="ONLINE"
                      disabled={!paymentConfig?.onlineAvailable} checked={paymentMethod === 'ONLINE'} onChange={() => setPaymentMethod('ONLINE')} />
                    <label className="form-check-label" htmlFor="online">Pay online with Razorpay</label>
                  </div>
                </fieldset>
                {configError ? <div className="alert alert-danger" role="alert">
                  {configError} <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => {
                    setConfigError(''); setPaymentConfig(null); setConfigAttempt(value => value + 1);
                  }}>Retry</button>
                </div> : !paymentConfig ? <p role="status">Checking online payment availability...</p>
                  : !paymentConfig.onlineAvailable && <div className="alert alert-warning" role="alert">
                    Online payments are currently unavailable. You can place your order with cash on delivery.
                  </div>}

                <button className="w-100 btn btn-primary btn-lg" type="submit" disabled={cartItems.length === 0 || submitting || !paymentConfig || Boolean(configError) || (paymentMethod === 'ONLINE' && !paymentConfig.onlineAvailable)}>
                  {submitting ? 'Placing order...' : paymentMethod === 'COD' ? 'Place order — Cash on delivery' : 'Continue to payment'}
                </button>
              </form>
            </div>

          </div>
        </main>
      </div>
  );
};

export default PlaceOrder;

