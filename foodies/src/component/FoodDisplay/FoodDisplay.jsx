import { useContext } from 'react';
import { StoreContext } from '../../context/StoreContext';
import FoodItem from '../FoodItem/FoodItem';

const FoodDisplay = ({category, searchText}) => {

  const{foodList, foodsLoading, foodError} = useContext(StoreContext);
  if (foodsLoading) return <p className="container py-4" role="status">Loading menu...</p>;
  if (foodError) return <p className="container alert alert-danger" role="alert">{foodError}</p>;
  const filteredFoods=foodList.filter(food=>(
    (category==='All' || food.category===category) && 
    food.name.toLowerCase().includes(searchText.toLowerCase())
  ));
  return (
    <div className="container">
      <div className="row">
        {filteredFoods.length>0?(
          filteredFoods.map((food)=>(
            <FoodItem key={food.id}
              name={food.name}
              description={food.description}
              id={food.id}
              imageUrl={food.imageUrl}
              price={food.price}
            />
          ))
        ):(
          <div className="text-center mt-4">
            <h4>No food found.</h4>
          </div>
        )}
      </div>
    </div>
  )
}

export default FoodDisplay;
