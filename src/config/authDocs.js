const errorResponse = (description, example) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example,
    },
  },
});

const validationResponse = {
  description: "Validation failed",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ValidationError" },
    },
  },
};

const exampleUser = {
  _id: "665f1c2e8b3a4a0012ab34cd",
  email: "jane@test.com",
  authProvider: "local",
  emailVerified: false,
  role: "customer",
  status: "active",
  createdAt: "2026-11-28T10:15:30.000Z",
  updatedAt: "2026-11-28T10:15:30.000Z",
};

const paths = {
  "/api/auth/signup": {
    post: {
      tags: ["Auth"],
      summary: "Create an account with email and password",
      description:
        'Backs the "Create account" button. **No token is returned.** The user must verify their email first: ' +
        "a link is emailed to them, and it opens the frontend at `/verify-email?token=...`, which calls " +
        "`POST /api/auth/verify-email`.\n\n" +
        "Role and status are set by the server and cannot be sent by the client.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/SignupRequest" },
          },
        },
      },
      responses: {
        201: {
          description: "Account created, verification email sent",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SignupResponse" },
              example: {
                message:
                  "Account created. Check your email for a link to verify your account.",
                user: exampleUser,
              },
            },
          },
        },
        400: validationResponse,
        409: errorResponse(
          "Email already registered (the message says when it was registered with Google)",
          {
            message:
              "Email already registered. If you have not verified it yet, request a new verification email.",
          },
        ),
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
  "/api/auth/verify-email": {
    post: {
      tags: ["Auth"],
      summary: "Verify an email address",
      description:
        "Called by the frontend `/verify-email` page with the `token` from the link in the email. " +
        "On success the account is marked verified and a JWT is returned, so the user is signed in straight away. " +
        "Tokens are single-use and expire after 24 hours.\n\n" +
        "Send the JWT on protected routes as `Authorization: Bearer <token>`.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/VerifyEmailRequest" },
          },
        },
      },
      responses: {
        200: {
          description: "Email verified and user signed in",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AuthResponse" },
              example: {
                message: "Email verified successfully",
                token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                user: { ...exampleUser, emailVerified: true },
              },
            },
          },
        },
        400: errorResponse("Link invalid, already used, or expired", {
          message:
            "This verification link is invalid or has expired. Please request a new one.",
        }),
        403: errorResponse("Account suspended", {
          message: "Your account has been suspended",
        }),
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
  "/api/auth/resend-verification": {
    post: {
      tags: ["Auth"],
      summary: "Send a new verification email",
      description:
        "Always answers `200` with the same message, whether or not the email exists, so it cannot be used to find out who has an account. " +
        "A new link is only sent if the account exists, is unverified, and the last link was sent more than a minute ago.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ResendVerificationRequest" },
          },
        },
      },
      responses: {
        200: {
          description: "Request accepted",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/MessageResponse" },
              example: {
                message:
                  "If that email is waiting for verification, a new link has been sent.",
              },
            },
          },
        },
        400: validationResponse,
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
  "/api/auth/google": {
    post: {
      tags: ["Auth"],
      summary: "Sign up or sign in with Google",
      description:
        'Backs the "Continue with Google" button. The frontend gets an ID token (`credential`) from Google ' +
        "and sends it here. The server verifies it with Google, then creates the account or signs in the existing one. " +
        "Google accounts are already verified, so no email step is needed.\n\n" +
        "Returns `201` with `isNewUser: true` for a new account, or `200` for an existing one. " +
        "This cannot be tested from Swagger without a real Google token.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/GoogleAuthRequest" },
          },
        },
      },
      responses: {
        200: {
          description: "Existing user signed in",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AuthResponse" },
            },
          },
        },
        201: {
          description: "New account created",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AuthResponse" },
            },
          },
        },
        400: errorResponse("Missing credential", {
          message: "Missing credential",
        }),
        401: errorResponse("Invalid token or unverified Google email", {
          message: "Invalid Google token",
        }),
        403: errorResponse("Account suspended", {
          message: "Your account has been suspended",
        }),
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
};

const schemas = {
  SignupRequest: {
    type: "object",
    required: ["email", "password", "confirmPassword"],
    properties: {
      email: { type: "string", format: "email", example: "jane@test.com" },
      password: {
        type: "string",
        format: "password",
        minLength: 8,
        maxLength: 72,
        description:
          "8 to 72 characters, with at least one letter and one number",
        example: "password123",
      },
      confirmPassword: {
        type: "string",
        format: "password",
        description: "Must be identical to `password`",
        example: "password123",
      },
    },
  },
  VerifyEmailRequest: {
    type: "object",
    required: ["token"],
    properties: {
      token: {
        type: "string",
        description:
          "The 64-character token from the `?token=` part of the emailed link",
        example:
          "a3f1c9d2e47b58a06f1d3c2b9e8a7d6c5b4a39281706f5e4d3c2b1a0f9e8d7c6",
      },
    },
  },
  ResendVerificationRequest: {
    type: "object",
    required: ["email"],
    properties: {
      email: { type: "string", format: "email", example: "jane@test.com" },
    },
  },
  GoogleAuthRequest: {
    type: "object",
    required: ["credential"],
    properties: {
      credential: {
        type: "string",
        description:
          "The Google ID token (`credentialResponse.credential` from the Google button)",
      },
    },
  },
  SignupResponse: {
    type: "object",
    properties: {
      message: { type: "string" },
      user: { $ref: "#/components/schemas/User" },
    },
  },
  MessageResponse: {
    type: "object",
    properties: { message: { type: "string" } },
  },
  AuthResponse: {
    type: "object",
    properties: {
      message: { type: "string" },
      token: {
        type: "string",
        description: "JWT. Send as `Authorization: Bearer <token>`",
      },
      user: { $ref: "#/components/schemas/User" },
      isNewUser: {
        type: "boolean",
        description: "Only returned by the Google endpoint",
      },
    },
  },
};

module.exports = { paths, schemas };
