const DemoRequest = require("../models/DemoRequest");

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

    // TODO: send a notification email to your sales team and a confirmation to the requester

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
