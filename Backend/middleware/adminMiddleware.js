// middleware/adminMiddleware.js - Check Admin Role

const db = require('../config/db');

const adminMiddleware = async (req, res, next) => {
  try {
    // Get user from database to check role
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (users[0].role !== 'admin') {
      return res.status(403).json({ 
        error: 'Access denied. Admin privileges required.' 
      });
    }
    
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = adminMiddleware;