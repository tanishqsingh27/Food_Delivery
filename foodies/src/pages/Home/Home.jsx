import React, { useState } from 'react';
import Header from '../../component/Header/Header';
import ExploreMenu from '../../component/ExploreMenu/ExploreMenu';
import FoodDisplay from '../../component/FoodDisplay/FoodDisplay';

const Home = () => {
  const [category, setCategpry] = useState('All');
  return (
    <main className='container'>
      <Header />
      <ExploreMenu category={category} setCategory={setCategpry} />
      <FoodDisplay category={category} searchText={''}/>
    </main>
  )
}

export default Home;