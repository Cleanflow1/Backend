const router = require("express").Router();
const {
  signup,
  verifyEmail,
  resendVerification,
  login,
  me,
  googleAuth,
} = require("../controllers/authController");
const {
  signupRules,
  verifyEmailRules,
  resendVerificationRules,
  loginRules,
  handleValidation,
} = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");

router.post("/signup", signupRules, handleValidation, signup);
router.post("/verify-email", verifyEmailRules, handleValidation, verifyEmail);
router.post(
  "/resend-verification",
  resendVerificationRules,
  handleValidation,
  resendVerification,
);
router.post("/login", loginRules, handleValidation, login);
router.get("/me", protect, me);
router.post("/google", googleAuth);

module.exports = router;
