const mongoose = require("mongoose");

const advisorConversationSchema = new mongoose.Schema(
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
    title: { type: String, required: true, trim: true, maxlength: 100 },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

advisorConversationSchema.index({ business: 1, user: 1, lastMessageAt: -1 });

advisorConversationSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model(
  "AdvisorConversation",
  advisorConversationSchema,
);
