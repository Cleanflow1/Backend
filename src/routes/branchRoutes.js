const router = require("express").Router();
const {
  listBranches,
  createBranch,
  updateBranch,
} = require("../controllers/branchController");
const {
  createBranchRules,
  updateBranchRules,
} = require("../middlewares/branchValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect, authorize } = require("../middlewares/auth");
const { requireBusiness } = require("../middlewares/business");

router.use(protect, requireBusiness);

router.get("/", listBranches);
router.post(
  "/",
  authorize("owner", "admin"),
  createBranchRules,
  handleValidation,
  createBranch,
);
router.patch(
  "/:id",
  authorize("owner", "admin"),
  updateBranchRules,
  handleValidation,
  updateBranch,
);

module.exports = router;
