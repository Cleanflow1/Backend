const router = require("express").Router();
const {
  listStaff,
  createStaff,
  getStaff,
  updateStaff,
  deleteStaff,
} = require("../controllers/staffController");
const {
  getStaffOptions,
  createOption,
  updateOption,
  deleteOption,
} = require("../controllers/staffOptionController");
const {
  listStaffRules,
  createStaffRules,
  staffIdRule,
  updateStaffRules,
  createOptionRules,
  updateOptionRules,
  optionIdRule,
} = require("../middlewares/staffValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");
const { requireBusiness, requireAccess } = require("../middlewares/business");
const { seedStaffOptions } = require("../middlewares/staffSeed");

const owner = requireAccess("owner", "admin");

router.use(protect, requireBusiness, seedStaffOptions);

// Fixed paths first, so "options", "roles" and "statuses" are never mistaken for a staff id
router.get("/options", getStaffOptions);

router.post(
  "/roles",
  owner,
  createOptionRules,
  handleValidation,
  createOption("role"),
);
router.patch(
  "/roles/:id",
  owner,
  updateOptionRules,
  handleValidation,
  updateOption("role"),
);
router.delete(
  "/roles/:id",
  owner,
  optionIdRule,
  handleValidation,
  deleteOption("role"),
);

router.post(
  "/statuses",
  owner,
  createOptionRules,
  handleValidation,
  createOption("status"),
);
router.patch(
  "/statuses/:id",
  owner,
  updateOptionRules,
  handleValidation,
  updateOption("status"),
);
router.delete(
  "/statuses/:id",
  owner,
  optionIdRule,
  handleValidation,
  deleteOption("status"),
);

router.get("/", listStaffRules, handleValidation, listStaff);
router.post("/", owner, createStaffRules, handleValidation, createStaff);
router.get("/:id", staffIdRule, handleValidation, getStaff);
router.patch("/:id", owner, updateStaffRules, handleValidation, updateStaff);
router.delete("/:id", owner, staffIdRule, handleValidation, deleteStaff);

module.exports = router;
