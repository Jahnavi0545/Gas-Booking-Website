// routes/addresses.js - Address Management

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// ========================================
// 1. GET ALL USER ADDRESSES
// ========================================
router.get('/', async (req, res) => {
  try {
    const [addresses] = await db.query(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
      [req.user.userId]
    );
    
    res.json({
      count: addresses.length,
      addresses
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 2. GET SINGLE ADDRESS
// ========================================
router.get('/:id', async (req, res) => {
  try {
    const [addresses] = await db.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (addresses.length === 0) {
      return res.status(404).json({ message: 'Address not found' });
    }
    
    res.json(addresses[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 3. ADD NEW ADDRESS
// ========================================
router.post('/', async (req, res) => {
  try {
    const { address_line, city, state, pincode, landmark, address_type, is_default } = req.body;
    
    // If this is default, unset other defaults
    if (is_default) {
      await db.query(
        'UPDATE addresses SET is_default = 0 WHERE user_id = ?',
        [req.user.userId]
      );
    }
    
    const sql = `
      INSERT INTO addresses (user_id, address_line, city, state, pincode, landmark, address_type, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const [result] = await db.query(sql, [
      req.user.userId,
      address_line,
      city,
      state,
      pincode,
      landmark || null,
      address_type || 'home',
      is_default || 0
    ]);
    
    res.status(201).json({
      message: 'Address added successfully!',
      addressId: result.insertId
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 4. UPDATE ADDRESS
// ========================================
router.put('/:id', async (req, res) => {
  try {
    const { address_line, city, state, pincode, landmark, address_type, is_default } = req.body;
    
    // Check if address belongs to user
    const [existing] = await db.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Address not found' });
    }
    
    // If this is default, unset other defaults
    if (is_default) {
      await db.query(
        'UPDATE addresses SET is_default = 0 WHERE user_id = ? AND id != ?',
        [req.user.userId, req.params.id]
      );
    }
    
    const sql = `
      UPDATE addresses 
      SET address_line = ?, city = ?, state = ?, pincode = ?, 
          landmark = ?, address_type = ?, is_default = ?
      WHERE id = ? AND user_id = ?
    `;
    
    await db.query(sql, [
      address_line,
      city,
      state,
      pincode,
      landmark,
      address_type,
      is_default,
      req.params.id,
      req.user.userId
    ]);
    
    res.json({ message: 'Address updated successfully!' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 5. DELETE ADDRESS
// ========================================
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM addresses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Address not found' });
    }
    
    res.json({ message: 'Address deleted successfully!' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 6. SET DEFAULT ADDRESS
// ========================================
router.patch('/:id/default', async (req, res) => {
  try {
    // Check if address belongs to user
    const [existing] = await db.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.userId]
    );
    
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Address not found' });
    }
    
    // Unset all defaults
    await db.query(
      'UPDATE addresses SET is_default = 0 WHERE user_id = ?',
      [req.user.userId]
    );
    
    // Set this as default
    await db.query(
      'UPDATE addresses SET is_default = 1 WHERE id = ?',
      [req.params.id]
    );
    
    res.json({ message: 'Default address updated successfully!' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// 7. GET DEFAULT ADDRESS
// ========================================
router.get('/default/get', async (req, res) => {
  try {
    const [addresses] = await db.query(
      'SELECT * FROM addresses WHERE user_id = ? AND is_default = 1 LIMIT 1',
      [req.user.userId]
    );
    
    if (addresses.length === 0) {
      return res.status(404).json({ message: 'No default address found' });
    }
    
    res.json(addresses[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;