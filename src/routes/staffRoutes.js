const router = require("express").Router();
const {
  getStaffOptions,
  listStaff,
  createStaff,
  getStaff,
  updateStaff,
} = require("../controllers/staffController");
const {
  listStaffRules,
  createStaffRules,
  staffIdRule,
  updateStaffRules,
} = require("../middlewares/staffValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect, authorize } = require("../middlewares/auth");
const { requireBusiness } = require("../middlewares/business");

router.use(protect, requireBusiness);

// "/options" must come before "/:id", or Express would treat the word "options" as a staff id
router.get("/options", getStaffOptions);
router.get("/", listStaffRules, handleValidation, listStaff);
router.get("/:id", staffIdRule, handleValidation, getStaff);
router.post(
  "/",
  authorize("owner", "admin"),
  createStaffRules,
  handleValidation,
  createStaff,
);
router.patch(
  "/:id",
  authorize("owner", "admin"),
  updateStaffRules,
  handleValidation,
  updateStaff,
);

module.exports = router;
