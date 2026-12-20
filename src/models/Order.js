const mongoose = require("mongoose");
const { toNaira } = require("../utils/money");
const {
  ORDER_TYPES,
  PAYMENT_METHODS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} = require("../constants/orderConstants");

// All money fields below are whole kobo. toJSON converts them to naira for the API.
const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    service: { type: String, trim: true, maxlength: 100, default: "" },
    quantity: { type: Number, required: true, min: 0.001 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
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
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    // Copied from the customer at the time of the order: the list can search and show names without a join,
    // and old orders keep the name they were created with
    customerName: { type: String, required: true },
    customerPhone: { type: String, default: "" },

    orderNumber: { type: String, required: true },
    orderType: { type: String, enum: ORDER_TYPES, default: "Walk-in" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "Cash" },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    instructions: { type: String, trim: true, maxlength: 500, default: "" },
    pickupDate: Date,
    deliveryDate: Date,

    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0 }, // percent applied to this order, kept so old orders never change
    tax: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },

    status: { type: String, enum: ORDER_STATUSES, default: "Received" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "Pending" },

    // The team member doing the work. Staff job counts, revenue and rating are all worked out from this.
    assignedStaff: { type: mongoose.Schema.Types.ObjectId, ref: "Staff" },
    // The customer's rating of a delivered or completed order. It counts towards the assigned staff member's rating.
    rating: {
      score: { type: Number, min: 1, max: 5 },
      comment: { type: String, trim: true, maxlength: 300 },
      ratedAt: Date,
    },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

orderSchema.index({ business: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ business: 1, branch: 1, createdAt: -1 });
orderSchema.index({ business: 1, status: 1 });
orderSchema.index({ business: 1, assignedStaff: 1, status: 1 });

const MONEY_FIELDS = ["subtotal", "discount", "deliveryFee", "tax", "total"];

orderSchema.set("toJSON", {
  transform: (_doc, ret) => {
    for (const field of MONEY_FIELDS) {
      if (typeof ret[field] === "number") ret[field] = toNaira(ret[field]);
    }
    ret.items = (ret.items || []).map((item) => ({
      ...item,
      unitPrice: toNaira(item.unitPrice),
      lineTotal: toNaira(item.lineTotal),
    }));
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Order", orderSchema);
