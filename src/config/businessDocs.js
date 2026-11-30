const { BUSINESS_TYPES } = require("../constants/businessTypes");

const errorResponse = (description, example) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example,
    },
  },
});

const unauthorized = errorResponse("Missing, invalid or expired token", {
  message: "Invalid or expired token",
});

const exampleBusiness = {
  _id: "665f2a1e8b3a4a0012ab9999",
  owner: "665f1c2e8b3a4a0012ab34cd",
  name: "Sparkle Laundry Lagos",
  tagline: "Fresh, fast, reliable cleaning",
  phone: "+2348012345678",
  email: "hello@sparkle.com",
  address: "12 Admiralty Way, Lekki",
  location: "Lekki, Lagos",
  logoUrl:
    "https://res.cloudinary.com/your-cloud/image/upload/v1/cleanflow/logos/665f1c2e8b3a4a0012ab34cd/logo.png",
  businessTypes: ["Laundry & Dry Cleaning", "Residential Cleaning"],
  createdAt: "2026-11-30T09:00:00.000Z",
  updatedAt: "2026-11-30T09:00:00.000Z",
};

const paths = {
  "/api/business/onboarding": {
    post: {
      tags: ["Business"],
      summary: "Complete business onboarding",
      description:
        "Called by the last step of the onboarding wizard, right after a new user verifies their email. " +
        "Creates the business profile, marks the user as `onboarded`, and makes them an `owner`.\n\n" +
        "Safe to submit again: a second call updates the same profile instead of creating another.\n\n" +
        "The response includes a **new `token`**, because the role changes. Replace the saved one.\n\n" +
        "The `logoUrl` must come from the upload flow (`GET /api/uploads/signature`), and the dashboard modules are worked out on the frontend from `businessTypes`.",
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/OnboardingRequest" },
          },
        },
      },
      responses: {
        200: {
          description: "Business saved",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/OnboardingResponse" },
              example: {
                message: "Onboarding complete",
                business: exampleBusiness,
                user: {
                  _id: "665f1c2e8b3a4a0012ab34cd",
                  email: "jane@test.com",
                  role: "owner",
                  onboarded: true,
                  emailVerified: true,
                  status: "active",
                },
                token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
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
        401: unauthorized,
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
  "/api/business/me": {
    get: {
      tags: ["Business"],
      summary: "Get my business profile",
      description:
        "Used by the dashboard. Returns `404` with `code: NOT_ONBOARDED` if onboarding has not been completed.",
      security: [{ bearerAuth: [] }],
      responses: {
        200: {
          description: "The business profile",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  business: { $ref: "#/components/schemas/Business" },
                },
              },
            },
          },
        },
        401: unauthorized,
        404: errorResponse("No business profile yet", {
          message: "No business profile yet",
          code: "NOT_ONBOARDED",
        }),
      },
    },
  },
  "/api/uploads/signature": {
    get: {
      tags: ["Uploads"],
      summary: "Get a one-time signature to upload a logo",
      description:
        "The frontend uploads the image **directly to Cloudinary**, not through this API. Steps:\n\n" +
        "1. Call this endpoint.\n" +
        "2. `POST` a `multipart/form-data` body to `uploadUrl`. Add **every entry of `fields`** as a form field, plus the image as `file`. Send exactly these fields and no others, because the signature covers them.\n" +
        "3. Cloudinary answers with `secure_url`. Send that as `logoUrl` when completing onboarding.\n\n" +
        "The signature fixes the folder and formats, so each user can only upload into their own folder.",
      security: [{ bearerAuth: [] }],
      responses: {
        200: {
          description: "Upload parameters",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UploadSignature" },
            },
          },
        },
        401: unauthorized,
        503: errorResponse("Cloudinary is not configured on the server", {
          message: "Image uploads are not configured",
        }),
      },
    },
  },
};

const schemas = {
  OnboardingRequest: {
    type: "object",
    required: ["name", "phone", "businessTypes"],
    properties: {
      name: {
        type: "string",
        maxLength: 100,
        example: "Sparkle Laundry Lagos",
      },
      tagline: {
        type: "string",
        maxLength: 150,
        example: "Fresh, fast, reliable cleaning",
      },
      phone: {
        type: "string",
        description:
          "7 to 15 digits with an optional leading `+`. Spaces, dashes and brackets are ignored.",
        example: "+234 801 234 5678",
      },
      email: {
        type: "string",
        format: "email",
        description: "Business contact email (optional)",
      },
      address: {
        type: "string",
        maxLength: 200,
        example: "12 Admiralty Way, Lekki",
      },
      location: { type: "string", maxLength: 100, example: "Lekki, Lagos" },
      logoUrl: {
        type: "string",
        description: "The `secure_url` Cloudinary returned after the upload",
      },
      businessTypes: {
        type: "array",
        minItems: 1,
        items: { type: "string", enum: BUSINESS_TYPES },
        example: ["Laundry & Dry Cleaning", "Residential Cleaning"],
      },
    },
  },
  Business: {
    type: "object",
    properties: {
      _id: { type: "string" },
      owner: { type: "string", description: "The owner’s user id" },
      name: { type: "string" },
      tagline: { type: "string" },
      phone: { type: "string" },
      email: { type: "string" },
      address: { type: "string" },
      location: { type: "string" },
      logoUrl: { type: "string" },
      businessTypes: {
        type: "array",
        items: { type: "string", enum: BUSINESS_TYPES },
      },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  OnboardingResponse: {
    type: "object",
    properties: {
      message: { type: "string" },
      business: { $ref: "#/components/schemas/Business" },
      user: { $ref: "#/components/schemas/User" },
      token: {
        type: "string",
        description: "A new JWT. Replace the saved one.",
      },
    },
  },
  UploadSignature: {
    type: "object",
    properties: {
      uploadUrl: {
        type: "string",
        example: "https://api.cloudinary.com/v1_1/your-cloud/image/upload",
      },
      fields: {
        type: "object",
        description:
          "Form fields to send to Cloudinary together with the image (`file`)",
        example: {
          allowed_formats: "jpg,jpeg,png,webp",
          asset_folder: "cleanflow/logos/665f1c2e8b3a4a0012ab34cd",
          public_id_prefix: "cleanflow/logos/665f1c2e8b3a4a0012ab34cd",
          timestamp: 1796078530,
          api_key: "123456789012345",
          signature: "a3f1c9d2e47b58a06f1d3c2b9e8a7d6c5b4a3928",
        },
      },
    },
  },
};

module.exports = { paths, schemas };
