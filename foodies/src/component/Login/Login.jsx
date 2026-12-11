import { useContext, useState } from 'react';
import './Login.css';
import { Link } from 'react-router-dom';
import { StoreContext } from '../../context/StoreContext';
import { login } from '../../service/authService';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { errorMessage } from '../../service/api';

const Login = () => {
  const {setToken} = useContext(StoreContext);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const [data, setData] = useState({
    email: '',
    password: ''
  });

  const onChangeHandler = (event) => {
    const name = event.target.name;
    const value = event.target.value;
    setData(data => ({ ...data, [name]: value }));
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const response = await login(data);
      if(response.status === 200) {
        setToken(response.data.token);
        navigate('/');
      }else {
        toast.error("Unable to Login. Please try again.");
      }
    } catch (error) {
      toast.error(errorMessage(error, "Unable to sign in. Check your email and password."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-container">
    <div className="row">
      <div className="col-sm-9 col-md-7 col-lg-5 mx-auto">
        <div className="card border-0 shadow rounded-3 my-5">
          <div className="card-body p-4 p-sm-5">
            <h5 className="card-title text-center mb-5 fw-light fs-5">Sign In</h5>
            <form onSubmit={onSubmitHandler} onReset={() => setData({ email: '', password: '' })}>
              <div className="form-floating mb-3">
                <input type="email" className="form-control" id="floatingInput" placeholder="name@example.com" name="email" value={data.email} onChange={onChangeHandler} required autoComplete="email" />
                <label htmlFor="floatingInput">Email address</label>
              </div>
              <div className="form-floating mb-3">
                <input type="password" className="form-control" id="floatingPassword" placeholder="Password" name="password" value={data.password} onChange={onChangeHandler} required autoComplete="current-password" />
                <label htmlFor="floatingPassword">Password</label>
              </div>
            
              <div className="d-grid">
                <button className="btn btn-outline-primary btn-login text-uppercase" type="submit" disabled={submitting}>{submitting ? 'Signing in...' : 'Sign in'}</button>
                <button className="btn btn-outline-danger btn-login text-uppercase mt-2" type="reset">Reset</button>
                
              </div>
              <div className="mt-4">
                Don't have an account? <Link to="/register">Sign Up</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
    </div>
  )
}

export default Login;
