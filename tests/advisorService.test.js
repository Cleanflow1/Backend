const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const Order = require("../src/models/Order");
const Customer = require("../src/models/Customer");
const {
  askBusinessAdvisor,
  getBusinessOverview,
  streamBusinessAdvisor,
} = require("../src/services/advisorService");

const originalAggregate = Order.aggregate;
const originalCountDocuments = Customer.countDocuments;
const originalFetch = global.fetch;
const originalSetTimeout = global.setTimeout;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;
const originalEnvironment = {
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
  TAVILY_API_KEY: process.env.TAVILY_API_KEY,
};

afterEach(() => {
  Order.aggregate = originalAggregate;
  Customer.countDocuments = originalCountDocuments;
  global.fetch = originalFetch;
  global.setTimeout = originalSetTimeout;
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("overview compares business-scoped windows and converts kobo to NGN", async () => {
  const businessId = new mongoose.Types.ObjectId();
  const now = new Date("2026-12-25T00:00:00.000Z");
  const pipelines = [];

  Order.aggregate = async (pipeline) => {
    pipelines.push(pipeline);
    if (pipeline.some((stage) => stage.$unwind)) {
      return [
        { _id: "Wash & Fold", quantity: 3, orderValueKobo: 123450 },
      ];
    }
    return [
      {
        _id: "current",
        ordersPlaced: 3,
        cancelledOrders: 1,
        completedOrders: 1,
        activeOrders: 1,
        bookedOrderValueKobo: 300000,
        fullyPaidOrderValueKobo: 150000,
      },
      {
        _id: "previous",
        ordersPlaced: 2,
        cancelledOrders: 0,
        completedOrders: 1,
        activeOrders: 1,
        bookedOrderValueKobo: 200000,
        fullyPaidOrderValueKobo: 100000,
      },
    ];
  };
  Customer.countDocuments = async (filter) =>
    filter.createdAt.$gte.getTime() === now.getTime() - 7 * 24 * 60 * 60 * 1000
      ? 4
      : 3;

  const result = await getBusinessOverview(businessId, "7d", now);

  assert.equal(pipelines.length, 2);
  assert.equal(pipelines[0][0].$match.business, businessId);
  assert.equal(result.current.bookedOrderValue, 3000);
  assert.equal(result.current.fullyPaidOrderValue, 1500);
  assert.equal(result.current.averageOrderValue, 1500);
  assert.equal(result.current.newCustomers, 4);
  assert.equal(result.previous.newCustomers, 3);
  assert.equal(result.change.ordersPlacedPercent, 50);
  assert.deepEqual(result.current.topServices, [
    { name: "Wash & Fold", quantity: 3, orderValue: 1234.5 },
  ]);
});

test("overview rejects unsupported periods before querying MongoDB", async () => {
  let queried = false;
  Order.aggregate = async () => {
    queried = true;
    return [];
  };

  await assert.rejects(
    getBusinessOverview(new mongoose.Types.ObjectId(), "constructor"),
    { code: "INVALID_PERIOD", status: 400 },
  );
  assert.equal(queried, false);
});

test("ask combines aggregate metrics with Tavily citations and model response", async () => {
  const businessId = new mongoose.Types.ObjectId();
  const calls = [];
  const requestTimeouts = [];
  Order.aggregate = async (pipeline) =>
    pipeline.some((stage) => stage.$unwind)
      ? []
      : [
          {
            _id: "current",
            ordersPlaced: 1,
            cancelledOrders: 0,
            completedOrders: 0,
            activeOrders: 1,
            bookedOrderValueKobo: 10000,
            fullyPaidOrderValueKobo: 0,
          },
        ];
  Customer.countDocuments = async () => 0;
  process.env.OPENAI_API_KEY = "test-model-key";
  process.env.OPENAI_MODEL = "test-model";
  process.env.OPENAI_BASE_URL = "https://model.example/v1";
  process.env.TAVILY_API_KEY = "test-search-key";
  global.setTimeout = (callback, milliseconds, ...args) => {
    requestTimeouts.push(milliseconds);
    return originalSetTimeout(callback, milliseconds, ...args);
  };
  global.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url: String(url), body });
    const response =
      String(url) === "https://api.tavily.com/search"
        ? {
            results: [
              {
                title: "Industry source",
                url: "https://example.com/report",
                content: "Relevant external context",
              },
            ],
          }
        : {
            choices: [
              {
                message: {
                  content: [{ type: "text", text: "Orders are up." }],
                },
              },
            ],
          };
    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const result = await askBusinessAdvisor({
    businessId,
    question: "How are orders doing?",
  });

  assert.equal(result.answer, "Orders are up.");
  assert.deepEqual(result.sources, [
    {
      citation: "[1]",
      title: "Industry source",
      url: "https://example.com/report",
    },
  ]);
  assert.equal(calls.length, 2);
  assert.deepEqual(requestTimeouts, [15000, 60000]);
  assert.equal(calls[0].body.query, "How are orders doing?");
  assert.equal(calls[1].body.reasoning_effort, "low");
  assert.equal(calls[1].body.max_tokens, 1200);
  assert.equal(
    JSON.parse(calls[1].body.messages[1].content).businessMetrics.current
      .ordersPlaced,
    1,
  );
});

test("ask reports an empty provider response without logging response content", async () => {
  const businessId = new mongoose.Types.ObjectId();
  Order.aggregate = async (pipeline) =>
    pipeline.some((stage) => stage.$unwind) ? [] : [];
  Customer.countDocuments = async () => 0;
  process.env.OPENAI_API_KEY = "test-model-key";
  process.env.OPENAI_MODEL = "test-model";
  process.env.OPENAI_BASE_URL = "https://model.example/v1";
  process.env.TAVILY_API_KEY = "test-search-key";
  global.fetch = async (url) => {
    const payload =
      String(url) === "https://api.tavily.com/search"
        ? { results: [] }
        : {
            model: "test-model",
            choices: [
              {
                finish_reason: "content_filter",
                message: { content: "" },
              },
            ],
          };
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  console.error = () => {};

  await assert.rejects(
    askBusinessAdvisor({ businessId, question: "What happened?" }),
    { code: "ADVISOR_UPSTREAM_ERROR", status: 502 },
  );
});

test("ask retries a temporary AI provider 503", async () => {
  const businessId = new mongoose.Types.ObjectId();
  let modelAttempts = 0;
  Order.aggregate = async (pipeline) =>
    pipeline.some((stage) => stage.$unwind) ? [] : [];
  Customer.countDocuments = async () => 0;
  process.env.OPENAI_API_KEY = "test-model-key";
  process.env.OPENAI_MODEL = "test-model";
  process.env.OPENAI_BASE_URL = "https://model.example/v1";
  process.env.TAVILY_API_KEY = "test-search-key";
  global.fetch = async (url) => {
    if (String(url) === "https://api.tavily.com/search") {
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    modelAttempts += 1;
    if (modelAttempts === 1) {
      return new Response("Temporarily unavailable", { status: 503 });
    }
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: "The provider recovered." } }],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  };
  console.warn = () => {};

  const result = await askBusinessAdvisor({
    businessId,
    question: "How is business doing?",
  });

  assert.equal(result.answer, "The provider recovered.");
  assert.equal(modelAttempts, 2);
});

test("streaming advisor parses provider chunks and preserves answer text", async () => {
  const businessId = new mongoose.Types.ObjectId();
  const events = [];
  const providerEvents = [
    { choices: [{ delta: { content: "Orders " } }] },
    { choices: [{ delta: { content: "increased." } }] },
    { choices: [{ finish_reason: "stop", delta: {} }] },
  ];
  const streamText = `${providerEvents
    .map((event) => `data: ${JSON.stringify(event)}\n\n`)
    .join("")}data: [DONE]\n\n`;
  const encodedStream = new TextEncoder().encode(streamText);
  Order.aggregate = async (pipeline) =>
    pipeline.some((stage) => stage.$unwind) ? [] : [];
  Customer.countDocuments = async () => 0;
  process.env.OPENAI_API_KEY = "test-model-key";
  process.env.OPENAI_MODEL = "test-model";
  process.env.OPENAI_BASE_URL = "https://model.example/v1";
  process.env.TAVILY_API_KEY = "test-search-key";
  global.fetch = async (url, options) => {
    if (String(url) === "https://api.tavily.com/search") {
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    assert.equal(JSON.parse(options.body).stream, true);
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(encodedStream.slice(0, 29));
          controller.enqueue(encodedStream.slice(29));
          controller.close();
        },
      }),
      { status: 200, headers: { "Content-Type": "text/event-stream" } },
    );
  };

  const result = await streamBusinessAdvisor({
    businessId,
    question: "How are orders doing?",
    onOpen: (metadata) => events.push({ type: "open", metadata }),
    onText: (text) => events.push({ type: "text", text }),
  });

  assert.equal(result.answer, "Orders increased.");
  assert.deepEqual(
    events.filter(({ type }) => type === "text").map(({ text }) => text),
    ["Orders ", "increased."],
  );
  assert.equal(events[0].type, "open");
});
