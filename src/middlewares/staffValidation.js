const { body, param, query } = require("express-validator");
const { STAFF_ROLES, STAFF_STATUSES } = require("../constants/staffConstants");

const cleanPhone = (value) => String(value ?? "").replace(/[\s\-().]/g, "");

const optionalFields = () => [
  body("role")
    .optional({ values: "falsy" })
    .isIn(STAFF_ROLES)
    .withMessage(`Role must be one of: ${STAFF_ROLES.join(", ")}`),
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
  body("status")
    .optional({ values: "falsy" })
    .isIn(STAFF_STATUSES)
    .withMessage(`Status must be one of: ${STAFF_STATUSES.join(", ")}`),
];

exports.createStaffRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Full name is required")
    .isLength({ max: 100 })
    .withMessage("Name is too long"),
  body("branch").isMongoId().withMessage("Select a branch"),
  ...optionalFields(),
];

exports.updateStaffRules = [
  param("id").isMongoId().withMessage("Invalid staff id"),
  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Full name cannot be empty")
    .isLength({ max: 100 })
    .withMessage("Name is too long"),
  body("branch").optional().isMongoId().withMessage("Select a branch"),
  ...optionalFields(),
];

exports.staffIdRule = [param("id").isMongoId().withMessage("Invalid staff id")];

exports.listStaffRules = [
  query("branch")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid branch"),
  query("role")
    .optional({ values: "falsy" })
    .isIn(STAFF_ROLES)
    .withMessage(`Role must be one of: ${STAFF_ROLES.join(", ")}`),
  query("status")
    .optional({ values: "falsy" })
    .isIn(STAFF_STATUSES)
    .withMessage(`Status must be one of: ${STAFF_STATUSES.join(", ")}`),
];
