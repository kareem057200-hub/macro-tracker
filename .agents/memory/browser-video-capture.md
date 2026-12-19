---
name: Browser video capture
description: Playwright's bundled FFmpeg prerequisite for recording browser video.
---

Playwright Core can launch Chromium and capture still screenshots, but its `recordVideo` context option additionally requires a Playwright-managed FFmpeg binary in its browser cache; the system `ffmpeg` executable alone does not satisfy it. A missing binary can trigger a download and hang or time out.

**Why:** A video-capture attempt stalled because Playwright's cached FFmpeg was absent, despite system FFmpeg being available.

**How to apply:** Before using Playwright `recordVideo`, verify the cache includes the matching FFmpeg. If not, use Replit's Preview-pane export for MP4s or screenshot-based capture for visual QA.
