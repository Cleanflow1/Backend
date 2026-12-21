const router = require("express").Router();
const {
  listTeam,
  createInvitation,
  resendInvitation,
  revokeInvitation,
  updateMember,
} = require("../controllers/teamController");
const {
  inviteRules,
  invitationIdRule,
  updateMemberRules,
} = require("../middlewares/teamValidation");
const { handleValidation } = require("../middlewares/validate");
const { protect } = require("../middlewares/auth");
const { requireBusiness, requireAccess } = require("../middlewares/business");

// Managing the team is for owners and admins
router.use(protect, requireBusiness, requireAccess("owner", "admin"));

router.get("/", listTeam);
router.patch("/members/:id", updateMemberRules, handleValidation, updateMember);
router.post("/invitations", inviteRules, handleValidation, createInvitation);
router.post(
  "/invitations/:id/resend",
  invitationIdRule,
  handleValidation,
  resendInvitation,
);
router.delete(
  "/invitations/:id",
  invitationIdRule,
  handleValidation,
  revokeInvitation,
);

module.exports = router;
