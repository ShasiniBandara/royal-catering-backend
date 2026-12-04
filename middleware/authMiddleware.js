const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Login karaddi generateToken.js eken hadapu JWT eka, frontend eken
// "Authorization: Bearer <token>" header ekakin eyi. Meken token eka
// verify karala, eka user ekage data eka req.user ekata danawa —
// e.g profile update karaddi "kavda mekata authorized" kiyala therenna.
const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            req.user = await User.findById(decoded.id).select('-password');
            if (!req.user) {
                return res.status(401).json({ message: 'User not found. Please login again.' });
            }
            return next();
        } catch (error) {
            console.error('Auth Middleware Error:', error.message);
            return res.status(401).json({ message: 'Not authorized, invalid token' });
        }
    }

    return res.status(401).json({ message: 'Not authorized, no token provided' });
};

module.exports = { protect };
