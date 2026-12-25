const authDocs = require("./authDocs");
const demoDocs = require("./demoDocs");
const businessDocs = require("./businessDocs");
const branchDocs = require("./branchDocs");
const customerDocs = require("./customerDocs");
const orderDocs = require("./orderDocs");
const staffDocs = require("./staffDocs");
const teamDocs = require("./teamDocs");
const advisorDocs = require("./advisorDocs");

const port = process.env.PORT || 5000;

const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "CleanFlow API",
    version: "1.0.0",
    description:
      "Backend API for CleanFlow Africa.\n\n" +
      "**Auth:** sign-up returns a JWT. Send it on protected routes as `Authorization: Bearer <token>`, " +
      "or click **Authorize** above and paste the token.",
  },
  servers: [
    {
      url: "https://cleanflow-backend-qxpz.onrender.com",
      description: "Production (Render)",
    },
    { url: `http://localhost:${port}`, description: "Local development" },
  ],
  tags: [
    { name: "Auth", description: "Sign-up and authentication" },
    { name: "Demo Requests", description: "Book a demo form" },
    { name: "Business", description: "Business onboarding and profile" },
    { name: "Uploads", description: "Image upload signatures" },
    { name: "Branches", description: "Business locations" },
    { name: "Customers", description: "Customer records" },
    { name: "Orders", description: "Laundry orders" },
    { name: "Staff", description: "Team members" },
    {
      name: "Business Advisor",
      description: "Business metrics and AI-assisted recommendations",
    },
    {
      name: "Team",
      description: "Logins for your workers: invitations and access",
    },
    { name: "Invitations", description: "Accepting an invitation (public)" },
    { name: "Health", description: "Service status" },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check that the API is running",
        responses: {
          200: {
            description: "API is up",
            content: { "application/json": { example: { status: "ok" } } },
          },
        },
      },
    },
    ...authDocs.paths,
    ...demoDocs.paths,
    ...businessDocs.paths,
    ...branchDocs.paths,
    ...customerDocs.paths,
    ...orderDocs.paths,
    ...staffDocs.paths,
    ...teamDocs.paths,
    ...advisorDocs.paths,
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      ...authDocs.schemas,
      ...demoDocs.schemas,
      ...businessDocs.schemas,
      ...branchDocs.schemas,
      ...customerDocs.schemas,
      ...orderDocs.schemas,
      ...staffDocs.schemas,
      ...teamDocs.schemas,
      ...advisorDocs.schemas,
      User: {
        type: "object",
        properties: {
          _id: { type: "string", example: "665f1c2e8b3a4a0012ab34cd" },
          email: { type: "string", format: "email" },
          name: { type: "string" },
          phone: { type: "string" },
          avatar: { type: "string" },
          authProvider: { type: "string", enum: ["local", "google"] },
          emailVerified: { type: "boolean" },
          onboarded: {
            type: "boolean",
            description:
              "False until business onboarding is finished. Always true for invited team members.",
          },
          access: {
            type: "string",
            nullable: true,
            enum: ["owner", "admin", "user"],
            description:
              "The person's level in their business. Null until they have one.",
          },
          role: {
            type: "string",
            enum: ["customer", "cleaner", "owner", "staff", "admin"],
          },
          status: { type: "string", enum: ["active", "pending", "suspended"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Error: {
        type: "object",
        properties: {
          message: { type: "string" },
          code: {
            type: "string",
            description:
              "Optional machine-readable reason the frontend can act on",
            example: "EMAIL_NOT_VERIFIED",
          },
        },
      },
      ValidationError: {
        type: "object",
        properties: {
          message: { type: "string", example: "Validation failed" },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: { type: "string", example: "confirmPassword" },
                message: { type: "string", example: "Passwords do not match" },
              },
            },
          },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
