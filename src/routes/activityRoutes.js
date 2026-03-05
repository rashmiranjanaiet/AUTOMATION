const express = require("express");
const ActivitySession = require("../models/ActivitySession");
const {
  DISTRACTION_DOMAINS,
  classifyDomain,
  detectDistraction,
  normalizeDomain,
  pickFunnyMessage,
} = require("../utils/distractions");
const { getDayBounds } = require("../services/reportService");

const router = express.Router();

function asyncHandler(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

function getUserId(maybeUserId) {
  return String(maybeUserId || process.env.DEFAULT_USER_ID || "solo-user").trim();
}

router.get(
  "/distractions",
  asyncHandler(async (_req, res) => {
    res.json({
      domains: DISTRACTION_DOMAINS,
    });
  })
);

router.get(
  "/funny-message",
  asyncHandler(async (req, res) => {
    const domain = normalizeDomain(req.query.domain || req.query.url || "");

    res.json({
      domain,
      message: pickFunnyMessage(domain || "the internet"),
    });
  })
);

router.post(
  "/track",
  asyncHandler(async (req, res) => {
    const {
      userId,
      domain: domainInput,
      url,
      title,
      startTime,
      endTime,
      source,
    } = req.body || {};

    const resolvedUserId = getUserId(userId);
    const resolvedDomain = normalizeDomain(domainInput || url);

    if (!resolvedDomain) {
      return res.status(400).json({
        error: "A valid domain or URL is required.",
      });
    }

    const start = new Date(startTime || Date.now());
    const end = new Date(endTime || Date.now());

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        error: "Invalid startTime or endTime.",
      });
    }

    if (end < start) {
      return res.status(400).json({
        error: "endTime cannot be before startTime.",
      });
    }

    const activity = await ActivitySession.create({
      userId: resolvedUserId,
      domain: resolvedDomain,
      url,
      title,
      startTime: start,
      endTime: end,
      category: classifyDomain(resolvedDomain),
      source: source || "api",
    });

    const isDistraction = Boolean(detectDistraction(resolvedDomain));

    return res.status(201).json({
      activity,
      isDistraction,
      funnyMessage: isDistraction ? pickFunnyMessage(resolvedDomain) : null,
    });
  })
);

router.post(
  "/session/start",
  asyncHandler(async (req, res) => {
    const { userId, domain: domainInput, url, title, source, startTime } = req.body || {};

    const resolvedDomain = normalizeDomain(domainInput || url);
    if (!resolvedDomain) {
      return res.status(400).json({
        error: "A valid domain or URL is required.",
      });
    }

    const start = new Date(startTime || Date.now());
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({
        error: "Invalid startTime.",
      });
    }

    const activity = await ActivitySession.create({
      userId: getUserId(userId),
      domain: resolvedDomain,
      url,
      title,
      startTime: start,
      endTime: null,
      category: classifyDomain(resolvedDomain),
      source: source || "extension",
    });

    return res.status(201).json({
      sessionId: activity._id,
      isDistraction: Boolean(detectDistraction(resolvedDomain)),
      funnyMessage: pickFunnyMessage(resolvedDomain),
    });
  })
);

router.post(
  "/session/end",
  asyncHandler(async (req, res) => {
    const { sessionId, userId, endTime } = req.body || {};

    if (!sessionId) {
      return res.status(400).json({
        error: "sessionId is required.",
      });
    }

    const session = await ActivitySession.findOne({
      _id: sessionId,
      userId: getUserId(userId),
    });

    if (!session) {
      return res.status(404).json({
        error: "Session not found.",
      });
    }

    const end = new Date(endTime || Date.now());
    if (Number.isNaN(end.getTime())) {
      return res.status(400).json({
        error: "Invalid endTime.",
      });
    }

    if (end < session.startTime) {
      return res.status(400).json({
        error: "endTime cannot be before startTime.",
      });
    }

    session.endTime = end;
    await session.save();

    return res.json({
      session,
    });
  })
);

router.get(
  "/today",
  asyncHandler(async (req, res) => {
    const userId = getUserId(req.query.userId);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const { start, end } = getDayBounds(new Date());

    const activities = await ActivitySession.find({
      userId,
      startTime: { $gte: start, $lt: end },
    })
      .sort({ startTime: -1 })
      .limit(limit)
      .lean();

    res.json({
      userId,
      count: activities.length,
      activities,
    });
  })
);

module.exports = router;
