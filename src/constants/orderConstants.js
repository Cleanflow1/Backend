// The backend is the source of truth for these lists. The frontend reads them from GET /api/orders/options
// to fill its dropdowns, so a change here never needs a matching change in the React code.
exports.ORDER_TYPES = ["Walk-in", "Pickup", "Delivery", "Pickup & Delivery"];
exports.PAYMENT_METHODS = ["Cash", "Transfer", "POS", "Card"];
exports.ORDER_STATUSES = [
  "Received",
  "Processing",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Completed",
  "Cancelled",
];
// Once an order reaches one of these it can no longer be changed
exports.TERMINAL_STATUSES = ["Completed", "Cancelled"];
exports.PAYMENT_STATUSES = ["Pending", "Partially Paid", "Paid"];
exports.CUSTOMER_STATUSES = ["Active", "VIP", "Inactive"];

// How the staff page counts work. Cancelled orders never count.
//   active    = still being worked on
//   completed = finished and handed over
exports.ORDER_DONE_STATUSES = ["Delivered", "Completed"];
exports.ORDER_ACTIVE_STATUSES = exports.ORDER_STATUSES.filter(
  (s) => !["Delivered", "Completed", "Cancelled"].includes(s),
);
