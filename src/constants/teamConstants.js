// "user" = staff access, "admin" = admin access (the two choices in the Invite a worker form).
// What each level may DO is decided per route; the Settings screen will refine it later.
exports.TEAM_ACCESS = ["user", "admin"];
exports.MEMBER_STATUSES = ["active", "suspended"];

exports.INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // an invitation link works for 7 days
exports.INVITE_RESEND_COOLDOWN_MS = 60 * 1000; // at most one email a minute per invitation
