# API Documentation
## IA Memory Web Application

**Companion resource for:**
> Angarita MA, Acosta LM, Pérez JM. *From Cognitive Fragmentation to Continuous Reasoning.* Frontiers in Radiology. 2026.

---

## Overview

The IA Memory web application exposes a REST API that handles session creation, processing updates, retry logic, and settings management. This document describes each endpoint so you can recreate the backend in any framework (Next.js, FastAPI, Express, etc.).

**Base URL:** `https://your-app-domain.com`

---

## Endpoints

### POST /api/sessions
Creates a new session and fires the n8n webhook.

**Request body:**
```json
{
  "project": "project-1",
  "session_date": "2026-04-24",
  "session_time": "14:30",
  "raw_chat": "Full chat content here..."
}
```

**Response (201):**
```json
{
  "success": true,
  "session": {
    "id": 13,
    "project": "project-1",
    "session_date": "2026-04-24T00:00:00.000Z",
    "status": "processing",
    "created_at": "2026-04-24T19:47:20.525Z"
  }
}
```

**Logic:**
1. Insert session into Supabase with `status: 'processing'`
2. Read `webhook_url` from `app_settings` table
3. Fire webhook to n8n (fire-and-forget, do not await)
4. Return immediately with the created session

**Session failure detection:**
```javascript
// Sessions in 'processing' for more than 30 minutes are considered failed
function isSessionFailed(session) {
  if (session.status !== 'processing') return false;
  const diffMinutes = (Date.now() - new Date(session.created_at)) / 1000 / 60;
  return diffMinutes > 30;
}
```

---

### POST /api/update-session
Called by n8n after processing. Updates session with AI-extracted data.

**Request body:**
```json
{
  "session_id": 13,
  "summary": "One sentence describing main achievement",
  "decisions": ["Decision 1", "Decision 2"],
  "pending": ["Pending task 1", "Pending task 2"],
  "artifacts": ["Artifact 1"],
  "errors": [],
  "continue_at": "Specific next step to resume",
  "status": "ready"
}
```

**Response (200):**
```json
{
  "success": true,
  "session": {
    "id": 13,
    "status": "ready",
    "summary": "One sentence describing main achievement",
    "decisions": ["Decision 1", "Decision 2"],
    "pending": ["Pending task 1", "Pending task 2"],
    "artifacts": ["Artifact 1"],
    "errors": [],
    "continue_at": "Specific next step to resume",
    "updated_at": "2026-04-24T19:48:26.055Z"
  }
}
```

**Logic:**
1. Find session by `session_id`
2. Update all fields in Supabase
3. Return updated session

---

### POST /api/sessions/retry
Re-fires the n8n webhook for a failed or stuck session.

**Request body:**
```json
{
  "session_id": 13
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Session queued for reprocessing"
}
```

**Logic:**
1. Find session by `session_id`
2. Reset `status` to `'processing'`
3. Re-fire webhook with original `raw_chat`

---

### DELETE /api/sessions/:id
Deletes a session permanently.

**Response (200):**
```json
{
  "success": true,
  "message": "Session deleted"
}
```

---

### GET /api/sessions?project=project-1
Returns all sessions for a project, ordered by date descending.

**Response (200):**
```json
{
  "sessions": [
    {
      "id": 13,
      "project": "project-1",
      "session_date": "2026-04-24",
      "session_time": "14:30",
      "summary": "...",
      "decisions": ["..."],
      "pending": ["..."],
      "artifacts": ["..."],
      "errors": [],
      "continue_at": "...",
      "status": "ready",
      "created_at": "...",
      "updated_at": "..."
    }
  ]
}
```

---

### GET /api/settings
Returns current application settings.

**Response (200):**
```json
{
  "webhook_url": "https://your-n8n-domain.com/webhook/your-id",
  "github_repo": "obsidian-vault-yourname",
  "github_owner": "yourusername"
}
```

---

### POST /api/settings
Updates application settings.

**Request body:**
```json
{
  "webhook_url": "https://your-n8n-domain.com/webhook/your-id"
}
```

**Response (200):**
```json
{
  "success": true
}
```

---

## n8n Webhook Payload

The webhook payload sent from `/api/sessions` to n8n:

```json
{
  "session_id": 13,
  "project": "project-1",
  "session_date": "2026-04-24",
  "session_time": "14:30",
  "raw_chat": "Full chat content..."
}
```

## n8n Callback to /api/update-session

After processing, n8n POSTs back to `/api/update-session` with the extracted data. The Claude API extraction prompt used in n8n:

```
Analyze this Claude.ai chat session.
Project: {project}
Date: {session_date}
CHAT:
{raw_chat}

Respond ONLY with valid JSON, no markdown:
{
  "summary": "one sentence describing main achievement",
  "decisions": ["decision 1"],
  "pending": ["pending 1"],
  "artifacts": ["artifact 1"],
  "errors": ["error 1"],
  "continue_at": "specific next step"
}
```

---

## Frontend Pages

The web application has the following pages:

| Route | Description |
|-------|-------------|
| `/` | Dashboard — 3 project cards with latest session status |
| `/project/[name]` | Project page with 4 tabs |
| `/settings` | Webhook URL configuration |
| `/account/signin` | Authentication page |

### Project page tabs:

**Tab 1 — New Session:** Form with date, time, and chat textarea. Submits to `POST /api/sessions`.

**Tab 2 — History:** List of all sessions with expand/collapse. Shows decisions, pending, artifacts. Retry and delete actions.

**Tab 3 — Copy Context:** All summaries concatenated in Markdown. One-click copy button for pasting into a new Claude conversation.

**Tab 4 — Raw Chats:** Original chat content per session with copy button.

---

## Session Status Flow

```
POST /api/sessions
        ↓
   status: 'processing'
        ↓
   n8n webhook fires
        ↓
   Claude API processes
        ↓
POST /api/update-session
        ↓
   status: 'ready'     (success)
   status: 'failed'    (if >30 min still processing)
```

---

## Technology Stack Used in Reference Implementation

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Database client | Supabase JS client |
| Authentication | Supabase Auth |
| Hosting | Created.app / Vercel |
| Styling | Tailwind CSS |
| State management | React Query |

You can implement the same API in any framework. The only hard dependencies are:
- A PostgreSQL-compatible database (Supabase schema provided)
- The ability to make HTTP POST requests to n8n

---

*LaCardio — Fundación Cardioinfantil, Bogotá, Colombia | April 2026*
