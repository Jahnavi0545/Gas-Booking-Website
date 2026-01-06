// src/pages/DeliveryAgent.jsx - Delivery Agent Dashboard

import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:5000/api/delivery';

function DeliveryAgent() {
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [todayOrders, setTodayOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);
  
  const [registrationData, setRegistrationData] = useState({
    vehicle_type: 'bike',
    vehicle_number: '',
    license_number: '',
  });

  useEffect(() => {
    checkRegistration();
  }, []);

  const checkRegistration = async () => {
    const token = localStorage.getItem('token');
    try {
      // Check if already registered as agent
      const response = await axios.get(`${API_URL}/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setProfile(response.data.agent);
      setIsRegistered(true);
      fetchData();
    } catch (error) {
      // Not registered yet
      setIsRegistered(false);
      setLoading(false);
    }
  };

  const fetchData = async () => {
    const token = localStorage.getItem('token');
    try {
      const [ordersRes, todayRes, statsRes] = await Promise.all([
        axios.get(`${API_URL}/orders`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}/orders/today`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}/stats`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
      ]);

      setOrders(ordersRes.data.orders);
      setTodayOrders(todayRes.data.orders);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    
    try {
      await axios.post(`${API_URL}/register`, registrationData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      alert('Registered as delivery agent successfully! Please logout and login again.');
      window.location.reload();
    } catch (error) {
      alert(error.response?.data?.message || 'Registration failed');
    }
  };

  const handleStartDelivery = async (orderId) => {
    const token = localStorage.getItem('token');
    try {
      await axios.put(`${API_URL}/orders/${orderId}/start-delivery`, 
        { location: 'Starting delivery' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Delivery started!');
      fetchData();
    } catch (error) {
      alert('Failed to start delivery');
    }
  };

  const handleMarkDelivered = async (orderId) => {
    if (!confirm('Mark this order as delivered?')) return;
    
    const token = localStorage.getItem('token');
    try {
      await axios.put(`${API_URL}/orders/${orderId}/deliver`,
        { location: 'Delivered', notes: 'Successfully delivered' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Order marked as delivered!');
      fetchData();
    } catch (error) {
      alert('Failed to mark as delivered');
    }
  };

  // Registration Form
  if (!isRegistered) {
    return (
      <div style={styles.container}>
        <div style={styles.registrationCard}>
          <h1>🚚 Register as Delivery Agent</h1>
          <p style={{color: '#6b7280', marginBottom: '2rem'}}>
            Fill in your vehicle details to start delivering orders
          </p>

          <form onSubmit={handleRegister} style={styles.form}>
            <div style={styles.formGroup}>
              <label>Vehicle Type:*</label>
              <select
                value={registrationData.vehicle_type}
                onChange={(e) => setRegistrationData({
                  ...registrationData,
                  vehicle_type: e.target.value
                })}
                style={styles.input}
                required
              >
                <option value="bike">Bike</option>
                <option value="van">Van</option>
                <option value="truck">Truck</option>
              </select>
            </div>

            <div style={styles.formGroup}>
              <label>Vehicle Number:*</label>
              <input
                type="text"
                placeholder="KA01AB1234"
                value={registrationData.vehicle_number}
                onChange={(e) => setRegistrationData({
                  ...registrationData,
                  vehicle_number: e.target.value
                })}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label>License Number:</label>
              <input
                type="text"
                placeholder="KA1234567890"
                value={registrationData.license_number}
                onChange={(e) => setRegistrationData({
                  ...registrationData,
                  license_number: e.target.value
                })}
                style={styles.input}
              />
            </div>

            <button type="submit" style={styles.submitBtn}>
              Register as Delivery Agent
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div style={styles.loading}>Loading...</div>;
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>🚚 Delivery Dashboard</h1>

      {/* Stats */}
      <div style={styles.statsGrid}>
        <div style={{...styles.statCard, backgroundColor: '#dbeafe'}}>
          <h3>Total Deliveries</h3>
          <p style={styles.statNumber}>{stats?.lifetime_deliveries || 0}</p>
        </div>
        <div style={{...styles.statCard, backgroundColor: '#fed7aa'}}>
          <h3>Today's Deliveries</h3>
          <p style={styles.statNumber}>{stats?.today_deliveries || 0}</p>
        </div>
        <div style={{...styles.statCard, backgroundColor: '#fef3c7'}}>
          <h3>In Progress</h3>
          <p style={styles.statNumber}>{stats?.in_progress || 0}</p>
        </div>
        <div style={{...styles.statCard, backgroundColor: '#d1fae5'}}>
          <h3>Rating</h3>
          <p style={styles.statNumber}>⭐ {stats?.rating || 0}/5</p>
        </div>
      </div>

      {/* Today's Deliveries */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>📅 Today's Deliveries</h2>
        {todayOrders.length === 0 ? (
          <p style={{color: '#6b7280'}}>No deliveries scheduled for today</p>
        ) : (
          <div style={styles.ordersList}>
            {todayOrders.map((order) => (
              <div key={order.id} style={styles.orderCard}>
                <div style={styles.orderHeader}>
                  <div>
                    <h3>Order #{order.order_number}</h3>
                    <p style={{color: '#6b7280', fontSize: '0.875rem'}}>
                      {order.delivery_slot} slot
                    </p>
                  </div>
                  <div style={{
                    ...styles.statusBadge,
                    backgroundColor: getStatusColor(order.status)
                  }}>
                    {order.status}
                  </div>
                </div>

                <div style={styles.orderDetails}>
                  <p><strong>Customer:</strong> {order.customer_name}</p>
                  <p><strong>Phone:</strong> {order.customer_phone}</p>
                  <p><strong>Product:</strong> {order.product_name} ({order.product_size})</p>
                  <p><strong>Address:</strong> {order.address_line}</p>
                  <p><strong>Location:</strong> {order.city}, {order.pincode}</p>
                  {order.landmark && <p><strong>Landmark:</strong> {order.landmark}</p>}
                </div>

                <div style={styles.orderActions}>
                  {order.status === 'confirmed' && (
                    <button
                      onClick={() => handleStartDelivery(order.id)}
                      style={styles.startBtn}
                    >
                      🚀 Start Delivery
                    </button>
                  )}
                  {order.status === 'out_for_delivery' && (
                    <button
                      onClick={() => handleMarkDelivered(order.id)}
                      style={styles.deliveredBtn}
                    >
                      ✅ Mark as Delivered
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Assigned Orders */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>📦 All My Orders ({orders.length})</h2>
        <div style={styles.ordersList}>
          {orders.slice(0, 10).map((order) => (
            <div key={order.id} style={styles.orderCard}>
              <div style={styles.orderHeader}>
                <div>
                  <h3>Order #{order.order_number}</h3>
                  <p style={{color: '#6b7280', fontSize: '0.875rem'}}>
                    {new Date(order.scheduled_date).toLocaleDateString()}
                  </p>
                </div>
                <div style={{
                  ...styles.statusBadge,
                  backgroundColor: getStatusColor(order.status)
                }}>
                  {order.status}
                </div>
              </div>
              <p><strong>Customer:</strong> {order.customer_name}</p>
              <p><strong>Product:</strong> {order.product_name}</p>
              <p><strong>Location:</strong> {order.city}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const getStatusColor = (status) => {
  const colors = {
    confirmed: '#3b82f6',
    out_for_delivery: '#f59e0b',
    delivered: '#10b981',
  };
  return colors[status] || '#6b7280';
};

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
  loading: {
    textAlign: 'center',
    padding: '3rem',
    fontSize: '1.25rem',
  },
  registrationCard: {
    backgroundColor: 'white',
    padding: '3rem',
    borderRadius: '8px',
    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
    maxWidth: '500px',
    margin: '3rem auto',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  input: {
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '1rem',
  },
  submitBtn: {
    padding: '0.75rem',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: 'bold',
    marginTop: '1rem',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1.5rem',
    marginBottom: '2rem',
  },
  statCard: {
    padding: '1.5rem',
    borderRadius: '8px',
    textAlign: 'center',
  },
  statNumber: {
    fontSize: '2rem',
    fontWeight: 'bold',
    marginTop: '0.5rem',
  },
  section: {
    backgroundColor: 'white',
    padding: '1.5rem',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    marginBottom: '2rem',
  },
  sectionTitle: {
    fontSize: '1.5rem',
    marginBottom: '1rem',
    color: '#1f2937',
  },
  ordersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  orderCard: {
    padding: '1rem',
    border: '1px solid #e5e7eb',
    borderRadius: '4px',
  },
  orderHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
    paddingBottom: '0.5rem',
    borderBottom: '1px solid #e5e7eb',
  },
  statusBadge: {
    padding: '0.25rem 0.75rem',
    borderRadius: '4px',
    color: 'white',
    fontSize: '0.875rem',
  },
  orderDetails: {
    marginBottom: '1rem',
  },
  orderActions: {
    display: 'flex',
    gap: '0.75rem',
  },
  startBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#f59e0b',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  deliveredBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
};

export default DeliveryAgent;