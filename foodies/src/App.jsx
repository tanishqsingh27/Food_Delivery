import { useContext } from 'react';
import Menubar from './component/Menubar/Menubar';
import { Navigate, Route,Routes } from 'react-router-dom';
import Home from './pages/Home/Home';
import Contact from './pages/Contact/Contact';
import ExploreFood from './pages/ExploreFood/ExploreFood';
import FoodDetails from './pages/FoodDetails/FoodDetails'; 
import Cart from './pages/Cart/Cart'; 
import PlaceOrder from './pages/PlaceOrder/PlaceOrder';
import Login from './component/Login/Login';
import Register from './component/Register/Register';
import { ToastContainer } from 'react-toastify';
import MyOrders from './pages/MyOrders/MyOrders';
import { StoreContext } from './context/StoreContext';


const App = () => {
  const {token} = useContext(StoreContext);
  return (
    <div>
      <Menubar />
      <ToastContainer />
      
      <Routes>
        <Route path='/' element={<Home />} />
        <Route path='/contact' element={<Contact />} />
        <Route path='/explore' element={<ExploreFood />} />
        <Route path='/food/:id' element={<FoodDetails />} /> 
        <Route path='/cart' element={<Cart />} />
        <Route path='/order' element={token ? <PlaceOrder /> : <Navigate to='/login' replace />} />
        <Route path='/login' element={token ? <Navigate to='/' replace /> : <Login />} />
        <Route path='/register' element={token ? <Navigate to='/' replace /> : <Register />} />
        <Route path='/myorders' element={token ? <MyOrders /> : <Navigate to='/login' replace />} />
        <Route path='*' element={<Navigate to='/' replace />} />
      </Routes>
    </div>
  )
}

export default App;
