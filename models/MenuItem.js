const mongoose = require('mongoose');

const MenuItemSchema = new mongoose.Schema({
    dataType: { type: String, required: true, enum: ['package', 'custom_food', 'infrastructure'] },

    name: { type: String, required: true },
    price: { type: Number, required: true },

    description: { type: String, default: "" },
    standardItems: [{ type: String }],
    selectableItems: [
        {
            id: { type: String },
            options: [{ type: String }]
        }
    ],

    category: { type: String, default: "" },

    id: { type: String },
    unit: { type: String, default: "" },

    // Only meaningful for dataType: 'infrastructure'.
    // This is the TOTAL quantity your business owns — not a live
    // counter. Availability for any given event date is calculated
    // on the fly (total minus whatever's already booked for that date),
    // so the same 50 chairs can correctly be booked for two different
    // dates without conflicting.
    stock: { type: Number, default: 0 },

    // NEW: only meaningful for dataType: 'infrastructure'.
    // Lets admin mark a real inventory item as the one used to fulfill
    // the "free" bundled infrastructure (cutlery, chairs, tables) that
    // gets automatically added when a customer books a standard package
    // in Menu.jsx. This is what links those free items to real stock.
    packageRole: {
        type: String,
        enum: ['none', 'cutlery', 'chairs', 'tables'],
        default: 'none'
    }
}, { timestamps: true });

module.exports = mongoose.model('MenuItem', MenuItemSchema);
