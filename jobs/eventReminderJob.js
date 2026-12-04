const cron = require('node-cron');
const Order = require('../models/order');
const User = require('../models/User');
const sendEmail = require('../utils/sendEmail');

// "Heta" (tomorrow) kiyana date eka, Order.eventDate eke thiyena
// "YYYY-MM-DD" format ekatama match wena widihata hadanawa
const getTomorrowDateString = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
};

// Heta thiyena events okkoma check karala, admin ta reminder email ekak
// (digest ekak, event ganan kihipayak thiyenawanam ekama email ekaka)
const sendEventReminders = async () => {
    try {
        const tomorrowStr = getTomorrowDateString();

        const upcomingOrders = await Order.find({
            eventDate: tomorrowStr,
            status: { $in: ['Pending', 'Approved'] } // Cancelled/Completed ewata reminder one na
        });

        if (upcomingOrders.length === 0) {
            console.log(`[Event Reminder] No events scheduled for ${tomorrowStr}.`);
            return;
        }

        const admins = await User.find({ role: 'admin' }).select('email');
        if (admins.length === 0) {
            console.warn('[Event Reminder] No admin accounts found to notify.');
            return;
        }

        const orderList = upcomingOrders
            .map(
                (o, i) =>
                    `${i + 1}. ${o.customerName} — ${o.eventType} — ${o.eventTime || 'time not set'} — ${o.address || 'no address'} (Order ID: ${o.orderId})`
            )
            .join('\n');

        const message =
            `📅 Reminder: You have ${upcomingOrders.length} event(s) scheduled for TOMORROW (${tomorrowStr}):\n\n` +
            `${orderList}\n\n` +
            `Please make sure everything is prepared in time.\n\n` +
            `— Royal Catering System`;

        for (const admin of admins) {
            await sendEmail(admin.email, `📅 Reminder: ${upcomingOrders.length} Event(s) Tomorrow`, message)
                .catch((err) => console.error(`Reminder email to ${admin.email} failed:`, err.message));
        }

        console.log(`[Event Reminder] Sent reminder for ${upcomingOrders.length} event(s) on ${tomorrowStr}.`);
    } catch (error) {
        console.error('[Event Reminder] Job failed:', error.message);
    }
};

// Hemadama උදේ 8:00ට run wenawa (server eke timezone eka anuwa)
const startEventReminderJob = () => {
    cron.schedule('0 8 * * *', sendEventReminders);
    console.log('✅ Event reminder job scheduled (daily 8:00 AM)');
};

module.exports = { startEventReminderJob, sendEventReminders };
