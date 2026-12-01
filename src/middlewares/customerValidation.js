const { body, param, query } = require("express-validator");
const { CUSTOMER_STATUSES } = require("../constants/orderConstants");

const cleanPhone = (value) => String(value ?? "").replace(/[\s\-().]/g, "");

const fields = () => [
  body("phone")
    .optional({ values: "falsy" })
    .customSanitizer(cleanPhone)
    .matches(/^\+?\d{7,15}$/)
    .withMessage("Valid phone number is required"),
  body("email")
    .optional({ values: "falsy" })
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Valid email is required"),
  body("address")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 200 })
    .withMessage("Address is too long"),
  body("notes")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 500 })
    .withMessage("Notes must be 500 characters or less"),
  body("status")
    .optional()
    .isIn(CUSTOMER_STATUSES)
    .withMessage(`Status must be one of: ${CUSTOMER_STATUSES.join(", ")}`),
];

exports.createCustomerRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Customer name is required")
    .isLength({ max: 100 })
    .withMessage("Name is too long"),
  ...fields(),
];

exports.updateCustomerRules = [
  param("id").isMongoId().withMessage("Invalid customer id"),
  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Customer name cannot be empty")
    .isLength({ max: 100 })
    .withMessage("Name is too long"),
  ...fields(),
];

exports.customerIdRule = [
  param("id").isMongoId().withMessage("Invalid customer id"),
];

exports.listCustomerRules = [
  query("status")
    .optional({ values: "falsy" })
    .isIn(CUSTOMER_STATUSES)
    .withMessage(`Status must be one of: ${CUSTOMER_STATUSES.join(", ")}`),
];
