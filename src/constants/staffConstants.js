// What every new business starts with. After that each business manages its own lists
// (Settings: add, rename or delete), so nothing in the code depends on these exact names.
exports.STAFF_OPTION_TYPES = ["role", "status"];

exports.DEFAULT_STAFF_ROLES = [
  "Admin",
  "Manager",
  "Laundry Staff",
  "Cleaner",
  "Driver",
  "Cashier",
];

// `countsAsActive` is what the dashboard and the "Active Staff" card count as working staff, which is why a
// custom status has to say whether it does. "Active" and "Inactive" are built in and cannot be renamed or
// deleted, so the system always has a default status for new staff and a way to retire someone.
exports.DEFAULT_STAFF_STATUSES = [
  { name: "Active", countsAsActive: true, isSystem: true },
  { name: "On Leave", countsAsActive: false, isSystem: false },
  { name: "Inactive", countsAsActive: false, isSystem: true },
];
