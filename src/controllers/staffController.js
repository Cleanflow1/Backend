const Staff = require("../models/Staff");
const Branch = require("../models/Branch");
const { paginate } = require("../utils/pagination");
const escapeRegex = require("../utils/escapeRegex");
const { STAFF_ROLES, STAFF_STATUSES } = require("../constants/staffConstants");

const FIELDS = ["name", "role", "branch", "phone", "email", "status"];

const pick = (source, keys) =>
  keys.reduce(
    (out, key) =>
      source[key] !== undefined ? { ...out, [key]: source[key] } : out,
    {},
  );

// Staff can only be placed in an active branch of the same business
const findActiveBranch = (businessId, branchId) =>
  Branch.findOne({ _id: branchId, business: businessId, status: "active" });

const duplicateEmail = (res) =>
  res
    .status(409)
    .json({ message: "A staff member with this email already exists" });

// GET /api/staff/options  (fills the Role and Status dropdowns)
exports.getStaffOptions = (req, res) => {
  res.json({ roles: STAFF_ROLES, statuses: STAFF_STATUSES });
};

// GET /api/staff?search=&role=&status=&branch=&page=&limit=
// `summary` feeds the cards at the top of the page. It follows the branch filter but not search/role/status.
exports.listStaff = async (req, res) => {
  try {
    const { search, role, status, branch } = req.query;
    const businessId = req.business._id;

    const scope = { business: businessId };
    if (branch) scope.branch = branch;

    const filter = { ...scope };
    if (role) filter.role = role;
    if (status) filter.status = status;

    // The search box also matches branch names, so look the matching branches up first
    if (search) {
      const rx = new RegExp(
        escapeRegex(String(search).trim().slice(0, 100)),
        "i",
      );
      const branches = await Branch.find({
        business: businessId,
        name: rx,
      }).select("_id");
      filter.$or = [
        { name: rx },
        { email: rx },
        { phone: rx },
        { branch: { $in: branches.map((b) => b._id) } },
      ];
    }

    const [result, total, active] = await Promise.all([
      paginate(Staff, filter, req.query, {
        sort: { name: 1 },
        populate: { path: "branch", select: "name" },
      }),
      Staff.countDocuments(scope),
      Staff.countDocuments({ ...scope, status: "Active" }),
    ]);

    res.json({ ...result, summary: { total, active } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/staff
exports.createStaff = async (req, res) => {
  try {
    const data = pick(req.body, FIELDS);

    const branch = await findActiveBranch(req.business._id, data.branch);
    if (!branch) return res.status(400).json({ message: "Branch not found" });

    const staff = await Staff.create({ ...data, business: req.business._id });
    res.status(201).json({ message: "Staff member added", staff });
  } catch (err) {
    if (err.code === 11000) return duplicateEmail(res);
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/staff/:id
exports.getStaff = async (req, res) => {
  try {
    const staff = await Staff.findOne({
      _id: req.params.id,
      business: req.business._id,
    }).populate("branch", "name");
    if (!staff)
      return res.status(404).json({ message: "Staff member not found" });
    res.json({ staff });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/staff/:id
// To remove someone from active duty set status to "Inactive". Records are not deleted, because past
// orders and jobs will point at them.
exports.updateStaff = async (req, res) => {
  try {
    const data = pick(req.body, FIELDS);
    if (Object.keys(data).length === 0)
      return res.status(400).json({ message: "Nothing to update" });

    const staff = await Staff.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!staff)
      return res.status(404).json({ message: "Staff member not found" });

    if (data.branch && String(data.branch) !== String(staff.branch)) {
      const branch = await findActiveBranch(req.business._id, data.branch);
      if (!branch) return res.status(400).json({ message: "Branch not found" });
    }

    staff.set(data);
    await staff.save();
    res.json({ message: "Staff member updated", staff });
  } catch (err) {
    if (err.code === 11000) return duplicateEmail(res);
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
