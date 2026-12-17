const mongoose = require("mongoose");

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
    // Both point at rows the business manages itself (see StaffOption)
    role: { type: mongoose.Schema.Types.ObjectId, ref: "StaffOption" },
    status: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StaffOption",
      required: true,
    },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
  },
  { timestamps: true },
);

staffSchema.index({ business: 1, branch: 1, name: 1 });
staffSchema.index({ business: 1, role: 1 });
staffSchema.index({ business: 1, status: 1 });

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
