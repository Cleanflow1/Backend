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
    // True for Google sign-ups. Email/password users become true after entering the emailed code.
    emailVerified: { type: Boolean, default: false },
    avatar: String,

    // Email verification code. Only a keyed hash of the code is stored, never the code itself.
    emailOtpHash: { type: String, select: false },
    emailOtpExpires: { type: Date, select: false },
    emailOtpAttempts: { type: Number, default: 0, select: false },

    // Brute-force protection for password logins
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },

    // 'owner' is a business owner; accounts become one when they complete onboarding
    // 'staff' = a team member who joined through an invitation
    role: {
      type: String,
      enum: ["customer", "cleaner", "owner", "staff", "admin"],
      default: "customer",
    },
    // False until the business onboarding wizard is finished. The frontend redirects to /onboarding while false.
    onboarded: { type: Boolean, default: false },

    // Set for team members who joined through an invitation. Owners are found through Business.owner instead.
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business" },
    businessAccess: { type: String, enum: ["admin", "user"] },
    status: {
      type: String,
      enum: ["active", "pending", "suspended"],
      default: "active",
    },
  },
  { timestamps: true },
);

userSchema.index({ business: 1 });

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
    delete ret.emailOtpHash;
    delete ret.emailOtpExpires;
    delete ret.emailOtpAttempts;
    delete ret.failedLoginAttempts;
    delete ret.lockUntil;
    // One simple field for the frontend: 'owner', 'admin', 'user', or null (no business yet)
    ret.access = ret.role === "owner" ? "owner" : ret.businessAccess || null;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
