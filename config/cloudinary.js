const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

// .env file eke thiyena keys walin Cloudinary account eka connect karanawa
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Profile photos okkoma "royal-catering/profile-photos" kiyana folder ekakata
// Cloudinary eke automatic widihata upload karanawa
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'royal-catering/profile-photos',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [{ width: 500, height: 500, crop: 'fill', gravity: 'face' }]
    }
});

// 5MB ta wada loku files reject karanawa
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }
});

module.exports = { cloudinary, upload };
