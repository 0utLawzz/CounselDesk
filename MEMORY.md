# MEMORY.md — Project Knowledge & Status

## Project Purpose
CounselDesk is a private, two-user cloud workspace for managing WhatsApp chat archives, client dossiers, daily task operations, NTN/SECP/Filing workflows, four-stage IPO Pakistan trademark tracking, official notices, and supervisor PDF reports.

## Current Architecture
- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `vite-plugin-pwa` (installable PWA with offline indicator).
- **Authentication & Database**: Firebase Authentication (Google Sign-In) + Cloud Firestore (`firebase-blueprint.json` + hardened `firestore.rules` deployed via `DeployRules`).
- **Media Storage**: Binary-separated `media_blobs` paired with `media_attachments` metadata and SHA-256 duplicate image detection.
- **Reporting**: Client-side PDF generation via `jspdf` and `jspdf-autotable`.

## Design Decisions
- Two-user zero-trust RBAC: Bootstrapped Admin (`itx.rubail24@gmail.com`) can authorize User B (Reviewer/Supervisor) in `authorized_emails`. Reviewer access is scoped in `firestore.rules` to reading workspace records, reviewing tasks (`Approved`, `Revision Required`, `Pending`, `Resolved`), adding comments, and generating PDFs.
- WhatsApp `.txt` imports generate deterministic hashes (`messageHash`) so re-imports strictly append new messages without overwriting or duplicating history.
- Media binaries are stored separately from `messages` and `media_attachments` to keep query payloads lightweight and allow audited deletion.

## Completed Features
- Two-user Google Sign-In + allowlist RBAC and Firestore security rules.
- Dashboard with Today's Summary, Tomorrow's Planning, Quick Add Task, Reminders, and Recent Imported Chats.
- Task Management with 10 statuses, status change history, attachments, comments, and WhatsApp message evidence linking.
- Client Registry (`Client 100+`) with longitudinal dossiers.
- Incremental WhatsApp `.txt` + optional image importer with duplicate detection and uncertain identity prompts.
- Four-stage Trademark workflow + editable 17-form IPO Pakistan master schedule.
- Searchable Letters, Announcements, Notices, and Internal Notes archive.
- Daily & Monthly summaries + Supervisor PDF report export.
- Admin Settings for categories, tags, retention policy, backup verification logs, and audit logs.
- PWA manifest, icons, service worker, install button, and offline indicator.

## Known Limitations
- Media attachments stored in `media_blobs` are capped under Firestore's 1 MB document limit (images are automatically compressed client-side; non-image files up to 500 KB).
- Offline mode uses Firestore/browser caching for read continuity; mutations require connectivity.

## Next Recommended Task
- Authorize User B's email address in Settings -> Authorized Two-User Accounts and test live sign-in from a second browser session.
