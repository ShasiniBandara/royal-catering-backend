require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


// Models Imports
const User = require('./models/User');
const MenuItem = require('./models/MenuItem');
const Order = require('./models/order');

// Route Imports
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { startEventReminderJob } = require('./jobs/eventReminderJob');

// Initialize App
const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // PayHere webhook eka form-urlencoded widihata enne

// Routes Setup
app.use('/api/auth', authRoutes);   // Auth routes (including forgot-password)
app.use('/api/admin', adminRoutes); // Dashboard overview + order status/delete
app.use('/api/menu', menuRoutes);   // Packages, custom options, menu CRUD, infra availability
app.use('/api/orders', orderRoutes); // Create/list orders (validates date-scoped infra availability)
app.use('/api/payments', paymentRoutes); // PayHere hash generation + notify webhook

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected!"))
  .catch(err => console.log("❌ MongoDB Connection Error:", err));

// --- Stats Route (used by AdminDashboard.jsx) ---
app.get('/api/dashboard-stats', async (req, res) => {
  try {
    const orders = await Order.find();
    const revenue = orders.reduce((sum, order) => sum + (Number(order.price || order.totalAmount || 0)), 0);
    const recentOrders = await Order.find().sort({ createdAt: -1 }).limit(5);

    res.status(200).json({
      totalOrders: orders.length,
      pendingRequests: orders.filter(o => o.status === 'Pending').length,
      revenue,
      orders: recentOrders
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch stats: " + err.message });
  }
});

// Server Listen
app.listen(5000, () => {
  console.log("🚀 Server running on port 5000");
  startEventReminderJob();
});
