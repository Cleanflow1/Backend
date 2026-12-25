const mongoose = require("mongoose");

const sourceSchema = new mongoose.Schema(
  {
    citation: { type: String, required: true },
    title: { type: String, required: true, maxlength: 200 },
    url: { type: String, required: true, maxlength: 2048 },
  },
  { _id: false },
);

const advisorTurnSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdvisorConversation",
      required: true,
    },
    question: { type: String, required: true, maxlength: 1000 },
    answer: { type: String, required: true, maxlength: 10000 },
    sources: { type: [sourceSchema], default: [] },
    metrics: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true },
);

advisorTurnSchema.index({
  business: 1,
  user: 1,
  conversation: 1,
  createdAt: -1,
});

advisorTurnSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("AdvisorTurn", advisorTurnSchema);
