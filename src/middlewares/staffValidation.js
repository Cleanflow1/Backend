const { body, param, query } = require("express-validator");

const cleanPhone = (value) => String(value ?? "").replace(/[\s\-().]/g, "");

const optionalFields = () => [
  body("role")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid role"),
  body("status")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid status"),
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
    .isMongoId()
    .withMessage("Invalid role"),
  query("status")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid status"),
];

// ---- the business's own roles and statuses ----
exports.createOptionRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 50 })
    .withMessage("Name must be 50 characters or less"),
  body("countsAsActive")
    .optional()
    .isBoolean()
    .withMessage("countsAsActive must be true or false")
    .toBoolean(),
];

exports.updateOptionRules = [
  param("id").isMongoId().withMessage("Invalid id"),
  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Name cannot be empty")
    .isLength({ max: 50 })
    .withMessage("Name must be 50 characters or less"),
  body("countsAsActive")
    .optional()
    .isBoolean()
    .withMessage("countsAsActive must be true or false")
    .toBoolean(),
];

exports.optionIdRule = [param("id").isMongoId().withMessage("Invalid id")];
