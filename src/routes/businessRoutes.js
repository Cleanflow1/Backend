const router = require("express").Router();
const {
  completeOnboarding,
  getMyBusiness,
} = require("../controllers/businessController");
const { onboardingRules } = require("../middlewares/businessValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");

router.use(protect);

router.post(
  "/onboarding",
  onboardingRules,
  handleValidation,
  completeOnboarding,
);
router.get("/me", getMyBusiness);

module.exports = router;
