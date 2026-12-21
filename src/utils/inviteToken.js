const crypto = require("crypto");

// The link carries a long random token. Only its SHA-256 hash is stored, so a leaked database
// cannot be used to accept invitations.
exports.createInviteToken = () => crypto.randomBytes(32).toString("hex");
exports.hashInviteToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");
