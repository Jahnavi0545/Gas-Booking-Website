const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/adminMiddleware');

// All routes require authentication + admin role
router.use(authMiddleware, adminMiddleware);

// ========================================
// 1. DASHBOARD STATISTICS
// ========================================
router.get('/dashboard', async (req, res) => {
  try {
    // Total orders
    const [orderStats] = await db.query(`
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_orders,
        SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing_orders,
        SUM(CASE WHEN status = 'out_for_delivery' THEN 1 ELSE 0 END) as out_for_delivery,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered_orders,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        SUM(CASE WHEN payment_status = 'completed' THEN total_amount + delivery_fee ELSE 0 END) as total_revenue,
        SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) as today_orders
      FROM orders
    `);
    
    // Total users
    const [userStats] = await db.query(`
      SELECT 
        COUNT(*) as total_users,
        SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) as total_customers,
        SUM(CASE WHEN role = 'delivery_agent' THEN 1 ELSE 0 END) as total_agents,
        SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) as new_users_today
      FROM users
    `);
    
    // Total products
    const [productStats] = await db.query(`
      SELECT 
        COUNT(*) as total_products,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_products,
        SUM(CASE WHEN stock < min_stock THEN 1 ELSE 0 END) as low_stock_products
      FROM products
    `);
    
    // Recent orders
    const [recentOrders] = await db.query(`
      SELECT 
        o.id, o.order_number, o.total_amount, o.status, o.created_at,
        u.name as customer_name,
        p.name as product_name, p.size
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      ORDER BY o.created_at DESC
      LIMIT 10
    `);
    
    // Low stock products
    const [lowStock] = await db.query(`
      SELECT id, name, size, stock, min_stock
      FROM products
      WHERE stock < min_stock AND is_active = 1
      ORDER BY stock ASC
      LIMIT 10
    `);
    
    res.json({
      orders: orderStats[0],
      users: userStats[0],
      products: productStats[0],
      recentOrders,
      lowStockProducts: lowStock
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 2. GET ALL ORDERS (With Filters)
// ========================================
router.get('/orders', async (req, res) => {
  try {
    const { status, payment_status, from_date, to_date, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        o.*,
        u.name as customer_name, u.phone as customer_phone, u.email as customer_email,
        p.name as product_name, p.size as product_size,
        c.name as category_name,
        a.city, a.state, a.pincode,
        da.name as agent_name, da.phone as agent_phone
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      JOIN categories c ON p.category_id = c.id
      JOIN addresses a ON o.address_id = a.id
      LEFT JOIN users da ON o.delivery_agent_id = da.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (status) {
      sql += ' AND o.status = ?';
      params.push(status);
    }
    
    if (payment_status) {
      sql += ' AND o.payment_status = ?';
      params.push(payment_status);
    }
    
    if (from_date) {
      sql += ' AND DATE(o.created_at) >= ?';
      params.push(from_date);
    }
    
    if (to_date) {
      sql += ' AND DATE(o.created_at) <= ?';
      params.push(to_date);
    }
    
    sql += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [orders] = await db.query(sql, params);
    
    // Get total count
    let countSql = 'SELECT COUNT(*) as total FROM orders WHERE 1=1';
    const countParams = [];
    
    if (status) {
      countSql += ' AND status = ?';
      countParams.push(status);
    }
    
    const [countResult] = await db.query(countSql, countParams);
    
    res.json({
      total: countResult[0].total,
      count: orders.length,
      orders
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 3. GET SINGLE ORDER (Admin View)
// ========================================
router.get('/orders/:id', async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT 
        o.*,
        u.name as customer_name, u.phone as customer_phone, u.email as customer_email,
        p.name as product_name, p.size as product_size, p.price,
        c.name as category_name,
        a.*,
        da.name as agent_name, da.phone as agent_phone
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      JOIN categories c ON p.category_id = c.id
      JOIN addresses a ON o.address_id = a.id
      LEFT JOIN users da ON o.delivery_agent_id = da.id
      WHERE o.id = ?
    `, [req.params.id]);
    
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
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
// 4. UPDATE ORDER STATUS
// ========================================
router.put('/orders/:id/status', async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { status, notes } = req.body;
    
    // Validate status
    const validStatuses = ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      await connection.rollback();
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    // Update order
    const [result] = await connection.query(
      'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, req.params.id]
    );
    
    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Add tracking
    await connection.query(
      'INSERT INTO order_tracking (order_id, status, notes, updated_by) VALUES (?, ?, ?, ?)',
      [req.params.id, status, notes || `Status updated to ${status}`, req.user.userId]
    );
    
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
// 5. ASSIGN DELIVERY AGENT
// ========================================
router.put('/orders/:id/assign-agent', async (req, res) => {
  try {
    const { agent_id } = req.body;
    
    // Verify agent exists and is a delivery agent
    const [agents] = await db.query(
      'SELECT * FROM users WHERE id = ? AND role = ?',
      [agent_id, 'delivery_agent']
    );
    
    if (agents.length === 0) {
      return res.status(404).json({ message: 'Delivery agent not found' });
    }
    
    // Update order
    const [result] = await db.query(
      'UPDATE orders SET delivery_agent_id = ?, updated_at = NOW() WHERE id = ?',
      [agent_id, req.params.id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Add tracking
    await db.query(
      'INSERT INTO order_tracking (order_id, status, notes, updated_by) VALUES (?, ?, ?, ?)',
      [req.params.id, 'confirmed', `Assigned to ${agents[0].name}`, req.user.userId]
    );
    
    res.json({ message: 'Delivery agent assigned successfully!' });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 6. GET ALL USERS
// ========================================
router.get('/users', async (req, res) => {
  try {
    const { role, limit = 50, offset = 0 } = req.query;
    
    let sql = 'SELECT id, name, email, phone, role, is_active, created_at FROM users WHERE 1=1';
    const params = [];
    
    if (role) {
      sql += ' AND role = ?';
      params.push(role);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [users] = await db.query(sql, params);
    
    res.json({
      count: users.length,
      users
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 7. GET ALL DELIVERY AGENTS
// ========================================
router.get('/agents', async (req, res) => {
  try {
    const [agents] = await db.query(`
      SELECT 
        u.id, u.name, u.phone, u.email,
        da.vehicle_type, da.vehicle_number, da.status,
        da.current_orders, da.max_orders, da.rating, da.total_deliveries
      FROM users u
      JOIN delivery_agents da ON u.id = da.user_id
      WHERE u.role = 'delivery_agent'
      ORDER BY da.status, u.name
    `);
    
    res.json({
      count: agents.length,
      agents
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 8. UPDATE USER STATUS
// ========================================
router.put('/users/:id/status', async (req, res) => {
  try {
    const { is_active } = req.body;
    
    const [result] = await db.query(
      'UPDATE users SET is_active = ? WHERE id = ?',
      [is_active, req.params.id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ message: 'User status updated successfully!' });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 9. GET REVENUE REPORT
// ========================================
router.get('/reports/revenue', async (req, res) => {
  try {
    const { from_date, to_date } = req.query;
    
    let sql = `
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as total_orders,
        SUM(CASE WHEN payment_status = 'completed' THEN total_amount + delivery_fee ELSE 0 END) as revenue,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as completed_orders
      FROM orders
      WHERE 1=1
    `;
    
    const params = [];
    
    if (from_date) {
      sql += ' AND DATE(created_at) >= ?';
      params.push(from_date);
    }
    
    if (to_date) {
      sql += ' AND DATE(created_at) <= ?';
      params.push(to_date);
    }
    
    sql += ' GROUP BY DATE(created_at) ORDER BY date DESC';
    
    const [report] = await db.query(sql, params);
    
    res.json({ report });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 10. GET PRODUCT SALES REPORT
// ========================================
router.get('/reports/products', async (req, res) => {
  try {
    const [report] = await db.query(`
      SELECT 
        p.id, p.name, p.size,
        c.name as category_name,
        COUNT(o.id) as total_orders,
        SUM(o.quantity) as total_quantity_sold,
        SUM(o.total_amount) as total_revenue
      FROM products p
      JOIN categories c ON p.category_id = c.id
      LEFT JOIN orders o ON p.id = o.product_id AND o.status = 'delivered'
      GROUP BY p.id, p.name, p.size, c.name
      ORDER BY total_orders DESC
    `);
    
    res.json({ report });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;