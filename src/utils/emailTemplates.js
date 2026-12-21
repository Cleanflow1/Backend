// User-submitted text is escaped before going into HTML so nobody can inject markup or links into your emails.
const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Strip line breaks so user input can never break a subject line
const oneLine = (value = "") =>
  String(value)
    .replace(/[\r\n]+/g, " ")
    .trim();

const layout = (title, body) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1f2d52;">
  <div style="background:#1f2d52;color:#ffffff;padding:16px 24px;border-radius:8px 8px 0 0;">
    <strong style="font-size:18px;">CleanFlow Africa</strong>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:24px;border-radius:0 0 8px 8px;">
    <h2 style="margin-top:0;">${title}</h2>
    ${body}
  </div>
</div>`;

const row = (label, value) =>
  value || value === 0
    ? `<tr>
         <td style="padding:6px 12px 6px 0;color:#6b7280;vertical-align:top;">${label}</td>
         <td style="padding:6px 0;"><strong>${escapeHtml(value)}</strong></td>
       </tr>`
    : "";

// Sent to your sales team
exports.demoNotificationEmail = (demo) => ({
  subject: `New demo request: ${oneLine(demo.businessName || demo.name)}`,
  html: layout(
    "New demo request",
    `<table style="border-collapse:collapse;width:100%;">
       ${row("Name", demo.name)}
       ${row("Email", demo.email)}
       ${row("Phone", demo.phone)}
       ${row("Business", demo.businessName)}
       ${row("Business type", demo.businessType)}
       ${row("Branches", demo.numberOfBranches)}
       ${row("Monthly jobs", demo.monthlyJobs)}
     </table>
     ${
       demo.message
         ? `<p style="margin-bottom:4px;color:#6b7280;">Message</p>
            <p style="margin-top:0;white-space:pre-wrap;">${escapeHtml(demo.message)}</p>`
         : ""
     }
     <p style="color:#6b7280;font-size:13px;">Reply to this email to reach ${escapeHtml(demo.name)} directly.</p>`,
  ),
});

// Sent to the person who filled in the form
exports.demoConfirmationEmail = (demo) => ({
  subject: "We received your demo request",
  html: layout(
    `Thanks, ${escapeHtml(demo.name)}!`,
    `<p>We have received your request for a CleanFlow Africa demo and our team will contact you shortly to arrange a personalised walkthrough.</p>
     <p>Here is what you sent us:</p>
     <table style="border-collapse:collapse;width:100%;">
       ${row("Business", demo.businessName)}
       ${row("Business type", demo.businessType)}
       ${row("Branches", demo.numberOfBranches)}
       ${row("Monthly jobs", demo.monthlyJobs)}
     </table>
     <p style="color:#6b7280;font-size:13px;">If you did not make this request, you can ignore this email.</p>`,
  ),
});

// Sent after email/password sign-up and when a new code is requested
exports.otpEmail = ({ name, otp, minutes }) => ({
  subject: "Your CleanFlow Africa verification code",
  html: layout(
    name ? `Hi ${escapeHtml(name)}, verify your email` : "Verify your email",
    `<p>Enter this code in the app to confirm your email address:</p>
     <p style="margin:24px 0;text-align:center;">
       <span style="display:inline-block;background:#f3f4f6;border-radius:8px;padding:14px 28px;font-size:32px;font-weight:bold;letter-spacing:10px;color:#1f2d52;">${escapeHtml(otp)}</span>
     </p>
     <p style="color:#6b7280;font-size:13px;">This code expires in ${escapeHtml(minutes)} minutes. Never share it with anyone, including people who claim to be from CleanFlow.</p>
     <p style="color:#6b7280;font-size:13px;">If you didn't create an account, you can ignore this email.</p>`,
  ),
});

// Sent when an owner or admin invites someone to the team
exports.invitationEmail = ({
  businessName,
  inviterName,
  access,
  link,
  days,
}) => {
  const accessLabel = access === "admin" ? "Admin" : "Staff";
  const who = inviterName
    ? `${escapeHtml(inviterName)} has invited you`
    : "You have been invited";
  return {
    subject: `${oneLine(businessName)} invited you to join CleanFlow`,
    html: layout(
      `Join ${escapeHtml(businessName)}`,
      `<p>${who} to join <strong>${escapeHtml(businessName)}</strong> on CleanFlow Africa with <strong>${accessLabel}</strong> access.</p>
       <p style="margin:24px 0;">
         <a href="${escapeHtml(link)}" style="background:#1f2d52;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block;">Accept invitation</a>
       </p>
       <p style="color:#6b7280;font-size:13px;">This link works for ${escapeHtml(days)} days and can only be used once. If the button doesn't work, paste this address into your browser:<br>${escapeHtml(link)}</p>
       <p style="color:#6b7280;font-size:13px;">If you weren't expecting this, you can ignore this email.</p>`,
    ),
  };
};
