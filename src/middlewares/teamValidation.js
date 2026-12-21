const { body, param } = require("express-validator");
const { TEAM_ACCESS, MEMBER_STATUSES } = require("../constants/teamConstants");

const tokenRule = () =>
  body("token")
    .isString()
    .withMessage("Invitation token is required")
    .trim()
    .isLength({ min: 64, max: 64 })
    .withMessage("This invitation link is invalid")
    .isHexadecimal()
    .withMessage("This invitation link is invalid");

// ---- sent by owners and admins ----
exports.inviteRules = [
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Valid email is required"),
  body("access")
    .optional({ values: "falsy" })
    .isIn(TEAM_ACCESS)
    .withMessage(`Access must be one of: ${TEAM_ACCESS.join(", ")}`),
];

exports.invitationIdRule = [
  param("id").isMongoId().withMessage("Invalid invitation id"),
];

exports.updateMemberRules = [
  param("id").isMongoId().withMessage("Invalid user id"),
  body("access")
    .optional()
    .isIn(TEAM_ACCESS)
    .withMessage(`Access must be one of: ${TEAM_ACCESS.join(", ")}`),
  body("status")
    .optional()
    .isIn(MEMBER_STATUSES)
    .withMessage(`Status must be one of: ${MEMBER_STATUSES.join(", ")}`),
];

// ---- public: the person opening the emailed link ----
exports.lookupRules = [tokenRule()];

// Name and password are checked in the controller, because they are only needed when the person
// is NOT signing in with Google
exports.acceptRules = [
  tokenRule(),
  body("credential")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Invalid Google credential"),
];
