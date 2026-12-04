const crypto = require('crypto');
const Order = require('../models/order');
const Payment = require('../models/Payment');

// PayHere eken require karana MD5 hash eka — meka nathuwa payment start karanna
// baha. Hash eka backend ekenma generate karanna one, mokada Merchant Secret eka
// (private key eka) frontend ekata ewanna baha — client eken amount eka tamper
// karala loku payment ekak Rs.1 kata start karanna baaha kiyala confirm karanna.
exports.generateHash = (req, res) => {
    try {
        const { orderId, amount, currency } = req.body;

        const merchantId = process.env.PAYHERE_MERCHANT_ID;
        const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;

        if (!merchantId || !merchantSecret) {
            return res.status(500).json({ message: "PayHere keys not configured on server (.env)" });
        }

        // PayHere eke official hash formula eka (docs eken exact widihatama)
        const formattedAmount = Number(amount).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
            useGrouping: false
        });

        const hashedSecret = crypto.createHash('md5').update(merchantSecret).digest('hex').toUpperCase();
        const hash = crypto
            .createHash('md5')
            .update(merchantId + orderId + formattedAmount + currency + hashedSecret)
            .digest('hex')
            .toUpperCase();

        return res.status(200).json({
            hash,
            merchantId,
            amount: formattedAmount
        });
    } catch (error) {
        console.error("PayHere generateHash Error:", error.message);
        return res.status(500).json({ message: error.message });
    }
};

// PayHere eken (server-to-server, background eken) call karana webhook eka —
// payment eka REAL widihata success una da kiyala confirm karanne METHANIN,
// browser eken enna callback eken NEWEI (browser eke callback eka user kenek
// eken tamper karanna puluwan, meeka nathuwa).
//
// ⚠️ NOTE: localhost eke run karana kota PayHere ekata methanata call karanna
// baha (public URL ekak one — ngrok wage tool ekak use karanna one real
// testing ekakata). Dan sandbox demo ekata, frontend eke onCompleted callback
// ekenma order eka "Paid" karanawa — eeka production ekata sufficient na,
// methana thiyena notify route eka tamai real security eka.
exports.notify = async (req, res) => {
    try {
        const {
            merchant_id,
            order_id,
            payhere_amount,
            payhere_currency,
            status_code,
            md5sig
        } = req.body;

        const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;
        const hashedSecret = crypto.createHash('md5').update(merchantSecret).digest('hex').toUpperCase();

        const localSig = crypto
            .createHash('md5')
            .update(merchant_id + order_id + payhere_amount + payhere_currency + status_code + hashedSecret)
            .digest('hex')
            .toUpperCase();

        if (localSig !== md5sig) {
            console.warn("PayHere notify: signature mismatch, ignoring.");
            return res.sendStatus(400);
        }

        const newPaymentStatus = status_code === '2' ? 'Paid' : 'Failed';
        const order = await Order.findOneAndUpdate(
            { orderId: order_id },
            { paymentStatus: newPaymentStatus },
            { new: true }
        );

        if (order) {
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
                    transactionId: req.body.payment_id || '',
                    status: newPaymentStatus === 'Paid' ? 'Success' : 'Failed'
                },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
        }

        return res.sendStatus(200);
    } catch (error) {
        console.error("PayHere notify Error:", error.message);
        return res.sendStatus(500);
    }
};
