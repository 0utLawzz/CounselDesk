# Architecture Overview

## Module Layout
- `src/App.tsx`: Responsive workspace shell, two-user role routing, Reviewer Preview toggle, and dark/light theme control.
- `src/hooks/useWorkspaceData.ts`: Real-time Firestore subscriptions, default category/IPO form seeding, and role-scoped mutations.
- `src/lib/whatsappParser.ts`: Multi-format WhatsApp `.txt` parser with deterministic hashing for incremental imports.
- `src/lib/mediaUtils.ts`: Client-side image compression and SHA-256 deduplication hashing.
- `src/lib/pdfReports.ts`: Supervisor PDF generation via `jspdf` and `jspdf-autotable`.
- `src/lib/errors.ts`: Centralized error mapping with user-safe reference IDs.
- `firestore.rules` & `firebase-blueprint.json`: Zero-trust RBAC and schema validation across all 19 Firestore collections.
