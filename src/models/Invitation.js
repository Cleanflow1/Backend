const mongoose = require("mongoose");
const { TEAM_ACCESS } = require("../constants/teamConstants");

// An invitation to join a business's team. "Expired" is not stored: it is simply expiresAt in the past.
const invitationSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    email: { type: String, required: true, lowercase: true, trim: true },
    access: { type: String, enum: TEAM_ACCESS, default: "user" },
    status: {
      type: String,
      enum: ["pending", "accepted", "revoked"],
      default: "pending",
    },
    tokenHash: { type: String, required: true }, // hash of the token in the emailed link
    expiresAt: { type: Date, required: true },
    lastSentAt: Date,
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    acceptedAt: Date,
  },
  { timestamps: true },
);

invitationSchema.index({ tokenHash: 1 }, { unique: true });
// One open invitation per email per business. Inviting again refreshes the existing one.
invitationSchema.index(
  { business: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);
invitationSchema.index({ business: 1, status: 1 });

invitationSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.tokenHash;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Invitation", invitationSchema);
