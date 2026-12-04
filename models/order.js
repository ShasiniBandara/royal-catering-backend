const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  orderId: { type: String },
  userId: { type: String },

  customerName: {
    type: String,
    required: true,
    default: "Anonymous"
  },

  phone: { type: String, default: "" },
  email: { type: String, default: "" },

  eventType: {
    type: String,
    required: true,
    default: "Custom Menu"
  },

  // eventDate is the key field used for date-scoped infrastructure
  // availability checks — every infra booking is only "in conflict"
  // with other orders that share this exact date.
  eventDate: { type: String, default: "" },
  eventTime: { type: String, default: "" },
  address: { type: String, default: "" },

  // Customer eken map eken pin karapu exact GPS location eka (optional —
  // text address ekata amathara, admin ta exact location eka delivery ekata
  // hoyaganna, "live tracking" ekak newei, one-time pin ekak witharai)
  location: {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null }
  },
  notes: { type: String, default: "" },

  price: {
    type: Number,
    required: true,
    default: 0
  },
  advanceAmount: { type: Number, default: 0 },

  // Customer eken 'advance' (20%) ekada, 'full' (100%) ekada gewuwe kiyala
  paymentType: {
    type: String,
    enum: ['advance', 'full'],
    default: 'advance'
  },

  // Full cart snapshot (packages, dishes, and infrastructure with
  // menuItemId + qty) — needed so date-based availability checks can
  // see exactly what infrastructure this order has committed.
  items: { type: [mongoose.Schema.Types.Mixed], default: [] },

  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Completed', 'Cancelled'],
    default: 'Pending'
  },

  // PayHere eken actual online payment eka success una da kiyala track karanawa
  // (order eke 'status' eka booking eke process step eka, meka payment eke step eka)
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Failed'],
    default: 'Pending'
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
