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
const forbidden = errorResponse("Only owners and admins can manage the team", {
  message: "You do not have permission to do this",
});
const notOnboarded = errorResponse("The user has no business yet", {
  message: "Complete onboarding first",
  code: "NOT_ONBOARDED",
});
const validationFailed = {
  description: "Validation failed",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ValidationError" },
    },
  },
};
const invalidLink = errorResponse(
  "The link is wrong, already used, cancelled or expired",
  {
    message:
      "This invitation is invalid or has expired. Ask your administrator to send a new one.",
  },
);
const security = [{ bearerAuth: [] }];
const idParam = (name = "id") => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string" },
});
const jsonBody = (ref) => ({
  required: true,
  content: {
    "application/json": { schema: { $ref: `#/components/schemas/${ref}` } },
  },
});

const inviteResult = (description) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          message: { type: "string" },
          emailSent: {
            type: "boolean",
            description:
              'False when the invitation was saved but the email could not be sent. Offer "Resend".',
          },
          invitation: { $ref: "#/components/schemas/TeamInvitation" },
        },
      },
    },
  },
});

const paths = {
  "/api/team": {
    get: {
      tags: ["Team"],
      summary: "Everyone with login access, and open invitations",
      description:
        "Feeds the App Users page. Owners and admins only. `members` starts with the owner. `summary` holds the numbers for the cards at the top.",
      security,
      responses: {
        200: {
          description: "The team",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  members: {
                    type: "array",
                    items: { $ref: "#/components/schemas/TeamMember" },
                  },
                  invitations: {
                    type: "array",
                    items: { $ref: "#/components/schemas/TeamInvitation" },
                  },
                  summary: {
                    type: "object",
                    properties: {
                      total: { type: "integer" },
                      owners: { type: "integer" },
                      admins: { type: "integer" },
                      users: { type: "integer", description: "Staff access" },
                      pendingInvitations: { type: "integer" },
                    },
                  },
                },
              },
            },
          },
        },
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  "/api/team/invitations": {
    post: {
      tags: ["Team"],
      summary: "Invite a worker by email",
      description:
        'Backs the "Send Invitation" button. The worker gets an email with a link that opens the frontend at `/accept-invite?token=...`, which uses the two public endpoints below. ' +
        "The link works for 7 days and only once.\n\n" +
        "Inviting an email that already has an open invitation refreshes it (new link, new expiry, possibly new access) and the old link stops working. " +
        "An email that already has a CleanFlow account is refused with `ACCOUNT_EXISTS`.",
      security,
      requestBody: jsonBody("InviteInput"),
      responses: {
        201: inviteResult("Invitation created"),
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        409: errorResponse("The email already has an account", {
          message:
            "This email already has a CleanFlow account. Invite a different email address.",
          code: "ACCOUNT_EXISTS",
        }),
      },
    },
  },
  "/api/team/invitations/{id}/resend": {
    post: {
      tags: ["Team"],
      summary: "Send an invitation again",
      description:
        "Creates a fresh link (the earlier one stops working). At most once a minute.",
      security,
      parameters: [idParam()],
      responses: {
        200: inviteResult("Sent again"),
        401: unauthorized,
        403: forbidden,
        404: errorResponse("No open invitation with this id", {
          message: "Invitation not found",
        }),
        429: errorResponse("Too soon", {
          message: "Please wait a minute before resending this invitation",
        }),
      },
    },
  },
  "/api/team/invitations/{id}": {
    delete: {
      tags: ["Team"],
      summary: "Cancel an invitation",
      description:
        "The link stops working immediately. Only for invitations that have not been accepted.",
      security,
      parameters: [idParam()],
      responses: {
        200: {
          description: "Cancelled",
          content: {
            "application/json": {
              example: { message: "Invitation cancelled" },
            },
          },
        },
        401: unauthorized,
        403: forbidden,
        404: errorResponse("No open invitation with this id", {
          message: "Invitation not found",
        }),
      },
    },
  },
  "/api/team/members/{id}": {
    patch: {
      tags: ["Team"],
      summary: "Make admin / make user, or switch someone off",
      description:
        'Backs the "Make admin" and "Make user" buttons. Send `access` (`admin` or `user`) and/or `status` (`active` or `suspended`). ' +
        "A suspended person can no longer log in. The owner cannot be changed, and nobody can change their own access.",
      security,
      parameters: [idParam()],
      requestBody: jsonBody("MemberUpdate"),
      responses: {
        200: {
          description: "Updated",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  message: { type: "string" },
                  member: { $ref: "#/components/schemas/TeamMember" },
                },
              },
            },
          },
        },
        400: errorResponse(
          "Nothing to update, or the person is changing their own access",
          {
            message: "You cannot change your own access",
          },
        ),
        401: unauthorized,
        403: forbidden,
        404: errorResponse("Not a member of this business", {
          message: "Team member not found",
        }),
      },
    },
  },
  "/api/invitations/lookup": {
    post: {
      tags: ["Invitations"],
      summary: "Check an invitation link (public)",
      description:
        "Called by the `/accept-invite` page when it opens, with the `token` from the link. Changes nothing. " +
        'Use the answer to show "You have been invited to ..." and the form. If `accountExists` is true, show a "log in instead" message.',
      requestBody: jsonBody("InviteLookupRequest"),
      responses: {
        200: {
          description: "A valid invitation",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/InviteLookupResponse" },
            },
          },
        },
        400: invalidLink,
      },
    },
  },
  "/api/invitations/accept": {
    post: {
      tags: ["Invitations"],
      summary: "Accept an invitation and create the account (public)",
      description:
        "Two ways to finish, using the same `token`:\n\n" +
        "- **Password:** send `name`, `password` and `confirmPassword`.\n" +
        "- **Google:** send `credential` (the Google ID token). The Google account must use the invited email address.\n\n" +
        "The account is created already verified (opening the link proves the address) and skips business onboarding. " +
        "The response contains a JWT, so the person is signed in straight away and can go to the dashboard.",
      requestBody: jsonBody("InviteAcceptRequest"),
      responses: {
        201: {
          description: "Account created and signed in",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/InviteAcceptResponse" },
            },
          },
        },
        400: {
          description: "Bad link, field errors, or the wrong Google account",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ValidationError" },
              examples: {
                link: {
                  summary: "Bad link",
                  value: {
                    message:
                      "This invitation is invalid or has expired. Ask your administrator to send a new one.",
                  },
                },
                fields: {
                  summary: "Field errors",
                  value: {
                    message: "Validation failed",
                    errors: [
                      {
                        field: "confirmPassword",
                        message: "Passwords do not match",
                      },
                    ],
                  },
                },
                google: {
                  summary: "Wrong Google account",
                  value: {
                    message:
                      "This invitation is for jane@test.com. Sign in with that Google account.",
                    code: "EMAIL_MISMATCH",
                  },
                },
              },
            },
          },
        },
        401: errorResponse("Invalid Google token", {
          message: "Invalid Google token",
        }),
        409: errorResponse("The email already has an account", {
          message:
            "An account with this email already exists. Log in instead, or ask for a different email to be invited.",
          code: "ACCOUNT_EXISTS",
        }),
      },
    },
  },
};

const schemas = {
  InviteInput: {
    type: "object",
    required: ["email"],
    properties: {
      email: { type: "string", format: "email", example: "worker@example.com" },
      access: {
        type: "string",
        enum: ["user", "admin"],
        default: "user",
        description: '`user` = "User (staff access)", `admin` = admin access',
      },
    },
  },
  MemberUpdate: {
    type: "object",
    properties: {
      access: { type: "string", enum: ["user", "admin"] },
      status: { type: "string", enum: ["active", "suspended"] },
    },
  },
  TeamMember: {
    type: "object",
    properties: {
      _id: { type: "string" },
      name: { type: "string", nullable: true },
      email: { type: "string" },
      access: { type: "string", enum: ["owner", "admin", "user"] },
      status: { type: "string", enum: ["active", "pending", "suspended"] },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  TeamInvitation: {
    type: "object",
    properties: {
      _id: { type: "string" },
      email: { type: "string" },
      access: { type: "string", enum: ["user", "admin"] },
      status: { type: "string", enum: ["pending", "accepted", "revoked"] },
      expiresAt: { type: "string", format: "date-time" },
      lastSentAt: { type: "string", format: "date-time" },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  InviteLookupRequest: {
    type: "object",
    required: ["token"],
    properties: {
      token: {
        type: "string",
        description:
          "The 64-character token from the `?token=` part of the link",
      },
    },
  },
  InviteLookupResponse: {
    type: "object",
    properties: {
      email: { type: "string", example: "worker@example.com" },
      access: { type: "string", enum: ["user", "admin"] },
      businessName: { type: "string", example: "Idyllic Laundry Akure" },
      accountExists: {
        type: "boolean",
        description:
          "True if this email already has an account (it cannot be used to accept)",
      },
    },
  },
  InviteAcceptRequest: {
    type: "object",
    required: ["token"],
    properties: {
      token: { type: "string" },
      name: {
        type: "string",
        maxLength: 100,
        description: "Password sign-up only",
        example: "Tunde Bakare",
      },
      password: {
        type: "string",
        format: "password",
        description:
          "Password sign-up only. 8 to 72 characters with a letter and a number.",
      },
      confirmPassword: {
        type: "string",
        format: "password",
        description: "Password sign-up only",
      },
      credential: {
        type: "string",
        description: "Google sign-up only: the Google ID token",
      },
    },
  },
  InviteAcceptResponse: {
    type: "object",
    properties: {
      message: { type: "string", example: "Welcome to Idyllic Laundry Akure" },
      token: {
        type: "string",
        description: "JWT. Send as `Authorization: Bearer <token>`",
      },
      user: { $ref: "#/components/schemas/User" },
    },
  },
};

module.exports = { paths, schemas };
