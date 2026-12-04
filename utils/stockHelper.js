const MenuItem = require('../models/MenuItem');
const Order = require('../models/order');

// Orders in these statuses "hold" infrastructure for their event date.
// Cancelled orders never hold anything, so their items are always free
// for other bookings on the same date.
const HOLDING_STATUSES = ['Pending', 'Approved', 'Completed'];

/**
 * Walks through a cart/order's `items` array and totals up how many
 * units of each infrastructure MenuItem are needed, keyed by menuItemId.
 * Only infra entries carrying a real `menuItemId` are counted — that's
 * how untracked/legacy entries are told apart from real inventory.
 */
function collectInfraNeeds(items) {
    const needs = new Map();

    for (const cartItem of items || []) {
        for (const infra of cartItem.infrastructure || []) {
            if (!infra.menuItemId) continue;
            const qty = Number(infra.qty) || 0;
            if (qty <= 0) continue;

            const key = String(infra.menuItemId);
            const existing = needs.get(key) || 0;
            needs.set(key, existing + qty);
        }
    }

    return needs;
}

/**
 * How many units of a given infrastructure item are already committed
 * to OTHER orders on the given event date. Pass excludeOrderId when
 * re-checking an existing order (e.g. if you ever build an "edit order"
 * feature) so it doesn't count against itself.
 */
async function getCommittedQtyForDate(menuItemId, eventDate, excludeOrderId = null) {
    if (!eventDate) return 0;

    const query = {
        eventDate,
        status: { $in: HOLDING_STATUSES }
    };
    if (excludeOrderId) {
        query._id = { $ne: excludeOrderId };
    }

    const ordersOnDate = await Order.find(query);

    let committed = 0;
    for (const order of ordersOnDate) {
        for (const cartItem of order.items || []) {
            for (const infra of cartItem.infrastructure || []) {
                if (String(infra.menuItemId) === String(menuItemId)) {
                    committed += Number(infra.qty) || 0;
                }
            }
        }
    }
    return committed;
}

/**
 * Returns { total, committed, available } for a single infrastructure
 * MenuItem on a given date. Used by the frontend to show live
 * "X available on this date" while a customer is selecting items.
 */
async function getAvailabilityForDate(menuItemId, eventDate, excludeOrderId = null) {
    const menuItem = await MenuItem.findById(menuItemId);
    if (!menuItem || menuItem.dataType !== 'infrastructure') return null;

    const total = menuItem.stock || 0;
    const committed = await getCommittedQtyForDate(menuItemId, eventDate, excludeOrderId);

    return {
        menuItemId: String(menuItem._id),
        name: menuItem.name,
        unit: menuItem.unit,
        total,
        committed,
        available: Math.max(total - committed, 0)
    };
}

/**
 * Returns availability for EVERY infrastructure item on a given date —
 * used to populate the customer-facing selection screens.
 */
async function getAllAvailabilityForDate(eventDate) {
    const infraItems = await MenuItem.find({ dataType: 'infrastructure' }).sort({ name: 1 });
    const results = [];
    for (const item of infraItems) {
        const committed = eventDate ? await getCommittedQtyForDate(item._id, eventDate) : 0;
        results.push({
            menuItemId: String(item._id),
            name: item.name,
            price: item.price,
            unit: item.unit,
            total: item.stock || 0,
            committed,
            available: Math.max((item.stock || 0) - committed, 0)
        });
    }
    return results;
}

/**
 * Validates that every infrastructure item requested by a cart/order
 * actually has enough availability left on the given event date.
 * Returns { success: true } or { success: false, message } — nothing
 * is ever mutated here, this is purely a check.
 */
async function validateInfrastructureAvailability(items, eventDate) {
    const needs = collectInfraNeeds(items);
    if (needs.size === 0) {
        return { success: true };
    }

    if (!eventDate) {
        return { success: false, message: "An event date is required to book infrastructure items." };
    }

    for (const [menuItemId, qtyNeeded] of needs.entries()) {
        const availability = await getAvailabilityForDate(menuItemId, eventDate);
        if (!availability) continue; // item no longer exists, skip silently

        if (qtyNeeded > availability.available) {
            return {
                success: false,
                message: `Not enough "${availability.name}" available on ${eventDate}. Available: ${availability.available}, Requested: ${qtyNeeded}.`
            };
        }
    }

    return { success: true };
}

module.exports = {
    collectInfraNeeds,
    getAvailabilityForDate,
    getAllAvailabilityForDate,
    validateInfrastructureAvailability
};
