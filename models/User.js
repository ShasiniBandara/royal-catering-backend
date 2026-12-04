const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
    photo: { type: String, default: "" }, // Cloudinary eken enna image URL eka
    role: { type: String, default: 'customer' },
    
    // මේ fields දෙක අලුතින් එකතු කරන්න
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date } 
}, { timestamps: true });

UserSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);