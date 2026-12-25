const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const { EventEmitter } = require("node:events");
const mongoose = require("mongoose");
const Order = require("../src/models/Order");
const Customer = require("../src/models/Customer");
const AdvisorConversation = require("../src/models/AdvisorConversation");
const AdvisorTurn = require("../src/models/AdvisorTurn");
const advisorController = require("../src/controllers/advisorController");

const original = {
  aggregate: Order.aggregate,
  countCustomers: Customer.countDocuments,
  conversationCreate: AdvisorConversation.create,
  conversationFind: AdvisorConversation.find,
  conversationFindOne: AdvisorConversation.findOne,
  conversationCount: AdvisorConversation.countDocuments,
  conversationUpdate: AdvisorConversation.updateOne,
  conversationDelete: AdvisorConversation.deleteOne,
  turnCreate: AdvisorTurn.create,
  turnFind: AdvisorTurn.find,
  turnCount: AdvisorTurn.countDocuments,
  turnDelete: AdvisorTurn.deleteOne,
  fetch: global.fetch,
  env: {
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    TAVILY_API_KEY: process.env.TAVILY_API_KEY,
  },
};

afterEach(() => {
  Order.aggregate = original.aggregate;
  Customer.countDocuments = original.countCustomers;
  AdvisorConversation.create = original.conversationCreate;
  AdvisorConversation.find = original.conversationFind;
  AdvisorConversation.findOne = original.conversationFindOne;
  AdvisorConversation.countDocuments = original.conversationCount;
  AdvisorConversation.updateOne = original.conversationUpdate;
  AdvisorConversation.deleteOne = original.conversationDelete;
  AdvisorTurn.create = original.turnCreate;
  AdvisorTurn.find = original.turnFind;
  AdvisorTurn.countDocuments = original.turnCount;
  AdvisorTurn.deleteOne = original.turnDelete;
  global.fetch = original.fetch;
  for (const [key, value] of Object.entries(original.env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const setAdvisorEnvironment = () => {
  process.env.OPENAI_API_KEY = "test-model-key";
  process.env.OPENAI_MODEL = "test-model";
  process.env.OPENAI_BASE_URL = "https://model.example/v1";
  process.env.TAVILY_API_KEY = "test-search-key";
  Order.aggregate = async (pipeline) =>
    pipeline.some((stage) => stage.$unwind) ? [] : [];
  Customer.countDocuments = async () => 0;
  global.fetch = async (url) => {
    const payload =
      String(url) === "https://api.tavily.com/search"
        ? { results: [] }
        : { choices: [{ message: { content: "Here is the answer." } }] };
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
};

const response = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const streamResponse = () => {
  const res = new EventEmitter();
  res.statusCode = 200;
  res.writableEnded = false;
  res.destroyed = false;
  res.chunks = [];
  res.status = function (code) {
    this.statusCode = code;
    return this;
  };
  res.set = function (headers) {
    this.headers = headers;
    return this;
  };
  res.flushHeaders = () => {};
  res.write = (chunk) => {
    res.chunks.push(chunk);
    return true;
  };
  res.end = () => {
    res.writableEnded = true;
  };
  return res;
};

const queryResult = (value) => ({
  select() {
    return this;
  },
  sort() {
    return this;
  },
  skip() {
    return this;
  },
  limit() {
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

test("ask creates a private conversation and persists its answer", async () => {
  setAdvisorEnvironment();
  const businessId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const conversationId = new mongoose.Types.ObjectId();
  let conversationData;
  let turnData;
  AdvisorConversation.create = async (data) => {
    conversationData = data;
    return { ...data, _id: conversationId };
  };
  AdvisorTurn.create = async (data) => {
    turnData = data;
    return { ...data, _id: new mongoose.Types.ObjectId(), createdAt: new Date() };
  };
  AdvisorConversation.updateOne = async () => ({ matchedCount: 1 });

  const res = response();
  await advisorController.ask(
    {
      business: { _id: businessId },
      user: { _id: userId },
      body: { question: "  How did we do?  " },
    },
    res,
  );

  assert.equal(String(conversationData.business), String(businessId));
  assert.equal(String(conversationData.user), String(userId));
  assert.equal(conversationData.title, "How did we do?");
  assert.equal(String(turnData.conversation), String(conversationId));
  assert.equal(turnData.question, "How did we do?");
  assert.equal(turnData.answer, "Here is the answer.");
  assert.equal(String(res.body.conversationId), String(conversationId));
  assert.equal(res.body.conversationTitle, "How did we do?");
});

test("askStream emits word deltas and persists the completed answer", async () => {
  setAdvisorEnvironment();
  const businessId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const conversationId = new mongoose.Types.ObjectId();
  let savedTurn;
  AdvisorConversation.create = async (data) => ({
    ...data,
    _id: conversationId,
  });
  AdvisorTurn.create = async (data) => {
    savedTurn = data;
    return { ...data, _id: new mongoose.Types.ObjectId(), createdAt: new Date() };
  };
  AdvisorConversation.updateOne = async () => ({ matchedCount: 1 });

  const events = [
    { choices: [{ delta: { content: "Hello " } }] },
    { choices: [{ delta: { content: "world." } }] },
    { choices: [{ finish_reason: "stop", delta: {} }] },
  ]
    .map((event) => `data: ${JSON.stringify(event)}\n\n`)
    .join("");
  global.fetch = async (url) => {
    if (String(url) === "https://api.tavily.com/search") {
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(`${events}data: [DONE]\n\n`, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
  };

  const req = Object.assign(new EventEmitter(), {
    business: { _id: businessId },
    user: { _id: userId },
    body: { question: "  Say hello  " },
  });
  const res = streamResponse();
  await advisorController.askStream(req, res);

  const output = res.chunks.join("");
  assert.match(output, /event: delta\ndata: {"text":"Hello "}/);
  assert.match(output, /event: delta\ndata: {"text":"world\."}/);
  assert.match(output, /event: done\ndata: .*"conversationId"/);
  assert.equal(savedTurn.answer, "Hello world.");
  assert.equal(String(savedTurn.business), String(businessId));
  assert.equal(String(savedTurn.user), String(userId));
  assert.equal(res.writableEnded, true);
});

test("ask continues only the signed-in user's conversation and sends its recent turns as context", async () => {
  setAdvisorEnvironment();
  const businessId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const conversationId = new mongoose.Types.ObjectId();
  const capturedRequests = [];
  const conversation = {
    _id: conversationId,
    title: "Service performance",
  };
  const previousTurns = [
    {
      question: "Which service sold most?",
      answer: "Wash & Fold led.",
      createdAt: new Date("2026-12-24T09:00:00.000Z"),
    },
  ];
  AdvisorConversation.findOne = async (filter) => {
    assert.equal(String(filter.business), String(businessId));
    assert.equal(String(filter.user), String(userId));
    assert.equal(String(filter._id), String(conversationId));
    return conversation;
  };
  AdvisorTurn.find = () => queryResult(previousTurns);
  AdvisorTurn.create = async (data) => ({
    ...data,
    _id: new mongoose.Types.ObjectId(),
    createdAt: new Date(),
  });
  AdvisorConversation.updateOne = async () => ({ matchedCount: 1 });
  global.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    capturedRequests.push({ url: String(url), body });
    const payload =
      String(url) === "https://api.tavily.com/search"
        ? { results: [] }
        : { choices: [{ message: { content: "Promote Wash & Fold." } }] };
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const res = response();
  await advisorController.ask(
    {
      business: { _id: businessId },
      user: { _id: userId },
      body: {
        question: "What should I promote?",
        conversationId: String(conversationId),
      },
    },
    res,
  );

  const modelMessages = capturedRequests[1].body.messages;
  assert.deepEqual(
    modelMessages.slice(1, 3).map(({ role, content }) => ({ role, content })),
    [
      { role: "user", content: "Which service sold most?" },
      { role: "assistant", content: "Wash & Fold led." },
    ],
  );
  assert.equal(String(res.body.conversationId), String(conversationId));
});

test("conversation history is filtered by business and user", async () => {
  const businessId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const conversationId = new mongoose.Types.ObjectId();
  const turnId = new mongoose.Types.ObjectId();
  const conversation = {
    _id: conversationId,
    title: "Service performance",
    createdAt: new Date("2026-12-24T08:00:00.000Z"),
  };
  AdvisorConversation.findOne = (filter) => {
    assert.equal(String(filter.business), String(businessId));
    assert.equal(String(filter.user), String(userId));
    return queryResult(conversation);
  };
  AdvisorTurn.find = (filter) => {
    assert.equal(String(filter.business), String(businessId));
    assert.equal(String(filter.user), String(userId));
    assert.equal(String(filter.conversation), String(conversationId));
    return queryResult([
      {
        _id: turnId,
        question: "Which service sold most?",
        answer: "Wash & Fold led.",
        sources: [],
        createdAt: new Date("2026-12-24T08:01:00.000Z"),
      },
    ]);
  };
  AdvisorTurn.countDocuments = async () => 1;

  const res = response();
  await advisorController.getConversation(
    {
      params: { id: String(conversationId) },
      query: {},
      business: { _id: businessId },
      user: { _id: userId },
    },
    res,
  );

  assert.equal(res.body.messages.length, 2);
  assert.equal(res.body.messages[0].role, "user");
  assert.equal(res.body.messages[1].role, "assistant");
  assert.equal(res.body.pagination.totalTurns, 1);
});
