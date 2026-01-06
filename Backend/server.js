// server.js - Complete Server with Delivery

const express = require('express');
const cors = require('cors');
require('dotenv').config();
require('./config/db');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Import routes
const productRoutes = require('./routes/products');
const authRoutes = require('./routes/auth');
const addressRoutes = require('./routes/addresses');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const deliveryRoutes = require('./routes/delivery'); // NEW

// Use routes
app.use('/api/products', productRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/delivery', deliveryRoutes); // NEW

// Home route
app.get('/', (req, res) => {
  res.json({
    message: 'Gas Booking API - Production Ready',
    version: '1.0.0',
    endpoints: {
      products: '/api/products',
      auth: '/api/auth',
      addresses: '/api/addresses',
      orders: '/api/orders',
      admin: '/api/admin',
      delivery: '/api/delivery'
    }
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

// In your backend server.js
app.use(cors({
  origin: 'http://localhost:5173', // Vite default port
  credentials: true
}));
