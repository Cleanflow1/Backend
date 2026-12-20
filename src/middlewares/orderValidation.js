const { body, param, query } = require("express-validator");
const {
  ORDER_TYPES,
  PAYMENT_METHODS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} = require("../constants/orderConstants");

exports.createOrderRules = [
  body("customer").isMongoId().withMessage("Select a customer"),
  body("branch")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid branch"),

  body("orderType")
    .optional({ values: "falsy" })
    .isIn(ORDER_TYPES)
    .withMessage(`Order type must be one of: ${ORDER_TYPES.join(", ")}`),
  body("paymentMethod")
    .optional({ values: "falsy" })
    .isIn(PAYMENT_METHODS)
    .withMessage(
      `Payment method must be one of: ${PAYMENT_METHODS.join(", ")}`,
    ),

  body("items")
    .isArray({ min: 1, max: 100 })
    .withMessage("Add at least one item"),
  body("items.*.name")
    .trim()
    .notEmpty()
    .withMessage("Every item needs a name")
    .isLength({ max: 100 })
    .withMessage("Item name is too long"),
  body("items.*.service")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 100 })
    .withMessage("Service name is too long"),
  body("items.*.quantity")
    .isFloat({ gt: 0, max: 10000 })
    .withMessage("Quantity must be more than 0")
    .toFloat(),
  body("items.*.unitPrice")
    .isFloat({ min: 0, max: 100000000 })
    .withMessage("Unit price must be 0 or more")
    .toFloat(),

  // 0 counts as "not sent", which the controller treats as 0
  body("discount")
    .optional({ values: "falsy" })
    .isFloat({ min: 0, max: 100000000 })
    .withMessage("Discount must be 0 or more")
    .toFloat(),
  body("deliveryFee")
    .optional({ values: "falsy" })
    .isFloat({ min: 0, max: 100000000 })
    .withMessage("Delivery fee must be 0 or more")
    .toFloat(),

  body("instructions")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 500 })
    .withMessage("Special instructions must be 500 characters or less"),

  // Send full ISO dates (new Date(inputValue).toISOString()) so the time zone is not guessed by the server
  body("pickupDate")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("Pickup date is invalid")
    .toDate(),
  body("deliveryDate")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("Delivery date is invalid")
    .toDate()
    .custom((value, { req }) => {
      const pickup = req.body.pickupDate;
      if (pickup && value < pickup)
        throw new Error("Delivery date cannot be before the pickup date");
      return true;
    }),
];

exports.listOrderRules = [
  query("branch")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid branch"),
  query("status")
    .optional({ values: "falsy" })
    .isIn(ORDER_STATUSES)
    .withMessage(`Status must be one of: ${ORDER_STATUSES.join(", ")}`),
  query("paymentStatus")
    .optional({ values: "falsy" })
    .isIn(PAYMENT_STATUSES)
    .withMessage(
      `Payment status must be one of: ${PAYMENT_STATUSES.join(", ")}`,
    ),
];

exports.orderIdRule = [param("id").isMongoId().withMessage("Invalid order id")];

exports.updateStatusRules = [
  param("id").isMongoId().withMessage("Invalid order id"),
  body("status")
    .isIn(ORDER_STATUSES)
    .withMessage(`Status must be one of: ${ORDER_STATUSES.join(", ")}`),
];

exports.assignStaffRules = [
  param("id").isMongoId().withMessage("Invalid order id"),
  // A staff id assigns, null unassigns
  body("staff").custom((value) => {
    if (value === null || /^[0-9a-fA-F]{24}$/.test(String(value))) return true;
    throw new Error("Send a staff id, or null to unassign");
  }),
];

exports.rateOrderRules = [
  param("id").isMongoId().withMessage("Invalid order id"),
  body("score")
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be a whole number from 1 to 5")
    .toInt(),
  body("comment")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 300 })
    .withMessage("Comment must be 300 characters or less"),
];
