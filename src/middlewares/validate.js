const { body, validationResult } = require("express-validator");

// Matches the sign-up form: Email, Password, Confirm Password
exports.signupRules = [
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Valid email is required"),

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

// POST /api/auth/verify-email
exports.verifyEmailRules = [
  body("token")
    .isString()
    .withMessage("Verification token is required")
    .trim()
    .isLength({ min: 64, max: 64 })
    .withMessage("Verification link is invalid")
    .isHexadecimal()
    .withMessage("Verification link is invalid"),
];

// POST /api/auth/resend-verification
exports.resendVerificationRules = [
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Valid email is required"),
];
