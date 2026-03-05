const apiBaseInput = document.getElementById("apiBase");
const userIdInput = document.getElementById("userId");
const notificationsInput = document.getElementById("notificationsEnabled");
const saveBtn = document.getElementById("saveBtn");
const statusEl = document.getElementById("status");
const activeInfoEl = document.getElementById("activeInfo");

function setStatus(message) {
  statusEl.textContent = message;
}

function renderActiveSession(activeSession) {
  if (!activeSession) {
    activeInfoEl.textContent = "No active tab tracked right now.";
    return;
  }

  activeInfoEl.textContent = `Tracking ${activeSession.domain || activeSession.url} since ${new Date(
    activeSession.startMs
  ).toLocaleTimeString()}`;
}

function runtimeMessage(payload) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(payload, (response) => {
      const err = chrome.runtime.lastError;
      if (err) {
        reject(new Error(err.message));
        return;
      }

      resolve(response);
    });
  });
}

async function loadState() {
  const response = await runtimeMessage({ type: "pm:get-state" });

  if (!response?.ok) {
    throw new Error(response?.error || "Failed to load extension state");
  }

  apiBaseInput.value = response.settings.apiBase;
  userIdInput.value = response.settings.userId;
  notificationsInput.checked = response.settings.notificationsEnabled;
  renderActiveSession(response.activeSession);
}

async function saveSettings() {
  const payload = {
    type: "pm:save-settings",
    apiBase: apiBaseInput.value.trim() || "http://localhost:4000/api",
    userId: userIdInput.value.trim() || "solo-user",
    notificationsEnabled: notificationsInput.checked,
  };

  const response = await runtimeMessage(payload);
  if (!response?.ok) {
    throw new Error(response?.error || "Failed to save settings");
  }

  setStatus("Settings saved.");
}

saveBtn.addEventListener("click", () => {
  saveSettings().catch((error) => {
    setStatus(error.message);
  });
});

loadState()
  .then(() => setStatus("Ready"))
  .catch((error) => setStatus(error.message));
