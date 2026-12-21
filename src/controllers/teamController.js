const User = require("../models/User");
const Invitation = require("../models/Invitation");
const { sendEmail } = require("../utils/mailer");
const { invitationEmail } = require("../utils/emailTemplates");
const { createInviteToken, hashInviteToken } = require("../utils/inviteToken");
const frontendUrl = require("../utils/frontendUrl");
const {
  INVITE_TTL_MS,
  INVITE_RESEND_COOLDOWN_MS,
} = require("../constants/teamConstants");

const same = (a, b) => String(a) === String(b);

// Emails the invitation link. Returns true only if an email really went out, so the screen can tell the
// inviter when it didn't (and offer "Resend") instead of pretending it worked.
const sendInviteEmail = async ({ invitation, rawToken, business, inviter }) => {
  const link = `${frontendUrl()}/accept-invite?token=${rawToken}`;

  // Local development without Brevo configured: print the link so the flow can still be tested
  if (!process.env.BREVO_API_KEY)
    console.log(`[dev] Invitation link for ${invitation.email}: ${link}`);

  const { subject, html } = invitationEmail({
    businessName: business.name,
    inviterName: inviter.name,
    access: invitation.access,
    link,
    days: INVITE_TTL_MS / (24 * 60 * 60 * 1000),
  });

  try {
    return (await sendEmail({ to: invitation.email, subject, html })) === true;
  } catch (err) {
    console.error("Invitation email failed:", err.message);
    return false;
  }
};

const inviteResponse = (res, status, invitation, emailSent, sentMessage) =>
  res.status(status).json({
    message: emailSent
      ? sentMessage
      : "Invitation saved, but the email could not be sent. Try resending it.",
    emailSent,
    invitation,
  });

// GET /api/team  -> everyone with login access, plus open invitations (feeds the App Users page)
exports.listTeam = async (req, res) => {
  try {
    const businessId = req.business._id;

    const [owner, members, invitations] = await Promise.all([
      User.findById(req.business.owner).select("name email status createdAt"),
      User.find({ business: businessId })
        .sort({ createdAt: 1 })
        .select("name email status businessAccess createdAt"),
      Invitation.find({
        business: businessId,
        status: "pending",
        expiresAt: { $gt: new Date() },
      }).sort({
        createdAt: -1,
      }),
    ]);

    const rows = [
      ...(owner
        ? [
            {
              _id: owner._id,
              name: owner.name,
              email: owner.email,
              access: "owner",
              status: owner.status,
              createdAt: owner.createdAt,
            },
          ]
        : []),
      ...members.map((m) => ({
        _id: m._id,
        name: m.name,
        email: m.email,
        access: m.businessAccess,
        status: m.status,
        createdAt: m.createdAt,
      })),
    ];

    res.json({
      members: rows,
      invitations,
      summary: {
        total: rows.length,
        owners: rows.filter((r) => r.access === "owner").length,
        admins: rows.filter((r) => r.access === "admin").length,
        users: rows.filter((r) => r.access === "user").length,
        pendingInvitations: invitations.length,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/team/invitations  { email, access }
exports.createInvitation = async (req, res) => {
  try {
    const email = req.body.email;
    const access = req.body.access || "user";
    const businessId = req.business._id;

    // One person, one account: an email that already has a CleanFlow account cannot join a second business
    if (await User.exists({ email })) {
      return res.status(409).json({
        message:
          "This email already has a CleanFlow account. Invite a different email address.",
        code: "ACCOUNT_EXISTS",
      });
    }

    // Inviting the same email again refreshes the open invitation (new link, new expiry, possibly new access)
    // instead of creating a second one. The old link stops working.
    const rawToken = createInviteToken();
    const invitation = await Invitation.findOneAndUpdate(
      { business: businessId, email, status: "pending" },
      {
        $set: {
          access,
          tokenHash: hashInviteToken(rawToken),
          expiresAt: new Date(Date.now() + INVITE_TTL_MS),
          invitedBy: req.user._id,
          lastSentAt: new Date(),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );

    const emailSent = await sendInviteEmail({
      invitation,
      rawToken,
      business: req.business,
      inviter: req.user,
    });
    inviteResponse(res, 201, invitation, emailSent, "Invitation sent");
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({
          message: "An invitation for this email is already being created",
        });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/team/invitations/:id/resend
exports.resendInvitation = async (req, res) => {
  try {
    const invitation = await Invitation.findOne({
      _id: req.params.id,
      business: req.business._id,
      status: "pending",
    });
    if (!invitation)
      return res.status(404).json({ message: "Invitation not found" });

    if (
      invitation.lastSentAt &&
      Date.now() - invitation.lastSentAt.getTime() < INVITE_RESEND_COOLDOWN_MS
    ) {
      return res
        .status(429)
        .json({
          message: "Please wait a minute before resending this invitation",
        });
    }

    // A new link replaces the old one
    const rawToken = createInviteToken();
    invitation.tokenHash = hashInviteToken(rawToken);
    invitation.expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    invitation.lastSentAt = new Date();
    await invitation.save();

    const emailSent = await sendInviteEmail({
      invitation,
      rawToken,
      business: req.business,
      inviter: req.user,
    });
    inviteResponse(res, 200, invitation, emailSent, "Invitation sent again");
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/team/invitations/:id  (cancel an invitation that has not been accepted)
exports.revokeInvitation = async (req, res) => {
  try {
    const invitation = await Invitation.findOne({
      _id: req.params.id,
      business: req.business._id,
      status: "pending",
    });
    if (!invitation)
      return res.status(404).json({ message: "Invitation not found" });

    invitation.status = "revoked";
    await invitation.save();
    res.json({ message: "Invitation cancelled" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/team/members/:id  { access?, status? }   ("Make admin" / "Make user", and switching someone off)
exports.updateMember = async (req, res) => {
  try {
    const { access, status } = req.body;
    if (access === undefined && status === undefined) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    // Filtering by business also keeps the owner (who has no `business` field) and other companies' users out
    const member = await User.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!member)
      return res.status(404).json({ message: "Team member not found" });

    // Nobody can lock themselves out or change their own level
    if (same(member._id, req.user._id)) {
      return res
        .status(400)
        .json({ message: "You cannot change your own access" });
    }

    if (access !== undefined) member.businessAccess = access;
    if (status !== undefined) member.status = status;
    await member.save();

    res.json({
      message: "Team member updated",
      member: {
        _id: member._id,
        name: member.name,
        email: member.email,
        access: member.businessAccess,
        status: member.status,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
