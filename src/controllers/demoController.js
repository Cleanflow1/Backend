const DemoRequest = require("../models/DemoRequest");
const { sendEmail } = require("../utils/mailer");
const {
  demoNotificationEmail,
  demoConfirmationEmail,
} = require("../utils/emailTemplates");

// SALES_NOTIFY_EMAIL can hold one address or several, separated by commas
const salesRecipients = () =>
  (process.env.SALES_NOTIFY_EMAIL || "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

// Fire and forget: the request is already saved, so a failed email must never turn
// a successful submission into an error for the user. Failures are logged instead.
const sendDemoEmails = (demo) => {
  const jobs = [];

  const sales = salesRecipients();
  if (sales.length) {
    const { subject, html } = demoNotificationEmail(demo);
    jobs.push(sendEmail({ to: sales, subject, html, replyTo: demo.email }));
  }

  const confirmation = demoConfirmationEmail(demo);
  jobs.push(
    sendEmail({
      to: demo.email,
      subject: confirmation.subject,
      html: confirmation.html,
    }),
  );

  Promise.allSettled(jobs).then((results) => {
    results.forEach((r) => {
      if (r.status === "rejected")
        console.error("Demo email failed:", r.reason.message);
    });
  });
};

// POST /api/demo-requests  (public)
exports.createDemoRequest = async (req, res) => {
  try {
    // Pick fields explicitly so clients can't set `status` or anything else
    const {
      name,
      email,
      businessName,
      phone,
      businessType,
      numberOfBranches,
      monthlyJobs,
      message,
    } = req.body;

    const demoRequest = await DemoRequest.create({
      name,
      email,
      businessName,
      phone,
      businessType,
      numberOfBranches,
      monthlyJobs,
      message,
    });

    sendDemoEmails(demoRequest);

    res.status(201).json({
      message: "Demo request received. Our team will contact you shortly.",
      demoRequest,
    });
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
