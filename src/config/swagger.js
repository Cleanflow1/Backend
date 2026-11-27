const port = process.env.PORT || 5000;
const demoDocs = require("./demoDocs");

const signupBody = {
  required: true,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/SignupRequest" },
    },
  },
};

const signupResponses = (successDescription, successMessage, status) => ({
  201: {
    description: successDescription,
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/SignupResponse" },
        example: {
          message: successMessage,
          user: {
            _id: "665f1c2e8b3a4a0012ab34cd",
            name: "Jane Doe",
            email: "jane@test.com",
            phone: "+2348012345678",
            role: status === "pending" ? "cleaner" : "customer",
            status,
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
  409: {
    description: "Email already registered",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/Error" },
        example: { message: "Email already registered" },
      },
    },
  },
  500: {
    description: "Server error",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/Error" },
        example: { message: "Server error" },
      },
    },
  },
});

const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "CleanFlow API",
    version: "1.0.0",
    description:
      "Backend API for the CleanFlow cleaning services platform.\n\n" +
      "**Roles:** `customer`, `cleaner`, `admin`.\n\n" +
      "Cleaner accounts start with status `pending` until approved by an admin.",
  },
  servers: [
    { url: `http://localhost:${port}`, description: "Local development" },
    // Add your deployed URL here when you have one:
    // { url: 'https://api.cleanflow.com', description: 'Production' },
  ],
  tags: [
    { name: "Auth", description: "Sign-up and authentication" },
    { name: "Demo Requests", description: "Book a demo form" },
  ],
  paths: {
    ...demoDocs.paths,
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check that the API is running",
        responses: {
          200: {
            description: "API is up",
            content: {
              "application/json": { example: { status: "ok" } },
            },
          },
        },
      },
    },
    "/api/auth/signup/customer": {
      post: {
        tags: ["Auth"],
        summary: "Sign up as a customer",
        description:
          "Creates a customer account. The role is set by the server. The account is active immediately.",
        requestBody: signupBody,
        responses: signupResponses(
          "Customer account created",
          "Sign-up successful. You can now log in.",
          "active",
        ),
      },
    },
    "/api/auth/signup/cleaner": {
      post: {
        tags: ["Auth"],
        summary: "Sign up as a cleaner",
        description:
          "Creates a cleaner account with status `pending`. The cleaner cannot log in until an admin approves the account.",
        requestBody: signupBody,
        responses: signupResponses(
          "Cleaner account created, awaiting approval",
          "Sign-up successful. Your account is awaiting admin approval.",
          "pending",
        ),
      },
    },
  },
  components: {
    // Ready for when login is built: click "Authorize" in Swagger UI and paste the JWT
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      ...demoDocs.schemas,
      SignupRequest: {
        type: "object",
        required: ["name", "email", "phone", "password"],
        properties: {
          name: { type: "string", example: "Jane Doe" },
          email: { type: "string", format: "email", example: "jane@test.com" },
          phone: {
            type: "string",
            description:
              "7 to 15 digits, optional leading +, spaces and dashes allowed",
            example: "+2348012345678",
          },
          password: {
            type: "string",
            format: "password",
            minLength: 8,
            description:
              "At least 8 characters, with at least one letter and one number",
            example: "password123",
          },
        },
      },
      User: {
        type: "object",
        properties: {
          _id: { type: "string", example: "665f1c2e8b3a4a0012ab34cd" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          phone: { type: "string" },
          role: { type: "string", enum: ["customer", "cleaner", "admin"] },
          status: { type: "string", enum: ["active", "pending", "suspended"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      SignupResponse: {
        type: "object",
        properties: {
          message: { type: "string" },
          user: { $ref: "#/components/schemas/User" },
        },
      },
      Error: {
        type: "object",
        properties: { message: { type: "string" } },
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
                field: { type: "string", example: "password" },
                message: {
                  type: "string",
                  example: "Password must contain a number",
                },
              },
            },
          },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
