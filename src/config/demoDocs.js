const { BUSINESS_TYPES } = require("../models/DemoRequest");

const paths = {
  "/api/demo-requests": {
    post: {
      tags: ["Demo Requests"],
      summary: "Book a demo",
      description:
        'Public endpoint behind the "Book a demo" form. No authentication required. Only `name` and `email` are required; the other fields fall back to the defaults shown.',
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/DemoRequestInput" },
          },
        },
      },
      responses: {
        201: {
          description: "Demo request saved",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/DemoRequestResponse" },
              example: {
                message:
                  "Demo request received. Our team will contact you shortly.",
                demoRequest: {
                  _id: "665f1c2e8b3a4a0012ab34cd",
                  name: "Jane Doe",
                  email: "jane@sparkleclean.com",
                  businessName: "Sparkle Clean Ltd",
                  phone: "+2348012345678",
                  businessType: "Multi-service Cleaning",
                  numberOfBranches: 3,
                  monthlyJobs: 250,
                  message: "We would like to see the scheduling features.",
                  status: "new",
                  createdAt: "2026-11-23T10:15:30.000Z",
                  updatedAt: "2026-11-23T10:15:30.000Z",
                },
              },
            },
          },
        },
        400: {
          description: "Validation failed",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ValidationError" },
            },
          },
        },
        500: {
          description: "Server error",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
      },
    },
  },
};

const schemas = {
  DemoRequestInput: {
    type: "object",
    required: ["name", "email"],
    properties: {
      name: { type: "string", example: "Jane Doe" },
      email: {
        type: "string",
        format: "email",
        example: "jane@sparkleclean.com",
      },
      businessName: { type: "string", example: "Sparkle Clean Ltd" },
      phone: { type: "string", example: "+2348012345678" },
      businessType: {
        type: "string",
        enum: BUSINESS_TYPES,
        default: "Multi-service Cleaning",
      },
      numberOfBranches: { type: "integer", minimum: 1, default: 1, example: 3 },
      monthlyJobs: { type: "integer", minimum: 0, default: 100, example: 250 },
      message: { type: "string", maxLength: 1000 },
    },
  },
  DemoRequest: {
    type: "object",
    properties: {
      _id: { type: "string" },
      name: { type: "string" },
      email: { type: "string", format: "email" },
      businessName: { type: "string" },
      phone: { type: "string" },
      businessType: { type: "string", enum: BUSINESS_TYPES },
      numberOfBranches: { type: "integer" },
      monthlyJobs: { type: "integer" },
      message: { type: "string" },
      status: {
        type: "string",
        enum: ["new", "contacted", "scheduled", "completed", "closed"],
      },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  DemoRequestResponse: {
    type: "object",
    properties: {
      message: { type: "string" },
      demoRequest: { $ref: "#/components/schemas/DemoRequest" },
    },
  },
};

module.exports = { paths, schemas };
