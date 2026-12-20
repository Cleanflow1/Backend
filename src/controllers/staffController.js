const Staff = require("../models/Staff");
const Branch = require("../models/Branch");
const StaffOption = require("../models/StaffOption");
const Order = require("../models/Order");
const {
  getStaffStats,
  getStaffSummary,
  emptyStats,
} = require("../utils/staffStats");
const { paginate } = require("../utils/pagination");
const escapeRegex = require("../utils/escapeRegex");

const FIELDS = ["name", "role", "branch", "phone", "email", "status"];

const POPULATE = [
  { path: "branch", select: "name" },
  { path: "role", select: "name" },
  { path: "status", select: "name countsAsActive" },
];

const pick = (source, keys) =>
  keys.reduce(
    (out, key) =>
      source[key] !== undefined ? { ...out, [key]: source[key] } : out,
    {},
  );

// Staff can only be placed in an active branch of the same business
const findActiveBranch = (businessId, branchId) =>
  Branch.findOne({ _id: branchId, business: businessId, status: "active" });

// A role/status id is only valid if it belongs to THIS business and is the right kind
const findOption = (businessId, type, id) =>
  StaffOption.findOne({ _id: id, business: businessId, type });

const duplicateEmail = (res) =>
  res
    .status(409)
    .json({ message: "A staff member with this email already exists" });

const toPlain = (doc) =>
  doc && typeof doc.toJSON === "function" ? doc.toJSON() : { ...doc };

// Adds `stats` (activeJobs, completedJobs, rating, revenue) to each staff member, from their assigned orders.
// New staff simply have zeros.
const withStats = async (businessId, docs) => {
  const stats = await getStaffStats(
    businessId,
    docs.map((d) => d._id),
  );
  return docs.map((d) => ({
    ...toPlain(d),
    stats: stats.get(String(d._id)) || emptyStats(),
  }));
};

// GET /api/staff?search=&role=&status=&branch=&page=&limit=   (role and status are ids)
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

    // "Active" means whichever statuses this business marked as counting as working
    const workingStatuses = await StaffOption.find({
      business: businessId,
      type: "status",
      countsAsActive: true,
    }).select("_id");

    const [result, total, active, perf] = await Promise.all([
      paginate(Staff, filter, req.query, {
        sort: { name: 1 },
        populate: POPULATE,
      }),
      Staff.countDocuments(scope),
      Staff.countDocuments({
        ...scope,
        status: { $in: workingStatuses.map((s) => s._id) },
      }),
      getStaffSummary(businessId, branch),
    ]);

    const items = await withStats(businessId, result.items);

    let topPerformer = null;
    if (perf.top) {
      const top = await Staff.findOne({
        _id: perf.top.staffId,
        business: businessId,
      }).select("name");
      if (top) {
        topPerformer = {
          _id: top._id,
          name: top.name,
          revenue: perf.top.revenue,
          completedJobs: perf.top.completedJobs,
        };
      }
    }

    res.json({
      ...result,
      items,
      summary: {
        total,
        active,
        activeJobs: perf.activeJobs,
        completedJobs: perf.completedJobs,
        revenue: perf.revenue,
        avgRating: perf.avgRating,
        topPerformer,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/staff
exports.createStaff = async (req, res) => {
  try {
    const data = pick(req.body, FIELDS);
    const businessId = req.business._id;
    if (!data.role) delete data.role;
    if (!data.status) delete data.status;

    const branch = await findActiveBranch(businessId, data.branch);
    if (!branch) return res.status(400).json({ message: "Branch not found" });

    if (data.role && !(await findOption(businessId, "role", data.role))) {
      return res.status(400).json({ message: "Role not found" });
    }

    if (data.status) {
      if (!(await findOption(businessId, "status", data.status))) {
        return res.status(400).json({ message: "Status not found" });
      }
    } else {
      // No status sent: use the built-in "Active"
      const fallback = await StaffOption.findOne({
        business: businessId,
        type: "status",
        isSystem: true,
        countsAsActive: true,
      });
      if (!fallback)
        return res.status(400).json({ message: "No default status available" });
      data.status = fallback._id;
    }

    const staff = await Staff.create({ ...data, business: businessId });
    res
      .status(201)
      .json({
        message: "Staff member added",
        staff: { ...toPlain(staff), stats: emptyStats() },
      });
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
    }).populate(POPULATE);
    if (!staff)
      return res.status(404).json({ message: "Staff member not found" });
    const [withStat] = await withStats(req.business._id, [staff]);
    res.json({ staff: withStat });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/staff/:id
// To take someone off duty, give them an inactive status. Records are not deleted, because past orders and jobs
// will point at them.
exports.updateStaff = async (req, res) => {
  try {
    const data = pick(req.body, FIELDS);
    const businessId = req.business._id;
    if (Object.keys(data).length === 0)
      return res.status(400).json({ message: "Nothing to update" });

    const staff = await Staff.findOne({
      _id: req.params.id,
      business: businessId,
    });
    if (!staff)
      return res.status(404).json({ message: "Staff member not found" });

    if (data.branch && String(data.branch) !== String(staff.branch)) {
      if (!(await findActiveBranch(businessId, data.branch))) {
        return res.status(400).json({ message: "Branch not found" });
      }
    }

    if ("role" in data) {
      if (!data.role)
        data.role = null; // an empty role clears it
      else if (!(await findOption(businessId, "role", data.role))) {
        return res.status(400).json({ message: "Role not found" });
      }
    }

    if ("status" in data) {
      if (!data.status)
        delete data.status; // a status is always required, so an empty one is ignored
      else if (!(await findOption(businessId, "status", data.status))) {
        return res.status(400).json({ message: "Status not found" });
      }
    }

    staff.set(data);
    await staff.save();
    const [withStat] = await withStats(businessId, [staff]);
    res.json({ message: "Staff member updated", staff: withStat });
  } catch (err) {
    if (err.code === 11000) return duplicateEmail(res);
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/staff/:id
// Only someone who has never been given any work can be deleted. Everyone else keeps their record, because past
// orders point at them: give them an inactive status instead.
exports.deleteStaff = async (req, res) => {
  try {
    const businessId = req.business._id;
    const staff = await Staff.findOne({
      _id: req.params.id,
      business: businessId,
    });
    if (!staff)
      return res.status(404).json({ message: "Staff member not found" });

    const hasHistory = await Order.exists({
      business: businessId,
      assignedStaff: staff._id,
    });
    if (hasHistory) {
      return res.status(409).json({
        message:
          "This staff member has job history, so they cannot be deleted. Set their status to Inactive instead.",
      });
    }

    await staff.deleteOne();
    res.json({ message: "Staff member deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
