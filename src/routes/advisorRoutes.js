const router = require("express").Router();
const {
  getOverview,
  listConversations,
  getConversation,
  ask,
} = require("../controllers/advisorController");
const {
  overviewRules,
  conversationListRules,
  conversationIdRules,
  askRules,
} = require("../middlewares/advisorValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");
const { requireBusiness, requireAccess } = require("../middlewares/business");

router.use(protect, requireBusiness, requireAccess("owner", "admin"));

router.get("/overview", overviewRules, handleValidation, getOverview);
router.get(
  "/conversations",
  conversationListRules,
  handleValidation,
  listConversations,
);
router.get(
  "/conversations/:id",
  conversationIdRules,
  handleValidation,
  getConversation,
);
router.post("/ask", askRules, handleValidation, ask);

module.exports = router;
