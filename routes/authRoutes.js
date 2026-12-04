const express = require('express');
const router = express.Router();
const { login, register, forgotPassword, resetPassword, googleLogin, updateProfile } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../config/cloudinary');

router.post('/login', login);
router.post('/register', register);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);
router.post('/google-login', googleLogin); 
router.put('/profile', protect, upload.single('photo'), updateProfile);

module.exports = router;