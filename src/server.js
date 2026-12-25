require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");

const app = express();

// ---------- Middleware ----------
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    // no origin = curl, Postman, Swagger (same origin); otherwise the site must be in CLIENT_URL
    origin: (origin, cb) =>
      cb(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  }),
);
app.use(express.json({ limit: "10kb" }));

// ---------- API docs ----------
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, { customSiteTitle: "CleanFlow API Docs" }),
);
app.get("/api-docs.json", (req, res) => res.json(swaggerSpec));

// ---------- Routes (every one must be mounted BEFORE the 404 handler below) ----------
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/demo-requests", require("./routes/demoRoutes"));
app.use("/api/business", require("./routes/businessRoutes"));
app.use("/api/uploads", require("./routes/uploadRoutes"));
app.use("/api/branches", require("./routes/branchRoutes"));
app.use("/api/customers", require("./routes/customerRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/staff", require("./routes/staffRoutes"));
app.use("/api/team", require("./routes/teamRoutes"));
app.use("/api/invitations", require("./routes/invitationRoutes"));
app.use("/api/advisor", require("./routes/advisorRoutes"));

// ---------- 404 handler ----------
app.use((req, res) => {
  res
    .status(404)
    .json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ---------- Global error handler ----------
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON in request body" });
  }
  res.status(500).json({ message: "Server error" });
});

// ---------- Database + server start ----------
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
