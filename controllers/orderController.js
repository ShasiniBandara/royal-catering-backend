const Order = require('../models/order');
const Payment = require('../models/Payment');
const { validateInfrastructureAvailability } = require('../utils/stockHelper');

// Maximum number of events the business can realistically serve on a
// single calendar day. Kept as one constant so it's easy to tune later
// (e.g. if you hire more staff and can handle more events per day).
const DAILY_ORDER_LIMIT = 3;

// Orders in these statuses count against the daily limit. Cancelled
// orders free up their date slot immediately, same as they already do
// for infrastructure stock.
const ACTIVE_ORDER_STATUSES = ['Pending', 'Approved', 'Completed'];

// ---------- CHECK DATE AVAILABILITY (used by the frontend to warn the
// customer as soon as they pick a date, before they even get to Checkout) ----------
exports.checkDateAvailability = async (req, res) => {
    try {
        const { date } = req.query;

        if (!date) {
            return res.status(400).json({ success: false, message: "date query parameter is required" });
        }

        const bookedCount = await Order.countDocuments({
            eventDate: date,
            status: { $in: ACTIVE_ORDER_STATUSES }
        });

        const isFull = bookedCount >= DAILY_ORDER_LIMIT;

        return res.status(200).json({
            success: true,
            date,
            bookedCount,
            limit: DAILY_ORDER_LIMIT,
            remaining: Math.max(DAILY_ORDER_LIMIT - bookedCount, 0),
            isFull
        });
    } catch (error) {
        console.error("Error checking date availability:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- CREATE ORDER ----------
// Called from Checkout.jsx when a customer confirms their booking.
exports.createOrder = async (req, res) => {
    try {
        const eventDate = req.body.eventDate;

        // Hard limit — enforced here regardless of whether the frontend
        // already warned the customer, so this can never be bypassed by
        // someone submitting directly to the API.
        if (eventDate) {
            const bookedCount = await Order.countDocuments({
                eventDate,
                status: { $in: ACTIVE_ORDER_STATUSES }
            });

            if (bookedCount >= DAILY_ORDER_LIMIT) {
                return res.status(400).json({
                    success: false,
                    code: 'DAILY_LIMIT_REACHED',
                    message: `We're fully booked for ${eventDate} (maximum ${DAILY_ORDER_LIMIT} events per day). Please choose a different date for your event.`
                });
            }
        }

        // Check that every infrastructure item requested still has
        // enough units free on this specific event date. Nothing is
        // decremented here — availability is always calculated live
        // from existing orders, so the same inventory can correctly
        // serve different customers on different dates.
        const availabilityResult = await validateInfrastructureAvailability(req.body.items, req.body.eventDate);

        if (!availabilityResult.success) {
            return res.status(400).json({ success: false, message: availabilityResult.message });
        }

        const newOrder = new Order(req.body);
        await newOrder.save();

        return res.status(201).json(newOrder);
    } catch (error) {
        console.error("Error creating order:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- GET ALL ORDERS ----------
exports.getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 });
        return res.status(200).json(orders);
    } catch (error) {
        console.error("Error fetching orders:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- MARK ORDER AS PAID (sandbox demo — PayHere onCompleted callback) ----------
// Production ekedi meka nathuwa notify_url webhook ekama use karanna one
// (paymentController.js eke notify function eka) — eeka server-to-server
// nisa tamper karanna baha. Meeka localhost demo/presentation ekata witharai,
// webhook ekata public URL ekak (ngrok wage) nathi nisa.
exports.markOrderPaid = async (req, res) => {
    try {
        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { paymentStatus: 'Paid' },
            { new: true }
        );
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        // ER diagram eke Payment table ekatama match wena real record eka —
        // upsert karanawa (already thiyenawanam update, nathnam aluthin create)
        // dupe payment record dekak wenna denne na
        await Payment.findOneAndUpdate(
            { orderId: order.orderId },
            {
                orderId: order.orderId,
                order: order._id,
                customerName: order.customerName,
                email: order.email,
                amount: order.advanceAmount,
                paymentType: order.paymentType,
                method: 'PayHere',
                status: 'Success'
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({ success: true, order });
    } catch (error) {
        console.error("Error marking order paid:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};
// `protect` middleware eken req.user set karala thiyenawa (JWT token eken).
// Order ekak create karana kota email eka save wenawa nisa, ee email eka
// eken match karala, mekage logged-in customer ge orders witharai return karanawa.
exports.getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({ email: req.user.email }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, data: orders });
    } catch (error) {
        console.error("Error fetching my orders:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- MARK BALANCE PAID (customer pays the remaining amount after advance) ----------
exports.markBalancePaid = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        if (order.paymentType === 'full') {
            return res.status(400).json({ success: false, message: "This order is already fully paid." });
        }

        // Order eka dan fully paid widihata update karanawa
        order.paymentType = 'full';
        order.advanceAmount = order.price; // dan gewapu total eka = full price
        order.paymentStatus = 'Paid';
        await order.save();

        // Meka UPDATE ekak witharai — orderId eken match karana Payment
        // record eka (advance ekata hadapu eka) ma update wenawa,
        // aluth row ekak hadanne na (upsert nisa)
        await Payment.findOneAndUpdate(
            { orderId: order.orderId },
            {
                orderId: order.orderId,
                order: order._id,
                customerName: order.customerName,
                email: order.email,
                amount: order.price,
                paymentType: 'full',
                method: 'PayHere',
                status: 'Success'
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({ success: true, order });
    } catch (error) {
        console.error("Error marking balance paid:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- ADMIN: MANUALLY MARK ORDER AS FULLY PAID ----------
// Customer eken cash ekak, bank transfer ekak, or wenath offline
// paymentayak (venue eke) ganna wela thiyenawa nam, admin ta methanin
// order eka "Fully Paid" karanna puluwan — PayHere gateway eka
// use karanne na methanadi, admin ma confirm karana eka.
exports.adminMarkFullyPaid = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        if (order.paymentType === 'full') {
            return res.status(400).json({ success: false, message: "This order is already fully paid." });
        }

        order.paymentType = 'full';
        order.advanceAmount = order.price; // dan gewapu total eka = full price
        order.paymentStatus = 'Paid';
        await order.save();

        // Payment record ekama update karanawa (upsert) — dupe row ekak
        // hadanne na, existing advance record ekama "full" widihata update wenawa
        await Payment.findOneAndUpdate(
            { orderId: order.orderId },
            {
                orderId: order.orderId,
                order: order._id,
                customerName: order.customerName,
                email: order.email,
                amount: order.price,
                paymentType: 'full',
                method: 'Manual (Admin)', // 🆕 admin ma mark kaloth "PayHere" widihata penune na
                status: 'Success'
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({ success: true, order });
    } catch (error) {
        console.error("Error marking order as fully paid (admin):", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};