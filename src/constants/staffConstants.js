// Taken from the Add Staff form. The frontend reads these from GET /api/staff/options.
// (This is a job title, not a login permission: it is separate from the user roles owner/admin/customer.)
exports.STAFF_ROLES = [
  "Admin",
  "Manager",
  "Laundry Staff",
  "Cleaner",
  "Driver",
  "Cashier",
];
exports.STAFF_STATUSES = ["Active", "On Leave", "Inactive"];
