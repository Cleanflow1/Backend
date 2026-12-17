const { ensureStaffOptions } = require("../utils/staffOptions");

// Use after requireBusiness on the staff routes
exports.seedStaffOptions = async (req, res, next) => {
  try {
    await ensureStaffOptions(req.business);
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
