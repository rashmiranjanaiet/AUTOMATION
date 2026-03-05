const express = require("express");
const { buildDailyReport } = require("../services/reportService");

const router = express.Router();

function asyncHandler(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

function getUserId(value) {
  return String(value || process.env.DEFAULT_USER_ID || "solo-user").trim();
}

router.get(
  "/daily",
  asyncHandler(async (req, res) => {
    const userId = getUserId(req.query.userId);
    const date = req.query.date;

    const report = await buildDailyReport(userId, date);

    res.json(report);
  })
);

module.exports = router;
