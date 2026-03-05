const DISTRACTION_PATTERNS = [
  {
    domain: "youtube.com",
    label: "YouTube",
    reportAction: "watching memes",
  },
  {
    domain: "instagram.com",
    label: "Instagram",
    reportAction: "scrolling reels",
  },
  {
    domain: "facebook.com",
    label: "Facebook",
    reportAction: "checking ancient drama",
  },
  {
    domain: "netflix.com",
    label: "Netflix",
    reportAction: "bingeing one more episode",
  },
  {
    domain: "reddit.com",
    label: "Reddit",
    reportAction: "reading absolutely important comments",
  },
];

const FUNNY_MESSAGES = [
  "You opened {site} again. Your future is disappointed.",
  "{site} was not on your study plan. Nice try.",
  "Your to-do list just sighed when {site} loaded.",
  "Breaking news: {site} still won’t finish your work.",
  "Welcome back to {site}. Productivity has left the chat.",
];

function normalizeDomain(input) {
  if (!input) {
    return "";
  }

  const rawInput = String(input).trim().toLowerCase();
  if (!rawInput) {
    return "";
  }

  const cleanup = (hostname) => hostname.replace(/^www\./, "").split(":")[0];

  try {
    const url = rawInput.includes("://")
      ? new URL(rawInput)
      : new URL(`https://${rawInput}`);

    return cleanup(url.hostname);
  } catch {
    const firstPart = rawInput.split("/")[0];
    return cleanup(firstPart);
  }
}

function detectDistraction(domainInput) {
  const domain = normalizeDomain(domainInput);

  return (
    DISTRACTION_PATTERNS.find(
      (item) => domain === item.domain || domain.endsWith(`.${item.domain}`)
    ) || null
  );
}

function classifyDomain(domainInput) {
  return detectDistraction(domainInput) ? "distraction" : "productive";
}

function getDisplayName(domainInput) {
  const hit = detectDistraction(domainInput);
  if (hit) {
    return hit.label;
  }

  const normalized = normalizeDomain(domainInput);
  return normalized || "Unknown Website";
}

function getReportAction(domainInput) {
  const hit = detectDistraction(domainInput);
  if (hit) {
    return hit.reportAction;
  }

  return "doing mysterious internet things";
}

function pickFunnyMessage(domainInput) {
  const site = getDisplayName(domainInput);
  const idx = Math.floor(Math.random() * FUNNY_MESSAGES.length);
  return FUNNY_MESSAGES[idx].replace("{site}", site);
}

function formatDuration(secondsInput) {
  const seconds = Math.max(0, Number(secondsInput) || 0);

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remain = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remain}s`;
  }

  return `${remain}s`;
}

module.exports = {
  DISTRACTION_PATTERNS,
  DISTRACTION_DOMAINS: DISTRACTION_PATTERNS.map((item) => item.domain),
  FUNNY_MESSAGES,
  normalizeDomain,
  detectDistraction,
  classifyDomain,
  getDisplayName,
  getReportAction,
  pickFunnyMessage,
  formatDuration,
};
