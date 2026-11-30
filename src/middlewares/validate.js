const { body, validationResult } = require("express-validator");

const emailRule = () =>
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Valid email is required");

// Matches the sign-up form: Email, Password, Confirm Password
exports.signupRules = [
  emailRule(),

  body("password")
    .isString()
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .isLength({ max: 72 })
    .withMessage("Password must be 72 characters or less") // bcrypt ignores anything past 72 bytes
    .matches(/[A-Za-z]/)
    .withMessage("Password must contain a letter")
    .matches(/[0-9]/)
    .withMessage("Password must contain a number"),

  body("confirmPassword")
    .custom((value, { req }) => value === req.body.password)
    .withMessage("Passwords do not match"),
];

// POST /api/auth/verify-email
exports.verifyEmailRules = [
  emailRule(),
  body("otp")
    .customSanitizer((value) => String(value ?? "").trim()) // accepts 123456 sent as a number as well as "123456"
    .matches(/^\d{6}$/)
    .withMessage("Verification code must be 6 digits"),
];

// POST /api/auth/resend-verification
exports.resendVerificationRules = [emailRule()];

// POST /api/auth/login (no strength rules here: those only apply when choosing a password)
exports.loginRules = [
  emailRule(),
  body("password")
    .isString()
    .withMessage("Password is required")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ max: 200 })
    .withMessage("Password is too long"),
];

// Shared by every route that uses express-validator
exports.handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: "Validation failed",
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};
