const Order = require('../models/order');
const User = require('../models/User');
const Payment = require('../models/Payment');
const sendEmail = require('../utils/sendEmail');

exports.getDashboardOverview = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();

    const orders = await Order.find();
    const totalRevenue = orders.reduce((sum, order) => sum + (order.price || 0), 0);

    const pendingRequests = await Order.countDocuments({ status: 'Pending' });

    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      totalOrders,
      totalRevenue,
      pendingRequests,
      recentOrders
    });

  } catch (error) {
    console.error("Error in getDashboardOverview:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message
    });
  }
};

// ---------- UPDATE ORDER STATUS ----------
// Called from admin/Orders.jsx's status dropdown (Pending/Approved/Completed/Cancelled).
// Nothing needs to be manually restored here anymore — availability
// for other dates was never affected by this order in the first place,
// and cancelling/completing this order automatically frees its date
// up (since getCommittedQtyForDate only counts Pending/Approved/Completed
// orders — Cancelled ones are naturally excluded).
exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['Pending', 'Approved', 'Completed', 'Cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
    }

    const order = await Order.findByIdAndUpdate(id, { status }, { new: true });
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    // Status eka wenas una wahama, customer ta notify karanawa. Email eka
    // fail unoth status update eka fail wenna denne na (order eka thama
    // update wela thiyenne, methanin witharai email eka).
    if (order.email) {
      const STATUS_MESSAGES = {
        Approved: "Great news! Your booking has been approved and is now confirmed. ✅",
        Completed: "Your event has been marked as completed. Thank you for choosing us! 🎉",
        Cancelled: "Unfortunately your booking has been cancelled. Please contact us if you have questions.",
        Pending: "Your booking is currently pending review."
      };

      const message =
        `Hi ${order.customerName},\n\n` +
        `Your order (ID: ${order.orderId}) status has been updated to: ${status}\n\n` +
        `${STATUS_MESSAGES[status] || ''}\n\n` +
        `Event: ${order.eventType}\n` +
        `Event Date: ${order.eventDate}\n\n` +
        `— Royal Catering Services`;

      sendEmail(order.email, `📦 Order Update — ${status}`, message)
        .catch((err) => console.error("Status update email failed:", err.message));
    }

    return res.status(200).json({ success: true, message: "Order status updated", data: order });

  } catch (error) {
    console.error("Error in updateOrderStatus:", error.message);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// ---------- DELETE ORDER ----------
exports.deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = await Order.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    // NEW: order eka delete karana kota, eekata related Payment record eka(t)
    // delete karanawa — nathnam Payments page eke "orphaned" (order na)
    // payment records widihata pennana thawa thiyenawa
    await Payment.deleteMany({ order: id });

    return res.status(200).json({ success: true, message: "Order deleted successfully" });

  } catch (error) {
    console.error("Error in deleteOrder:", error.message);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// ---------- GET CUSTOMERS (admin/Customers.jsx) ----------
// Register wuna User okkomama base list eka widihata ganawa (order karala
// nathath penenawa), passe Order collection eken email eken match karala
// stats (totalOrders / totalSpent / lastOrderDate) join karanawa. Order
// ekak nathi customers lata 0 / null default widihata enawa.
exports.getCustomers = async (req, res) => {
  try {
    const customers = await User.find({ role: { $ne: 'admin' } })
      .select('name email phone address createdAt')
      .lean();

    const orders = await Order.find().select('email price createdAt').lean();

    // email (lowercase) eken orders grup karala, customer ekakata thiyena
    // totalOrders / totalSpent / lastOrderDate hoyaganna
    const statsByEmail = {};
    orders.forEach((order) => {
      const key = (order.email || '').toLowerCase().trim();
      if (!key) return;

      if (!statsByEmail[key]) {
        statsByEmail[key] = { totalOrders: 0, totalSpent: 0, lastOrderDate: null };
      }
      statsByEmail[key].totalOrders += 1;
      statsByEmail[key].totalSpent += order.price || 0;

      if (!statsByEmail[key].lastOrderDate || order.createdAt > statsByEmail[key].lastOrderDate) {
        statsByEmail[key].lastOrderDate = order.createdAt;
      }
    });

    const result = customers.map((c) => {
      const key = (c.email || '').toLowerCase().trim();
      const stats = statsByEmail[key] || { totalOrders: 0, totalSpent: 0, lastOrderDate: null };

      return {
        _id: c._id,
        customerName: c.name,
        email: c.email,
        phone: c.phone || '',
        address: c.address || '',
        registeredOn: c.createdAt,
        totalOrders: stats.totalOrders,
        totalSpent: stats.totalSpent,
        lastOrderDate: stats.lastOrderDate
      };
    });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error("Error in getCustomers:", error.message);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// ---------- PAYMENTS TRACKER (admin/Payments.jsx) ----------
// Dan real Payment collection ekenma ganawa (ER diagram eke Payment table eka) —
// PayHere eken payment ekak Success una wahama methanata record ekak enawa.
exports.getPaymentsTracker = async (req, res) => {
  try {
    const payments = await Payment.find().sort({ createdAt: -1 });

    const totalIncome = payments
      .filter((p) => p.status === 'Success')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    return res.status(200).json({ success: true, payments, totalIncome });
  } catch (error) {
    console.error("Error in getPaymentsTracker:", error.message);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// ---------- DELETE CUSTOMER (admin/Customers.jsx) ----------
// User account eka database eken sampurnayenma ain karanawa (spam/duplicate
// accounts ain karanna). Meeka permanent — undo karanna baha.
exports.deleteCustomer = async (req, res) => {
  try {
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }
    return res.status(200).json({ success: true, message: "Customer deleted successfully" });
  } catch (error) {
    console.error("Error in deleteCustomer:", error.message);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// ---------- PAYMENTS TRACKER (admin/Payments.jsx) ----------
// Dan real Payment collection ekenma ganawa (ER diagram eke Payment table eka) —
// PayHere eken payment ekak Success una wahama methanata record ekak enawa.
exports.getPaymentsTracker = async (req, res) => {
  try {
    // NEW: .populate('order') dala order eke price eka + paymentType eka
    // (balance due eka calculate karanna, "Mark Full Paid" button eka
    // penvanna one) frontend ekata ewanawa
    const payments = await Payment.find()
      .populate('order', 'price paymentType')
      .sort({ createdAt: -1 });

    const totalIncome = payments
      .filter((p) => p.status === 'Success')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    return res.status(200).json({ success: true, payments, totalIncome });
  } catch (error) {
    console.error("Error in getPaymentsTracker:", error.message);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};
