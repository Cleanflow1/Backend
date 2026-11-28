const router = require("express").Router();
const {
  signup,
  verifyEmail,
  resendVerification,
  googleAuth,
} = require("../controllers/authController");
const {
  signupRules,
  verifyEmailRules,
  resendVerificationRules,
  handleValidation,
} = require("../middlewares/validate");

router.post("/signup", signupRules, handleValidation, signup);
router.post("/verify-email", verifyEmailRules, handleValidation, verifyEmail);
router.post(
  "/resend-verification",
  resendVerificationRules,
  handleValidation,
  resendVerification,
);
router.post("/google", googleAuth);

module.exports = router;
