const mongoose = require("mongoose");

// Keep this list in sync with the "Business Type" dropdown on the frontend
const BUSINESS_TYPES = [
  "Multi-service Cleaning",
  "Residential Cleaning",
  "Commercial Cleaning",
  "Laundry & Dry Cleaning",
  "Janitorial Services",
  "Other",
];

// Internal pipeline so your team can track each lead later
const DEMO_STATUSES = ["new", "contacted", "scheduled", "completed", "closed"];

const demoRequestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    businessName: { type: String, trim: true, maxlength: 150 },
    phone: { type: String, trim: true },
    businessType: {
      type: String,
      enum: BUSINESS_TYPES,
      default: "Multi-service Cleaning",
    },
    numberOfBranches: { type: Number, min: 1, default: 1 },
    monthlyJobs: { type: Number, min: 0, default: 100 },
    message: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: DEMO_STATUSES, default: "new" },
  },
  { timestamps: true },
);

demoRequestSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("DemoRequest", demoRequestSchema);
module.exports.BUSINESS_TYPES = BUSINESS_TYPES;
module.exports.DEMO_STATUSES = DEMO_STATUSES;
