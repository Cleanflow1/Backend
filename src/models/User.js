const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    // The sign-up form only asks for email + password, so name and phone are collected later
    // (Google accounts arrive with a name, so it gets filled in automatically for them)
    name: { type: String, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true },

    password: {
      type: String,
      minlength: 8,
      select: false, // never returned by queries unless explicitly requested
      // Google users have no password
      required: function () {
        return this.authProvider === "local";
      },
    },

    authProvider: { type: String, enum: ["local", "google"], default: "local" },
    googleId: { type: String, unique: true, sparse: true },
    // Becomes true for Google sign-ups. Email/password users stay false until email verification is built.
    emailVerified: { type: Boolean, default: false },
    avatar: String,

    role: {
      type: String,
      enum: ["customer", "cleaner", "admin"],
      default: "customer",
    },
    status: {
      type: String,
      enum: ["active", "pending", "suspended"],
      default: "active",
    },
  },
  { timestamps: true },
);

// Async hooks don't take a `next` callback (works on every current Mongoose version)
userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// Used by the login endpoint later: remember to .select('+password') when loading the user
userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
