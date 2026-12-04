const MenuItem = require('../models/MenuItem');
const { getAllAvailabilityForDate } = require('../utils/stockHelper');

// ---------- CREATE ----------
exports.createMenuItem = async (req, res) => {
    try {
        const { dataType, name, price, description, standardItems, selectableItems, category, id, unit, stock, packageRole } = req.body;

        if (!dataType || !name || price === undefined || price === null || price === '') {
            return res.status(400).json({ success: false, message: "Required fields are missing (dataType, name, price)" });
        }

        if (Number(price) < 0) {
            return res.status(400).json({ success: false, message: "Price cannot be negative" });
        }

        if (dataType === 'infrastructure' && stock !== undefined && Number(stock) < 0) {
            return res.status(400).json({ success: false, message: "Stock cannot be negative" });
        }

        const newItem = new MenuItem({
            dataType,
            name,
            price,
            description,
            standardItems,
            selectableItems,
            category,
            id,
            unit,
            stock: dataType === 'infrastructure' ? (Number(stock) || 0) : undefined,
            packageRole: dataType === 'infrastructure' ? (packageRole || 'none') : undefined
        });

        await newItem.save();
        return res.status(201).json({ success: true, message: "Menu item created successfully!", data: newItem });

    } catch (error) {
        console.error("Error in createMenuItem:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- GET ALL (generic, supports ?type=package|custom_food|infrastructure) ----------
exports.getAllMenuItems = async (req, res) => {
    try {
        const { type } = req.query;
        let filter = {};
        if (type) filter.dataType = type;

        const items = await MenuItem.find(filter).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: items.length, data: items });

    } catch (error) {
        console.error("Error in getAllMenuItems:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- GET PACKAGES ONLY ----------
exports.getPackages = async (req, res) => {
    try {
        const packages = await MenuItem.find({ dataType: 'package' }).sort({ createdAt: -1 });
        return res.status(200).json(packages);
    } catch (error) {
        console.error("Error in getPackages:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- GET CUSTOM OPTIONS (custom foods grouped by category + infrastructure list) ----------
exports.getCustomOptions = async (req, res) => {
    try {
        const customFoods = await MenuItem.find({ dataType: 'custom_food' }).sort({ name: 1 });
        const infrastructure = await MenuItem.find({ dataType: 'infrastructure' }).sort({ name: 1 });

        const customMenuOptions = {
            riceAndMains: customFoods.filter(i => i.category === 'riceAndMains'),
            proteins: customFoods.filter(i => i.category === 'proteins'),
            vegetablesAndSides: customFoods.filter(i => i.category === 'vegetablesAndSides'),
            dessertsAndBeverages: customFoods.filter(i => i.category === 'dessertsAndBeverages'),
        };

        return res.status(200).json({
            success: true,
            customMenuOptions,
            infrastructureOptions: infrastructure
        });
    } catch (error) {
        console.error("Error in getCustomOptions:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- NEW: GET INFRASTRUCTURE AVAILABILITY FOR A SPECIFIC DATE ----------
// GET /api/menu/infrastructure-availability?date=YYYY-MM-DD
// Used by CustomMenu.jsx and Menu.jsx to show live "X available on
// this date" while the customer is picking quantities, and to know
// how much can still be requested before hitting the limit.
exports.getInfrastructureAvailability = async (req, res) => {
    try {
        const { date } = req.query;
        if (!date) {
            return res.status(400).json({ success: false, message: "A 'date' query parameter is required (YYYY-MM-DD)" });
        }

        const availability = await getAllAvailabilityForDate(date);
        return res.status(200).json({ success: true, date, availability });

    } catch (error) {
        console.error("Error in getInfrastructureAvailability:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- UPDATE ----------
exports.updateMenuItem = async (req, res) => {
    try {
        const { id } = req.params;
        const { dataType, name, price, description, standardItems, selectableItems, category, unit, stock, packageRole } = req.body;

        if (price !== undefined && Number(price) < 0) {
            return res.status(400).json({ success: false, message: "Price cannot be negative" });
        }
        if (stock !== undefined && Number(stock) < 0) {
            return res.status(400).json({ success: false, message: "Stock cannot be negative" });
        }

        const updateFields = { dataType, name, price, description, standardItems, selectableItems, category, unit };
        if (stock !== undefined) {
            updateFields.stock = Number(stock);
        }
        if (packageRole !== undefined) {
            updateFields.packageRole = packageRole;
        }

        const updatedItem = await MenuItem.findByIdAndUpdate(
            id,
            updateFields,
            { new: true, runValidators: true }
        );

        if (!updatedItem) {
            return res.status(404).json({ success: false, message: "Menu item not found" });
        }

        return res.status(200).json({ success: true, message: "Menu item updated successfully!", data: updatedItem });

    } catch (error) {
        console.error("Error in updateMenuItem:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};

// ---------- DELETE ----------
exports.deleteMenuItem = async (req, res) => {
    try {
        const { id } = req.params;
        const deletedItem = await MenuItem.findByIdAndDelete(id);

        if (!deletedItem) {
            return res.status(404).json({ success: false, message: "Menu item not found" });
        }

        return res.status(200).json({ success: true, message: "Menu item deleted successfully!", data: deletedItem });

    } catch (error) {
        console.error("Error in deleteMenuItem:", error.message);
        return res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
};
