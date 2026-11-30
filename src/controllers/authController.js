const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { sendEmail } = require("../utils/mailer");
const { otpEmail } = require("../utils/emailTemplates");
const {
  OTP_TTL_MS,
  MAX_OTP_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  generateOtp,
  hashOtp,
  safeEqual,
} = require("../utils/otp");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// Saves a fresh code on the user (replacing any older one) and emails it. A failed email is logged,
// never thrown, because the account is already saved and the user can ask for another code.
const issueOtp = async (user) => {
  const otp = generateOtp();

  user.emailOtpHash = hashOtp(user.email, otp);
  user.emailOtpExpires = new Date(Date.now() + OTP_TTL_MS);
  user.emailOtpAttempts = 0;
  await user.save();

  // Local development without Brevo configured: print the code so you can still test the flow
  if (!process.env.BREVO_API_KEY) {
    console.log(`[dev] Verification code for ${user.email}: ${otp}`);
  }

  const { subject, html } = otpEmail({
    name: user.name,
    otp,
    minutes: OTP_TTL_MS / 60000,
  });
  sendEmail({ to: user.email, subject, html }).catch((err) =>
    console.error("Verification email failed:", err.message),
  );
};

// POST /api/auth/signup
exports.signup = async (req, res) => {
  try {
    // Only email + password are read. Role and status are always set by the server.
    const { email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      const message =
        existing.authProvider === "google"
          ? 'This email is registered with Google. Please use "Continue with Google".'
          : "Email already registered. If you have not verified it yet, request a new verification code.";
      return res.status(409).json({ message });
    }

    const user = new User({ email, password, authProvider: "local" });
    await issueOtp(user);

    // No token yet: the user must verify their email first
    res.status(201).json({
      message:
        "Account created. We sent a 6-digit verification code to your email.",
      user,
    });
  } catch (err) {
    // Two requests with the same email at the same moment can slip past findOne
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email already registered" });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/auth/verify-email  { email, otp }
exports.verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    // The attempt counter goes up BEFORE the code is checked, in one atomic database step. That way
    // parallel requests can't squeeze in extra guesses, and only MAX_OTP_ATTEMPTS guesses are ever possible.
    const user = await User.findOneAndUpdate(
      {
        email,
        authProvider: "local",
        emailVerified: false,
        emailOtpExpires: { $gt: new Date() },
        emailOtpAttempts: { $lt: MAX_OTP_ATTEMPTS },
      },
      { $inc: { emailOtpAttempts: 1 } },
      { new: true },
    ).select("+emailOtpHash +emailOtpExpires +emailOtpAttempts");

    // Unknown email, already verified, expired, or out of attempts: one message for all of them
    if (!user || !user.emailOtpHash) {
      return res.status(400).json({
        message:
          "This code is invalid or has expired. Please request a new one.",
      });
    }

    if (!safeEqual(hashOtp(email, otp), user.emailOtpHash)) {
      const left = MAX_OTP_ATTEMPTS - user.emailOtpAttempts;
      return res.status(400).json({
        message:
          left > 0
            ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`
            : "Too many incorrect attempts. Please request a new code.",
      });
    }

    if (user.status === "suspended") {
      return res
        .status(403)
        .json({ message: "Your account has been suspended" });
    }

    user.emailVerified = true;
    user.emailOtpHash = undefined; // single use
    user.emailOtpExpires = undefined;
    user.emailOtpAttempts = undefined;
    await user.save();

    res.json({
      message: "Email verified successfully",
      token: signToken(user), // signed in straight after verifying
      user,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Sends a fresh code unless one was sent in the last minute. The user must have been loaded
// with .select('+emailOtpExpires').
const sendOtpIfAllowed = async (user) => {
  const lastSent = user.emailOtpExpires
    ? user.emailOtpExpires.getTime() - OTP_TTL_MS
    : 0;
  if (Date.now() - lastSent >= RESEND_COOLDOWN_MS) {
    await issueOtp(user);
  }
};

// POST /api/auth/resend-verification  { email }
exports.resendVerification = async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email }).select(
      "+emailOtpExpires",
    );

    if (user && user.authProvider === "local" && !user.emailVerified) {
      await sendOtpIfAllowed(user);
    }

    // Same answer whether or not the email exists, so this can't be used to discover who has an account
    res.json({
      message:
        "If that email is waiting for verification, a new code has been sent.",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
// Compared against when the email doesn't exist, so "no such user" takes as long as "wrong password"
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);
const BAD_LOGIN = { message: "Invalid email or password" };

// POST /api/auth/login  { email, password }
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select(
      "+password +lockUntil +failedLoginAttempts +emailOtpExpires",
    );

    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      return res.status(401).json(BAD_LOGIN);
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutes = Math.ceil(
        (user.lockUntil.getTime() - Date.now()) / 60000,
      );
      return res.status(429).json({
        message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        code: "ACCOUNT_LOCKED",
      });
    }

    // Google-only accounts have no password to check
    if (!user.password) {
      return res.status(401).json({
        message:
          'This account uses Google sign-in. Please use "Continue with Google".',
        code: "USE_GOOGLE",
      });
    }

    if (!(await user.comparePassword(password))) {
      // Count the failure atomically, and lock the account once the limit is reached
      const updated = await User.findByIdAndUpdate(
        user._id,
        { $inc: { failedLoginAttempts: 1 } },
        { new: true },
      ).select("+failedLoginAttempts");

      if (updated && updated.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        await User.updateOne(
          { _id: user._id },
          {
            $set: {
              lockUntil: new Date(Date.now() + LOGIN_LOCK_MS),
              failedLoginAttempts: 0,
            },
          },
        );
      }
      return res.status(401).json(BAD_LOGIN);
    }

    // ---- The password is correct from here on ----

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } },
      );
    }

    if (user.status === "suspended") {
      return res.status(403).json({
        message: "Your account has been suspended",
        code: "ACCOUNT_SUSPENDED",
      });
    }

    // Unverified email: send a code (if the last one is more than a minute old) and tell the frontend
    // to show the code screen
    if (!user.emailVerified) {
      await sendOtpIfAllowed(user);
      return res.status(403).json({
        message:
          "Please verify your email to continue. Enter the code we emailed you, or request a new one.",
        code: "EMAIL_NOT_VERIFIED",
        email: user.email,
      });
    }

    if (user.status === "pending") {
      return res.status(403).json({
        message: "Your account is awaiting approval",
        code: "ACCOUNT_PENDING",
      });
    }

    res.json({
      message: "Logged in successfully",
      token: signToken(user),
      user,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/auth/me  (protected)
exports.me = (req, res) => res.json({ user: req.user });

// POST /api/auth/google  { credential }  (the ID token from Google's button)
exports.googleAuth = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential)
      return res.status(400).json({ message: "Missing credential" });

    // Verifies signature, expiry, and that the token was issued for YOUR client ID
    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      return res.status(401).json({ message: "Invalid Google token" });
    }

    const { sub, name, picture } = payload;
    const email = payload.email?.toLowerCase();

    if (!email || !payload.email_verified) {
      return res.status(401).json({ message: "Google email not verified" });
    }

    let user = await User.findOne({ $or: [{ googleId: sub }, { email }] });
    let isNewUser = false;

    if (!user) {
      user = await User.create({
        email,
        name,
        avatar: picture,
        googleId: sub,
        authProvider: "google",
        emailVerified: true,
      });
      isNewUser = true;
    } else {
      if (user.status === "suspended") {
        return res
          .status(403)
          .json({ message: "Your account has been suspended" });
      }

      if (!user.googleId) {
        // If the email/password account was never verified, whoever set its password may not own the
        // email. Google has just verified the owner, so link Google and remove the unverified password.
        // A verified account keeps its password.
        const wasVerified = user.emailVerified;
        user.googleId = sub;
        user.emailVerified = true;
        user.emailOtpHash = undefined;
        user.emailOtpExpires = undefined;
        user.emailOtpAttempts = undefined;
        if (!user.name) user.name = name;
        if (!user.avatar) user.avatar = picture;
        if (!wasVerified) {
          user.password = undefined;
          user.authProvider = "google";
        }
        await user.save();
      }
    }

    res.status(isNewUser ? 201 : 200).json({
      message: isNewUser
        ? "Account created successfully"
        : "Signed in successfully",
      token: signToken(user),
      user,
      isNewUser,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "Account already exists, please try again" });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
