const Branch = require("../models/Branch");

// Copies only the listed keys, and only the ones actually sent
const pick = (source, keys) =>
  keys.reduce(
    (out, key) =>
      source[key] !== undefined ? { ...out, [key]: source[key] } : out,
    {},
  );

// GET /api/branches  (?includeInactive=true to also list deactivated ones)
exports.listBranches = async (req, res) => {
  try {
    const filter = { business: req.business._id };
    if (req.query.includeInactive !== "true") filter.status = "active";

    const branches = await Branch.find(filter).sort({ isDefault: -1, name: 1 });
    res.json({ branches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/branches
exports.createBranch = async (req, res) => {
  try {
    const data = pick(req.body, ["name", "address", "phone"]);
    const branch = await Branch.create({ ...data, business: req.business._id });
    res.status(201).json({ message: "Branch created", branch });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "A branch with this name already exists" });
    }
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/branches/:id
exports.updateBranch = async (req, res) => {
  try {
    const data = pick(req.body, ["name", "address", "phone", "status"]);
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    // Filtering by business means another company's branch id simply returns 404
    const branch = await Branch.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!branch) return res.status(404).json({ message: "Branch not found" });

    if (data.status === "inactive" && branch.isDefault) {
      return res
        .status(400)
        .json({ message: "The main branch cannot be deactivated" });
    }

    branch.set(data);
    await branch.save();
    res.json({ message: "Branch updated", branch });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "A branch with this name already exists" });
    }
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
