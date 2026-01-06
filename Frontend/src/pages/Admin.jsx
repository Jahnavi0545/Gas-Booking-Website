// src/pages/Admin.jsx - Admin Dashboard

import { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';

function Admin() {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [dashboardRes, ordersRes, agentsRes] = await Promise.all([
        adminAPI.getDashboard(),
        adminAPI.getAllOrders({ limit: 20 }),
        adminAPI.getAgents(),
      ]);

      setStats(dashboardRes.data);
      setOrders(ordersRes.data.orders);
      setAgents(agentsRes.data.agents);
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to load admin data. Make sure you are logged in as admin.');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (orderId, newStatus) => {
    try {
      await adminAPI.updateOrderStatus(orderId, {
        status: newStatus,
        notes: `Status updated to ${newStatus} by admin`,
      });
      alert('Status updated successfully!');
      fetchData();
    } catch (error) {
      alert('Failed to update status');
    }
  };

  const handleAssignAgent = async (orderId, agentId) => {
    try {
      await adminAPI.assignAgent(orderId, agentId);
      alert('Agent assigned successfully!');
      fetchData();
    } catch (error) {
      alert('Failed to assign agent');
    }
  };

  if (loading) {
    return <div style={styles.loading}>Loading dashboard...</div>;
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>👨‍💼 Admin Dashboard</h1>

      {/* Statistics Cards */}
      <div style={styles.statsGrid}>
        <div style={{...styles.statCard, backgroundColor: '#dbeafe'}}>
          <h3>Total Orders</h3>
          <p style={styles.statNumber}>{stats?.orders?.total_orders || 0}</p>
        </div>
        <div style={{...styles.statCard, backgroundColor: '#fed7aa'}}>
          <h3>Pending</h3>
          <p style={styles.statNumber}>{stats?.orders?.pending_orders || 0}</p>
        </div>
        <div style={{...styles.statCard, backgroundColor: '#d1fae5'}}>
          <h3>Delivered</h3>
          <p style={styles.statNumber}>{stats?.orders?.delivered_orders || 0}</p>
        </div>
        <div style={{...styles.statCard, backgroundColor: '#fce7f3'}}>
          <h3>Revenue</h3>
          <p style={styles.statNumber}>₹{stats?.orders?.total_revenue || 0}</p>
        </div>
      </div>

      {/* Recent Orders */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Recent Orders</h2>
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Order #</th>
                <th style={styles.th}>Customer</th>
                <th style={styles.th}>Product</th>
                <th style={styles.th}>Amount</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} style={styles.tr}>
                  <td style={styles.td}>{order.order_number}</td>
                  <td style={styles.td}>{order.customer_name}</td>
                  <td style={styles.td}>{order.product_name} ({order.product_size})</td>
                  <td style={styles.td}>₹{parseFloat(order.total_amount) + parseFloat(order.delivery_fee)}</td>
                  <td style={styles.td}>
                    <span style={{
                      ...styles.statusBadge,
                      backgroundColor: getStatusColor(order.status),
                    }}>
                      {order.status}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <select
                      onChange={(e) => handleStatusUpdate(order.id, e.target.value)}
                      style={styles.select}
                      defaultValue=""
                    >
                      <option value="" disabled>Update Status</option>
                      <option value="confirmed">Confirm</option>
                      <option value="processing">Processing</option>
                      <option value="out_for_delivery">Out for Delivery</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancel</option>
                    </select>
                    
                    {!order.delivery_agent_id && (
                      <select
                        onChange={(e) => handleAssignAgent(order.id, e.target.value)}
                        style={{...styles.select, marginTop: '0.5rem'}}
                        defaultValue=""
                      >
                        <option value="" disabled>Assign Agent</option>
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name} ({agent.vehicle_type})
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delivery Agents */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Delivery Agents</h2>
        <div style={styles.agentsGrid}>
          {agents.map((agent) => (
            <div key={agent.id} style={styles.agentCard}>
              <h3>{agent.name}</h3>
              <p>📞 {agent.phone}</p>
              <p>🚗 {agent.vehicle_type} - {agent.vehicle_number}</p>
              <p>Status: <strong style={{
                color: agent.status === 'available' ? '#10b981' : '#f59e0b'
              }}>{agent.status}</strong></p>
              <p>Current Orders: {agent.current_orders}/{agent.max_orders}</p>
              <p>⭐ Rating: {agent.rating || 0}/5.0</p>
              <p>Total Deliveries: {agent.total_deliveries}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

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

const styles = {
  container: {
    maxWidth: '1400px',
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
  tableContainer: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    textAlign: 'left',
    padding: '0.75rem',
    backgroundColor: '#f3f4f6',
    fontWeight: 'bold',
    borderBottom: '2px solid #e5e7eb',
  },
  tr: {
    borderBottom: '1px solid #e5e7eb',
  },
  td: {
    padding: '0.75rem',
  },
  statusBadge: {
    padding: '0.25rem 0.75rem',
    borderRadius: '4px',
    color: 'white',
    fontSize: '0.875rem',
    display: 'inline-block',
  },
  select: {
    padding: '0.5rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '0.875rem',
    width: '100%',
  },
  agentsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
    gap: '1rem',
  },
  agentCard: {
    padding: '1rem',
    border: '1px solid #e5e7eb',
    borderRadius: '4px',
  },
};

export default Admin;