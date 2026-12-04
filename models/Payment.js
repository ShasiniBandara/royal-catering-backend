const mongoose = require('mongoose');

// ER diagram eke Payment table ekata match wena collection eka —
// Order ekakata payment ekak (1-ta-1, order ekak witharak gewanne)
const paymentSchema = new mongoose.Schema({
  // Order.orderId (business id, e.g. "ROYAL_172...") eken match karanawa —
  // PayHere ekath, frontend ekath methanma reference karanne
  orderId: { type: String, required: true },

  // Real relational link eka — Order collection ekata (ER diagram eke
  // foreign key ekata sama widihak)
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },

  customerName: { type: String, default: '' },
  email: { type: String, default: '' },

  amount: { type: Number, required: true },

  // 'advance' (20%) da 'full' (100%) da gewuwe
  paymentType: { type: String, enum: ['advance', 'full'], default: 'advance' },

  method: { type: String, default: 'PayHere' },

  // PayHere eken enna real payment_id eka (webhook eken enawa)
  transactionId: { type: String, default: '' },

  status: { type: String, enum: ['Pending', 'Success', 'Failed'], default: 'Pending' }
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
