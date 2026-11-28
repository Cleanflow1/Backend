const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { EMAIL_VERIFICATION_TTL_MS } = require("../models/User");
const { sendEmail } = require("../utils/mailer");
const { verifyEmailEmail } = require("../utils/emailTemplates");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const RESEND_COOLDOWN_MS = 60 * 1000; // at most one verification email per minute per account

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// Where the emailed link points. FRONTEND_URL wins; otherwise the first CLIENT_URL entry.
const frontendUrl = () =>
  (
    process.env.FRONTEND_URL ||
    (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0]
  )
    .trim()
    .replace(/\/$/, "");

// Saves a fresh token on the user and emails the link. A failed email is logged, never thrown,
// because the account is already saved and the user can ask for another link.
const issueVerification = async (user) => {
  const token = user.createEmailVerificationToken();
  await user.save();

  const link = `${frontendUrl()}/verify-email?token=${token}`;

  // Local development without Brevo configured: print the link so you can still test the flow
  if (!process.env.BREVO_API_KEY) {
    console.log(`[dev] Verification link for ${user.email}: ${link}`);
  }

  const { subject, html } = verifyEmailEmail({ name: user.name, link });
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
          : "Email already registered. If you have not verified it yet, request a new verification email.";
      return res.status(409).json({ message });
    }

    const user = new User({ email, password, authProvider: "local" });
    await issueVerification(user);

    // No token yet: the user must verify their email first
    res.status(201).json({
      message:
        "Account created. Check your email for a link to verify your account.",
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

// POST /api/auth/verify-email  { token }
exports.verifyEmail = async (req, res) => {
  try {
    const hashed = crypto
      .createHash("sha256")
      .update(req.body.token)
      .digest("hex");

    const user = await User.findOne({
      emailVerificationToken: hashed,
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationToken +emailVerificationExpires");

    if (!user) {
      return res.status(400).json({
        message:
          "This verification link is invalid or has expired. Please request a new one.",
      });
    }

    if (user.status === "suspended") {
      return res
        .status(403)
        .json({ message: "Your account has been suspended" });
    }

    user.emailVerified = true;
    user.emailVerificationToken = undefined; // single use
    user.emailVerificationExpires = undefined;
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

// POST /api/auth/resend-verification  { email }
exports.resendVerification = async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email }).select(
      "+emailVerificationExpires",
    );

    if (user && user.authProvider === "local" && !user.emailVerified) {
      // The expiry date tells us when the last link was sent
      const lastSent = user.emailVerificationExpires
        ? user.emailVerificationExpires.getTime() - EMAIL_VERIFICATION_TTL_MS
        : 0;
      if (Date.now() - lastSent >= RESEND_COOLDOWN_MS) {
        await issueVerification(user);
      }
    }

    // Same answer whether or not the email exists, so this can't be used to discover who has an account
    res.json({
      message:
        "If that email is waiting for verification, a new link has been sent.",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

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
        user.emailVerificationToken = undefined;
        user.emailVerificationExpires = undefined;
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
