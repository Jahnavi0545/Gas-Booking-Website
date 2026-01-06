// routes/delivery.js - Delivery Agent System

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// Middleware to check if user is delivery agent
const isDeliveryAgent = async (req, res, next) => {
  try {
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );
    
    if (users.length === 0 || users[0].role !== 'delivery_agent') {
      return res.status(403).json({ 
        error: 'Access denied. Delivery agent privileges required.' 
      });
    }
    
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ========================================
// 1. REGISTER AS DELIVERY AGENT
// ========================================
router.post('/register', async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { vehicle_type, vehicle_number, license_number } = req.body;
    
    // Check if user already registered as agent
    const [existing] = await connection.query(
      'SELECT * FROM delivery_agents WHERE user_id = ?',
      [req.user.userId]
    );
    
    if (existing.length > 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Already registered as delivery agent' });
    }
    
    // Update user role
    await connection.query(
      'UPDATE users SET role = ? WHERE id = ?',
      ['delivery_agent', req.user.userId]
    );
    
    // Insert into delivery_agents table
    await connection.query(
      'INSERT INTO delivery_agents (user_id, vehicle_type, vehicle_number, license_number) VALUES (?, ?, ?, ?)',
      [req.user.userId, vehicle_type, vehicle_number, license_number || null]
    );
    
    await connection.commit();
    
    res.status(201).json({ 
      message: 'Registered as delivery agent successfully!' 
    });
    
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
});

// ========================================
// 2. GET MY AGENT PROFILE
// ========================================
router.get('/profile', isDeliveryAgent, async (req, res) => {
  try {
    const [agents] = await db.query(`
      SELECT 
        u.id, u.name, u.email, u.phone,
        da.vehicle_type, da.vehicle_number, da.license_number,
        da.current_orders, da.max_orders, da.status,
        da.rating, da.total_deliveries
      FROM users u
      JOIN delivery_agents da ON u.id = da.user_id
      WHERE u.id = ?
    `, [req.user.userId]);
    
    if (agents.length === 0) {
      return res.status(404).json({ message: 'Agent profile not found' });
    }
    
    res.json({ agent: agents[0] });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 3. UPDATE MY AGENT PROFILE
// ========================================
router.put('/profile', isDeliveryAgent, async (req, res) => {
  try {
    const { vehicle_type, vehicle_number, license_number } = req.body;
    
    await db.query(
      'UPDATE delivery_agents SET vehicle_type = ?, vehicle_number = ?, license_number = ? WHERE user_id = ?',
      [vehicle_type, vehicle_number, license_number, req.user.userId]
    );
    
    res.json({ message: 'Profile updated successfully!' });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 4. GET MY ASSIGNED ORDERS
// ========================================
router.get('/orders', isDeliveryAgent, async (req, res) => {
  try {
    const { status } = req.query;
    
    let sql = `
      SELECT 
        o.*,
        u.name as customer_name, u.phone as customer_phone,
        p.name as product_name, p.size as product_size,
        a.address_line, a.city, a.state, a.pincode, a.landmark
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      JOIN addresses a ON o.address_id = a.id
      WHERE o.delivery_agent_id = ?
    `;
    
    const params = [req.user.userId];
    
    if (status) {
      sql += ' AND o.status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY o.scheduled_date ASC, o.delivery_slot ASC';
    
    const [orders] = await db.query(sql, params);
    
    res.json({
      count: orders.length,
      orders
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 5. GET TODAY'S DELIVERIES
// ========================================
router.get('/orders/today', isDeliveryAgent, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT 
        o.*,
        u.name as customer_name, u.phone as customer_phone,
        p.name as product_name, p.size as product_size,
        a.address_line, a.city, a.state, a.pincode, a.landmark
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      JOIN addresses a ON o.address_id = a.id
      WHERE o.delivery_agent_id = ?
        AND DATE(o.scheduled_date) = CURDATE()
        AND o.status IN ('confirmed', 'processing', 'out_for_delivery')
      ORDER BY o.delivery_slot ASC
    `, [req.user.userId]);
    
    res.json({
      count: orders.length,
      orders
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 6. GET SINGLE ORDER DETAILS
// ========================================
router.get('/orders/:id', isDeliveryAgent, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT 
        o.*,
        u.name as customer_name, u.phone as customer_phone, u.email as customer_email,
        p.name as product_name, p.size as product_size, p.description,
        a.address_line, a.city, a.state, a.pincode, a.landmark, a.address_type
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      JOIN addresses a ON o.address_id = a.id
      WHERE o.id = ? AND o.delivery_agent_id = ?
    `, [req.params.id, req.user.userId]);
    
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found or not assigned to you' });
    }
    
    // Get tracking
    const [tracking] = await db.query(
      'SELECT * FROM order_tracking WHERE order_id = ? ORDER BY created_at ASC',
      [req.params.id]
    );
    
    res.json({
      order: orders[0],
      tracking
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 7. UPDATE ORDER STATUS (Agent)
// ========================================
router.put('/orders/:id/status', isDeliveryAgent, async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { status, notes, location } = req.body;
    
    // Verify order is assigned to this agent
    const [orders] = await connection.query(
      'SELECT * FROM orders WHERE id = ? AND delivery_agent_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found or not assigned to you' });
    }
    
    // Valid statuses for delivery agent
    const validStatuses = ['out_for_delivery', 'delivered'];
    if (!validStatuses.includes(status)) {
      await connection.rollback();
      return res.status(400).json({ 
        message: 'Invalid status. Allowed: out_for_delivery, delivered' 
      });
    }
    
    // Update order
    await connection.query(
      'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, req.params.id]
    );
    
    // Add tracking
    await connection.query(
      'INSERT INTO order_tracking (order_id, status, notes, location, updated_by) VALUES (?, ?, ?, ?, ?)',
      [req.params.id, status, notes || `Status updated to ${status}`, location || null, req.user.userId]
    );
    
    // If delivered, update agent stats
    if (status === 'delivered') {
      await connection.query(
        'UPDATE delivery_agents SET total_deliveries = total_deliveries + 1, current_orders = current_orders - 1 WHERE user_id = ?',
        [req.user.userId]
      );
    }
    
    await connection.commit();
    
    res.json({ message: 'Order status updated successfully!' });
    
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
});

// ========================================
// 8. MARK ORDER AS OUT FOR DELIVERY
// ========================================
router.put('/orders/:id/start-delivery', isDeliveryAgent, async (req, res) => {
  try {
    const { location } = req.body;
    
    // Update order status
    await db.query(
      'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ? AND delivery_agent_id = ?',
      ['out_for_delivery', req.params.id, req.user.userId]
    );
    
    // Add tracking
    await db.query(
      'INSERT INTO order_tracking (order_id, status, notes, location, updated_by) VALUES (?, ?, ?, ?, ?)',
      [req.params.id, 'out_for_delivery', 'Delivery started', location || null, req.user.userId]
    );
    
    res.json({ message: 'Delivery started!' });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 9. MARK ORDER AS DELIVERED
// ========================================
router.put('/orders/:id/deliver', isDeliveryAgent, async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { location, notes } = req.body;
    
    // Verify order
    const [orders] = await connection.query(
      'SELECT * FROM orders WHERE id = ? AND delivery_agent_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Update order
    await connection.query(
      'UPDATE orders SET status = ?, payment_status = ?, updated_at = NOW() WHERE id = ?',
      ['delivered', orders[0].payment_method === 'cod' ? 'completed' : orders[0].payment_status, req.params.id]
    );
    
    // Add tracking
    await connection.query(
      'INSERT INTO order_tracking (order_id, status, notes, location, updated_by) VALUES (?, ?, ?, ?, ?)',
      [req.params.id, 'delivered', notes || 'Order delivered successfully', location || null, req.user.userId]
    );
    
    // Update agent stats
    await connection.query(
      'UPDATE delivery_agents SET total_deliveries = total_deliveries + 1, current_orders = current_orders - 1 WHERE user_id = ?',
      [req.user.userId]
    );
    
    await connection.commit();
    
    res.json({ message: 'Order marked as delivered!' });
    
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
});

// ========================================
// 10. UPDATE MY STATUS (Available/Busy/Offline)
// ========================================
router.put('/status', isDeliveryAgent, async (req, res) => {
  try {
    const { status } = req.body;
    
    const validStatuses = ['available', 'busy', 'offline'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    await db.query(
      'UPDATE delivery_agents SET status = ? WHERE user_id = ?',
      [status, req.user.userId]
    );
    
    res.json({ message: 'Status updated successfully!' });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 11. GET MY DELIVERY STATISTICS
// ========================================
router.get('/stats', isDeliveryAgent, async (req, res) => {
  try {
    const [stats] = await db.query(`
      SELECT 
        COUNT(*) as total_deliveries,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'out_for_delivery' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN DATE(updated_at) = CURDATE() AND status = 'delivered' THEN 1 ELSE 0 END) as today_deliveries
      FROM orders
      WHERE delivery_agent_id = ?
    `, [req.user.userId]);
    
    const [agentInfo] = await db.query(
      'SELECT rating, total_deliveries FROM delivery_agents WHERE user_id = ?',
      [req.user.userId]
    );
    
    res.json({
      ...stats[0],
      rating: agentInfo[0]?.rating || 0,
      lifetime_deliveries: agentInfo[0]?.total_deliveries || 0
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
