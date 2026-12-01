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
const notOnboarded = errorResponse("The user has not completed onboarding", {
  message: "Complete onboarding first",
  code: "NOT_ONBOARDED",
});
const forbidden = errorResponse("Not allowed for this role", {
  message: "You do not have permission to do this",
});
const validationFailed = {
  description: "Validation failed",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ValidationError" },
    },
  },
};

const exampleBranch = {
  _id: "665f3b2e8b3a4a0012abc111",
  business: "665f2a1e8b3a4a0012ab9999",
  name: "Lekki",
  address: "12 Admiralty Way, Lekki",
  phone: "+2348012345678",
  status: "active",
  isDefault: true,
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

const security = [{ bearerAuth: [] }];

const paths = {
  "/api/branches": {
    get: {
      tags: ["Branches"],
      summary: "List my branches",
      description:
        'Feeds the "All Branches" dropdown. Active branches only, main branch first. Add `?includeInactive=true` to include deactivated ones.',
      security,
      parameters: [
        {
          name: "includeInactive",
          in: "query",
          schema: { type: "boolean", default: false },
        },
      ],
      responses: {
        200: {
          description: "Branches",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  branches: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Branch" },
                  },
                },
              },
              example: { branches: [exampleBranch] },
            },
          },
        },
        401: unauthorized,
        403: notOnboarded,
      },
    },
    post: {
      tags: ["Branches"],
      summary: "Add a branch",
      description:
        "Owners only. Branch names must be unique within the business (case-insensitive).",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/BranchInput" },
          },
        },
      },
      responses: {
        201: {
          description: "Branch created",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  message: { type: "string" },
                  branch: { $ref: "#/components/schemas/Branch" },
                },
              },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        409: errorResponse("Name already used", {
          message: "A branch with this name already exists",
        }),
      },
    },
  },
  "/api/branches/{id}": {
    patch: {
      tags: ["Branches"],
      summary: "Edit or deactivate a branch",
      description:
        "Owners only. Send only the fields to change. Set `status` to `inactive` to retire a branch (branches are never deleted, so past orders keep a valid branch). The main branch cannot be deactivated.",
      security,
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string" } },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/BranchUpdate" },
          },
        },
      },
      responses: {
        200: {
          description: "Branch updated",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  message: { type: "string" },
                  branch: { $ref: "#/components/schemas/Branch" },
                },
              },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        404: errorResponse(
          "Branch not found (or belongs to another business)",
          {
            message: "Branch not found",
          },
        ),
        409: errorResponse("Name already used", {
          message: "A branch with this name already exists",
        }),
      },
    },
  },
};

const schemas = {
  Branch: {
    type: "object",
    properties: {
      _id: { type: "string" },
      business: { type: "string" },
      name: { type: "string" },
      address: { type: "string" },
      phone: { type: "string" },
      status: { type: "string", enum: ["active", "inactive"] },
      isDefault: {
        type: "boolean",
        description: "The main branch, created during onboarding",
      },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  BranchInput: {
    type: "object",
    required: ["name"],
    properties: {
      name: { type: "string", maxLength: 100, example: "Ikeja" },
      address: {
        type: "string",
        maxLength: 200,
        example: "5 Allen Avenue, Ikeja",
      },
      phone: { type: "string", example: "+234 801 234 5678" },
    },
  },
  BranchUpdate: {
    type: "object",
    properties: {
      name: { type: "string", maxLength: 100 },
      address: { type: "string", maxLength: 200 },
      phone: { type: "string" },
      status: { type: "string", enum: ["active", "inactive"] },
    },
  },
};

module.exports = { paths, schemas };
