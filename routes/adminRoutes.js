const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');

router.get('/overview', adminController.getDashboardOverview);
router.get('/customers', adminController.getCustomers);
router.delete('/customers/:id', adminController.deleteCustomer);

router.get('/payments-tracker', adminController.getPaymentsTracker);

router.put('/orders/:id', adminController.updateOrderStatus);
router.delete('/orders/:id', adminController.deleteOrder);

module.exports = router;
