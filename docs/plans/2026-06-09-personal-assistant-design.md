# Personal Assistant App — Design Doc

**Date:** 2026-06-09
**Status:** Approved, ready for implementation planning

## Overview

A mobile-first AI family assistant for parents and family managers. The core
problem it solves is **mental load** — the cognitive burden of tracking
everyone's needs, deadlines, household tasks, and personal commitments. The
app's differentiator is that it **learns each family's specific patterns**
over time and proactively surfaces what matters, rather than being a passive
list/calendar app.

## Audience

- Primary: parents / family managers (niche, not general consumer)
- Core pain: mental load / forgetting things
- Scope of "things to remember": household operations + personal tasks
  (kids' logistics and family milestones may extend this later, but are not
  v1 focus)

## Architecture

Three layers:

1. **Capture layer** — frictionless inbox for messy input: typed text, voice
   memo, photo (e.g. school flyer), forwarded message. A persistent AI chat
   exists for conversational/ambiguous input.
2. **AI brain** — runs asynchronously. Processes inbox items into structured
   entries (tasks, events, reminders, notes). Maintains a per-family
   knowledge graph (members, recurring patterns, preferences, context) that
   powers personalization and proactive nudges.
3. **Surfaces layer** — three views:
   - **Today** — AI-curated daily digest (urgent items, upcoming events,
     things needing attention)
   - **Categories** — structured lists (Household, Personal, custom), each
     with an optional sharing toggle
   - **Inbox** — unprocessed items + AI activity log

## Key User Flows

- **Quick capture**: One-tap capture sheet from anywhere. AI processes within
  seconds — extracts who/what/when, files into a category, sets reminders.
- **Proactive nudges**: Daily background AI job surfaces things like overdue
  recurring tasks or upcoming deadlines, shown as assistant messages in Today
  view (not push spam).
- **Sharing**: Per-category share toggle. Shared categories are visible/
  editable by an invited partner. Personal items are private by default. No
  granular roles/permissions — intentionally simple.
- **Onboarding**: 5-minute "family setup" chat where the AI asks about family
  members, ages, and recurring routines to seed the knowledge graph.
- **Integrations (v1)**: Calendar sync (Google/Apple) — read/write so events
  aren't double-entered. Messaging integrations (iMessage/WhatsApp) are
  post-v1.

## Data Model

- **Family** — top-level entity; has members, categories, and a shared
  knowledge graph.
- **Item** — core unit. Fields: `type` (task | event | reminder | note),
  `title`, `due_date`, `category`, `assigned_to`, `shared` (bool), `status`,
  `ai_metadata` (extracted context, confidence, source).
- **Category** — user-defined or default (Household, Personal); has `shared`
  flag and optional partner access.
- **Knowledge graph** — JSONB blob per family: recurring patterns, member
  preferences, routines, past context. Updated by the AI brain after each
  processed item.
- **Integrations** — connected accounts (Google/Apple Calendar OAuth tokens)
  with per-calendar sync state.

Key decision: **items are owned by the family, not an individual user.**
Shared categories are visible to all invited partners with no per-item
permissions — keeps the model simple.

## Tech Stack

- **Frontend**: React Native (Expo) — single codebase for iOS + Android.
- **Backend**: Node.js + TypeScript REST API, hosted on Railway/Render.
  PostgreSQL for structured data; knowledge graph stored as JSONB (no
  separate vector DB for v1).
- **AI**: Claude API (claude-sonnet-4-6) for inbox processing, nudge
  generation, chat, and onboarding. Daily cron job runs the AI brain to
  generate proactive nudges. Prompt caching for knowledge graph context.
- **Auth**: Clerk or Supabase Auth — handles login + partner invite flow.
- **Calendar integration**: Google Calendar API + Apple EventKit (via React
  Native). OAuth stored server-side.
- **Push notifications**: Expo Push Notifications.

## Internationalization

Fully bilingual (Simplified Chinese + English) across UI, AI responses, push
notifications, and onboarding — first-class requirement for v1, not a
retrofit.

- UI strings: `i18next` + `react-i18next` in the React Native app.
- AI prompts: instruct Claude to detect and match the user's language per
  message, so mixed-language input within the same family/account works
  naturally.
- Knowledge graph stores names/patterns in whatever language the user
  entered them — no forced normalization.

## Error Handling & Reliability

- **AI extraction**: every processed inbox item shows its extraction inline
  (e.g. "Detected: Task for Jake, due Friday") with one-tap edit/correct.
  Corrections feed back into the knowledge graph. Low-confidence extractions
  stay in inbox as "needs review" instead of silent mis-filing.
- **Calendar sync failures**: non-blocking banner ("Calendar sync paused —
  reconnect") rather than silent failure or app block.
- **Offline capture**: quick-capture works offline; items queue locally and
  sync/process on reconnect.

## Testing Approach

- Unit tests for AI extraction prompts: golden-file tests with sample inputs
  in both English and Mandarin, verifying structured output.
- Integration tests for calendar sync and the daily nudge job.
- E2E tests (Detox or Maestro) for capture → review → category flow on both
  platforms.

## Privacy

Family knowledge graph and personal category data encrypted at rest, given
the sensitivity of the data (kids' info, routines). A basic data-handling
policy is worth documenting even at personal scale.

## Out of Scope (v1)

- Messaging integrations (iMessage/WhatsApp)
- Granular per-item permissions / roles beyond category-level sharing
- Family relationships & milestones tracking (birthdays, gift ideas) as a
  dedicated feature — may emerge naturally via knowledge graph but not a
  built surface in v1
