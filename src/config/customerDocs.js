const { CUSTOMER_STATUSES } = require("../constants/orderConstants");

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
const notFound = errorResponse(
  "Customer not found (or belongs to another business)",
  {
    message: "Customer not found",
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
const body = (ref) => ({
  required: true,
  content: {
    "application/json": { schema: { $ref: `#/components/schemas/${ref}` } },
  },
});
const customerResponse = (description) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          message: { type: "string" },
          customer: { $ref: "#/components/schemas/Customer" },
        },
      },
    },
  },
});

const paths = {
  "/api/customers": {
    get: {
      tags: ["Customers"],
      summary: "List customers",
      description:
        "Paginated. Feeds the Customers page and the customer dropdown in the New Order form.",
      security,
      parameters: [
        {
          name: "search",
          in: "query",
          schema: { type: "string" },
          description: "Matches name, phone or email",
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string", enum: CUSTOMER_STATUSES },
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
          description: "A page of customers",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  items: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Customer" },
                  },
                  page: { type: "integer" },
                  limit: { type: "integer" },
                  total: { type: "integer" },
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
      tags: ["Customers"],
      summary: "Add a customer",
      description:
        'Only `name` is required. The New Order form\'s "Add New" button can call this with just a name and phone.',
      security,
      requestBody: body("CustomerInput"),
      responses: {
        201: customerResponse("Customer created"),
        400: validationFailed,
        401: unauthorized,
        403: notOnboarded,
      },
    },
  },
  "/api/customers/{id}": {
    get: {
      tags: ["Customers"],
      summary: "Get one customer",
      security,
      parameters: [idParam],
      responses: {
        200: customerResponse("The customer"),
        400: validationFailed,
        401: unauthorized,
        404: notFound,
      },
    },
    patch: {
      tags: ["Customers"],
      summary: "Edit a customer",
      description: "Send only the fields to change.",
      security,
      parameters: [idParam],
      requestBody: body("CustomerInput"),
      responses: {
        200: customerResponse("Customer updated"),
        400: validationFailed,
        401: unauthorized,
        404: notFound,
      },
    },
  },
};

const schemas = {
  Customer: {
    type: "object",
    properties: {
      _id: { type: "string" },
      business: { type: "string" },
      name: { type: "string", example: "Ada Okafor" },
      phone: { type: "string", example: "+2348012345678" },
      email: { type: "string", example: "ada@example.com" },
      address: { type: "string" },
      notes: { type: "string" },
      status: { type: "string", enum: CUSTOMER_STATUSES },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  CustomerInput: {
    type: "object",
    required: ["name"],
    properties: {
      name: { type: "string", maxLength: 100, example: "Ada Okafor" },
      phone: { type: "string", example: "+234 801 234 5678" },
      email: { type: "string", format: "email" },
      address: { type: "string", maxLength: 200 },
      notes: { type: "string", maxLength: 500 },
      status: { type: "string", enum: CUSTOMER_STATUSES, default: "Active" },
    },
  },
};

module.exports = { paths, schemas };
