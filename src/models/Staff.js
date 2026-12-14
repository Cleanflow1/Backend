const mongoose = require("mongoose");
const { STAFF_ROLES, STAFF_STATUSES } = require("../constants/staffConstants");

// A team member record (HR side). It is not a login yet: inviting staff to sign in comes later,
// and will link a User to this record.
const staffSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, enum: STAFF_ROLES, default: "Laundry Staff" },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    status: { type: String, enum: STAFF_STATUSES, default: "Active" },
  },
  { timestamps: true },
);

staffSchema.index({ business: 1, branch: 1, name: 1 });

// The same email can't be used for two team members of one business. Staff without an email are not affected.
staffSchema.index(
  { business: 1, email: 1 },
  { unique: true, partialFilterExpression: { email: { $gt: "" } } },
);

staffSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Staff", staffSchema);
