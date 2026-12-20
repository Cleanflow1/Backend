const {
  ORDER_TYPES,
  PAYMENT_METHODS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} = require("../constants/orderConstants");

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
  "Order not found (or belongs to another business)",
  {
    message: "Order not found",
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

const exampleOrder = {
  _id: "665f4c2e8b3a4a0012abd222",
  business: "665f2a1e8b3a4a0012ab9999",
  branch: { _id: "665f3b2e8b3a4a0012abc111", name: "Lekki" },
  customer: "665f4a2e8b3a4a0012abd001",
  customerName: "Ada Okafor",
  customerPhone: "+2348012345678",
  orderNumber: "ORD-0001",
  orderType: "Walk-in",
  paymentMethod: "Cash",
  items: [
    {
      name: "Shirt",
      service: "Dry clean",
      quantity: 3,
      unitPrice: 1500,
      lineTotal: 4500,
    },
    {
      name: "Duvet",
      service: "Wash",
      quantity: 1,
      unitPrice: 3000,
      lineTotal: 3000,
    },
  ],
  instructions: "Light starch on shirts",
  subtotal: 7500,
  discount: 500,
  deliveryFee: 1000,
  taxRate: 7.5,
  tax: 525,
  total: 8525,
  status: "Received",
  paymentStatus: "Pending",
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

const orderResponse = (description) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          message: { type: "string" },
          order: { $ref: "#/components/schemas/Order" },
        },
      },
    },
  },
});

const paths = {
  "/api/orders/options": {
    get: {
      tags: ["Orders"],
      summary: "Dropdown options for the order screens",
      description:
        "Returns the allowed order types, payment methods and statuses, plus the VAT rate. Fill the New Order dropdowns and the status filter from this instead of hard-coding the lists.",
      security,
      responses: {
        200: {
          description: "Options",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/OrderOptions" },
              example: {
                orderTypes: ORDER_TYPES,
                paymentMethods: PAYMENT_METHODS,
                statuses: ORDER_STATUSES,
                paymentStatuses: PAYMENT_STATUSES,
                taxRate: 7.5,
              },
            },
          },
        },
        401: unauthorized,
        403: notOnboarded,
      },
    },
  },
  "/api/orders": {
    get: {
      tags: ["Orders"],
      summary: "List orders",
      description:
        'Paginated, newest first. Feeds the Orders page. Leave `branch` out for "All Branches".',
      security,
      parameters: [
        {
          name: "search",
          in: "query",
          schema: { type: "string" },
          description: "Matches order number or customer name",
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string", enum: ORDER_STATUSES },
        },
        {
          name: "paymentStatus",
          in: "query",
          schema: { type: "string", enum: PAYMENT_STATUSES },
        },
        {
          name: "branch",
          in: "query",
          schema: { type: "string" },
          description: "Branch id",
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
          description: "A page of orders",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  items: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Order" },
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
      tags: ["Orders"],
      summary: "Create an order",
      description:
        'Backs the "Create Order" button. **All amounts are calculated by the server**: send items, `discount` and `deliveryFee`, and read the totals from the response. ' +
        "Money is in naira (up to 2 decimals).\n\n" +
        "`tax = taxRate% x (subtotal - discount)`, and the delivery fee is not taxed. " +
        "`total = subtotal - discount + tax + deliveryFee`.\n\n" +
        "If `branch` is left out, the main branch is used. Send dates as full ISO strings: `new Date(inputValue).toISOString()`.",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/OrderInput" },
          },
        },
      },
      responses: {
        201: {
          description: "Order created",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/OrderResponse" },
              example: { message: "Order created", order: exampleOrder },
            },
          },
        },
        400: {
          description:
            "Validation failed, or unknown customer/branch, or a discount above the subtotal",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ValidationError" },
              examples: {
                fields: {
                  summary: "Field errors",
                  value: {
                    message: "Validation failed",
                    errors: [
                      { field: "items", message: "Add at least one item" },
                    ],
                  },
                },
                discount: {
                  summary: "Discount too large",
                  value: { message: "Discount cannot exceed the subtotal" },
                },
              },
            },
          },
        },
        401: unauthorized,
        403: notOnboarded,
      },
    },
  },
  "/api/orders/{id}": {
    get: {
      tags: ["Orders"],
      summary: "Get one order",
      security,
      parameters: [idParam],
      responses: {
        200: orderResponse("The order"),
        400: validationFailed,
        401: unauthorized,
        404: notFound,
      },
    },
  },
  "/api/orders/{id}/assign": {
    patch: {
      tags: ["Orders"],
      summary: "Assign an order to a staff member",
      description:
        "This is what feeds the staff page: active jobs, completed jobs, revenue and rating are all counted from the orders assigned to each person. " +
        'Send `{ "staff": "<staff id>" }` to assign or `{ "staff": null }` to unassign. ' +
        "The staff member must belong to this business and have a status that counts as working (not On Leave or Inactive). " +
        "Completed and cancelled orders cannot be reassigned.",
      security,
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["staff"],
              properties: {
                staff: {
                  type: "string",
                  nullable: true,
                  description: "Staff id, or null to unassign",
                },
              },
            },
          },
        },
      },
      responses: {
        200: orderResponse("Assigned or unassigned"),
        400: errorResponse(
          "Unknown or unavailable staff member, or a final order",
          {
            message: "This staff member is not available for new work",
          },
        ),
        401: unauthorized,
        404: notFound,
      },
    },
  },
  "/api/orders/{id}/rating": {
    patch: {
      tags: ["Orders"],
      summary: "Record the customer's rating of an order",
      description:
        "Only delivered or completed orders can be rated. The score counts towards the average rating of the staff member the order is assigned to. " +
        "Sending it again replaces the earlier rating.",
      security,
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["score"],
              properties: {
                score: { type: "integer", minimum: 1, maximum: 5, example: 5 },
                comment: {
                  type: "string",
                  maxLength: 300,
                  example: "Very neat, on time",
                },
              },
            },
          },
        },
      },
      responses: {
        200: orderResponse("Rating saved"),
        400: errorResponse("Invalid score, or the order is not finished yet", {
          message: "Only delivered or completed orders can be rated",
        }),
        401: unauthorized,
        404: notFound,
      },
    },
  },
  "/api/orders/{id}/status": {
    patch: {
      tags: ["Orders"],
      summary: "Move an order to a new status",
      description:
        "Completed and cancelled orders are final and cannot be changed.",
      security,
      parameters: [idParam],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["status"],
              properties: {
                status: {
                  type: "string",
                  enum: ORDER_STATUSES,
                  example: "Processing",
                },
              },
            },
          },
        },
      },
      responses: {
        200: orderResponse("Order updated"),
        400: errorResponse("Invalid status, or the order is already final", {
          message: "A completed order cannot be changed",
        }),
        401: unauthorized,
        404: notFound,
      },
    },
  },
};

const schemas = {
  OrderItem: {
    type: "object",
    properties: {
      name: { type: "string", example: "Shirt" },
      service: { type: "string", example: "Dry clean" },
      quantity: { type: "number", example: 3 },
      unitPrice: { type: "number", description: "Naira", example: 1500 },
      lineTotal: {
        type: "number",
        description: "Naira. Calculated by the server",
        example: 4500,
      },
    },
  },
  OrderItemInput: {
    type: "object",
    required: ["name", "quantity", "unitPrice"],
    properties: {
      name: { type: "string", maxLength: 100, example: "Shirt" },
      service: { type: "string", maxLength: 100, example: "Dry clean" },
      quantity: { type: "number", exclusiveMinimum: 0, example: 3 },
      unitPrice: {
        type: "number",
        minimum: 0,
        description: "Naira",
        example: 1500,
      },
    },
  },
  OrderInput: {
    type: "object",
    required: ["customer", "items"],
    properties: {
      customer: { type: "string", description: "Customer id" },
      branch: {
        type: "string",
        description: "Branch id. Defaults to the main branch.",
      },
      orderType: { type: "string", enum: ORDER_TYPES, default: "Walk-in" },
      paymentMethod: { type: "string", enum: PAYMENT_METHODS, default: "Cash" },
      items: {
        type: "array",
        minItems: 1,
        items: { $ref: "#/components/schemas/OrderItemInput" },
      },
      instructions: {
        type: "string",
        maxLength: 500,
        example: "Light starch on shirts",
      },
      pickupDate: { type: "string", format: "date-time" },
      deliveryDate: { type: "string", format: "date-time" },
      discount: {
        type: "number",
        minimum: 0,
        default: 0,
        description: "Naira",
        example: 500,
      },
      deliveryFee: {
        type: "number",
        minimum: 0,
        default: 0,
        description: "Naira",
        example: 1000,
      },
    },
  },
  Order: {
    type: "object",
    properties: {
      _id: { type: "string" },
      orderNumber: { type: "string", example: "ORD-0001" },
      branch: {
        type: "object",
        properties: { _id: { type: "string" }, name: { type: "string" } },
      },
      customer: { type: "string" },
      customerName: { type: "string" },
      customerPhone: { type: "string" },
      orderType: { type: "string", enum: ORDER_TYPES },
      paymentMethod: { type: "string", enum: PAYMENT_METHODS },
      items: {
        type: "array",
        items: { $ref: "#/components/schemas/OrderItem" },
      },
      instructions: { type: "string" },
      pickupDate: { type: "string", format: "date-time" },
      deliveryDate: { type: "string", format: "date-time" },
      subtotal: { type: "number", description: "Naira" },
      discount: { type: "number", description: "Naira" },
      deliveryFee: { type: "number", description: "Naira" },
      taxRate: { type: "number", description: "Percent applied to this order" },
      tax: { type: "number", description: "Naira" },
      total: { type: "number", description: "Naira" },
      status: { type: "string", enum: ORDER_STATUSES },
      paymentStatus: { type: "string", enum: PAYMENT_STATUSES },
      assignedStaff: {
        description:
          "Staff id (or { _id, name } on the detail response). Absent when unassigned.",
        type: "string",
      },
      rating: {
        type: "object",
        properties: {
          score: { type: "integer", minimum: 1, maximum: 5 },
          comment: { type: "string" },
          ratedAt: { type: "string", format: "date-time" },
        },
      },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
    },
  },
  OrderResponse: {
    type: "object",
    properties: {
      message: { type: "string" },
      order: { $ref: "#/components/schemas/Order" },
    },
  },
  OrderOptions: {
    type: "object",
    properties: {
      orderTypes: { type: "array", items: { type: "string" } },
      paymentMethods: { type: "array", items: { type: "string" } },
      statuses: { type: "array", items: { type: "string" } },
      paymentStatuses: { type: "array", items: { type: "string" } },
      taxRate: { type: "number", description: "VAT percentage" },
    },
  },
};

module.exports = { paths, schemas };
