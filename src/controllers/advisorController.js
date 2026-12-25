const {
  AdvisorError,
  askBusinessAdvisor,
  getBusinessOverview,
  streamBusinessAdvisor,
} = require("../services/advisorService");
const AdvisorConversation = require("../models/AdvisorConversation");
const AdvisorTurn = require("../models/AdvisorTurn");
const { getPagination } = require("../utils/pagination");

const sendError = (res, err) => {
  if (err instanceof AdvisorError) {
    return res.status(err.status).json({ message: err.message, code: err.code });
  }
  console.error("Business Advisor request failed:", err);
  return res.status(500).json({ message: "Server error" });
};

const loadConversationContext = async (conversationFilter, conversationId) => {
  if (!conversationId) return { conversation: null, history: [] };

  const conversation = await AdvisorConversation.findOne({
    _id: conversationId,
    ...conversationFilter,
  });
  if (!conversation) {
    throw new AdvisorError(
      "Conversation not found",
      404,
      "CONVERSATION_NOT_FOUND",
    );
  }

  const recentTurns = await AdvisorTurn.find({
    ...conversationFilter,
    conversation: conversation._id,
  })
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();
  const history = recentTurns.reverse().flatMap((turn) => [
    { role: "user", content: turn.question },
    { role: "assistant", content: turn.answer },
  ]);
  return { conversation, history };
};

const persistAnswer = async (
  conversation,
  conversationFilter,
  question,
  result,
) => {
  const isNewConversation = !conversation;
  if (isNewConversation) {
    conversation = await AdvisorConversation.create({
      ...conversationFilter,
      title: question.replace(/\s+/g, " ").slice(0, 100),
    });
  }

  let turn;
  try {
    turn = await AdvisorTurn.create({
      ...conversationFilter,
      conversation: conversation._id,
      question,
      answer: result.answer,
      sources: result.sources,
      metrics: result.metrics,
    });
    const updated = await AdvisorConversation.updateOne(
      { _id: conversation._id, ...conversationFilter },
      { $max: { lastMessageAt: turn.createdAt } },
    );
    if (!updated.matchedCount) {
      throw new AdvisorError(
        "Conversation not found",
        404,
        "CONVERSATION_NOT_FOUND",
      );
    }
  } catch (err) {
    if (turn) {
      try {
        await AdvisorTurn.deleteOne({ _id: turn._id, ...conversationFilter });
      } catch (cleanupError) {
        console.error("Failed to roll back advisor turn:", cleanupError);
      }
    }
    if (isNewConversation) {
      try {
        await AdvisorConversation.deleteOne({
          _id: conversation._id,
          ...conversationFilter,
        });
      } catch (cleanupError) {
        console.error("Failed to roll back advisor conversation:", cleanupError);
      }
    }
    throw err;
  }
  return conversation;
};

const writeSseEvent = (res, event, data) => {
  if (!res.writableEnded && !res.destroyed) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }
};

exports.getOverview = async (req, res) => {
  try {
    const overview = await getBusinessOverview(
      req.business._id,
      req.query.period || "7d",
    );
    res.json({ overview });
  } catch (err) {
    sendError(res, err);
  }
};

exports.listConversations = async (req, res) => {
  try {
    const filter = {
      business: req.business._id,
      user: req.user._id,
    };
    const { page, limit, skip } = getPagination(req.query, {
      defaultLimit: 20,
      maxLimit: 50,
    });
    const [items, total] = await Promise.all([
      AdvisorConversation.find(filter)
        .select("title createdAt updatedAt lastMessageAt")
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AdvisorConversation.countDocuments(filter),
    ]);

    res.json({ items, page, limit, total });
  } catch (err) {
    sendError(res, err);
  }
};

exports.getConversation = async (req, res) => {
  try {
    const filter = {
      _id: req.params.id,
      business: req.business._id,
      user: req.user._id,
    };
    const conversation = await AdvisorConversation.findOne(filter)
      .select("title createdAt updatedAt lastMessageAt")
      .lean();
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const { page, limit, skip } = getPagination(req.query, {
      defaultLimit: 50,
      maxLimit: 50,
    });
    const turnFilter = {
      business: req.business._id,
      user: req.user._id,
      conversation: conversation._id,
    };
    const [turns, totalTurns] = await Promise.all([
      AdvisorTurn.find(turnFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AdvisorTurn.countDocuments(turnFilter),
    ]);

    const messages = turns.reverse().flatMap((turn) => [
      {
        id: `${turn._id}:user`,
        role: "user",
        content: turn.question,
        createdAt: turn.createdAt,
      },
      {
        id: `${turn._id}:assistant`,
        role: "assistant",
        content: turn.answer,
        sources: turn.sources || [],
        metrics: turn.metrics,
        createdAt: turn.createdAt,
      },
    ]);

    res.json({
      conversation,
      messages,
      pagination: {
        page,
        limit,
        totalTurns,
        hasMore: page * limit < totalTurns,
      },
    });
  } catch (err) {
    sendError(res, err);
  }
};

exports.ask = async (req, res) => {
  try {
    const conversationFilter = {
      business: req.business._id,
      user: req.user._id,
    };
    const { conversation: existingConversation, history } =
      await loadConversationContext(conversationFilter, req.body.conversationId);
    const question = req.body.question.trim();
    const result = await askBusinessAdvisor({
      businessId: req.business._id,
      question,
      period: req.body.period || "7d",
      history,
    });
    const conversation = await persistAnswer(
      existingConversation,
      conversationFilter,
      question,
      result,
    );

    res.json({
      ...result,
      conversationId: conversation._id,
      conversationTitle: conversation.title,
    });
  } catch (err) {
    sendError(res, err);
  }
};

exports.askStream = async (req, res) => {
  const conversationFilter = {
    business: req.business._id,
    user: req.user._id,
  };
  let conversation;
  let history;
  try {
    ({ conversation, history } = await loadConversationContext(
      conversationFilter,
      req.body.conversationId,
    ));
  } catch (err) {
    sendError(res, err);
    return;
  }

  const question = req.body.question.trim();
  const abortController = new AbortController();
  const abortRequest = () => abortController.abort();
  const abortIfDisconnected = () => {
    if (!res.writableEnded) abortRequest();
  };
  req.on("aborted", abortRequest);
  res.on("close", abortIfDisconnected);

  res.status(200).set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  const heartbeat = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) res.write(": keep-alive\n\n");
  }, 10000);
  heartbeat.unref?.();
  writeSseEvent(res, "status", { stage: "gathering_context" });

  try {
    let pendingText = "";
    const result = await streamBusinessAdvisor({
      businessId: req.business._id,
      question,
      period: req.body.period || "7d",
      history,
      signal: abortController.signal,
      onOpen: (metadata) => writeSseEvent(res, "metadata", metadata),
      onText: (text) => {
        pendingText += text;
        let word;
        while ((word = pendingText.match(/^\s*\S+\s+/))) {
          writeSseEvent(res, "delta", { text: word[0] });
          pendingText = pendingText.slice(word[0].length);
        }
      },
    });
    if (pendingText) writeSseEvent(res, "delta", { text: pendingText });

    conversation = await persistAnswer(
      conversation,
      conversationFilter,
      question,
      result,
    );
    writeSseEvent(res, "done", {
      conversationId: conversation._id,
      conversationTitle: conversation.title,
      period: result.period,
      generatedAt: result.generatedAt,
      sources: result.sources,
      metrics: result.metrics,
    });
    if (!res.writableEnded && !res.destroyed) res.end();
  } catch (err) {
    if (!abortController.signal.aborted) {
      const error =
        err instanceof AdvisorError
          ? { message: err.message, code: err.code }
          : { message: "Server error", code: "ADVISOR_ERROR" };
      if (!(err instanceof AdvisorError)) {
        console.error("Business Advisor stream failed:", err);
      }
      writeSseEvent(res, "error", error);
      if (!res.writableEnded && !res.destroyed) res.end();
    }
  } finally {
    clearInterval(heartbeat);
    req.off("aborted", abortRequest);
    res.off("close", abortIfDisconnected);
  }
};
