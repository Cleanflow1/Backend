const router = require("express").Router();
const {
  listCustomers,
  createCustomer,
  getCustomer,
  updateCustomer,
} = require("../controllers/customerController");
const {
  listCustomerRules,
  createCustomerRules,
  customerIdRule,
  updateCustomerRules,
} = require("../middlewares/customerValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");
const { requireBusiness } = require("../middlewares/business");

router.use(protect, requireBusiness);

router.get("/", listCustomerRules, handleValidation, listCustomers);
router.post("/", createCustomerRules, handleValidation, createCustomer);
router.get("/:id", customerIdRule, handleValidation, getCustomer);
router.patch("/:id", updateCustomerRules, handleValidation, updateCustomer);

module.exports = router;
