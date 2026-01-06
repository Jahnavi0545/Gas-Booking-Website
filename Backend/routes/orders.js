// routes/orders.js - Complete Order Management System

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// ========================================
// 1. PLACE NEW ORDER
// ========================================
router.post('/', async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const {
      product_id,
      address_id,
      quantity = 1,
      delivery_slot,
      scheduled_date,
      payment_method,
      notes
    } = req.body;
    
    // Get product details
    const [products] = await connection.query(
      'SELECT * FROM products WHERE id = ? AND is_active = 1',
      [product_id]
    );
    
    if (products.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Product not found' });
    }
    
    const product = products[0];
    
    // Check stock
    if (product.stock < quantity) {
      await connection.rollback();
      return res.status(400).json({ 
        message: 'Insufficient stock',
        available: product.stock,
        requested: quantity
      });
    }
    
    // Verify address belongs to user
    const [addresses] = await connection.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
      [address_id, req.user.userId]
    );
    
    if (addresses.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Address not found' });
    }
    
    // Calculate amounts
    const unit_price = product.price;
    const total_amount = unit_price * quantity;
    const delivery_fee = 50; // Fixed delivery fee
    const final_amount = total_amount + delivery_fee;
    
    // Generate order number
    const order_number = `ORD${Date.now()}${Math.floor(Math.random() * 1000)}`;
    
    // Insert order
    const orderSql = `
      INSERT INTO orders (
        order_number, user_id, product_id, address_id, quantity,
        unit_price, total_amount, delivery_fee, payment_method,
        delivery_slot, scheduled_date, notes, status, payment_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending')
    `;
    
    const [orderResult] = await connection.query(orderSql, [
      order_number,
      req.user.userId,
      product_id,
      address_id,
      quantity,
      unit_price,
      total_amount,
      delivery_fee,
      payment_method,
      delivery_slot,
      scheduled_date,
      notes || null
    ]);
    
    const order_id = orderResult.insertId;
    
    // Update product stock
    await connection.query(
      'UPDATE products SET stock = stock - ? WHERE id = ?',
      [quantity, product_id]
    );
    
    // Add initial tracking entry
    await connection.query(
      'INSERT INTO order_tracking (order_id, status, notes, updated_by) VALUES (?, ?, ?, ?)',
      [order_id, 'pending', 'Order placed successfully', req.user.userId]
    );
    
    await connection.commit();
    
    res.status(201).json({
      message: 'Order placed successfully!',
      order: {
        id: order_id,
        order_number,
        total_amount: final_amount,
        status: 'pending',
        scheduled_date,
        delivery_slot
      }
    });
    
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
});

// ========================================
// 2. GET ALL USER ORDERS
// ========================================
router.get('/', async (req, res) => {
  try {
    const { status, limit = 20, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        o.*,
        p.name as product_name,
        p.size as product_size,
        c.name as category_name,
        a.city,
        a.state,
        a.pincode
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN categories c ON p.category_id = c.id
      JOIN addresses a ON o.address_id = a.id
      WHERE o.user_id = ?
    `;
    
    const params = [req.user.userId];
    
    if (status) {
      sql += ' AND o.status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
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
// 3. GET SINGLE ORDER DETAILS
// ========================================
router.get('/:id', async (req, res) => {
  try {
    const sql = `
      SELECT 
        o.*,
        p.name as product_name,
        p.size as product_size,
        p.description as product_description,
        c.name as category_name,
        a.address_line,
        a.city,
        a.state,
        a.pincode,
        a.landmark,
        u.name as customer_name,
        u.email as customer_email,
        u.phone as customer_phone,
        da.name as agent_name,
        da.phone as agent_phone
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN categories c ON p.category_id = c.id
      JOIN addresses a ON o.address_id = a.id
      JOIN users u ON o.user_id = u.id
      LEFT JOIN users da ON o.delivery_agent_id = da.id
      WHERE o.id = ? AND o.user_id = ?
    `;
    
    const [orders] = await db.query(sql, [req.params.id, req.user.userId]);
    
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Get tracking history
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
// 4. CANCEL ORDER
// ========================================
router.put('/:id/cancel', async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { reason } = req.body;
    
    // Get order details
    const [orders] = await connection.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }
    
    const order = orders[0];
    
    // Check if order can be cancelled
    if (order.status === 'delivered') {
      await connection.rollback();
      return res.status(400).json({ message: 'Cannot cancel delivered order' });
    }
    
    if (order.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ message: 'Order already cancelled' });
    }
    
    // Update order status
    await connection.query(
      'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?',
      ['cancelled', req.params.id]
    );
    
    // Restore product stock
    await connection.query(
      'UPDATE products SET stock = stock + ? WHERE id = ?',
      [order.quantity, order.product_id]
    );
    
    // Add tracking entry
    await connection.query(
      'INSERT INTO order_tracking (order_id, status, notes, updated_by) VALUES (?, ?, ?, ?)',
      [req.params.id, 'cancelled', reason || 'Cancelled by customer', req.user.userId]
    );
    
    await connection.commit();
    
    res.json({ message: 'Order cancelled successfully!' });
    
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
});

// ========================================
// 5. TRACK ORDER
// ========================================
router.get('/:id/track', async (req, res) => {
  try {
    // Get order basic info
    const [orders] = await db.query(
      `SELECT 
        id, order_number, status, scheduled_date, delivery_slot,
        delivery_agent_id
      FROM orders 
      WHERE id = ? AND user_id = ?`,
      [req.params.id, req.user.userId]
    );
    
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Get tracking history
    const [tracking] = await db.query(
      'SELECT status, notes, created_at FROM order_tracking WHERE order_id = ? ORDER BY created_at ASC',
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
// 6. GET ORDER STATISTICS
// ========================================
router.get('/stats/summary', async (req, res) => {
  try {
    const [stats] = await db.query(`
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing,
        SUM(CASE WHEN status = 'out_for_delivery' THEN 1 ELSE 0 END) as out_for_delivery,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
        SUM(CASE WHEN payment_status = 'completed' THEN total_amount + delivery_fee ELSE 0 END) as total_spent
      FROM orders
      WHERE user_id = ?
    `, [req.user.userId]);
    
    res.json(stats[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;