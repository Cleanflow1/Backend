const mongoose = require("mongoose");

const branchSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    address: { type: String, trim: true, maxlength: 200, default: "" },
    phone: { type: String, trim: true, default: "" },
    // Branches are deactivated, never deleted, so old orders and jobs keep pointing at a real branch
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    // Created automatically during onboarding from the business address
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// No two branches of the same business can share a name ("Lekki" and "lekki" count as the same)
branchSchema.index(
  { business: 1, name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

branchSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Branch", branchSchema);
