const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const sendEmail = require('../utils/sendEmail');

// ---------- REGISTER ----------
const register = async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists with this email" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone: phone || '',
      address: address || '' // NEW: was accepted by the schema but never actually saved
    });

    return res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,   // NEW: needed so Checkout can pre-fill it later
      address: user.address, // NEW: needed so Checkout can pre-fill it later
      role: user.role,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error("Register Error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// ---------- LOGIN ----------
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });

    if (user && (await user.matchPassword(password))) {
      return res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,   // NEW: was missing — Checkout's phone pre-fill was always blank
        address: user.address, // NEW: was missing — Checkout's address pre-fill was always blank
        role: user.role,
        photo: user.photo,
        token: generateToken(user._id),
      });
    } else {
      return res.status(401).json({ message: "Invalid credentials" });
    }
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// ---------- FORGOT PASSWORD ----------
const forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found with this email!" });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    // CHANGED: was hardcoded "http://localhost:5173" — only worked when
    // opened on the SAME laptop running the dev server. Phones can't
    // reach "localhost" (that means the phone itself), so the link broke
    // on mobile. Now it reads from .env, so we only change it in ONE place.
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const resetUrl = `${clientUrl}/reset-password/${resetToken}`;
    const message = `You requested a password reset. Please click the following link to reset your password:\n\n${resetUrl}`;

    await sendEmail(email, "Password Reset Request", message);
    res.status(200).json({ message: "Reset link sent to your email!" });
  } catch (error) {
    console.error("Forgot Password Error:", error);
    res.status(500).json({ message: error.message });
  }
};

// ---------- RESET PASSWORD ----------
const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  try {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: "Password updated" });
  } catch (error) {
    console.error("Reset Password Error:", error);
    res.status(500).json({ message: error.message });
  }
};

// ---------- GOOGLE LOGIN / SIGN-UP ----------
// Used for both "Sign in with Google" (Login page) and
// "Sign up with Google" (Register page) — it creates the account
// automatically the first time, and just logs in on every visit after.
const googleLogin = async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    let user = await User.findOne({ email });

    if (!user) {
      const randomPassword = crypto.randomBytes(16).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      user = await User.create({
        name: name || "Google User",
        email,
        password: hashedPassword,
      });
    }

    return res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,   // NEW
      address: user.address, // NEW
      role: user.role,
      photo: user.photo,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error("Google Login Error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// ---------- UPDATE PROFILE (name/phone/address/photo) ----------
// `protect` middleware eken req.user set karala thiyenawa, ee nisa
// "kavda mekata authorized" kiyala hoyanna weren token eka manually
// check karanna one na. Photo eka enne multer + Cloudinary storage
// eken (req.file.path = Cloudinary eke real image URL eka).
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.name = req.body.name || user.name;
    user.phone = req.body.phone !== undefined ? req.body.phone : user.phone;
    user.address = req.body.address !== undefined ? req.body.address : user.address;

    // Aluth photo ekak upload karala thiyenawanam witharai photo eka update wenne
    if (req.file && req.file.path) {
      user.photo = req.file.path;
    }

    const updatedUser = await user.save();

    return res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      address: updatedUser.address,
      photo: updatedUser.photo,
      role: updatedUser.role,
      token: generateToken(updatedUser._id), // frontend AuthContext eke pahasuwata
    });
  } catch (error) {
    console.error("Update Profile Error:", error);
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { login, register, forgotPassword, resetPassword, googleLogin, updateProfile };
