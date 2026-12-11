import { useEffect, useRef, useState } from 'react';
import { assets } from '../../assets/assets';
import { toast } from 'react-toastify';
import { addFood } from '../../services/foodService';
import { getErrorMessage } from '../../services/apiClient';

const emptyFood = { name: '', description: '', price: '', category: 'Biryani' };
const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const AddFood = () => {
  const [image, setImage] = useState(null);
  const [data, setData] = useState(emptyFood);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);

  useEffect(() => () => {
    if (image) URL.revokeObjectURL(image.preview);
  }, [image]);

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData(previous => ({ ...previous, [name]: value }));
  };

  const onImageChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!imageTypes.includes(file.type)) {
      toast.error('Please select a JPEG, PNG, WebP, or GIF image.');
      event.target.value = '';
      return;
    }
    setImage({ file, preview: URL.createObjectURL(file) });
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!image) {
      toast.error('Please select an image.');
      return;
    }
    const food = { ...data, name: data.name.trim(), description: data.description.trim(), price: Number(data.price) };
    if (!food.name || !food.description || !Number.isFinite(food.price) || food.price <= 0) {
      toast.error('Enter a name, description, and price greater than zero.');
      return;
    }
    setSaving(true);
    try {
      await addFood(food, image.file);
      toast.success('Food added successfully.');
      setData(emptyFood);
      setImage(null);
      if (fileInput.current) fileInput.current.value = '';
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to add food. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-2 mt-2">
      <div className="row">
        <div className="card col-md-8 col-lg-6">
          <div className="card-body">
            <h2 className="mb-4">Add Food</h2>
            <form onSubmit={onSubmitHandler}>
              <fieldset disabled={saving}>
                <div className="mb-3">
                  <label htmlFor="image" className="form-label">
                    <img src={image ? image.preview : assets.upload} alt="Choose food image" width={98} />
                  </label>
                  <input ref={fileInput} type="file" className="form-control" id="image" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onImageChange} />
                </div>
                <div className="mb-3">
                  <label htmlFor="name" className="form-label">Name</label>
                  <input type="text" placeholder="Chicken Biryani" className="form-control" id="name" required name="name" onChange={onChangeHandler} value={data.name} />
                </div>
                <div className="mb-3">
                  <label htmlFor="description" className="form-label">Description</label>
                  <textarea className="form-control" placeholder="Write content here..." id="description" rows="5" required name="description" onChange={onChangeHandler} value={data.description} />
                </div>
                <div className="mb-3">
                  <label htmlFor="category" className="form-label">Category</label>
                  <select name="category" id="category" className="form-control" onChange={onChangeHandler} value={data.category}>
                    {['Biryani', 'Cake', 'Burger', 'Pizza', 'Rolls', 'Salad', 'Ice cream'].map(category => <option key={category} value={category}>{category}</option>)}
                  </select>
                </div>
                <div className="mb-3">
                  <label htmlFor="price" className="form-label">Price (₹)</label>
                  <input type="number" name="price" id="price" placeholder="200" required min="0.01" step="0.01" className="form-control" onChange={onChangeHandler} value={data.price} />
                </div>
                <button type="submit" className="btn btn-primary">{saving ? 'Saving...' : 'Save'}</button>
              </fieldset>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddFood;
