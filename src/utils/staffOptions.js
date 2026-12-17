const Business = require("../models/Business");
const StaffOption = require("../models/StaffOption");
const {
  DEFAULT_STAFF_ROLES,
  DEFAULT_STAFF_STATUSES,
} = require("../constants/staffConstants");

// Gives a business its starting roles and statuses, once. Works for existing businesses too, because it runs
// the first time they open anything under /api/staff.
exports.ensureStaffOptions = async (business) => {
  if (business.staffOptionsSeeded) return;

  // Claim the job with one atomic update: if two requests arrive together, only one gets the document back
  const claimed = await Business.findOneAndUpdate(
    { _id: business._id, staffOptionsSeeded: { $ne: true } },
    { $set: { staffOptionsSeeded: true } },
  );
  business.staffOptionsSeeded = true;
  if (!claimed) return;

  const rows = [
    ...DEFAULT_STAFF_ROLES.map((name) => ({ type: "role", name })),
    ...DEFAULT_STAFF_STATUSES.map((s) => ({ type: "status", ...s })),
  ].map((row) => ({ ...row, business: business._id }));

  try {
    await StaffOption.insertMany(rows, { ordered: false });
  } catch (err) {
    if (err.code === 11000) return; // some rows already existed, which is fine
    // Anything else: undo the claim so the next request tries again, instead of leaving the business with no options
    await Business.updateOne(
      { _id: business._id },
      { $set: { staffOptionsSeeded: false } },
    );
    business.staffOptionsSeeded = false;
    throw err;
  }
};
