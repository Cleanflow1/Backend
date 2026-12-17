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
const duplicateEmail = errorResponse(
  "Email already used by another team member",
  {
    message: "A staff member with this email already exists",
  },
);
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
const jsonBody = (ref) => ({
  required: true,
  content: {
    "application/json": { schema: { $ref: `#/components/schemas/${ref}` } },
  },
});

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
const optionResponse = (description) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          message: { type: "string" },
          option: { $ref: "#/components/schemas/StaffOption" },
        },
      },
    },
  },
});

// The same three operations exist for roles and for statuses
const optionPaths = (kind, plural, extraDescription) => ({
  [`/api/staff/${plural}`]: {
    post: {
      tags: ["Staff"],
      summary: `Add a ${kind}`,
      description: `Owners only. Names must be unique within the business, ignoring upper/lower case. ${extraDescription}`,
      security,
      requestBody: jsonBody(kind === "status" ? "StatusInput" : "RoleInput"),
      responses: {
        201: optionResponse(`${kind} added`),
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        409: errorResponse("Name already used", {
          message: `A ${kind} named "Supervisor" already exists`,
        }),
      },
    },
  },
  [`/api/staff/${plural}/{id}`]: {
    patch: {
      tags: ["Staff"],
      summary: `Rename a ${kind}`,
      description: `Owners only. Built-in ones (\`isSystem: true\`) cannot be changed.`,
      security,
      parameters: [idParam],
      requestBody: jsonBody(kind === "status" ? "StatusInput" : "RoleInput"),
      responses: {
        200: optionResponse(`${kind} updated`),
        400: errorResponse("Nothing to update, or the item is built in", {
          message: '"Active" is built in and cannot be changed',
        }),
        401: unauthorized,
        403: forbidden,
        404: errorResponse(`${kind} not found`, {
          message: `${kind} not found`,
        }),
        409: errorResponse("Name already used", {
          message: `A ${kind} named "Supervisor" already exists`,
        }),
      },
    },
    delete: {
      tags: ["Staff"],
      summary: `Delete a ${kind}`,
      description: `Owners only. Refused while any staff member still has it, and for built-in ones.`,
      security,
      parameters: [idParam],
      responses: {
        200: {
          description: `${kind} deleted`,
          content: {
            "application/json": { example: { message: `${kind} deleted` } },
          },
        },
        400: errorResponse("Built in", {
          message: '"Inactive" is built in and cannot be deleted',
        }),
        401: unauthorized,
        403: forbidden,
        404: errorResponse(`${kind} not found`, {
          message: `${kind} not found`,
        }),
        409: errorResponse("Still in use", {
          message: `2 staff members still use this ${kind}. Reassign them first.`,
        }),
      },
    },
  },
});

const paths = {
  "/api/staff/options": {
    get: {
      tags: ["Staff"],
      summary: "This business's staff roles and statuses",
      description:
        "Fills the Role and Status dropdowns and the role filter. Each business manages its own lists, and new businesses start with a default set. " +
        "Send the `_id` of the chosen role or status when adding staff. Branches come from `GET /api/branches`.",
      security,
      responses: {
        200: {
          description: "Options",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  roles: {
                    type: "array",
                    items: { $ref: "#/components/schemas/StaffOption" },
                  },
                  statuses: {
                    type: "array",
                    items: { $ref: "#/components/schemas/StaffOption" },
                  },
                },
              },
              example: {
                roles: [
                  {
                    _id: "665f5a01",
                    type: "role",
                    name: "Manager",
                    isSystem: false,
                  },
                ],
                statuses: [
                  {
                    _id: "665f5b01",
                    type: "status",
                    name: "Active",
                    countsAsActive: true,
                    isSystem: true,
                  },
                  {
                    _id: "665f5b02",
                    type: "status",
                    name: "On Leave",
                    countsAsActive: false,
                    isSystem: false,
                  },
                ],
              },
            },
          },
        },
        401: unauthorized,
        403: notOnboarded,
      },
    },
  },
  ...optionPaths("role", "roles", ""),
  ...optionPaths(
    "status",
    "statuses",
    "`countsAsActive` decides whether staff in this status are counted as working (the Active Staff card, dashboard).",
  ),
  "/api/staff": {
    get: {
      tags: ["Staff"],
      summary: "List staff",
      description:
        "Paginated, A to Z by name. `summary` holds the numbers for the cards at the top and follows the `branch` filter. " +
        "`search` matches name, email, phone and **branch name**. `role` and `status` filters take the option `_id`.\n\n" +
        "`summary.active` counts staff whose status is marked `countsAsActive`.\n\n" +
        "The Jobs, Rating and Revenue columns are not included yet: they need orders and jobs to be assigned to staff.",
      security,
      parameters: [
        { name: "search", in: "query", schema: { type: "string" } },
        {
          name: "role",
          in: "query",
          schema: { type: "string" },
          description: "Role id",
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string" },
          description: "Status id",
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
                        description: "Those whose status counts as active",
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
        "Owners only. `name` and `branch` are required. `branch`, `role` and `status` are ids that must belong to this business, and the branch must be active. " +
        'If `status` is left out, the built-in "Active" is used.',
      security,
      requestBody: jsonBody("StaffInput"),
      responses: {
        201: staffResponse("Staff member added"),
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        409: duplicateEmail,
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
        "To take someone off duty give them an inactive status. Records are not deleted, because past orders and jobs will refer to them.",
      security,
      parameters: [idParam],
      requestBody: jsonBody("StaffInput"),
      responses: {
        200: staffResponse("Staff member updated"),
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: duplicateEmail,
      },
    },
  },
};

const schemas = {
  StaffOption: {
    type: "object",
    properties: {
      _id: { type: "string" },
      type: { type: "string", enum: ["role", "status"] },
      name: { type: "string", example: "Supervisor" },
      countsAsActive: { type: "boolean", description: "Statuses only" },
      isSystem: {
        type: "boolean",
        description: "Built in: cannot be renamed or deleted",
      },
    },
  },
  RoleInput: {
    type: "object",
    properties: {
      name: { type: "string", maxLength: 50, example: "Supervisor" },
    },
  },
  StatusInput: {
    type: "object",
    properties: {
      name: { type: "string", maxLength: 50, example: "Probation" },
      countsAsActive: {
        type: "boolean",
        default: false,
        description: "Should staff in this status be counted as working?",
      },
    },
  },
  Staff: {
    type: "object",
    properties: {
      _id: { type: "string" },
      name: { type: "string", example: "Tunde Bakare" },
      role: {
        type: "object",
        description:
          "On list and detail responses. Just the id string on create and update responses.",
        properties: {
          _id: { type: "string" },
          name: { type: "string", example: "Driver" },
        },
      },
      branch: {
        type: "object",
        description:
          "On list and detail responses. Just the id string on create and update responses.",
        properties: {
          _id: { type: "string" },
          name: { type: "string", example: "Lekki" },
        },
      },
      status: {
        type: "object",
        description:
          "On list and detail responses. Just the id string on create and update responses.",
        properties: {
          _id: { type: "string" },
          name: { type: "string", example: "Active" },
          countsAsActive: { type: "boolean" },
        },
      },
      phone: { type: "string" },
      email: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  StaffInput: {
    type: "object",
    required: ["name", "branch"],
    properties: {
      name: { type: "string", maxLength: 100, example: "Tunde Bakare" },
      role: {
        type: "string",
        description:
          "Role id (from /api/staff/options). Send an empty value on edit to clear it.",
      },
      branch: { type: "string", description: "Branch id" },
      status: {
        type: "string",
        description:
          'Status id (from /api/staff/options). Defaults to the built-in "Active".',
      },
      phone: { type: "string", example: "+234 801 234 5678" },
      email: { type: "string", format: "email" },
    },
  },
};

module.exports = { paths, schemas };
