const state = {
  userId: localStorage.getItem("pm_user_id") || "solo-user",
};

const userIdInput = document.getElementById("userIdInput");
const refreshBtn = document.getElementById("refreshBtn");
const roastBtn = document.getElementById("roastBtn");
const roastMessage = document.getElementById("roastMessage");
const manualForm = document.getElementById("manualForm");
const siteInput = document.getElementById("siteInput");
const minutesInput = document.getElementById("minutesInput");

const wastedTodayEl = document.getElementById("wastedToday");
const topDistractionEl = document.getElementById("topDistraction");
const productiveTodayEl = document.getElementById("productiveToday");
const topDistractionsEl = document.getElementById("topDistractions");
const dailyReportEl = document.getElementById("dailyReport");
const weeklyBarsEl = document.getElementById("weeklyBars");
const leaderboardEl = document.getElementById("leaderboard");
const sessionsBodyEl = document.getElementById("sessionsBody");

userIdInput.value = state.userId;

function formatDuration(secondsValue) {
  const seconds = Math.max(0, Number(secondsValue) || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}

async function fetchJson(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.error || "Request failed");
  }

  return body;
}

function setUserIdFromInput() {
  const candidate = userIdInput.value.trim() || "solo-user";
  state.userId = candidate;
  localStorage.setItem("pm_user_id", candidate);
}

function renderList(element, rows, fallbackText) {
  if (!rows || rows.length === 0) {
    element.innerHTML = `<li class="empty">${fallbackText}</li>`;
    return;
  }

  element.innerHTML = rows.map((row) => `<li>${row}</li>`).join("");
}

function renderWeeklyBars(weekly) {
  const rows = weekly?.series || [];
  if (rows.length === 0) {
    weeklyBarsEl.innerHTML = '<p class="empty">No weekly data yet.</p>';
    return;
  }

  const maxSeconds = Math.max(...rows.map((row) => row.wastedSeconds), 1);

  weeklyBarsEl.innerHTML = rows
    .map((row) => {
      const width = Math.max(3, Math.round((row.wastedSeconds / maxSeconds) * 100));
      const label = row.date.slice(5);

      return `
        <div class="bar-row">
          <span>${label}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
          <strong>${row.wastedFormatted}</strong>
        </div>
      `;
    })
    .join("");
}

function renderSessions(activities) {
  if (!activities || activities.length === 0) {
    sessionsBodyEl.innerHTML = '<tr><td colspan="4" class="empty">No sessions today.</td></tr>';
    return;
  }

  sessionsBodyEl.innerHTML = activities
    .map((session) => {
      const time = new Date(session.startTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      return `
        <tr>
          <td>${time}</td>
          <td>${session.domain}</td>
          <td>${session.category}</td>
          <td>${formatDuration(session.durationSeconds)}</td>
        </tr>
      `;
    })
    .join("");
}

async function refreshDashboard() {
  setUserIdFromInput();

  const query = `?userId=${encodeURIComponent(state.userId)}`;
  const [dashboard, report, weekly, leaderboard, sessions] = await Promise.all([
    fetchJson(`/api/dashboard/today${query}`),
    fetchJson(`/api/reports/daily${query}`),
    fetchJson(`/api/dashboard/weekly${query}&days=7`),
    fetchJson("/api/leaderboard?days=7&limit=10"),
    fetchJson(`/api/activity/today${query}&limit=40`),
  ]);

  wastedTodayEl.textContent = dashboard.totalWastedTodayFormatted;
  productiveTodayEl.textContent = dashboard.productiveTodayFormatted;

  const topDistraction = dashboard.topDistractions[0];
  topDistractionEl.textContent = topDistraction
    ? `${topDistraction.displayName} (${topDistraction.formattedDuration})`
    : "No distractions yet";

  renderList(
    topDistractionsEl,
    dashboard.topDistractions.map(
      (entry) => `${entry.displayName} • ${entry.formattedDuration} • ${entry.visits} visits`
    ),
    "No distraction activity yet"
  );

  renderList(dailyReportEl, report.summaryLines, "No daily report data yet");
  renderWeeklyBars(weekly);

  renderList(
    leaderboardEl,
    leaderboard.rankings.map(
      (row) => `${row.userId} - ${row.wastedFormatted} wasted`
    ),
    "No leaderboard data yet"
  );

  renderSessions(sessions.activities);
}

async function logManualSession(event) {
  event.preventDefault();
  setUserIdFromInput();

  const domainOrUrl = siteInput.value.trim();
  const minutes = Number(minutesInput.value);

  if (!domainOrUrl || !minutes || minutes < 1) {
    roastMessage.textContent = "Enter a website and at least 1 minute.";
    return;
  }

  const end = new Date();
  const start = new Date(end.getTime() - minutes * 60 * 1000);

  await fetchJson("/api/activity/track", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId: state.userId,
      url: domainOrUrl,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      source: "manual",
    }),
  });

  roastMessage.textContent = `Logged ${minutes} minutes at ${domainOrUrl}. Respectfully bad choice.`;
  siteInput.value = "";

  await refreshDashboard();
}

async function roastMe() {
  const top = topDistractionEl.textContent.includes("(")
    ? topDistractionEl.textContent.split("(")[0].trim().toLowerCase()
    : "youtube.com";

  const response = await fetchJson(
    `/api/activity/funny-message?domain=${encodeURIComponent(top)}`
  );

  roastMessage.textContent = response.message;
}

refreshBtn.addEventListener("click", () => {
  refreshDashboard().catch((error) => {
    roastMessage.textContent = error.message;
  });
});

roastBtn.addEventListener("click", () => {
  roastMe().catch((error) => {
    roastMessage.textContent = error.message;
  });
});

manualForm.addEventListener("submit", (event) => {
  logManualSession(event).catch((error) => {
    roastMessage.textContent = error.message;
  });
});

refreshDashboard().catch((error) => {
  roastMessage.textContent = error.message;
});
