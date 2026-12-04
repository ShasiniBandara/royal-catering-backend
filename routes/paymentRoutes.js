const express = require('express');
const router = express.Router();
const { generateHash, notify } = require('../controllers/paymentController');

router.post('/generate-hash', generateHash);
router.post('/notify', notify); // PayHere webhook — form-urlencoded data yawanne

module.exports = router;
