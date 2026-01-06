// src/pages/Orders.jsx - My Orders Page

import { useState, useEffect } from 'react';
import { ordersAPI, paymentAPI } from '../services/api';

function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [tracking, setTracking] = useState([]);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await ordersAPI.getAll();
      setOrders(response.data.orders);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTrack = async (orderId) => {
    try {
      const response = await ordersAPI.track(orderId);
      setSelectedOrder(response.data.order);
      setTracking(response.data.tracking);
    } catch (error) {
      alert('Failed to load tracking');
    }
  };

  const handleCancel = async (orderId) => {
    if (!confirm('Are you sure you want to cancel this order?')) return;

    try {
      await ordersAPI.cancel(orderId, 'Changed my mind');
      alert('Order cancelled successfully');
      fetchOrders();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to cancel order');
    }
  };

  const handlePayment = async (orderId) => {
    try {
      // Simulate payment
      await paymentAPI.simulateSuccess(orderId);
      alert('Payment successful!');
      fetchOrders();
    } catch (error) {
      alert('Payment failed');
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: '#f59e0b',
      confirmed: '#3b82f6',
      processing: '#8b5cf6',
      out_for_delivery: '#06b6d4',
      delivered: '#10b981',
      cancelled: '#ef4444',
    };
    return colors[status] || '#6b7280';
  };

  if (loading) {
    return <div style={styles.loading}>Loading orders...</div>;
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>📦 My Orders</h1>

      {orders.length === 0 ? (
        <div style={styles.empty}>
          <p>No orders yet. Start shopping!</p>
        </div>
      ) : (
        <div style={styles.ordersList}>
          {orders.map((order) => (
            <div key={order.id} style={styles.orderCard}>
              <div style={styles.orderHeader}>
                <div>
                  <h3>Order #{order.order_number}</h3>
                  <p style={styles.orderDate}>
                    {new Date(order.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div 
                  style={{
                    ...styles.statusBadge,
                    backgroundColor: getStatusColor(order.status),
                  }}
                >
                  {order.status.replace('_', ' ').toUpperCase()}
                </div>
              </div>

              <div style={styles.orderDetails}>
                <p><strong>Product:</strong> {order.product_name} ({order.product_size})</p>
                <p><strong>Quantity:</strong> {order.quantity}</p>
                <p><strong>Amount:</strong> ₹{parseFloat(order.total_amount) + parseFloat(order.delivery_fee)}</p>
                <p><strong>Delivery:</strong> {order.scheduled_date} ({order.delivery_slot})</p>
                <p><strong>Location:</strong> {order.city}, {order.state}</p>
                <p>
                  <strong>Payment:</strong> {order.payment_method.toUpperCase()} 
                  {' - '}
                  <span style={{
                    color: order.payment_status === 'completed' ? '#10b981' : '#f59e0b'
                  }}>
                    {order.payment_status.toUpperCase()}
                  </span>
                </p>
              </div>

              <div style={styles.orderActions}>
                <button 
                  onClick={() => handleTrack(order.id)}
                  style={styles.trackBtn}
                >
                  Track Order
                </button>

                {order.payment_method === 'online' && order.payment_status === 'pending' && (
                  <button 
                    onClick={() => handlePayment(order.id)}
                    style={styles.payBtn}
                  >
                    Pay Now
                  </button>
                )}

                {(order.status === 'pending' || order.status === 'confirmed') && (
                  <button 
                    onClick={() => handleCancel(order.id)}
                    style={styles.cancelBtn}
                  >
                    Cancel Order
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tracking Modal */}
      {selectedOrder && (
        <div style={styles.modal} onClick={() => setSelectedOrder(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>Track Order #{selectedOrder.order_number}</h2>
            
            <div style={styles.trackingInfo}>
              <p><strong>Current Status:</strong> {selectedOrder.status}</p>
              <p><strong>Delivery Date:</strong> {selectedOrder.scheduled_date}</p>
              <p><strong>Time Slot:</strong> {selectedOrder.delivery_slot}</p>
            </div>

            <h3 style={styles.trackingTitle}>Order Timeline:</h3>
            <div style={styles.timeline}>
              {tracking.map((item, index) => (
                <div key={index} style={styles.timelineItem}>
                  <div style={styles.timelineDot}></div>
                  <div style={styles.timelineContent}>
                    <p style={styles.timelineStatus}>{item.status}</p>
                    <p style={styles.timelineNotes}>{item.notes}</p>
                    <p style={styles.timelineDate}>
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <button 
              onClick={() => setSelectedOrder(null)}
              style={styles.closeBtn}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '1000px',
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
  empty: {
    textAlign: 'center',
    padding: '3rem',
    backgroundColor: 'white',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  ordersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  orderCard: {
    backgroundColor: 'white',
    padding: '1.5rem',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  orderHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid #e5e7eb',
  },
  orderDate: {
    color: '#6b7280',
    fontSize: '0.875rem',
    marginTop: '0.25rem',
  },
  statusBadge: {
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    color: 'white',
    fontSize: '0.875rem',
    fontWeight: 'bold',
  },
  orderDetails: {
    marginBottom: '1rem',
  },
  orderActions: {
    display: 'flex',
    gap: '1rem',
    marginTop: '1rem',
  },
  trackBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#3b82f6',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  payBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  cancelBtn: {
    padding: '0.5rem 1rem',
    backgroundColor: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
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
    maxWidth: '600px',
    width: '90%',
    maxHeight: '90vh',
    overflow: 'auto',
  },
  trackingInfo: {
    backgroundColor: '#f3f4f6',
    padding: '1rem',
    borderRadius: '4px',
    marginBottom: '1.5rem',
  },
  trackingTitle: {
    marginBottom: '1rem',
    color: '#1f2937',
  },
  timeline: {
    position: 'relative',
    paddingLeft: '2rem',
  },
  timelineItem: {
    position: 'relative',
    paddingBottom: '1.5rem',
  },
  timelineDot: {
    position: 'absolute',
    left: '-2rem',
    top: '0.5rem',
    width: '12px',
    height: '12px',
    backgroundColor: '#3b82f6',
    borderRadius: '50%',
  },
  timelineContent: {
    paddingLeft: '1rem',
    borderLeft: '2px solid #e5e7eb',
  },
  timelineStatus: {
    fontWeight: 'bold',
    color: '#1f2937',
    textTransform: 'capitalize',
  },
  timelineNotes: {
    color: '#6b7280',
    marginTop: '0.25rem',
  },
  timelineDate: {
    color: '#9ca3af',
    fontSize: '0.875rem',
    marginTop: '0.25rem',
  },
  closeBtn: {
    width: '100%',
    padding: '0.75rem',
    backgroundColor: '#6b7280',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    marginTop: '1.5rem',
  },
};

export default Orders;