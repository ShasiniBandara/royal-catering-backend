const express = require('express');
const router = express.Router();
const { 
  createOrder, 
  getAllOrders, 
  getMyOrders, 
  markOrderPaid, 
  markBalancePaid, 
  adminMarkFullyPaid, 
  checkDateAvailability 
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');

router.get('/date-availability', checkDateAvailability);
router.post('/', createOrder);
router.get('/', getAllOrders);
router.get('/my-orders', protect, getMyOrders);
router.put('/:id/mark-paid', markOrderPaid);
router.put('/:id/mark-balance-paid', markBalancePaid);
router.put('/:id/admin-mark-fully-paid', adminMarkFullyPaid);

module.exports = router;