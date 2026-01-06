// src/pages/Home.jsx - Browse Products & Place Order

import { useState, useEffect } from 'react';
import { productsAPI, addressesAPI, ordersAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';

function Home() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showOrderForm, setShowOrderForm] = useState(false);

  const [orderData, setOrderData] = useState({
    addressId: '',
    quantity: 1,
    deliverySlot: 'morning',
    scheduledDate: '',
    paymentMethod: 'cod',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [productsRes, addressesRes] = await Promise.all([
        productsAPI.getAll(),
        addressesAPI.getAll(),
      ]);
      setProducts(productsRes.data.products);
      setAddresses(addressesRes.data.addresses);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOrderClick = (product) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    setSelectedProduct(product);
    setShowOrderForm(true);
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const response = await ordersAPI.create({
        product_id: selectedProduct.id,
        address_id: orderData.addressId,
        quantity: orderData.quantity,
        delivery_slot: orderData.deliverySlot,
        scheduled_date: orderData.scheduledDate,
        payment_method: orderData.paymentMethod,
      });

      alert('Order placed successfully!');
      setShowOrderForm(false);
      navigate('/orders');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to place order');
    }
  };

  if (loading) {
    return <div style={styles.loading}>Loading...</div>;
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>🔥 Available Gas Cylinders</h1>

      <div style={styles.grid}>
        {products.map((product) => (
          <div key={product.id} style={styles.card}>
            <h3 style={styles.productName}>{product.name}</h3>
            <p style={styles.productSize}>Size: {product.size}</p>
            <p style={styles.productCategory}>{product.category_name}</p>
            <p style={styles.productPrice}>₹{product.price}</p>
            <p style={styles.productStock}>
              Stock: {product.stock} units
            </p>
            
            {product.stock > 0 ? (
              <button 
                onClick={() => handleOrderClick(product)}
                style={styles.orderBtn}
              >
                Order Now
              </button>
            ) : (
              <button style={styles.outOfStockBtn} disabled>
                Out of Stock
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Order Form Modal */}
      {showOrderForm && (
        <div style={styles.modal}>
          <div style={styles.modalContent}>
            <h2>Place Order - {selectedProduct.name}</h2>
            
            <form onSubmit={handleOrderSubmit} style={styles.form}>
              <div style={styles.formGroup}>
                <label>Delivery Address:</label>
                <select
                  value={orderData.addressId}
                  onChange={(e) => setOrderData({...orderData, addressId: e.target.value})}
                  required
                  style={styles.input}
                >
                  <option value="">Select Address</option>
                  {addresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.address_line}, {addr.city}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.formGroup}>
                <label>Quantity:</label>
                <input
                  type="number"
                  min="1"
                  max={selectedProduct.stock}
                  value={orderData.quantity}
                  onChange={(e) => setOrderData({...orderData, quantity: e.target.value})}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label>Delivery Date:</label>
                <input
                  type="date"
                  value={orderData.scheduledDate}
                  onChange={(e) => setOrderData({...orderData, scheduledDate: e.target.value})}
                  min={new Date().toISOString().split('T')[0]}
                  required
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label>Delivery Slot:</label>
                <select
                  value={orderData.deliverySlot}
                  onChange={(e) => setOrderData({...orderData, deliverySlot: e.target.value})}
                  style={styles.input}
                >
                  <option value="morning">Morning (6 AM - 12 PM)</option>
                  <option value="afternoon">Afternoon (12 PM - 5 PM)</option>
                  <option value="evening">Evening (5 PM - 9 PM)</option>
                </select>
              </div>

              <div style={styles.formGroup}>
                <label>Payment Method:</label>
                <select
                  value={orderData.paymentMethod}
                  onChange={(e) => setOrderData({...orderData, paymentMethod: e.target.value})}
                  style={styles.input}
                >
                  <option value="cod">Cash on Delivery</option>
                  <option value="online">Online Payment</option>
                </select>
              </div>

              <div style={styles.buttonGroup}>
                <button type="submit" style={styles.submitBtn}>
                  Place Order
                </button>
                <button 
                  type="button"
                  onClick={() => setShowOrderForm(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '2rem',
  },
  title: {
    fontSize: '2rem',
    marginBottom: '2rem',
    color: '#1f2937',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '1.5rem',
  },
  card: {
    backgroundColor: 'white',
    padding: '1.5rem',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  productName: {
    fontSize: '1.25rem',
    marginBottom: '0.5rem',
    color: '#1f2937',
  },
  productSize: {
    color: '#6b7280',
    marginBottom: '0.25rem',
  },
  productCategory: {
    color: '#2563eb',
    marginBottom: '0.5rem',
    fontWeight: 'bold',
  },
  productPrice: {
    fontSize: '1.5rem',
    color: '#059669',
    fontWeight: 'bold',
    marginBottom: '0.5rem',
  },
  productStock: {
    color: '#6b7280',
    marginBottom: '1rem',
  },
  orderBtn: {
    width: '100%',
    padding: '0.75rem',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: 'bold',
  },
  outOfStockBtn: {
    width: '100%',
    padding: '0.75rem',
    backgroundColor: '#9ca3af',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'not-allowed',
  },
  modal: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '8px',
    maxWidth: '500px',
    width: '90%',
    maxHeight: '90vh',
    overflow: 'auto',
  },
  form: {
    marginTop: '1rem',
  },
  formGroup: {
    marginBottom: '1rem',
  },
  input: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    marginTop: '0.25rem',
  },
  buttonGroup: {
    display: 'flex',
    gap: '1rem',
    marginTop: '1.5rem',
  },
  submitBtn: {
    flex: 1,
    padding: '0.75rem',
    backgroundColor: '#059669',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
  cancelBtn: {
    flex: 1,
    padding: '0.75rem',
    backgroundColor: '#dc2626',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  loading: {
    textAlign: 'center',
    padding: '3rem',
    fontSize: '1.25rem',
  },
};

export default Home;