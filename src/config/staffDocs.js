const { STAFF_ROLES, STAFF_STATUSES } = require("../constants/staffConstants");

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
const forbidden = errorResponse("Not allowed for this role", {
  message: "You do not have permission to do this",
});
const notOnboarded = errorResponse("The user has not completed onboarding", {
  message: "Complete onboarding first",
  code: "NOT_ONBOARDED",
});
const notFound = errorResponse(
  "Staff member not found (or belongs to another business)",
  {
    message: "Staff member not found",
  },
);
const duplicate = errorResponse("Email already used by another team member", {
  message: "A staff member with this email already exists",
});
const validationFailed = {
  description: "Validation failed",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ValidationError" },
    },
  },
};
const security = [{ bearerAuth: [] }];
const idParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" },
};

const staffResponse = (description) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          message: { type: "string" },
          staff: { $ref: "#/components/schemas/Staff" },
        },
      },
    },
  },
});

const paths = {
  "/api/staff/options": {
    get: {
      tags: ["Staff"],
      summary: "Dropdown options for the staff screens",
      description:
        "Roles and statuses for the Add Staff form and the role filter. Branches come from `GET /api/branches`.",
      security,
      responses: {
        200: {
          description: "Options",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  roles: { type: "array", items: { type: "string" } },
                  statuses: { type: "array", items: { type: "string" } },
                },
              },
              example: { roles: STAFF_ROLES, statuses: STAFF_STATUSES },
            },
          },
        },
        401: unauthorized,
        403: notOnboarded,
      },
    },
  },
  "/api/staff": {
    get: {
      tags: ["Staff"],
      summary: "List staff",
      description:
        "Paginated, A to Z by name. `summary` holds the numbers for the cards at the top and follows the `branch` filter. " +
        "`search` matches name, email, phone and **branch name**.\n\n" +
        "The Jobs, Rating and Revenue columns are not included yet: they need orders and jobs to be assigned to staff.",
      security,
      parameters: [
        { name: "search", in: "query", schema: { type: "string" } },
        {
          name: "role",
          in: "query",
          schema: { type: "string", enum: STAFF_ROLES },
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string", enum: STAFF_STATUSES },
        },
        {
          name: "branch",
          in: "query",
          schema: { type: "string" },
          description: "Branch id. Leave out for All Branches.",
        },
        { name: "page", in: "query", schema: { type: "integer", default: 1 } },
        {
          name: "limit",
          in: "query",
          schema: { type: "integer", default: 20, maximum: 100 },
        },
      ],
      responses: {
        200: {
          description: "A page of staff",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  items: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Staff" },
                  },
                  page: { type: "integer" },
                  limit: { type: "integer" },
                  total: {
                    type: "integer",
                    description: "Matches for the current filters",
                  },
                  summary: {
                    type: "object",
                    properties: {
                      total: {
                        type: "integer",
                        description: "All team members (for the chosen branch)",
                      },
                      active: {
                        type: "integer",
                        description: "Those with status Active",
                      },
                    },
                  },
                },
              },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: notOnboarded,
      },
    },
    post: {
      tags: ["Staff"],
      summary: "Add a staff member",
      description:
        "Owners only. `name` and `branch` are required. The branch must be an active branch of this business (from `GET /api/branches`).",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/StaffInput" },
          },
        },
      },
      responses: {
        201: staffResponse("Staff member added"),
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        409: duplicate,
      },
    },
  },
  "/api/staff/{id}": {
    get: {
      tags: ["Staff"],
      summary: "Get one staff member",
      security,
      parameters: [idParam],
      responses: {
        200: staffResponse("The staff member"),
        400: validationFailed,
        401: unauthorized,
        404: notFound,
      },
    },
    patch: {
      tags: ["Staff"],
      summary: "Edit a staff member",
      description:
        "Owners only. Send only the fields to change. To move someone to another branch send a new `branch`. " +
        "To take someone off duty set `status` to `Inactive`. Records are not deleted, because past orders and jobs will refer to them.",
      security,
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/StaffInput" },
          },
        },
      },
      responses: {
        200: staffResponse("Staff member updated"),
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: duplicate,
      },
    },
  },
};

const schemas = {
  Staff: {
    type: "object",
    properties: {
      _id: { type: "string" },
      name: { type: "string", example: "Tunde Bakare" },
      role: { type: "string", enum: STAFF_ROLES },
      branch: {
        type: "object",
        description:
          "On list and detail responses. Just the id string on create and update responses.",
        properties: {
          _id: { type: "string" },
          name: { type: "string", example: "Lekki" },
        },
      },
      phone: { type: "string" },
      email: { type: "string" },
      status: { type: "string", enum: STAFF_STATUSES },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  StaffInput: {
    type: "object",
    required: ["name", "branch"],
    properties: {
      name: { type: "string", maxLength: 100, example: "Tunde Bakare" },
      role: { type: "string", enum: STAFF_ROLES, default: "Laundry Staff" },
      branch: { type: "string", description: "Branch id" },
      phone: { type: "string", example: "+234 801 234 5678" },
      email: { type: "string", format: "email" },
      status: { type: "string", enum: STAFF_STATUSES, default: "Active" },
    },
  },
};

module.exports = { paths, schemas };
