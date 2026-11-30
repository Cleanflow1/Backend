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
        "a 6-digit code is emailed to them, and the frontend sends it to `POST /api/auth/verify-email`.\n\n" +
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
                  "Account created. We sent a 6-digit verification code to your email.",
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
      summary: "Verify an email address with the 6-digit code",
      description:
        'Called from the "Verify your email" screen with the code emailed after sign-up. ' +
        "On success the account is marked verified and a JWT is returned, so the user is signed in straight away.\n\n" +
        "Codes are single-use and expire after 10 minutes. After 5 wrong guesses the code is cancelled and a new one must be requested.\n\n" +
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
        400: {
          description: "Validation failed, wrong code, or code expired",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
              examples: {
                wrongCode: {
                  summary: "Wrong code",
                  value: { message: "Incorrect code. 4 attempts left." },
                },
                expired: {
                  summary: "Expired, used, or too many attempts",
                  value: {
                    message:
                      "This code is invalid or has expired. Please request a new one.",
                  },
                },
              },
            },
          },
        },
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
        "A new code is only sent if the account exists, is unverified, and the last code was sent more than a minute ago. Sending a new code cancels the old one.",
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
                  "If that email is waiting for verification, a new code has been sent.",
              },
            },
          },
        },
        400: validationResponse,
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
  "/api/auth/login": {
    post: {
      tags: ["Auth"],
      summary: "Log in with email and password",
      description:
        'Backs the "Log in" button. Returns a JWT on success. Send it on protected routes as `Authorization: Bearer <token>`.\n\n' +
        "The frontend should react to the `code` field on `403`/`401`/`429` responses:\n\n" +
        "- `EMAIL_NOT_VERIFIED`: send the user to the code screen (a fresh code is emailed automatically if the last one is over a minute old)\n" +
        "- `USE_GOOGLE`: the account has no password, so show the Google button\n" +
        "- `ACCOUNT_LOCKED`: 5 wrong passwords lock the account for 15 minutes\n" +
        "- `ACCOUNT_SUSPENDED` / `ACCOUNT_PENDING`: show the message\n\n" +
        "A wrong password and an unknown email give the identical `401` answer.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/LoginRequest" },
          },
        },
      },
      responses: {
        200: {
          description: "Logged in",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AuthResponse" },
              example: {
                message: "Logged in successfully",
                token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                user: { ...exampleUser, emailVerified: true },
              },
            },
          },
        },
        400: validationResponse,
        401: {
          description: "Wrong credentials, or a Google-only account",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
              examples: {
                invalid: {
                  summary: "Wrong email or password",
                  value: { message: "Invalid email or password" },
                },
                google: {
                  summary: "Account uses Google",
                  value: {
                    message:
                      'This account uses Google sign-in. Please use "Continue with Google".',
                    code: "USE_GOOGLE",
                  },
                },
              },
            },
          },
        },
        403: {
          description: "Correct password, but the account cannot sign in yet",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
              examples: {
                unverified: {
                  summary: "Email not verified",
                  value: {
                    message:
                      "Please verify your email to continue. Enter the code we emailed you, or request a new one.",
                    code: "EMAIL_NOT_VERIFIED",
                    email: "jane@test.com",
                  },
                },
                suspended: {
                  summary: "Suspended",
                  value: {
                    message: "Your account has been suspended",
                    code: "ACCOUNT_SUSPENDED",
                  },
                },
                pending: {
                  summary: "Awaiting approval",
                  value: {
                    message: "Your account is awaiting approval",
                    code: "ACCOUNT_PENDING",
                  },
                },
              },
            },
          },
        },
        429: errorResponse("Too many failed attempts", {
          message: "Too many failed attempts. Try again in 15 minutes.",
          code: "ACCOUNT_LOCKED",
        }),
        500: errorResponse("Server error", { message: "Server error" }),
      },
    },
  },
  "/api/auth/me": {
    get: {
      tags: ["Auth"],
      summary: "Get the signed-in user",
      description:
        "Use this when the app loads to restore a session from a saved token. Click **Authorize** at the top of this page and paste the JWT to try it here.",
      security: [{ bearerAuth: [] }],
      responses: {
        200: {
          description: "The current user",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { user: { $ref: "#/components/schemas/User" } },
              },
            },
          },
        },
        401: errorResponse(
          "Missing, invalid or expired token, or the account is no longer active",
          {
            message: "Invalid or expired token",
          },
        ),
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
    required: ["email", "otp"],
    properties: {
      email: { type: "string", format: "email", example: "jane@test.com" },
      otp: {
        type: "string",
        pattern: "^[0-9]{6}$",
        description: "The 6-digit code from the email",
        example: "482915",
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
  LoginRequest: {
    type: "object",
    required: ["email", "password"],
    properties: {
      email: { type: "string", format: "email", example: "jane@test.com" },
      password: { type: "string", format: "password", example: "password123" },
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
