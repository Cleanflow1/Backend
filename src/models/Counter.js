const mongoose = require("mongoose");

// One row per business per number series, e.g. { business, key: 'order', seq: 41 }
const counterSchema = new mongoose.Schema({
  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Business",
    required: true,
  },
  key: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

counterSchema.index({ business: 1, key: 1 }, { unique: true });

module.exports = mongoose.model("Counter", counterSchema);
