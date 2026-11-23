const router = require("express").Router();
const {
  signupCustomer,
  signupCleaner,
} = require("../controllers/signupController");
const { signupRules, handleValidation } = require("../middlewares/validate");

router.post("/signup/customer", signupRules, handleValidation, signupCustomer);
router.post("/signup/cleaner", signupRules, handleValidation, signupCleaner);

module.exports = router;
