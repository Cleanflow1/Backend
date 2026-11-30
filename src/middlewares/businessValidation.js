const { body } = require("express-validator");
const { BUSINESS_TYPES } = require("../constants/businessTypes");
const { isAllowedLogoUrl } = require("../utils/cloudinary");

// People type "+234 801 234 5678" or "(0801) 234-5678": strip the spacing first, then check the digits
const cleanPhone = (value) => String(value ?? "").replace(/[\s\-().]/g, "");

exports.onboardingRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Business name is required")
    .isLength({ max: 100 })
    .withMessage("Business name is too long"),

  body("tagline")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 150 })
    .withMessage("Tagline must be 150 characters or less"),

  body("phone")
    .customSanitizer(cleanPhone)
    .matches(/^\+?\d{7,15}$/)
    .withMessage("Valid phone number is required"),

  body("email")
    .optional({ values: "falsy" })
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Valid business email is required"),

  body("address")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 200 })
    .withMessage("Address is too long"),

  body("location")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 100 })
    .withMessage("Location is too long"),

  body("logoUrl")
    .optional({ values: "falsy" })
    .trim()
    .custom((value, { req }) => {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      if (!cloudName) throw new Error("Logo uploads are not configured");
      if (!isAllowedLogoUrl(value, cloudName, req.user._id)) {
        throw new Error("Logo must be uploaded through the app");
      }
      return true;
    }),

  body("businessTypes")
    .isArray({ min: 1, max: BUSINESS_TYPES.length })
    .withMessage("Choose at least one service"),
  body("businessTypes.*")
    .isIn(BUSINESS_TYPES)
    .withMessage("Unknown service type"),
];
