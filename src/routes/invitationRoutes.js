const router = require("express").Router();
const {
  lookupInvitation,
  acceptInvitation,
} = require("../controllers/invitationController");
const { lookupRules, acceptRules } = require("../middlewares/teamValidation");
const { handleValidation } = require("../middlewares/validate");

// Public: the person opening the emailed link has no account (and no token) yet
router.post("/lookup", lookupRules, handleValidation, lookupInvitation);
router.post("/accept", acceptRules, handleValidation, acceptInvitation);

module.exports = router;
