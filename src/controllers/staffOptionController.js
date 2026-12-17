const StaffOption = require("../models/StaffOption");
const Staff = require("../models/Staff");

// GET /api/staff/options  -> the business's own roles and statuses, for the dropdowns
exports.getStaffOptions = async (req, res) => {
  try {
    const options = await StaffOption.find({ business: req.business._id }).sort(
      { createdAt: 1, _id: 1 },
    );
    res.json({
      roles: options.filter((o) => o.type === "role"),
      statuses: options.filter((o) => o.type === "status"),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

const alreadyExists = (res, type, name) =>
  res.status(409).json({ message: `A ${type} named "${name}" already exists` });

// POST /api/staff/roles  or  /api/staff/statuses
exports.createOption = (type) => async (req, res) => {
  try {
    const row = { business: req.business._id, type, name: req.body.name };
    // Only statuses carry this flag
    if (type === "status")
      row.countsAsActive = req.body.countsAsActive === true;

    const option = await StaffOption.create(row);
    res
      .status(201)
      .json({
        message: `${type === "role" ? "Role" : "Status"} added`,
        option,
      });
  } catch (err) {
    if (err.code === 11000) return alreadyExists(res, type, req.body.name);
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/staff/roles/:id  or  /api/staff/statuses/:id
exports.updateOption = (type) => async (req, res) => {
  try {
    const { name, countsAsActive } = req.body;
    if (name === undefined && countsAsActive === undefined) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    // Filtering by business and type means another company's id (or a role id used as a status id) is "not found"
    const option = await StaffOption.findOne({
      _id: req.params.id,
      business: req.business._id,
      type,
    });
    if (!option)
      return res
        .status(404)
        .json({ message: `${type === "role" ? "Role" : "Status"} not found` });

    if (option.isSystem) {
      return res
        .status(400)
        .json({
          message: `"${option.name}" is built in and cannot be changed`,
        });
    }

    const changes = {};
    if (name !== undefined) changes.name = name;
    if (type === "status" && countsAsActive !== undefined)
      changes.countsAsActive = countsAsActive;

    option.set(changes);
    await option.save();
    res.json({
      message: `${type === "role" ? "Role" : "Status"} updated`,
      option,
    });
  } catch (err) {
    if (err.code === 11000) return alreadyExists(res, type, req.body.name);
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/staff/roles/:id  or  /api/staff/statuses/:id
exports.deleteOption = (type) => async (req, res) => {
  try {
    const option = await StaffOption.findOne({
      _id: req.params.id,
      business: req.business._id,
      type,
    });
    if (!option)
      return res
        .status(404)
        .json({ message: `${type === "role" ? "Role" : "Status"} not found` });

    if (option.isSystem) {
      return res
        .status(400)
        .json({
          message: `"${option.name}" is built in and cannot be deleted`,
        });
    }

    // Staff.role and Staff.status are named after the option types, so one query covers both
    const inUse = await Staff.countDocuments({
      business: req.business._id,
      [type]: option._id,
    });
    if (inUse > 0) {
      return res.status(409).json({
        message: `${inUse} staff member${inUse === 1 ? "" : "s"} still ${inUse === 1 ? "uses" : "use"} this ${type}. Reassign them first.`,
      });
    }

    await option.deleteOne();
    res.json({ message: `${type === "role" ? "Role" : "Status"} deleted` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
