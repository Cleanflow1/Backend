const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // verification links last 24 hours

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

    // Only a SHA-256 hash of the emailed token is stored, so a database leak can't be used to verify accounts
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },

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
    delete ret.emailVerificationToken;
    delete ret.emailVerificationExpires;
    delete ret.__v;
    return ret;
  },
});

// Creates a one-time token. Returns the raw token (to email) and stores only its hash on the user.
// The caller must save the user afterwards.
userSchema.methods.createEmailVerificationToken = function () {
  const token = crypto.randomBytes(32).toString("hex");
  this.emailVerificationToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
  this.emailVerificationExpires = new Date(
    Date.now() + EMAIL_VERIFICATION_TTL_MS,
  );
  return token;
};

module.exports = mongoose.model("User", userSchema);
module.exports.EMAIL_VERIFICATION_TTL_MS = EMAIL_VERIFICATION_TTL_MS;
