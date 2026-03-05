const ActivitySession = require("../models/ActivitySession");
const {
  formatDuration,
  getDisplayName,
  getReportAction,
} = require("../utils/distractions");

function getDayBounds(dateInput) {
  let date;

  if (!dateInput) {
    date = new Date();
  } else if (dateInput instanceof Date) {
    date = dateInput;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateInput))) {
    const [year, month, day] = String(dateInput)
      .split("-")
      .map((part) => Number(part));
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(dateInput);
  }

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date format. Use YYYY-MM-DD.");
  }

  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0
  );
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  return {
    start,
    end,
    label: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(start.getDate()).padStart(2, "0")}`,
  };
}

async function getTotalDuration({ userId, start, end, category }) {
  const [result] = await ActivitySession.aggregate([
    {
      $match: {
        userId,
        category,
        startTime: { $gte: start, $lt: end },
        endTime: { $ne: null },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: "$durationSeconds" },
      },
    },
  ]);

  return result?.total || 0;
}

async function getDomainBreakdown({ userId, start, end, category = "distraction" }) {
  return ActivitySession.aggregate([
    {
      $match: {
        userId,
        category,
        startTime: { $gte: start, $lt: end },
        endTime: { $ne: null },
      },
    },
    {
      $group: {
        _id: "$domain",
        durationSeconds: { $sum: "$durationSeconds" },
        visits: { $sum: 1 },
      },
    },
    {
      $sort: {
        durationSeconds: -1,
      },
    },
  ]);
}

async function buildDailyReport(userId, dateInput) {
  const { start, end, label } = getDayBounds(dateInput);

  const [domainRows, wastedSeconds, productiveSeconds] = await Promise.all([
    getDomainBreakdown({ userId, start, end, category: "distraction" }),
    getTotalDuration({ userId, start, end, category: "distraction" }),
    getTotalDuration({ userId, start, end, category: "productive" }),
  ]);

  const entries = domainRows.map((row) => {
    const domain = row._id;
    const displayName = getDisplayName(domain);
    const formattedDuration = formatDuration(row.durationSeconds);

    return {
      domain,
      displayName,
      durationSeconds: row.durationSeconds,
      formattedDuration,
      visits: row.visits,
      funnyLine: `${displayName}: ${formattedDuration} ${getReportAction(domain)}`,
    };
  });

  return {
    date: label,
    userId,
    totals: {
      wastedSeconds,
      wastedFormatted: formatDuration(wastedSeconds),
      productiveSeconds,
      productiveFormatted: formatDuration(productiveSeconds),
    },
    entries,
    summaryLines: [
      ...entries.map((entry) => entry.funnyLine),
      `Actual studying: ${formatDuration(productiveSeconds)}`,
    ],
    topDistraction: entries[0] || null,
  };
}

async function buildWeeklyStats(userId, daysInput) {
  const days = Math.min(31, Math.max(1, Number(daysInput) || 7));
  const now = new Date();
  const series = [];

  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - index,
      12,
      0,
      0,
      0
    );

    const { start, end, label } = getDayBounds(date);
    const wastedSeconds = await getTotalDuration({
      userId,
      start,
      end,
      category: "distraction",
    });

    series.push({
      date: label,
      wastedSeconds,
      wastedFormatted: formatDuration(wastedSeconds),
    });
  }

  const totalWastedSeconds = series.reduce(
    (acc, day) => acc + day.wastedSeconds,
    0
  );

  return {
    days,
    totalWastedSeconds,
    totalWastedFormatted: formatDuration(totalWastedSeconds),
    series,
  };
}

async function buildTodayDashboard(userId) {
  const [report, weekly] = await Promise.all([
    buildDailyReport(userId, new Date()),
    buildWeeklyStats(userId, 7),
  ]);

  return {
    userId,
    date: report.date,
    totalWastedTodaySeconds: report.totals.wastedSeconds,
    totalWastedTodayFormatted: report.totals.wastedFormatted,
    productiveTodayFormatted: report.totals.productiveFormatted,
    topDistractions: report.entries.slice(0, 5),
    dailyReportLines: report.summaryLines,
    weekly,
  };
}

async function buildLeaderboard({ daysInput, limitInput }) {
  const days = Math.min(30, Math.max(1, Number(daysInput) || 7));
  const limit = Math.min(50, Math.max(1, Number(limitInput) || 10));

  const today = getDayBounds(new Date());
  const rangeStart = new Date(today.start);
  rangeStart.setDate(rangeStart.getDate() - (days - 1));

  const rows = await ActivitySession.aggregate([
    {
      $match: {
        category: "distraction",
        startTime: { $gte: rangeStart, $lt: today.end },
        endTime: { $ne: null },
      },
    },
    {
      $group: {
        _id: "$userId",
        wastedSeconds: { $sum: "$durationSeconds" },
      },
    },
    {
      $sort: {
        wastedSeconds: -1,
      },
    },
    {
      $limit: limit,
    },
  ]);

  return {
    days,
    rankings: rows.map((row, idx) => ({
      rank: idx + 1,
      userId: row._id,
      wastedSeconds: row.wastedSeconds,
      wastedFormatted: formatDuration(row.wastedSeconds),
    })),
  };
}

module.exports = {
  buildDailyReport,
  buildWeeklyStats,
  buildTodayDashboard,
  buildLeaderboard,
  getDayBounds,
};
