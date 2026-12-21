const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const Invitation = require("../models/Invitation");
const { hashInviteToken } = require("../utils/inviteToken");
const { signToken } = require("../utils/token");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// One message for every way a link can be bad (wrong, used, cancelled, expired), so it reveals nothing
const INVALID =
  "This invitation is invalid or has expired. Ask your administrator to send a new one.";

const findValidInvitation = (token) =>
  Invitation.findOne({
    tokenHash: hashInviteToken(token),
    status: "pending",
    expiresAt: { $gt: new Date() },
  }).populate("business", "name");

// Same password rules as normal sign-up
const detailsErrors = ({ name, password, confirmPassword }) => {
  const errors = [];
  if (!name || !String(name).trim())
    errors.push({ field: "name", message: "Full name is required" });
  else if (String(name).trim().length > 100)
    errors.push({ field: "name", message: "Name is too long" });

  const p = typeof password === "string" ? password : "";
  if (p.length < 8)
    errors.push({
      field: "password",
      message: "Password must be at least 8 characters",
    });
  else if (p.length > 72)
    errors.push({
      field: "password",
      message: "Password must be 72 characters or less",
    });
  else {
    if (!/[A-Za-z]/.test(p))
      errors.push({
        field: "password",
        message: "Password must contain a letter",
      });
    if (!/[0-9]/.test(p))
      errors.push({
        field: "password",
        message: "Password must contain a number",
      });
  }
  if (p !== confirmPassword)
    errors.push({
      field: "confirmPassword",
      message: "Passwords do not match",
    });
  return errors;
};

// POST /api/invitations/lookup  { token }   (public: shows "You're invited to ..." before the form)
exports.lookupInvitation = async (req, res) => {
  try {
    const invitation = await findValidInvitation(req.body.token);
    if (!invitation) return res.status(400).json({ message: INVALID });

    res.json({
      email: invitation.email,
      access: invitation.access,
      businessName: invitation.business.name,
      accountExists: Boolean(await User.exists({ email: invitation.email })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/invitations/accept  (public)
//   with a password:  { token, name, password, confirmPassword }
//   with Google:      { token, credential }
// Creates the team member's account, ready to use, and signs them in.
exports.acceptInvitation = async (req, res) => {
  try {
    const { token, credential, name, password, confirmPassword } = req.body;

    const invitation = await findValidInvitation(token);
    if (!invitation) return res.status(400).json({ message: INVALID });

    if (await User.exists({ email: invitation.email })) {
      return res.status(409).json({
        message:
          "An account with this email already exists. Log in instead, or ask for a different email to be invited.",
        code: "ACCOUNT_EXISTS",
      });
    }

    // Everything that can be checked without side effects happens before the invitation is used up
    let googleProfile = null;
    if (credential) {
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
      if (
        !payload.email_verified ||
        String(payload.email).toLowerCase() !== invitation.email
      ) {
        return res.status(400).json({
          message: `This invitation is for ${invitation.email}. Sign in with that Google account.`,
          code: "EMAIL_MISMATCH",
        });
      }
      googleProfile = payload;
    } else {
      const errors = detailsErrors({ name, password, confirmPassword });
      if (errors.length)
        return res.status(400).json({ message: "Validation failed", errors });
    }

    // Use up the invitation in one atomic step: of two simultaneous requests only one gets it
    const claimed = await Invitation.findOneAndUpdate(
      { _id: invitation._id, status: "pending" },
      { $set: { status: "accepted", acceptedAt: new Date() } },
    );
    if (!claimed) return res.status(400).json({ message: INVALID });

    const base = {
      email: invitation.email,
      emailVerified: true, // opening the emailed link proves they own the address
      role: "staff",
      business: invitation.business._id,
      businessAccess: invitation.access,
      onboarded: true, // team members never see the business onboarding wizard
    };

    let user;
    try {
      user = googleProfile
        ? await User.create({
            ...base,
            name: googleProfile.name,
            avatar: googleProfile.picture,
            googleId: googleProfile.sub,
            authProvider: "google",
          })
        : await User.create({
            ...base,
            name: String(name).trim(),
            password,
            authProvider: "local",
          });
    } catch (err) {
      // Creating the account failed, so give the invitation back
      await Invitation.updateOne(
        { _id: invitation._id },
        { $set: { status: "pending" }, $unset: { acceptedAt: 1 } },
      );
      if (err.code === 11000) {
        return res.status(409).json({
          message: "An account with this email already exists. Log in instead.",
          code: "ACCOUNT_EXISTS",
        });
      }
      throw err;
    }

    await Invitation.updateOne(
      { _id: invitation._id },
      { $set: { acceptedBy: user._id } },
    );

    res.status(201).json({
      message: `Welcome to ${invitation.business.name}`,
      token: signToken(user),
      user,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
