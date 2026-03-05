# Procrastination Manager

A funny productivity tracker that logs distraction time from websites and generates sarcastic daily reports.

## Features

- Automatic activity tracking via Chrome extension
- Distraction detection for:
  - YouTube
  - Instagram
  - Facebook
  - Netflix
  - Reddit
- Daily funny report with procrastination stats
- Funny notifications when distraction sites open
- Dashboard for today totals, weekly trends, and leaderboard
- Manual logging form for testing/demo

## Tech Stack

- Frontend: HTML/CSS/JavaScript dashboard
- Backend: Node.js + Express
- Database: MongoDB + Mongoose
- Tracking: Chrome extension (Manifest V3)

## Project Structure

- `server.js` - Express app entrypoint
- `src/` - backend logic (routes, services, models)
- `public/` - dashboard UI
- `extension/` - Chrome tracking extension

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Make sure MongoDB is running locally (or update `.env`):

```env
MONGODB_URI=mongodb://127.0.0.1:27017/procrastination_manager
```

3. Start backend + dashboard:

```bash
npm run dev
```

4. Open dashboard:

- `http://localhost:4000`

## Load Chrome Extension

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `extension/` folder
5. Open extension popup and verify:
   - API Base: `http://localhost:4000/api`
   - User ID: your name (example: `rahul`)

Now your active browser tabs will be tracked and sent to backend.

## Key API Endpoints

- `POST /api/activity/track` - Save a tracked session
- `GET /api/activity/today` - Raw sessions for today
- `GET /api/dashboard/today` - Today summary cards
- `GET /api/dashboard/weekly?days=7` - Weekly procrastination graph data
- `GET /api/reports/daily?date=YYYY-MM-DD` - Daily funny report
- `GET /api/leaderboard?days=7` - Top procrastinators

## Example Report Output

- `YouTube: 3h 22m watching memes`
- `Instagram: 1h 10m scrolling reels`
- `Actual studying: 12m 10s`

## Notes

- Automatic tracking is browser-tab based (websites).
- App-level tracking (desktop apps) is not implemented in this version.
