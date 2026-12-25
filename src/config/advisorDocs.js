const errorResponse = (description, example) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example,
    },
  },
});

const security = [{ bearerAuth: [] }];
const unauthorized = errorResponse("Missing, invalid or expired token", {
  message: "Invalid or expired token",
});
const forbidden = errorResponse("The account does not have advisor access", {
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

const paths = {
  "/api/advisor/overview": {
    get: {
      tags: ["Business Advisor"],
      summary: "Get a business performance overview",
      description:
        "Returns tenant-scoped order, paid-order-value, customer and top-service metrics for the selected rolling period and the preceding period. " +
        "Only owners and admins can access this endpoint. Values are NGN; fully paid order value is grouped by order creation date, and payment dates/partial amounts are not stored." +
        "7d, 30d, and 90d represent rolling periods, not calendar weeks or months. For example, 7d is the last 7 days including today.",
      security,
      parameters: [
        {
          name: "period",
          in: "query",
          schema: { type: "string", enum: ["7d", "30d", "90d"], default: "7d" },
        },
      ],
      responses: {
        200: {
          description: "Business metrics",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/BusinessAdvisorOverviewResponse" },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  "/api/advisor/conversations": {
    get: {
      tags: ["Business Advisor"],
      summary: "List your advisor conversations",
      description:
        "Returns only conversations created by the signed-in owner/admin for this business, sorted by most recently active.",
      security,
      parameters: [
        {
          name: "page",
          in: "query",
          schema: { type: "integer", minimum: 1, default: 1 },
        },
        {
          name: "limit",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 50, default: 20 },
        },
      ],
      responses: {
        200: {
          description: "Paginated conversation summaries",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdvisorConversationList" },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  "/api/advisor/conversations/{id}": {
    get: {
      tags: ["Business Advisor"],
      summary: "Get a conversation and its chat messages",
      description:
        "Returns messages in chronological order. Pagination is by question/answer turn; only the conversation owner can access it.",
      security,
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          schema: { type: "string" },
        },
        {
          name: "page",
          in: "query",
          schema: { type: "integer", minimum: 1, default: 1 },
        },
        {
          name: "limit",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 50, default: 50 },
        },
      ],
      responses: {
        200: {
          description: "Conversation details and paginated messages",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdvisorConversationDetails" },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        404: errorResponse("Conversation not found", {
          message: "Conversation not found",
        }),
      },
    },
  },
  "/api/advisor/ask": {
    post: {
      tags: ["Business Advisor"],
      summary: "Ask a question about the business",
      description:
        "Each successful answer is saved to the signed-in user's private conversation history. Omit conversationId to start a new conversation or provide one of your own IDs to continue existing conversations.",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/BusinessAdvisorQuestion" },
            example: {
              question: "How is my business doing this week?",
              conversationId: "665f1c2e8b3a4a0012ab34cd",
            },
          },
        },
      },
      responses: {
        200: {
          description: "AI-generated answer with metrics and source links",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/BusinessAdvisorAnswer" },
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        404: errorResponse("Conversation not found or not owned by this user", {
          message: "Conversation not found",
        }),
        502: errorResponse("An upstream AI or search provider failed", {
          message: "AI provider request failed",
          code: "ADVISOR_UPSTREAM_ERROR",
        }),
        503: errorResponse("Advisor provider configuration is missing", {
          message: "Business Advisor is not configured",
          code: "ADVISOR_NOT_CONFIGURED",
        }),
      },
    },
  },
  "/api/advisor/ask/stream": {
    post: {
      tags: ["Business Advisor"],
      summary: "Stream a business-advisor answer",
      description:
        "Streams a Server-Sent Events response. The client should POST with fetch and read the response body as a stream. Events are: status (context gathering), metadata (period, metrics and sources), delta (append text to the answer), done (conversation ID and final metadata), and error. Successful answers are saved to the signed-in user's private conversation history.",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/BusinessAdvisorQuestion" },
            example: {
              question: "How is my business doing this week?",
              conversationId: "665f1c2e8b3a4a0012ab34cd",
            },
          },
        },
      },
      responses: {
        200: {
          description:
            "SSE events: metadata, delta, done, or error. Append each delta.text to the answer.",
          content: {
            "text/event-stream": {
              schema: { type: "string" },
              example:
                'event: delta\ndata: {"text":"Orders "}\n\nevent: delta\ndata: {"text":"increased."}\n\nevent: done\ndata: {"conversationId":"665f1c2e8b3a4a0012ab34cd"}\n\n',
            },
          },
        },
        400: validationFailed,
        401: unauthorized,
        403: forbidden,
        404: errorResponse("Conversation not found or not owned by this user", {
          message: "Conversation not found",
        }),
      },
    },
  },
};

const schemas = {
  BusinessAdvisorQuestion: {
    type: "object",
    required: ["question"],
    properties: {
      question: {
        type: "string",
        minLength: 3,
        maxLength: 1000,
        example: "Which services should I promote more?",
      },
      period: {
        type: "string",
        enum: ["7d", "30d", "90d"],
        default: "7d",
      },
      conversationId: {
        type: "string",
        description:
          "Omit to start a new conversation; supply an owned conversation ID to continue it.",
      },
    },
  },
  AdvisorConversationSummary: {
    type: "object",
    properties: {
      _id: { type: "string" },
      title: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      updatedAt: { type: "string", format: "date-time" },
      lastMessageAt: { type: "string", format: "date-time" },
    },
  },
  AdvisorConversationList: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: { $ref: "#/components/schemas/AdvisorConversationSummary" },
      },
      page: { type: "integer" },
      limit: { type: "integer" },
      total: { type: "integer" },
    },
  },
  AdvisorChatMessage: {
    type: "object",
    properties: {
      id: { type: "string" },
      role: { type: "string", enum: ["user", "assistant"] },
      content: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      sources: { type: "array", items: { type: "object" } },
      metrics: { type: "object", additionalProperties: true },
    },
  },
  AdvisorConversationDetails: {
    type: "object",
    properties: {
      conversation: {
        $ref: "#/components/schemas/AdvisorConversationSummary",
      },
      messages: {
        type: "array",
        items: { $ref: "#/components/schemas/AdvisorChatMessage" },
      },
      pagination: {
        type: "object",
        properties: {
          page: { type: "integer" },
          limit: { type: "integer" },
          totalTurns: { type: "integer" },
          hasMore: { type: "boolean" },
        },
      },
    },
  },
  BusinessAdvisorOverviewResponse: {
    type: "object",
    properties: {
      overview: {
        type: "object",
        description: "Current and previous period metrics and percentage changes",
        additionalProperties: true,
      },
    },
  },
  BusinessAdvisorAnswer: {
    type: "object",
    properties: {
      answer: { type: "string" },
      conversationId: { type: "string" },
      conversationTitle: { type: "string" },
      period: { type: "string", enum: ["7d", "30d", "90d"] },
      generatedAt: { type: "string", format: "date-time" },
      sources: {
        type: "array",
        items: {
          type: "object",
          properties: {
            citation: { type: "string", example: "[1]" },
            title: { type: "string" },
            url: { type: "string", format: "uri" },
          },
        },
      },
      metrics: { type: "object", additionalProperties: true },
    },
  },
};

module.exports = { paths, schemas };
