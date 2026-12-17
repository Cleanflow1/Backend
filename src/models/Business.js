const mongoose = require("mongoose");
const { BUSINESS_TYPES } = require("../constants/businessTypes");

const businessSchema = new mongoose.Schema(
  {
    // One business per owner. The unique index also stops duplicates if onboarding is submitted twice at once.
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    name: { type: String, required: true, trim: true, maxlength: 100 },
    tagline: { type: String, trim: true, maxlength: 150, default: "" },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    address: { type: String, trim: true, maxlength: 200, default: "" },
    location: { type: String, trim: true, maxlength: 100, default: "" },
    logoUrl: { type: String, trim: true, default: "" },
    // Used by the dashboard to decide what "today" means
    timezone: { type: String, default: "Africa/Lagos" },
    // VAT percentage added to orders (Nigeria's standard rate is 7.5)
    taxRate: { type: Number, default: 7.5, min: 0, max: 100 },
    // True once the default staff roles and statuses have been created for this business
    staffOptionsSeeded: { type: Boolean, default: false },

    businessTypes: {
      type: [{ type: String, enum: BUSINESS_TYPES }],
      validate: {
        validator: (v) => v.length > 0,
        message: "Choose at least one service",
      },
    },
  },
  { timestamps: true },
);

businessSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Business", businessSchema);
