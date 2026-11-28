const router = require("express").Router();
const { signup, googleAuth } = require("../controllers/authController");
const { signupRules, handleValidation } = require("../middlewares/validate");

router.post("/signup", signupRules, handleValidation, signup);
router.post("/google", googleAuth);

module.exports = router;
