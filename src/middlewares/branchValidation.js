const { body, param } = require("express-validator");

const cleanPhone = (value) => String(value ?? "").replace(/[\s\-().]/g, "");

const phoneRule = () =>
  body("phone")
    .optional({ values: "falsy" })
    .customSanitizer(cleanPhone)
    .matches(/^\+?\d{7,15}$/)
    .withMessage("Valid phone number is required");

const addressRule = () =>
  body("address")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 200 })
    .withMessage("Address is too long");

exports.createBranchRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Branch name is required")
    .isLength({ max: 100 })
    .withMessage("Branch name is too long"),
  addressRule(),
  phoneRule(),
];

exports.updateBranchRules = [
  param("id").isMongoId().withMessage("Invalid branch id"),
  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Branch name cannot be empty")
    .isLength({ max: 100 })
    .withMessage("Branch name is too long"),
  addressRule(),
  phoneRule(),
  body("status")
    .optional()
    .isIn(["active", "inactive"])
    .withMessage("Status must be active or inactive"),
];
