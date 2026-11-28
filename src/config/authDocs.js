const errorResponse = (description, example) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example,
    },
  },
});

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
        'Backs the "Create account" button. Returns a JWT so the user is signed in straight away. ' +
        "Role and status are set by the server and cannot be sent by the client.\n\n" +
        "Send the token on protected routes as `Authorization: Bearer <token>`.",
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
          description: "Account created",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AuthResponse" },
              example: {
                message: "Account created successfully",
                token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                user: exampleUser,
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
        409: errorResponse(
          "Email already registered (the message says when it was registered with Google)",
          { message: "Email already registered" },
        ),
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
        "and sends it here. The server verifies it with Google, then creates the account or signs in the existing one.\n\n" +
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
