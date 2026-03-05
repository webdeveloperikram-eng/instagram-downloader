# Instagram Video & Reel Downloader - PRD

## Original Problem Statement
Create a clean and modern Instagram Video & Reel Downloader Web App. The app should allow users to download Instagram videos using either a profile username or a direct video/reel link.

## User Choices
- Dark theme with minimal color scheme (zinc palette)
- Backend scraper approach (no external API)
- Two input modes: Video URL and Username

## Architecture
- **Frontend**: React with Tailwind CSS, Shadcn UI components (Tabs, Dialog, Button, Input)
- **Backend**: FastAPI with curl_cffi for scraping
- **Database**: MongoDB for download analytics

## What's Been Implemented (Jan 2026)
- [x] Dark themed UI with zinc color palette
- [x] Two tabs: Video URL and Username
- [x] URL input for Instagram video/reel links
- [x] Username input to fetch videos from profiles
- [x] Cookie settings modal for Instagram authentication
- [x] Multiple scraping methods (GraphQL, API v1, Web Profile, Embed)
- [x] Video card display with title, uploader, view counts
- [x] Preview and Download buttons on video cards
- [x] Loading states and error handling
- [x] Toast notifications (sonner)
- [x] Mobile responsive layout
- [x] Empty state message
- [x] Download analytics logging to MongoDB

## Core Endpoints
- `POST /api/instagram/fetch` - Extract video info from Instagram URL
- `POST /api/instagram/fetch-by-username` - Fetch videos from user profile
- `POST /api/instagram/set-cookies` - Store Instagram session cookies
- `POST /api/instagram/download` - Download video as MP4 blob
- `GET /api/instagram/stats` - Get download statistics

## Important Notes
- Instagram has heavily restricted public access to content
- The app supports cookie-based authentication for better results
- Users can get their Instagram cookies from browser DevTools
- Username fetching works for some public profiles without cookies

## P0/P1/P2 Features Remaining
**P0 (Critical)**: Core functionality complete
**P1 (Important)**: 
- Improve thumbnail loading in video cards
- Add batch download feature
**P2 (Nice to have)**:
- Browser extension for easier cookie extraction
- Download history persistence

## Next Tasks
1. Improve video card thumbnail display
2. Add quality selection for downloads
3. Implement download progress indicator
