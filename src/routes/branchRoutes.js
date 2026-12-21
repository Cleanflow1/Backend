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
const { protect } = require("../middlewares/auth");
const { requireBusiness, requireAccess } = require("../middlewares/business");

router.use(protect, requireBusiness);

router.get("/", listBranches);
router.post(
  "/",
  requireAccess("owner", "admin"),
  createBranchRules,
  handleValidation,
  createBranch,
);
router.patch(
  "/:id",
  requireAccess("owner", "admin"),
  updateBranchRules,
  handleValidation,
  updateBranch,
);

module.exports = router;
