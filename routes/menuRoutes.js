const express = require('express');
const router = express.Router();
const {
    createMenuItem,
    getAllMenuItems,
    getPackages,
    getCustomOptions,
    getInfrastructureAvailability,
    updateMenuItem,
    deleteMenuItem
} = require('../controllers/menuController');

// Specific/named routes first
router.get('/packages', getPackages);
router.get('/custom-options', getCustomOptions);
router.get('/infrastructure-availability', getInfrastructureAvailability); // NEW
router.post('/add', createMenuItem);

// Generic routes
router.post('/', createMenuItem);
router.get('/', getAllMenuItems);
router.put('/:id', updateMenuItem);
router.delete('/:id', deleteMenuItem);

module.exports = router;
