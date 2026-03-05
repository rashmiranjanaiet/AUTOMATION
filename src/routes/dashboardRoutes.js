const express = require("express");
const {
  buildTodayDashboard,
  buildWeeklyStats,
} = require("../services/reportService");

const router = express.Router();

function asyncHandler(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

function getUserId(value) {
  return String(value || process.env.DEFAULT_USER_ID || "solo-user").trim();
}

router.get(
  "/today",
  asyncHandler(async (req, res) => {
    const userId = getUserId(req.query.userId);
    const dashboard = await buildTodayDashboard(userId);

    res.json(dashboard);
  })
);

router.get(
  "/weekly",
  asyncHandler(async (req, res) => {
    const userId = getUserId(req.query.userId);
    const days = Number(req.query.days) || 7;
    const weekly = await buildWeeklyStats(userId, days);

    res.json({
      userId,
      ...weekly,
    });
  })
);

module.exports = router;
