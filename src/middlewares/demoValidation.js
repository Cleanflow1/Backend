const { body } = require("express-validator");
const { BUSINESS_TYPES } = require("../models/DemoRequest");

// `optional({ values: 'falsy' })` treats empty strings from blank form fields as "not provided"
exports.demoRequestRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 100 })
    .withMessage("Name is too long"),

  body("email")
    .trim()
    .isEmail()
    .withMessage("Valid email is required")
    .normalizeEmail({ gmail_remove_dots: false }), // keep the address exactly as typed for follow-up

  body("businessName")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 150 })
    .withMessage("Business name is too long"),

  body("phone")
    .optional({ values: "falsy" })
    .customSanitizer((value) => String(value ?? "").replace(/[\s\-().]/g, ""))
    .matches(/^\+?\d{7,15}$/)
    .withMessage("Valid phone number is required"),

  body("businessType")
    .optional({ values: "falsy" })
    .isIn(BUSINESS_TYPES)
    .withMessage(`Business type must be one of: ${BUSINESS_TYPES.join(", ")}`),

  body("numberOfBranches")
    .optional({ values: "falsy" })
    .isInt({ min: 1, max: 1000 })
    .withMessage("Number of branches must be between 1 and 1000")
    .toInt(),

  body("monthlyJobs")
    .optional({ values: "falsy" })
    .isInt({ min: 0, max: 1000000 })
    .withMessage("Monthly jobs must be a positive number")
    .toInt(),

  body("message")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Message must be 1000 characters or less"),
];
