# AGENTS.md — AI Development Instructions

1. Read `AGENTS.md`, `MEMORY.md`, and `docs/ARCHITECTURE.md` before modifying application code.
2. Inspect existing files and follow established naming, modular component, and TypeScript conventions.
3. Avoid duplicate components, backup files inside `src/`, or temporary artifacts in the repository.
4. Keep code modular, typed, and documented with clear module purposes and failure modes.
5. Validate every modification: run TypeScript type checking (`npm run lint`), Firestore security rules linting (`npx eslint firestore.rules`), and production build verification (`npm run build`).
6. Verify two-user access boundaries (`admin` vs `reviewer`) in `firestore.rules` and `firebase-blueprint.json` before deploying rules.
7. Update `MEMORY.md`, `CHANGELOG.md`, and dated records in `AVR/` whenever meaningful architectural or functional changes occur.
8. Never commit secrets, API keys, service account credentials, or private client data.
9. Never fabricate test or deployment results. Report only observed command outputs.
10. Request user confirmation before destructive data deletions or irreversible schema/production changes.
