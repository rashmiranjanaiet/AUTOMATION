const express = require("express");
const { buildLeaderboard } = require("../services/reportService");

const router = express.Router();

function asyncHandler(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 7;
    const limit = Number(req.query.limit) || 10;
    const leaderboard = await buildLeaderboard({
      daysInput: days,
      limitInput: limit,
    });

    res.json(leaderboard);
  })
);

module.exports = router;
