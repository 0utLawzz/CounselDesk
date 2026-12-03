# CounselDesk — WhatsApp Records & Task Management System

Private, cloud-hosted task, client dossier, and WhatsApp archive system designed for two authorized users (Admin / Operator and Reviewer / Supervisor).

## Core Capabilities
- **Two-User Access Control**: Google Sign-In backed by Firebase Authentication and hardened Firestore security rules (`admin` vs `reviewer`).
- **WhatsApp Incremental Import**: Parses `.txt` chat exports and optional images with deterministic message hashing and SHA-256 image deduplication.
- **Client Dossiers**: Unique client codes (`Client 100+`) linking tasks, conversations, trademark cases, letters, and supporting files.
- **Task & Evidence Operations**: 10-stage task lifecycle with immutable status history, comments, attachments, reminders, and non-destructive WhatsApp message evidence linking.
- **Trademark & IPO Pakistan Workflow**: Four-stage case tracking (Initial Receipt -> Assignment -> Demand Notes -> Dispatch & Delivery) plus an editable 17-form IPO Pakistan schedule.
- **Letters & Notices**: Searchable database for letters, announcements, official communications, client notices, and internal notes.
- **Reports & PDF Export**: Today's summary, Tomorrow's planning, Monthly client-wise breakdown, and one-click downloadable Supervisor PDF reports.
- **Installable PWA**: Configured with Web App Manifest, 192px/512px/maskable PNG icons, service worker caching, and an in-app install button.

## Quick Start
See [docs/INSTALLATION.md](docs/INSTALLATION.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
