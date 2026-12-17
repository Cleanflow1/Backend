const mongoose = require("mongoose");
const { STAFF_OPTION_TYPES } = require("../constants/staffConstants");

// One row per role or status a business has defined for its team, e.g. { type: 'role', name: 'Supervisor' }
const staffOptionSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    type: { type: String, enum: STAFF_OPTION_TYPES, required: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    // Statuses only: does staff in this status count as working? (dashboard, Active Staff card)
    countsAsActive: { type: Boolean, default: false },
    // Built-in rows cannot be renamed or deleted
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// A business can't have two roles (or two statuses) with the same name, ignoring upper/lower case
staffOptionSchema.index(
  { business: 1, type: 1, name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

staffOptionSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("StaffOption", staffOptionSchema);
