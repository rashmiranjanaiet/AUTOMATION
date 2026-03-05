const DISTRACTION_DOMAINS = [
  "youtube.com",
  "instagram.com",
  "facebook.com",
  "netflix.com",
  "reddit.com",
];

const FUNNY_LINES = [
  "You opened {site} again. Your future is disappointed.",
  "Another {site} session? Your deadline is watching.",
  "{site} detected. Productivity has left the browser.",
  "Bold move opening {site} right now.",
  "{site} says hi. Your goals say goodbye.",
];

const DEFAULT_SETTINGS = {
  pmApiBase: "http://localhost:4000/api",
  pmUserId: "solo-user",
  pmNotificationsEnabled: true,
};

const HEARTBEAT_ALARM = "pm-heartbeat";
const MIN_TRACK_MS = 5000;
let activeSession = null;
let lastNotificationAt = 0;

function normalizeDomain(urlString) {
  if (!urlString) {
    return "";
  }

  try {
    const url = new URL(urlString);
    return url.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function isDistraction(domain) {
  return DISTRACTION_DOMAINS.some(
    (target) => domain === target || domain.endsWith(`.${target}`)
  );
}

function canTrack(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

function randomFunnyLine(domain) {
  const index = Math.floor(Math.random() * FUNNY_LINES.length);
  return FUNNY_LINES[index].replace("{site}", domain || "this site");
}

async function getSettings() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const apiBase = String(settings.pmApiBase || DEFAULT_SETTINGS.pmApiBase)
    .replace(/\/+$/, "")
    .trim();

  return {
    apiBase: apiBase || DEFAULT_SETTINGS.pmApiBase,
    userId: String(settings.pmUserId || DEFAULT_SETTINGS.pmUserId).trim() || DEFAULT_SETTINGS.pmUserId,
    notificationsEnabled: Boolean(settings.pmNotificationsEnabled),
  };
}

async function sendTrackEvent(payload) {
  const settings = await getSettings();

  await fetch(`${settings.apiBase}/activity/track`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...payload,
      userId: settings.userId,
      source: "extension",
    }),
  });
}

async function maybeNotify(domain) {
  if (!isDistraction(domain)) {
    return;
  }

  const settings = await getSettings();
  if (!settings.notificationsEnabled) {
    return;
  }

  const now = Date.now();
  if (now - lastNotificationAt < 45000) {
    return;
  }

  lastNotificationAt = now;

  chrome.notifications.create({
    type: "basic",
    iconUrl: "icon128.png",
    title: "Procrastination Manager",
    message: randomFunnyLine(domain),
  });
}

async function flushActiveSession() {
  if (!activeSession) {
    return;
  }

  const endMs = Date.now();
  const duration = endMs - activeSession.startMs;
  const snapshot = activeSession;
  activeSession = null;

  if (duration < MIN_TRACK_MS || !canTrack(snapshot.url)) {
    return;
  }

  try {
    await sendTrackEvent({
      url: snapshot.url,
      title: snapshot.title,
      startTime: new Date(snapshot.startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
    });
  } catch (error) {
    console.error("Procrastination Manager: failed to send track event", error);
  }
}

async function startSessionForTab(tab) {
  if (!tab || !canTrack(tab.url)) {
    activeSession = null;
    return;
  }

  const domain = normalizeDomain(tab.url);

  activeSession = {
    tabId: tab.id,
    url: tab.url,
    title: tab.title || "",
    domain,
    startMs: Date.now(),
  };

  await maybeNotify(domain);
}

async function switchToTab(tab) {
  if (!tab || typeof tab.id !== "number") {
    await flushActiveSession();
    return;
  }

  if (!activeSession) {
    await startSessionForTab(tab);
    return;
  }

  if (activeSession.tabId === tab.id && activeSession.url === tab.url) {
    return;
  }

  await flushActiveSession();
  await startSessionForTab(tab);
}

async function bootstrapActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    await switchToTab(tab);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.sync.set(DEFAULT_SETTINGS);
  chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
  await bootstrapActiveTab();
});

chrome.runtime.onStartup.addListener(async () => {
  chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
  await bootstrapActiveTab();
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId);
  await switchToTab(tab);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab.active) {
    return;
  }

  if (changeInfo.url || changeInfo.status === "complete") {
    await switchToTab({ ...tab, id: tabId });
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (activeSession && activeSession.tabId === tabId) {
    await flushActiveSession();
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await flushActiveSession();
    return;
  }

  await bootstrapActiveTab();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== HEARTBEAT_ALARM) {
    return;
  }

  if (!activeSession) {
    return;
  }

  const endMs = Date.now();
  const duration = endMs - activeSession.startMs;
  if (duration < 60000) {
    return;
  }

  const snapshot = { ...activeSession };
  activeSession.startMs = endMs;

  try {
    await sendTrackEvent({
      url: snapshot.url,
      title: snapshot.title,
      startTime: new Date(snapshot.startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
    });
  } catch (error) {
    console.error("Procrastination Manager: heartbeat send failed", error);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "pm:get-state") {
    getSettings()
      .then((settings) => {
        sendResponse({
          ok: true,
          settings,
          activeSession,
          distractionDomains: DISTRACTION_DOMAINS,
        });
      })
      .catch((error) => {
        sendResponse({ ok: false, error: error.message });
      });

    return true;
  }

  if (message?.type === "pm:save-settings") {
    const payload = {
      pmApiBase: message.apiBase || DEFAULT_SETTINGS.pmApiBase,
      pmUserId: message.userId || DEFAULT_SETTINGS.pmUserId,
      pmNotificationsEnabled: Boolean(message.notificationsEnabled),
    };

    chrome.storage.sync
      .set(payload)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));

    return true;
  }

  return false;
});
