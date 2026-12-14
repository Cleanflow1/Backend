const mongoose = require("mongoose");
const { CUSTOMER_STATUSES } = require("../constants/orderConstants");

// A customer record in the business's CRM. This is not a login.
const customerSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    address: { type: String, trim: true, maxlength: 200, default: "" },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: CUSTOMER_STATUSES, default: "Active" },
  },
  { timestamps: true },
);

customerSchema.index({ business: 1, name: 1 });

customerSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Customer", customerSchema);
