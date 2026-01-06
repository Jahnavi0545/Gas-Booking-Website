// routes/products.js - Production Ready with Categories & Sizes

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');

// ========================================
// PUBLIC ROUTES
// ========================================

// Get all products with category info
router.get('/', async (req, res) => {
  try {
    const { category, size, minPrice, maxPrice } = req.query;
    
    let sql = `
      SELECT 
        p.*, 
        c.name as category_name,
        c.description as category_description
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
    `;
    const params = [];
    
    // Filter by category
    if (category) {
      sql += ' AND c.name = ?';
      params.push(category);
    }
    
    // Filter by size
    if (size) {
      sql += ' AND p.size = ?';
      params.push(size);
    }
    
    // Filter by price range
    if (minPrice) {
      sql += ' AND p.price >= ?';
      params.push(minPrice);
    }
    if (maxPrice) {
      sql += ' AND p.price <= ?';
      params.push(maxPrice);
    }
    
    sql += ' ORDER BY p.name, p.size';
    
    const [products] = await db.query(sql, params);
    
    res.json({
      count: products.length,
      products
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single product with full details
router.get('/:id', async (req, res) => {
  try {
    const sql = `
      SELECT 
        p.*, 
        c.name as category_name,
        c.description as category_description
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.id = ? AND p.is_active = 1
    `;
    
    const [products] = await db.query(sql, [req.params.id]);
    
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json(products[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all categories
router.get('/categories/all', async (req, res) => {
  try {
    const [categories] = await db.query('SELECT * FROM categories WHERE is_active = 1');
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get products by category
router.get('/category/:categoryName', async (req, res) => {
  try {
    const sql = `
      SELECT p.* 
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE c.name = ? AND p.is_active = 1
      ORDER BY p.size
    `;
    
    const [products] = await db.query(sql, [req.params.categoryName]);
    
    res.json({
      category: req.params.categoryName,
      count: products.length,
      products
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all available sizes
router.get('/sizes/all', async (req, res) => {
  try {
    const [sizes] = await db.query('SELECT DISTINCT size FROM products WHERE is_active = 1 ORDER BY size');
    res.json({ sizes: sizes.map(s => s.size) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// PROTECTED ROUTES (Admin Only)
// ========================================

// Create product
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { category_id, name, size, price, deposit, stock, description, image_url } = req.body;
    
    const sql = `
      INSERT INTO products (category_id, name, size, price, deposit, stock, description, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const [result] = await db.query(sql, [
      category_id,
      name,
      size,
      price,
      deposit || 0,
      stock || 0,
      description || null,
      image_url || null
    ]);
    
    res.status(201).json({
      message: 'Product created successfully!',
      productId: result.insertId,
      createdBy: req.user.email
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update product
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { category_id, name, size, price, deposit, stock, description, image_url } = req.body;
    
    const sql = `
      UPDATE products 
      SET category_id = ?, name = ?, size = ?, price = ?, deposit = ?, 
          stock = ?, description = ?, image_url = ?
      WHERE id = ?
    `;
    
    const [result] = await db.query(sql, [
      category_id,
      name,
      size,
      price,
      deposit,
      stock,
      description,
      image_url,
      req.params.id
    ]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({
      message: 'Product updated successfully!',
      updatedBy: req.user.email
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update stock only
router.patch('/:id/stock', authMiddleware, async (req, res) => {
  try {
    const { stock } = req.body;
    
    const [result] = await db.query(
      'UPDATE products SET stock = ? WHERE id = ?',
      [stock, req.params.id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({ message: 'Stock updated successfully!' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Soft delete (deactivate)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [result] = await db.query(
      'UPDATE products SET is_active = 0 WHERE id = ?',
      [req.params.id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({
      message: 'Product deleted successfully!',
      deletedBy: req.user.email
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

