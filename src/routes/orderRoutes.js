const router = require("express").Router();
const {
  getOrderOptions,
  createOrder,
  listOrders,
  getOrder,
  updateOrderStatus,
} = require("../controllers/orderController");
const {
  createOrderRules,
  listOrderRules,
  orderIdRule,
  updateStatusRules,
} = require("../middlewares/orderValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");
const { requireBusiness } = require("../middlewares/business");

router.use(protect, requireBusiness);

// "/options" must come before "/:id", or Express would treat the word "options" as an order id
router.get("/options", getOrderOptions);
router.get("/", listOrderRules, handleValidation, listOrders);
router.post("/", createOrderRules, handleValidation, createOrder);
router.get("/:id", orderIdRule, handleValidation, getOrder);
router.patch(
  "/:id/status",
  updateStatusRules,
  handleValidation,
  updateOrderStatus,
);

module.exports = router;
